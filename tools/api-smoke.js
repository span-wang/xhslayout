const { spawn } = require("child_process");
const path = require("path");

const baseUrl = String(process.env.SMOKE_BASE_URL || "http://127.0.0.1:3210").replace(/\/+$/, "");
const rootDir = path.resolve(__dirname, "..");
const shouldStartServer = process.argv.includes("--start-server");

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

async function readJsonResponse(response) {
  const text = await response.text();

  if (!text) {
    return {};
  }

  try {
    return JSON.parse(text);
  } catch (_error) {
    throw new Error(`Expected JSON response from ${response.url}, got: ${text.slice(0, 200)}`);
  }
}

async function expectJsonRequest(path, options = {}) {
  const response = await fetch(`${baseUrl}${path}`, options);
  const payload = await readJsonResponse(response);
  return { response, payload };
}

function createTimeoutSignal(timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  return {
    signal: controller.signal,
    cleanup() {
      clearTimeout(timer);
    },
  };
}

async function isServerHealthy() {
  const { signal, cleanup } = createTimeoutSignal(1500);

  try {
    const response = await fetch(`${baseUrl}/health`, { signal });
    const payload = await readJsonResponse(response);
    return response.ok && payload && payload.ok === true;
  } catch (_error) {
    return false;
  } finally {
    cleanup();
  }
}

async function waitForHealthyServer(timeoutMs = 20000) {
  const deadline = Date.now() + timeoutMs;

  while (Date.now() < deadline) {
    if (await isServerHealthy()) {
      return true;
    }

    await new Promise((resolve) => setTimeout(resolve, 400));
  }

  return false;
}

async function ensureServer() {
  if (await isServerHealthy()) {
    return {
      started: false,
      stop: async () => {},
    };
  }

  if (!shouldStartServer) {
    throw new Error(`无法连接到 ${baseUrl}。请先执行 npm start，或使用 --start-server 运行 smoke。`);
  }

  let stdoutBuffer = "";
  let stderrBuffer = "";
  const child = spawn(process.execPath, [path.join(rootDir, "server.js")], {
    cwd: rootDir,
    env: { ...process.env },
    stdio: ["ignore", "pipe", "pipe"],
  });

  child.stdout.on("data", (chunk) => {
    stdoutBuffer = `${stdoutBuffer}${String(chunk)}`.slice(-4000);
  });
  child.stderr.on("data", (chunk) => {
    stderrBuffer = `${stderrBuffer}${String(chunk)}`.slice(-4000);
  });

  const exitedEarly = new Promise((resolve) => {
    child.once("exit", (code, signal) => {
      resolve({ code, signal });
    });
  });

  const ready = await Promise.race([
    waitForHealthyServer(20000).then((healthy) => ({ healthy })),
    exitedEarly.then((result) => ({ exited: result })),
  ]);

  if (!ready.healthy) {
    const exitSummary = ready.exited
      ? `server exited early (code=${ready.exited.code}, signal=${ready.exited.signal})`
      : "server did not become healthy before timeout";
    throw new Error([
      `无法自动启动本地服务：${exitSummary}`,
      stdoutBuffer ? `stdout:\n${stdoutBuffer}` : "",
      stderrBuffer ? `stderr:\n${stderrBuffer}` : "",
    ].filter(Boolean).join("\n\n"));
  }

  return {
    started: true,
    async stop() {
      if (child.exitCode != null || child.killed) {
        return;
      }

      await new Promise((resolve) => {
        child.once("exit", () => resolve());
        child.kill();
        setTimeout(resolve, 3000);
      });
    },
  };
}

async function main() {
  console.log(`[smoke] base url: ${baseUrl}`);
  const server = await ensureServer();

  try {
    console.log(server.started ? "[smoke] local server started for smoke" : "[smoke] using existing local server");

    const health = await expectJsonRequest("/health");
    assert(health.response.ok, `/health failed with ${health.response.status}`);
    assert(health.payload && health.payload.ok === true, `/health payload is invalid: ${JSON.stringify(health.payload)}`);
    console.log("[smoke] health ok");

    const rootResponse = await fetch(`${baseUrl}/`);
    const rootHtml = await rootResponse.text();
    assert(rootResponse.ok, `/ failed with ${rootResponse.status}`);
    assert(/Markdown 自动排版工具/.test(rootHtml), "root page did not include expected title text");
    console.log("[smoke] root page ok");

    const modeList = await expectJsonRequest("/api/v1/modes");
    assert(modeList.response.ok, `/api/v1/modes failed with ${modeList.response.status}`);
    assert(modeList.payload && modeList.payload.success === true, "mode list payload did not return success=true");
    assert(Array.isArray(modeList.payload.data) && modeList.payload.data.length > 0, "mode list payload is empty");
    console.log(`[smoke] mode list ok (${modeList.payload.data.length} modes)`);

    const markdownDocument = await expectJsonRequest("/api/v1/markdown-documents", {
      method: "POST",
      headers: {
        "Content-Type": "application/json; charset=utf-8",
      },
      body: JSON.stringify({
        markdown: "# Smoke Test\n\nHello world.",
        modeId: "knowledge",
        source: "smoke",
      }),
    });
    assert(markdownDocument.response.status === 201, `markdown document creation should return 201, got ${markdownDocument.response.status}`);
    assert(markdownDocument.payload && markdownDocument.payload.success === true, "markdown document payload did not return success=true");
    assert(markdownDocument.payload.data && markdownDocument.payload.data.modeId, "markdown document payload is missing data.modeId");
    console.log("[smoke] markdown document submission ok");

    const invalidMarkdownDocument = await expectJsonRequest("/api/v1/markdown-documents", {
      method: "POST",
      headers: {
        "Content-Type": "application/json; charset=utf-8",
      },
      body: "{",
    });
    assert(invalidMarkdownDocument.response.status === 400, `invalid markdown document JSON should return 400, got ${invalidMarkdownDocument.response.status}`);
    console.log("[smoke] invalid markdown document JSON returns 400");

    const invalidStudyNotes = await expectJsonRequest("/api/generate-study-notes", {
      method: "POST",
      headers: {
        "Content-Type": "application/json; charset=utf-8",
      },
      body: "{",
    });
    assert(invalidStudyNotes.response.status === 400, `invalid study notes JSON should return 400, got ${invalidStudyNotes.response.status}`);
    console.log("[smoke] invalid study-notes JSON returns 400");

    console.log("[smoke] api smoke passed");
  } finally {
    await server.stop();
  }
}

main().catch((error) => {
  console.error("[smoke] api smoke failed");
  console.error(error);
  process.exit(1);
});