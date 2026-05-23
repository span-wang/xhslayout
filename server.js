const crypto = require("crypto");
const fs = require("fs");
const http = require("http");
const mysql = require("mysql2/promise");
const path = require("path");
const { chromium } = require("playwright-core");

const HOST = "127.0.0.1";
const PORT = Number(process.env.PORT || 3210);
const ROOT = __dirname;
const DATA_DIR = path.join(ROOT, "data");
const MODE_REGISTRY_DIR = path.join(DATA_DIR, "modes");
const MODE_TEMPLATE_DIR = path.join(DATA_DIR, "mode-templates");
const MODE_SYNTAX_TEMPLATE_PATH = path.join(MODE_TEMPLATE_DIR, "_syntax.txt");
const MODE_SYNTAX_VERSION = "2026-05-22.2";
const ACCESS_CONFIG_PATH = path.join(ROOT, ".access-password.json");
loadLocalEnvFile(path.join(ROOT, ".env.local"));
loadLocalEnvFile(path.join(ROOT, ".env"));
const AUTH_COOKIE_NAME = "layout_for_xhs_auth";
const AUTH_SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30;
const MAX_REQUEST_BODY_BYTES = 80 * 1024 * 1024;
const MAX_MARKDOWN_DOCUMENT_BYTES = 5 * 1024 * 1024;
const MAX_STUDY_NOTES_SOURCE_CHARS = 60000;
const PDF_EXPORT_TIMEOUT_MS = Math.max(30000, Number(process.env.PDF_EXPORT_TIMEOUT_MS) || 180000);
const PDF_ASSET_READY_TIMEOUT_MS = Math.max(3000, Number(process.env.PDF_ASSET_READY_TIMEOUT_MS) || 12000);
const PDF_EXPORT_SCALE = 1.5;
const PNG_EXPORT_TIMEOUT_MS = Math.max(30000, Number(process.env.PNG_EXPORT_TIMEOUT_MS) || 180000);
const PNG_EXPORT_DEVICE_SCALE_FACTOR = Math.max(1, Math.min(3, Number(process.env.PNG_EXPORT_DEVICE_SCALE_FACTOR) || 2));
const RASTERIZED_PDF_JPEG_QUALITY = Math.max(40, Math.min(100, Number(process.env.RASTERIZED_PDF_JPEG_QUALITY) || 82));
const LOGIN_PATH = "/login";
const LOGOUT_PATH = "/logout";
const LLM_API_KEY = process.env.LLM_API_KEY || process.env.OPENAI_API_KEY || "";
const LLM_BASE_URL = process.env.LLM_BASE_URL || process.env.OPENAI_BASE_URL || "https://api.openai.com/v1";
const LLM_CHAT_COMPLETIONS_URL = process.env.LLM_CHAT_COMPLETIONS_URL || buildChatCompletionsUrl(LLM_BASE_URL);
const LLM_MODEL = process.env.LLM_MODEL || process.env.OPENAI_MODEL || "gpt-4o-mini";
const LLM_MAX_TOKENS = Number(process.env.LLM_MAX_TOKENS || 6500);
const LLM_TIMEOUT_MS = Number(process.env.LLM_TIMEOUT_MS || 90000);
const LLM_PROMPT_CACHE_KEY = String(process.env.LLM_PROMPT_CACHE_KEY || process.env.OPENAI_PROMPT_CACHE_KEY || "").trim();
const LLM_PROMPT_CACHE_RETENTION = String(process.env.LLM_PROMPT_CACHE_RETENTION || process.env.OPENAI_PROMPT_CACHE_RETENTION || "").trim();
const LLM_ENABLE_PROMPT_CACHE = parseEnvBoolean(process.env.LLM_ENABLE_PROMPT_CACHE || process.env.OPENAI_ENABLE_PROMPT_CACHE);
const MYSQL_HOST = String(process.env.MYSQL_HOST || "127.0.0.1").trim() || "127.0.0.1";
const MYSQL_PORT = Math.max(1, Number(process.env.MYSQL_PORT || 3306) || 3306);
const MYSQL_USER = String(process.env.MYSQL_USER || "").trim();
const MYSQL_PASSWORD = String(process.env.MYSQL_PASSWORD || "");
const MYSQL_DATABASE = String(process.env.MYSQL_DATABASE || "layout_for_xhs").trim() || "layout_for_xhs";
const MYSQL_CHARSET = String(process.env.MYSQL_CHARSET || "utf8mb4").trim() || "utf8mb4";
const MYSQL_CONNECT_TIMEOUT_MS = Math.max(1000, Number(process.env.MYSQL_CONNECT_TIMEOUT_MS || 10000) || 10000);
const LAYOUT_HISTORY_TABLE = "layout_history_entries";
const LAYOUT_HISTORY_MAX_ENTRIES = 24;
const ELEMENT_STYLE_PRESETS_TABLE = "element_style_presets";
const ELEMENT_STYLE_PRESET_MAX_ENTRIES = 120;
const DEFAULT_MARKDOWN_MODE_ID = "knowledge";
const MODE_ID_PATTERN = /^[a-z][a-z0-9-]{0,63}$/;
const RENDER_MODE_IDS = new Set([
  "knowledge",
  "lecture",
  "daily-foreign-press",
  "question",
  "exam",
  "article",
  "margin-notes",
  "annotated-study",
  "ribbon-outline",
  "memory-list",
  "recite-dictation",
]);
const EDGE_CANDIDATES = [
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
];
const MIME_TYPES = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".pdf": "application/pdf",
  ".bcmap": "application/octet-stream",
  ".pfb": "application/octet-stream",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".ttf": "font/ttf",
  ".txt": "text/plain; charset=utf-8",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
};
const LONG_LIVED_STATIC_EXTENSIONS = new Set([
  ".bcmap",
  ".pfb",
  ".png",
  ".svg",
  ".ttf",
  ".woff",
  ".woff2",
]);
const BLOCKED_PATH_SEGMENTS = new Set([
  ".git",
  ".npm-cache",
  "data",
  "deploy",
  "node_modules",
  "scripts",
  "tools",
]);
const BLOCKED_FILE_NAMES = new Set([
  "package-lock.json",
  "package.json",
  "readme.md",
  "server.js",
]);

// Access password is temporarily disabled for the frontend page.
// Restore by uncommenting this config block, the login routes, and the auth gate below.
// const ACCESS_CONFIG = loadAccessConfig();
// const AUTH_SESSION_SECRET = crypto
//   .createHash("sha256")
//   .update(`${ACCESS_CONFIG.salt}:${ACCESS_CONFIG.hash}`)
//   .digest();
let pdfBrowserPromise = null;
let mysqlReadyPromise = null;

function buildZipCrc32Table() {
  const table = new Uint32Array(256);

  for (let index = 0; index < table.length; index += 1) {
    let value = index;

    for (let bit = 0; bit < 8; bit += 1) {
      value = (value & 1) ? (0xedb88320 ^ (value >>> 1)) : (value >>> 1);
    }

    table[index] = value >>> 0;
  }

  return table;
}

const ZIP_CRC32_TABLE = buildZipCrc32Table();

function collapseHtmlBreakRuns(value, maxBreaks = 2) {
  const limit = Math.max(1, Math.floor(Number(maxBreaks) || 1));
  const breakRunPattern = new RegExp(`(?:[ \\t]*<br\\s*\\/?>[ \\t]*){${limit + 1},}`, "gi");
  return String(value || "").replace(breakRunPattern, "<br>".repeat(limit));
}

function normalizeRedundantHtmlBreaks(value) {
  return collapseHtmlBreakRuns(value)
    .replace(/(?:[ \t]*<br\s*\/?>[ \t]*)+\n/gi, "\n")
    .replace(/\n(?:[ \t]*<br\s*\/?>[ \t]*)+/gi, "\n");
}

function normalizeRedundantHtmlBreaksOutsideFences(value) {
  const lines = String(value || "").split("\n");
  const output = [];
  let buffer = [];
  let inFence = false;

  const flushBuffer = () => {
    if (!buffer.length) {
      return;
    }

    output.push(normalizeRedundantHtmlBreaks(buffer.join("\n")));
    buffer = [];
  };

  lines.forEach((line) => {
    if (/^\s*```/.test(line)) {
      if (inFence) {
        output.push(line);
        inFence = false;
        return;
      }

      flushBuffer();
      output.push(line);
      inFence = true;
      return;
    }

    if (inFence) {
      output.push(line);
      return;
    }

    buffer.push(line);
  });

  flushBuffer();
  return output.join("\n");
}

function loadLocalEnvFile(filePath) {
  if (!fs.existsSync(filePath)) {
    return;
  }

  const content = fs.readFileSync(filePath, "utf8");

  content.split(/\r?\n/).forEach((line) => {
    const trimmed = line.trim();

    if (!trimmed || trimmed.startsWith("#")) {
      return;
    }

    const separatorIndex = trimmed.indexOf("=");

    if (separatorIndex <= 0) {
      return;
    }

    const key = trimmed.slice(0, separatorIndex).trim();
    let value = trimmed.slice(separatorIndex + 1).trim();

    if (!key || Object.prototype.hasOwnProperty.call(process.env, key)) {
      return;
    }

    if (
      (value.startsWith("\"") && value.endsWith("\""))
      || (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }

    process.env[key] = value;
  });
}

function buildChatCompletionsUrl(baseUrl) {
  const normalized = String(baseUrl || "").trim().replace(/\/+$/, "");
  return `${normalized || "https://api.openai.com/v1"}/chat/completions`;
}

function parseEnvBoolean(value) {
  if (typeof value !== "string") {
    return false;
  }

  const normalized = value.trim().toLowerCase();
  return normalized === "1" || normalized === "true" || normalized === "yes" || normalized === "on";
}

function shouldAttachPromptCacheOptions() {
  return LLM_ENABLE_PROMPT_CACHE && (
    /^https:\/\/api\.openai\.com(?:\/|$)/i.test(LLM_BASE_URL)
    || /^https:\/\/api\.openai\.com(?:\/|$)/i.test(LLM_CHAT_COMPLETIONS_URL)
  );
}

function buildPromptCacheOptions() {
  if (!shouldAttachPromptCacheOptions()) {
    return {};
  }

  const options = {};

  if (LLM_PROMPT_CACHE_KEY) {
    options.prompt_cache_key = LLM_PROMPT_CACHE_KEY;
  }

  if (LLM_PROMPT_CACHE_RETENTION) {
    options.prompt_cache_retention = LLM_PROMPT_CACHE_RETENTION;
  }

  return options;
}

function quoteMysqlIdentifier(value) {
  return `\`${String(value || "").replace(/`/g, "``")}\``;
}

function parseJsonObject(value) {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value;
  }

  if (typeof value === "string" && value.trim()) {
    try {
      const parsed = JSON.parse(value);
      return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
    } catch (_error) {
      return {};
    }
  }

  return {};
}

function normalizeLayoutHistorySnapshot(snapshot = {}) {
  return parseJsonObject(snapshot);
}

function normalizeLayoutHistoryEntryPayload(entry = {}) {
  const markdown = String(entry.markdown || "").replace(/\r\n?/g, "\n").trim();

  if (!markdown) {
    return null;
  }

  const source = entry.source === "manual" ? "manual" : "auto";
  const snapshot = normalizeLayoutHistorySnapshot(entry.snapshot);
  const savedAtValue = Number(entry.savedAt);
  const savedAtDate = Number.isFinite(savedAtValue) ? new Date(savedAtValue) : new Date();
  const savedAt = Number.isNaN(savedAtDate.getTime()) ? new Date() : savedAtDate;
  const idCandidate = String(entry.id || "").trim();

  return {
    id: idCandidate || `layout-history-${savedAt.getTime()}-${crypto.randomBytes(4).toString("hex")}`,
    name: String(entry.name || "").trim().slice(0, 120),
    title: String(entry.title || "").trim().slice(0, 120),
    summary: String(entry.summary || "").trim().slice(0, 500),
    markdown,
    savedAt,
    source,
    snapshot,
  };
}

function normalizeElementStylePresetPayload(preset = {}) {
  const groupId = String(preset.groupId || preset.group || "").trim().slice(0, 64);
  const name = String(preset.name || "").trim().slice(0, 120);

  if (!groupId || !name) {
    return null;
  }

  const idCandidate = String(preset.id || "").trim().slice(0, 128);
  const styles = preset.styles && typeof preset.styles === "object" && !Array.isArray(preset.styles)
    ? preset.styles
    : {};
  const now = new Date();

  return {
    id: idCandidate || `element-style-preset-${groupId}-${crypto.randomBytes(6).toString("hex")}`,
    groupId,
    name,
    styles,
    updatedAt: now,
  };
}

function readJsonFile(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

function normalizeModeRegistryEntry(rawEntry, filePath) {
  if (!rawEntry || typeof rawEntry !== "object" || Array.isArray(rawEntry)) {
    throw new Error(`Invalid mode registry entry at ${filePath}.`);
  }

  const id = sanitizeModeId(rawEntry.id);

  if (!id) {
    throw new Error(`Invalid mode id at ${filePath}.`);
  }

  const title = normalizeTextField(rawEntry.title, 80, id);
  const name = normalizeTextField(rawEntry.name, 40, title.replace(/模式$/, "") || id);
  const sort = Number.isFinite(Number(rawEntry.sort)) ? Number(rawEntry.sort) : 1000;

  return {
    id,
    name,
    title,
    summary: normalizeTextField(rawEntry.summary, 240),
    highlights: normalizeStringList(rawEntry.highlights),
    sort,
    enabled: rawEntry.enabled !== false,
    renderMode: sanitizeRenderMode(rawEntry.renderMode || id),
    templateFile: sanitizeTemplateFileName(rawEntry.templateFile, id),
    templateVersion: normalizeTextField(rawEntry.templateVersion, 80, "1"),
    updatedAt: normalizeTextField(rawEntry.updatedAt, 40, "2026-05-04T00:00:00.000Z"),
    placeholders: normalizePlaceholders(rawEntry.placeholders),
  };
}

function listModeRegistryEntries() {
  if (!fs.existsSync(MODE_REGISTRY_DIR)) {
    return [];
  }

  return fs.readdirSync(MODE_REGISTRY_DIR, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.toLowerCase().endsWith(".json"))
    .map((entry) => normalizeModeRegistryEntry(
      readJsonFile(path.join(MODE_REGISTRY_DIR, entry.name)),
      path.join(MODE_REGISTRY_DIR, entry.name),
    ))
    .sort((left, right) => left.sort - right.sort || left.id.localeCompare(right.id));
}

function listEnabledModes() {
  return listModeRegistryEntries().filter((mode) => mode.enabled);
}

function findModeRegistryEntry(modeId, options = {}) {
  const id = sanitizeModeId(modeId);
  const modes = options.includeDisabled ? listModeRegistryEntries() : listEnabledModes();
  return modes.find((mode) => mode.id === id) || null;
}

function publicModeSummary(mode, request) {
  return {
    id: mode.id,
    name: mode.name,
    title: mode.title,
    summary: mode.summary,
    highlights: mode.highlights,
    sort: mode.sort,
    enabled: mode.enabled,
    renderMode: mode.renderMode,
    templateVersion: mode.templateVersion,
    updatedAt: mode.updatedAt,
    templateUrl: `/api/v1/modes/${encodeURIComponent(mode.id)}/markdown-template`,
    ...(request ? {
      templateAbsoluteUrl: new URL(
        `/api/v1/modes/${encodeURIComponent(mode.id)}/markdown-template`,
        getRequestOrigin(request),
      ).toString(),
    } : {}),
  };
}

function readModeTemplate(mode) {
  const templatePath = path.join(MODE_TEMPLATE_DIR, mode.templateFile);
  const resolvedTemplateDir = path.resolve(MODE_TEMPLATE_DIR) + path.sep;
  const resolvedTemplatePath = path.resolve(templatePath);

  if (!resolvedTemplatePath.startsWith(resolvedTemplateDir)) {
    throw new Error(`Invalid template path for mode ${mode.id}.`);
  }

  if (!fs.existsSync(resolvedTemplatePath)) {
    throw new Error(`Missing markdown template for mode ${mode.id}.`);
  }

  return stripMarkdownExampleFences(fs.readFileSync(resolvedTemplatePath, "utf8"));
}

function readModeSyntaxTemplate() {
  if (!fs.existsSync(MODE_SYNTAX_TEMPLATE_PATH)) {
    throw new Error("Missing markdown syntax template.");
  }

  return stripMarkdownExampleFences(fs.readFileSync(MODE_SYNTAX_TEMPLATE_PATH, "utf8"));
}

function stripMarkdownExampleFences(value) {
  return String(value || "")
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .filter((line) => !/^\s*(?:`{3,}|~{3,})\s*[a-z0-9_-]*\s*$/i.test(line))
    .join("\n")
    .trimEnd();
}

function buildModeTemplatePayload(mode) {
  const syntax = readModeSyntaxTemplate();
  const modeTemplate = readModeTemplate(mode);

  return {
    modeId: mode.id,
    modeName: mode.name,
    modeTitle: mode.title,
    renderMode: mode.renderMode,
    templateVersion: mode.templateVersion,
    syntaxVersion: MODE_SYNTAX_VERSION,
    updatedAt: mode.updatedAt,
    syntax,
    modeTemplate,
    template: `${syntax}\n\n${mode.title}生成模板\n\n${modeTemplate}`,
    placeholders: mode.placeholders,
  };
}

function parseMarkdownDocumentPayload(rawBody, contentType) {
  const normalizedType = String(contentType || "").toLowerCase();

  if (!normalizedType || normalizedType.includes("application/json")) {
    const payload = JSON.parse(rawBody || "{}");
    return {
      markdown: normalizeMarkdownInput(payload.markdown),
      modeId: sanitizeModeId(payload.modeId || payload.mode),
      title: normalizeTextField(payload.title, 120),
      source: normalizeTextField(payload.source, 80, "api"),
      metadata: payload.metadata && typeof payload.metadata === "object" && !Array.isArray(payload.metadata)
        ? payload.metadata
        : {},
    };
  }

  if (
    normalizedType.includes("text/markdown")
    || normalizedType.includes("text/plain")
  ) {
    return {
      markdown: normalizeMarkdownInput(rawBody),
      modeId: "",
      title: "",
      source: "api",
      metadata: {},
    };
  }

  throw new Error("Unsupported markdown document content type.");
}

function getMarkdownDocumentTitle(markdown, fallback = "未命名文档") {
  const firstHeading = String(markdown || "")
    .split("\n")
    .map((line) => line.match(/^\s{0,3}#{1,6}\s+(.+?)\s*#*\s*$/)?.[1])
    .find(Boolean);

  return normalizeTextField(firstHeading, 120, fallback);
}

async function handleV1ModesRequest(request, response, requestUrl) {
  if (request.method !== "GET") {
    sendApiError(response, 405, "Method not allowed.");
    return;
  }

  const pathname = requestUrl.pathname;

  if (pathname === "/api/v1/modes") {
    sendApiSuccess(response, listEnabledModes().map((mode) => publicModeSummary(mode, request)));
    return;
  }

  const templateMatch = pathname.match(/^\/api\/v1\/modes\/([^/]+)\/markdown-template$/);

  if (templateMatch) {
    const mode = findModeRegistryEntry(decodeURIComponent(templateMatch[1]));

    if (!mode) {
      sendApiError(response, 404, "Mode not found.");
      return;
    }

    sendApiSuccess(response, buildModeTemplatePayload(mode));
    return;
  }

  sendApiError(response, 404, "Not found.");
}

async function handleV1MarkdownTemplatesRequest(request, response) {
  if (request.method !== "GET") {
    sendApiError(response, 405, "Method not allowed.");
    return;
  }

  sendApiSuccess(response, listEnabledModes().map(buildModeTemplatePayload));
}

async function handleV1MarkdownDocumentsRequest(request, response) {
  if (request.method !== "POST") {
    sendApiError(response, 405, "Method not allowed.");
    return;
  }

  const rawBody = await collectRequestBody(request);

  if (Buffer.byteLength(rawBody || "", "utf8") > MAX_MARKDOWN_DOCUMENT_BYTES) {
    sendApiError(response, 413, `Markdown 文档过大，请控制在 ${MAX_MARKDOWN_DOCUMENT_BYTES} bytes 以内。`);
    return;
  }

  let payload = null;

  try {
    payload = parseMarkdownDocumentPayload(rawBody, request.headers["content-type"]);
  } catch (error) {
    sendApiError(response, 400, error.message || "Invalid markdown document payload.");
    return;
  }

  if (!payload.markdown.trim()) {
    sendApiError(response, 400, "缺少 markdown 内容。");
    return;
  }

  const requestedMode = payload.modeId ? findModeRegistryEntry(payload.modeId) : null;
  const fallbackMode = findModeRegistryEntry(DEFAULT_MARKDOWN_MODE_ID) || listEnabledModes()[0] || null;
  const mode = requestedMode || fallbackMode;

  if (!mode) {
    sendApiError(response, 500, "No enabled modes are configured.");
    return;
  }

  const createdAt = new Date().toISOString();
  const title = payload.title || getMarkdownDocumentTitle(payload.markdown);

  sendApiSuccess(response, {
    id: buildMarkdownDocumentId(),
    title,
    modeId: mode.id,
    modeName: mode.name,
    markdown: payload.markdown,
    stats: getMarkdownStats(payload.markdown),
    source: payload.source,
    metadata: payload.metadata,
    createdAt,
  }, 201);
}

function mapLayoutHistoryRow(row = {}) {
  return {
    id: String(row.id || ""),
    name: String(row.name || ""),
    title: String(row.title || ""),
    summary: String(row.summary || ""),
    markdown: String(row.markdown || ""),
    savedAt: row.saved_at instanceof Date
      ? row.saved_at.getTime()
      : Number.isFinite(Number(row.saved_at))
        ? Number(row.saved_at)
        : Date.now(),
    source: row.source === "manual" ? "manual" : "auto",
    snapshot: normalizeLayoutHistorySnapshot(row.snapshot_json),
  };
}

function mapElementStylePresetRow(row = {}) {
  return {
    id: String(row.id || ""),
    groupId: String(row.group_id || ""),
    name: String(row.name || ""),
    styles: parseJsonObject(row.styles_json),
    updatedAt: row.updated_at instanceof Date
      ? row.updated_at.getTime()
      : Number.isFinite(Number(row.updated_at))
        ? Number(row.updated_at)
        : Date.now(),
  };
}

async function withMysqlConnection(config, callback) {
  const connection = await mysql.createConnection({
    host: config.host,
    port: config.port,
    user: config.user,
    password: config.password,
    database: config.database,
    charset: config.charset,
    connectTimeout: config.connectTimeoutMs,
    timezone: "local",
  });

  try {
    return await callback(connection);
  } finally {
    await connection.end();
  }
}

function getMysqlRuntimeConfig(includeDatabase = true) {
  if (!MYSQL_USER) {
    throw new Error("Missing MYSQL_USER. Please configure MySQL credentials in .env.local.");
  }

  return {
    host: MYSQL_HOST,
    port: MYSQL_PORT,
    user: MYSQL_USER,
    password: MYSQL_PASSWORD,
    database: includeDatabase ? MYSQL_DATABASE : undefined,
    charset: MYSQL_CHARSET,
    connectTimeoutMs: MYSQL_CONNECT_TIMEOUT_MS,
  };
}

function ensureMysqlReady() {
  if (!mysqlReadyPromise) {
    mysqlReadyPromise = (async () => {
      await withMysqlConnection(getMysqlRuntimeConfig(false), async (connection) => {
        await connection.query(`
          CREATE DATABASE IF NOT EXISTS ${quoteMysqlIdentifier(MYSQL_DATABASE)}
          CHARACTER SET ${MYSQL_CHARSET}
          COLLATE ${MYSQL_CHARSET}_unicode_ci
        `);
      });

      await withMysqlConnection(getMysqlRuntimeConfig(true), async (connection) => {
        await connection.query(`
          CREATE TABLE IF NOT EXISTS ${quoteMysqlIdentifier(LAYOUT_HISTORY_TABLE)} (
            id VARCHAR(64) NOT NULL,
            name VARCHAR(120) NOT NULL DEFAULT '',
            title VARCHAR(120) NOT NULL DEFAULT '',
            summary VARCHAR(500) NOT NULL DEFAULT '',
            markdown LONGTEXT NOT NULL,
            saved_at DATETIME(3) NOT NULL,
            source ENUM('auto','manual') NOT NULL DEFAULT 'auto',
            snapshot_json JSON NOT NULL,
            created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            PRIMARY KEY (id),
            KEY idx_layout_history_saved_at (saved_at DESC)
          ) ENGINE=InnoDB DEFAULT CHARSET=${MYSQL_CHARSET} COLLATE=${MYSQL_CHARSET}_unicode_ci
        `);

        await connection.query(`
          CREATE TABLE IF NOT EXISTS ${quoteMysqlIdentifier(ELEMENT_STYLE_PRESETS_TABLE)} (
            id VARCHAR(128) NOT NULL,
            group_id VARCHAR(64) NOT NULL,
            name VARCHAR(120) NOT NULL DEFAULT '',
            styles_json JSON NOT NULL,
            created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            PRIMARY KEY (id),
            UNIQUE KEY uq_element_style_preset_group_name (group_id, name),
            KEY idx_element_style_preset_group_updated (group_id, updated_at DESC)
          ) ENGINE=InnoDB DEFAULT CHARSET=${MYSQL_CHARSET} COLLATE=${MYSQL_CHARSET}_unicode_ci
        `);
      });
    })().catch((error) => {
      mysqlReadyPromise = null;
      throw error;
    });
  }

  return mysqlReadyPromise;
}

async function listLayoutHistoryEntries() {
  await ensureMysqlReady();

  return withMysqlConnection(getMysqlRuntimeConfig(true), async (connection) => {
    const [rows] = await connection.query(`
      SELECT id, name, title, summary, markdown, saved_at, source, snapshot_json
      FROM ${quoteMysqlIdentifier(LAYOUT_HISTORY_TABLE)}
      ORDER BY saved_at DESC, updated_at DESC
      LIMIT ${LAYOUT_HISTORY_MAX_ENTRIES}
    `);
    return rows.map(mapLayoutHistoryRow);
  });
}

async function upsertLayoutHistoryEntry(entry) {
  const normalized = normalizeLayoutHistoryEntryPayload(entry);

  if (!normalized) {
    throw new Error("Missing layout history markdown.");
  }

  await ensureMysqlReady();

  return withMysqlConnection(getMysqlRuntimeConfig(true), async (connection) => {
    const [existingRows] = await connection.query(`
      SELECT id
      FROM ${quoteMysqlIdentifier(LAYOUT_HISTORY_TABLE)}
      WHERE markdown = ?
        AND source = ?
        AND JSON_UNQUOTE(JSON_EXTRACT(snapshot_json, '$.mode')) = ?
        AND JSON_UNQUOTE(JSON_EXTRACT(snapshot_json, '$.layoutPreset')) = ?
        AND JSON_UNQUOTE(JSON_EXTRACT(snapshot_json, '$.theme')) = ?
        AND JSON_UNQUOTE(JSON_EXTRACT(snapshot_json, '$.questionAnswerLayout')) = ?
      ORDER BY saved_at DESC, updated_at DESC
      LIMIT 1
    `, [
      normalized.markdown,
      normalized.source,
      String(normalized.snapshot.mode || ""),
      String(normalized.snapshot.layoutPreset || ""),
      String(normalized.snapshot.theme || ""),
      String(normalized.snapshot.questionAnswerLayout || ""),
    ]);

    if (existingRows.length) {
      normalized.id = String(existingRows[0].id || normalized.id);
    }

    await connection.query(`
      INSERT INTO ${quoteMysqlIdentifier(LAYOUT_HISTORY_TABLE)}
        (id, name, title, summary, markdown, saved_at, source, snapshot_json)
      VALUES (?, ?, ?, ?, ?, ?, ?, CAST(? AS JSON))
      ON DUPLICATE KEY UPDATE
        name = VALUES(name),
        title = VALUES(title),
        summary = VALUES(summary),
        markdown = VALUES(markdown),
        saved_at = VALUES(saved_at),
        source = VALUES(source),
        snapshot_json = VALUES(snapshot_json)
    `, [
      normalized.id,
      normalized.name,
      normalized.title,
      normalized.summary,
      normalized.markdown,
      normalized.savedAt,
      normalized.source,
      JSON.stringify(normalized.snapshot),
    ]);

    await connection.query(`
      DELETE FROM ${quoteMysqlIdentifier(LAYOUT_HISTORY_TABLE)}
      WHERE id NOT IN (
        SELECT id FROM (
          SELECT id
          FROM ${quoteMysqlIdentifier(LAYOUT_HISTORY_TABLE)}
          ORDER BY saved_at DESC, updated_at DESC
          LIMIT ${LAYOUT_HISTORY_MAX_ENTRIES}
        ) AS latest_entries
      )
    `);

    const [rows] = await connection.query(`
      SELECT id, name, title, summary, markdown, saved_at, source, snapshot_json
      FROM ${quoteMysqlIdentifier(LAYOUT_HISTORY_TABLE)}
      WHERE id = ?
      LIMIT 1
    `, [normalized.id]);

    return rows.length ? mapLayoutHistoryRow(rows[0]) : mapLayoutHistoryRow(normalized);
  });
}

async function deleteLayoutHistoryEntry(entryId) {
  const normalizedId = String(entryId || "").trim();

  if (!normalizedId) {
    throw new Error("Missing layout history id.");
  }

  await ensureMysqlReady();

  return withMysqlConnection(getMysqlRuntimeConfig(true), async (connection) => {
    await connection.query(`
      DELETE FROM ${quoteMysqlIdentifier(LAYOUT_HISTORY_TABLE)}
      WHERE id = ?
    `, [normalizedId]);
  });
}

async function clearLayoutHistoryEntries() {
  await ensureMysqlReady();

  return withMysqlConnection(getMysqlRuntimeConfig(true), async (connection) => {
    await connection.query(`TRUNCATE TABLE ${quoteMysqlIdentifier(LAYOUT_HISTORY_TABLE)}`);
  });
}

async function listElementStylePresets() {
  await ensureMysqlReady();

  return withMysqlConnection(getMysqlRuntimeConfig(true), async (connection) => {
    const [rows] = await connection.query(`
      SELECT id, group_id, name, styles_json, updated_at
      FROM ${quoteMysqlIdentifier(ELEMENT_STYLE_PRESETS_TABLE)}
      ORDER BY group_id ASC, updated_at DESC
      LIMIT ${ELEMENT_STYLE_PRESET_MAX_ENTRIES}
    `);
    return rows.map(mapElementStylePresetRow);
  });
}

async function upsertElementStylePreset(preset) {
  const normalized = normalizeElementStylePresetPayload(preset);

  if (!normalized) {
    throw new Error("Missing element style preset group or name.");
  }

  await ensureMysqlReady();

  return withMysqlConnection(getMysqlRuntimeConfig(true), async (connection) => {
    await connection.query(`
      INSERT INTO ${quoteMysqlIdentifier(ELEMENT_STYLE_PRESETS_TABLE)}
        (id, group_id, name, styles_json)
      VALUES (?, ?, ?, CAST(? AS JSON))
      ON DUPLICATE KEY UPDATE
        id = VALUES(id),
        name = VALUES(name),
        styles_json = VALUES(styles_json)
    `, [
      normalized.id,
      normalized.groupId,
      normalized.name,
      JSON.stringify(normalized.styles),
    ]);

    await connection.query(`
      DELETE FROM ${quoteMysqlIdentifier(ELEMENT_STYLE_PRESETS_TABLE)}
      WHERE id NOT IN (
        SELECT id FROM (
          SELECT id
          FROM ${quoteMysqlIdentifier(ELEMENT_STYLE_PRESETS_TABLE)}
          ORDER BY updated_at DESC
          LIMIT ${ELEMENT_STYLE_PRESET_MAX_ENTRIES}
        ) AS latest_presets
      )
    `);

    const [rows] = await connection.query(`
      SELECT id, group_id, name, styles_json, updated_at
      FROM ${quoteMysqlIdentifier(ELEMENT_STYLE_PRESETS_TABLE)}
      WHERE id = ?
      LIMIT 1
    `, [normalized.id]);

    return rows.length ? mapElementStylePresetRow(rows[0]) : {
      id: normalized.id,
      groupId: normalized.groupId,
      name: normalized.name,
      styles: normalized.styles,
      updatedAt: normalized.updatedAt.getTime(),
    };
  });
}

async function deleteElementStylePreset(presetId) {
  const normalizedId = String(presetId || "").trim();

  if (!normalizedId) {
    throw new Error("Missing element style preset id.");
  }

  await ensureMysqlReady();

  return withMysqlConnection(getMysqlRuntimeConfig(true), async (connection) => {
    await connection.query(`
      DELETE FROM ${quoteMysqlIdentifier(ELEMENT_STYLE_PRESETS_TABLE)}
      WHERE id = ?
    `, [normalizedId]);
  });
}

async function clearElementStylePresets() {
  await ensureMysqlReady();

  return withMysqlConnection(getMysqlRuntimeConfig(true), async (connection) => {
    await connection.query(`TRUNCATE TABLE ${quoteMysqlIdentifier(ELEMENT_STYLE_PRESETS_TABLE)}`);
  });
}

async function handleLayoutHistoryRequest(request, response, requestUrl) {
  if (request.method === "GET") {
    sendJson(response, 200, {
      entries: await listLayoutHistoryEntries(),
    });
    return;
  }

  if (request.method === "POST") {
    const rawBody = await collectRequestBody(request);
    const payload = JSON.parse(rawBody || "{}");
    const entry = await upsertLayoutHistoryEntry(payload.entry || payload);

    sendJson(response, 200, {
      entry,
    });
    return;
  }

  if (request.method === "DELETE") {
    const entryId = String(requestUrl.searchParams.get("id") || "").trim();

    if (entryId) {
      await deleteLayoutHistoryEntry(entryId);
      sendJson(response, 200, {
        ok: true,
      });
      return;
    }

    await clearLayoutHistoryEntries();
    sendJson(response, 200, {
      ok: true,
    });
    return;
  }

  sendJson(response, 405, {
    error: "Method not allowed.",
  });
}

async function handleElementStylePresetsRequest(request, response, requestUrl) {
  if (request.method === "GET") {
    sendJson(response, 200, {
      presets: await listElementStylePresets(),
    });
    return;
  }

  if (request.method === "POST") {
    const rawBody = await collectRequestBody(request);
    const payload = JSON.parse(rawBody || "{}");
    const preset = await upsertElementStylePreset(payload.preset || payload);

    sendJson(response, 200, {
      preset,
    });
    return;
  }

  if (request.method === "DELETE") {
    const presetId = String(requestUrl.searchParams.get("id") || "").trim();

    if (presetId) {
      await deleteElementStylePreset(presetId);
      sendJson(response, 200, {
        ok: true,
      });
      return;
    }

    await clearElementStylePresets();
    sendJson(response, 200, {
      ok: true,
    });
    return;
  }

  sendJson(response, 405, {
    error: "Method not allowed.",
  });
}

function getPublicErrorMessage(error) {
  if (!error) {
    return "Unexpected server error.";
  }

  if (typeof error.message === "string" && error.message.trim()) {
    if (
      error.message.includes("MYSQL_")
      || error.message.includes("MySQL")
      || error.message.includes("layout history")
      || error.message.includes("element style preset")
    ) {
      return error.message;
    }
  }

  if (error && (error.code === "ER_ACCESS_DENIED_ERROR" || error.code === "ER_BAD_DB_ERROR")) {
    return "MySQL connection failed. Please check MYSQL_HOST, MYSQL_PORT, MYSQL_USER, MYSQL_PASSWORD, and MYSQL_DATABASE in .env.local.";
  }

  return error.message || "Unexpected server error.";
}

function loadAccessConfig() {
  if (!fs.existsSync(ACCESS_CONFIG_PATH)) {
    throw new Error(`Missing access password config at ${ACCESS_CONFIG_PATH}`);
  }

  const payload = JSON.parse(fs.readFileSync(ACCESS_CONFIG_PATH, "utf8"));

  if (
    !payload
    || typeof payload.salt !== "string"
    || !payload.salt
    || typeof payload.hash !== "string"
    || !payload.hash
  ) {
    throw new Error(`Invalid access password config at ${ACCESS_CONFIG_PATH}`);
  }

  return payload;
}

function findBrowserExecutable() {
  for (const candidate of EDGE_CANDIDATES) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }

  throw new Error("No local Edge/Chrome executable was found.");
}

function setCorsHeaders(response) {
  response.setHeader("Access-Control-Allow-Origin", "*");
  response.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  response.setHeader("Access-Control-Allow-Headers", "Content-Type");
}

function sendHtml(response, statusCode, html) {
  const body = Buffer.from(String(html || ""), "utf8");
  setCorsHeaders(response);
  response.writeHead(statusCode, {
    "Content-Type": "text/html; charset=utf-8",
    "Content-Length": body.length,
    "Cache-Control": "no-store",
  });
  response.end(body);
}

function sendJson(response, statusCode, payload) {
  const body = Buffer.from(JSON.stringify(payload), "utf8");
  setCorsHeaders(response);
  response.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": body.length,
    "Cache-Control": "no-store",
  });
  response.end(body);
}

function sendApiSuccess(response, data, statusCode = 200) {
  sendJson(response, statusCode, {
    success: true,
    data,
  });
}

function sendApiError(response, statusCode, message, details) {
  sendJson(response, statusCode, {
    success: false,
    error: {
      message,
      ...(details ? { details } : {}),
    },
  });
}

function redirect(response, location, statusCode = 302, headers = {}) {
  setCorsHeaders(response);
  response.writeHead(statusCode, {
    Location: location,
    "Cache-Control": "no-store",
    ...headers,
  });
  response.end();
}

function escapeHtml(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function normalizeTextField(value, maxLength = 200, fallback = "") {
  const normalized = String(value == null ? "" : value).replace(/\s+/g, " ").trim();
  return normalized ? normalized.slice(0, maxLength) : fallback;
}

function normalizeMarkdownInput(value) {
  return String(value == null ? "" : value).replace(/\r\n?/g, "\n").trimEnd();
}

function sanitizeModeId(value) {
  const id = String(value || "").trim().toLowerCase();
  return MODE_ID_PATTERN.test(id) ? id : "";
}

function sanitizeRenderMode(value) {
  const id = sanitizeModeId(value);
  return RENDER_MODE_IDS.has(id) ? id : "article";
}

function sanitizeTemplateFileName(value, fallbackId) {
  const normalized = String(value || "").trim().replace(/\\/g, "/");

  if (
    !normalized
    || normalized.includes("/")
    || normalized.startsWith(".")
    || path.extname(normalized).toLowerCase() !== ".txt"
  ) {
    return `${fallbackId}.txt`;
  }

  return normalized;
}

function normalizeStringList(value, fallback = []) {
  const source = Array.isArray(value) ? value : fallback;
  return source
    .map((item) => normalizeTextField(item, 80))
    .filter(Boolean)
    .slice(0, 8);
}

function normalizePlaceholders(value) {
  if (!Array.isArray(value)) {
    return [
      {
        key: "sourceContent",
        label: "原始资料",
        required: true,
      },
    ];
  }

  return value
    .map((item) => {
      if (!item || typeof item !== "object" || Array.isArray(item)) {
        return null;
      }

      const key = String(item.key || "").trim();

      if (!/^[a-zA-Z][a-zA-Z0-9_]{0,63}$/.test(key)) {
        return null;
      }

      return {
        key,
        label: normalizeTextField(item.label, 80, key),
        required: item.required !== false,
      };
    })
    .filter(Boolean)
    .slice(0, 12);
}

function getRequestOrigin(request) {
  const protocol = request.socket && request.socket.encrypted ? "https" : "http";
  return `${protocol}://${request.headers.host || `${HOST}:${PORT}`}`;
}

function buildMarkdownDocumentId() {
  const timestamp = new Date().toISOString().replace(/[-:.TZ]/g, "").slice(0, 14);
  return `doc_${timestamp}_${crypto.randomBytes(4).toString("hex")}`;
}

function getMarkdownStats(markdown) {
  const text = String(markdown || "");
  return {
    characters: text.trim().length,
    lines: text ? text.split("\n").length : 0,
  };
}

function getRequestUrl(request) {
  return new URL(request.url || "/", `http://${request.headers.host || `${HOST}:${PORT}`}`);
}

function parseCookies(request) {
  const cookieHeader = request.headers.cookie || "";
  const cookies = {};

  cookieHeader.split(";").forEach((entry) => {
    const separatorIndex = entry.indexOf("=");

    if (separatorIndex === -1) {
      return;
    }

    const name = entry.slice(0, separatorIndex).trim();
    const value = entry.slice(separatorIndex + 1).trim();

    if (!name) {
      return;
    }

    cookies[name] = decodeURIComponent(value);
  });

  return cookies;
}

function normalizeNextPath(value) {
  const candidate = String(value || "/").trim();

  if (!candidate.startsWith("/") || candidate.startsWith("//")) {
    return "/";
  }

  return candidate;
}

function isSecureRequest(request) {
  const forwardedProto = String(request.headers["x-forwarded-proto"] || "")
    .split(",")[0]
    .trim()
    .toLowerCase();

  return forwardedProto === "https" || Boolean(request.socket && request.socket.encrypted);
}

function buildAuthCookie(token, request) {
  const attributes = [
    `${AUTH_COOKIE_NAME}=${encodeURIComponent(token)}`,
    "Path=/",
    `Max-Age=${AUTH_SESSION_MAX_AGE_SECONDS}`,
    "HttpOnly",
    "SameSite=Lax",
  ];

  if (isSecureRequest(request)) {
    attributes.push("Secure");
  }

  return attributes.join("; ");
}

function buildLogoutCookie(request) {
  const attributes = [
    `${AUTH_COOKIE_NAME}=`,
    "Path=/",
    "Max-Age=0",
    "HttpOnly",
    "SameSite=Lax",
  ];

  if (isSecureRequest(request)) {
    attributes.push("Secure");
  }

  return attributes.join("; ");
}

function signValue(value) {
  return crypto
    .createHmac("sha256", AUTH_SESSION_SECRET)
    .update(String(value))
    .digest("base64url");
}

function createSessionToken() {
  const expiresAt = String(Date.now() + (AUTH_SESSION_MAX_AGE_SECONDS * 1000));
  return `${expiresAt}.${signValue(expiresAt)}`;
}

function verifySessionToken(token) {
  if (!token || typeof token !== "string") {
    return false;
  }

  const separatorIndex = token.indexOf(".");

  if (separatorIndex === -1) {
    return false;
  }

  const expiresAt = token.slice(0, separatorIndex);
  const signature = token.slice(separatorIndex + 1);
  const expectedSignature = signValue(expiresAt);

  if (!/^\d+$/.test(expiresAt) || !signature) {
    return false;
  }

  const receivedBuffer = Buffer.from(signature, "utf8");
  const expectedBuffer = Buffer.from(expectedSignature, "utf8");

  if (receivedBuffer.length !== expectedBuffer.length) {
    return false;
  }

  if (!crypto.timingSafeEqual(receivedBuffer, expectedBuffer)) {
    return false;
  }

  return Number(expiresAt) > Date.now();
}

function isAuthenticated(request) {
  const cookies = parseCookies(request);
  return verifySessionToken(cookies[AUTH_COOKIE_NAME]);
}

function verifyPassword(password) {
  const candidateHash = crypto.scryptSync(String(password || ""), ACCESS_CONFIG.salt, 64).toString("hex");
  const candidateBuffer = Buffer.from(candidateHash, "hex");
  const expectedBuffer = Buffer.from(ACCESS_CONFIG.hash, "hex");

  if (candidateBuffer.length !== expectedBuffer.length) {
    return false;
  }

  return crypto.timingSafeEqual(candidateBuffer, expectedBuffer);
}

function renderLoginPage(nextPath = "/", errorMessage = "") {
  const next = escapeHtml(normalizeNextPath(nextPath));
  const errorHtml = errorMessage
    ? `<p class="login-error">${escapeHtml(errorMessage)}</p>`
    : "";

  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <title>Protected Access</title>
  <style>
    :root {
      color-scheme: light;
      --bg-a: #f8f1e7;
      --bg-b: #e8ddd0;
      --panel: rgba(255, 252, 247, 0.94);
      --ink: #231b15;
      --muted: #6f6356;
      --border: rgba(62, 45, 31, 0.12);
      --accent: #9e5f2d;
      --accent-deep: #7f4317;
      --danger: #b24432;
      --shadow: 0 24px 64px rgba(56, 39, 24, 0.14);
    }

    * { box-sizing: border-box; }

    body {
      margin: 0;
      min-height: 100vh;
      display: grid;
      place-items: center;
      padding: 24px;
      font-family: "Segoe UI", "Microsoft YaHei", sans-serif;
      color: var(--ink);
      background:
        radial-gradient(circle at top left, rgba(255, 255, 255, 0.72), transparent 36%),
        linear-gradient(145deg, var(--bg-a), var(--bg-b));
    }

    .login-card {
      width: min(420px, 100%);
      padding: 32px;
      border-radius: 24px;
      border: 1px solid var(--border);
      background: var(--panel);
      box-shadow: var(--shadow);
      backdrop-filter: blur(14px);
    }

    .eyebrow {
      margin: 0 0 10px;
      font-size: 12px;
      letter-spacing: 0.18em;
      text-transform: uppercase;
      color: var(--muted);
    }

    h1 {
      margin: 0 0 12px;
      font-size: 28px;
      line-height: 1.15;
    }

    p {
      margin: 0;
      color: var(--muted);
      line-height: 1.6;
    }

    form {
      margin-top: 22px;
      display: grid;
      gap: 14px;
    }

    label {
      display: grid;
      gap: 8px;
      font-size: 14px;
      color: var(--ink);
    }

    input[type="password"] {
      width: 100%;
      padding: 14px 16px;
      border-radius: 14px;
      border: 1px solid rgba(77, 58, 42, 0.18);
      background: rgba(255, 255, 255, 0.84);
      font-size: 16px;
      outline: none;
    }

    input[type="password"]:focus {
      border-color: rgba(158, 95, 45, 0.5);
      box-shadow: 0 0 0 4px rgba(158, 95, 45, 0.12);
    }

    button {
      border: 0;
      border-radius: 14px;
      padding: 14px 16px;
      font-size: 15px;
      font-weight: 700;
      color: #fff;
      background: linear-gradient(135deg, var(--accent), var(--accent-deep));
      cursor: pointer;
    }

    .login-error {
      margin-top: 18px;
      padding: 12px 14px;
      border-radius: 14px;
      color: var(--danger);
      background: rgba(178, 68, 50, 0.08);
      border: 1px solid rgba(178, 68, 50, 0.16);
    }
  </style>
</head>
<body>
  <main class="login-card">
    <p class="eyebrow">Layout For XHS</p>
    <h1>Enter Access Password</h1>
    <p>This page is now protected. Enter the password to open the editor.</p>
    ${errorHtml}
    <form method="post" action="${LOGIN_PATH}">
      <input type="hidden" name="next" value="${next}">
      <label>
        <span>Password</span>
        <input type="password" name="password" autocomplete="current-password" autofocus required>
      </label>
      <button type="submit">Unlock</button>
    </form>
  </main>
</body>
</html>`;
}

function shouldBypassAuth(pathname) {
  return pathname === "/health"
    || pathname === LOGIN_PATH
    || pathname === LOGOUT_PATH
    || String(pathname || "").startsWith("/vendor/katex/");
}

function isAllowedPublicPath(relativePath) {
  const normalized = String(relativePath || "").replace(/\\/g, "/");
  const segments = normalized.split("/").filter(Boolean);

  if (!segments.length) {
    return true;
  }

  if (segments.some((segment) => segment.startsWith("."))) {
    return false;
  }

  if (segments.some((segment) => BLOCKED_PATH_SEGMENTS.has(segment.toLowerCase()))) {
    return false;
  }

  const fileName = path.basename(normalized).toLowerCase();

  if (BLOCKED_FILE_NAMES.has(fileName)) {
    return false;
  }

  return true;
}

function sanitizeLocalPath(urlPath) {
  const decodedPath = decodeURIComponent((urlPath || "/").split("?")[0]);
  const relativePath = decodedPath === "/" ? "index.html" : decodedPath.replace(/^\/+/, "");
  const normalized = path.normalize(relativePath);

  if (normalized.startsWith("..") || path.isAbsolute(normalized) || !isAllowedPublicPath(normalized)) {
    return null;
  }

  const absolutePath = path.join(ROOT, normalized);
  const resolvedRoot = path.resolve(ROOT) + path.sep;
  const resolvedPath = path.resolve(absolutePath);

  if (!resolvedPath.startsWith(resolvedRoot) && resolvedPath !== path.resolve(ROOT)) {
    return null;
  }

  return resolvedPath;
}

async function getPdfBrowser() {
  if (!pdfBrowserPromise) {
    const executablePath = findBrowserExecutable();

    pdfBrowserPromise = chromium.launch({
      executablePath,
      headless: true,
      args: [
        "--disable-background-networking",
        "--disable-dev-shm-usage",
        "--disable-extensions",
        "--disable-sync",
        "--no-first-run",
      ],
    }).then((browser) => {
      browser.on("disconnected", () => {
        pdfBrowserPromise = null;
      });
      return browser;
    }).catch((error) => {
      pdfBrowserPromise = null;
      throw error;
    });
  }

  return pdfBrowserPromise;
}

async function closePdfBrowser() {
  const browserPromise = pdfBrowserPromise;
  pdfBrowserPromise = null;

  if (!browserPromise) {
    return;
  }

  try {
    const browser = await browserPromise;
    await browser.close();
  } catch (_error) {
    // Ignore shutdown cleanup failures.
  }
}

async function fulfillExportAsset(route) {
  const request = route.request();

  if (request.method() !== "GET") {
    await route.continue();
    return;
  }

  let requestUrl = null;

  try {
    requestUrl = new URL(request.url());
  } catch (_error) {
    await route.abort();
    return;
  }

  const filePath = sanitizeLocalPath(requestUrl.pathname);

  if (!filePath || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    if (request.resourceType() === "image") {
      await route.continue();
      return;
    }

    await route.abort();
    return;
  }

  const extension = path.extname(filePath).toLowerCase();
  const mimeType = MIME_TYPES[extension] || "application/octet-stream";
  const fileBuffer = await fs.promises.readFile(filePath);

  await route.fulfill({
    status: 200,
    headers: {
      "Content-Type": mimeType,
      "Cache-Control": "public, max-age=31536000",
    },
    body: fileBuffer,
  });
}

function waitForNetworkAssets(page, timeoutMs = PDF_ASSET_READY_TIMEOUT_MS) {
  return page.evaluate(async (assetTimeoutMs) => {
    const timeoutPromise = new Promise((resolve) => {
      window.setTimeout(resolve, Math.max(1000, Number(assetTimeoutMs) || 1000));
    });
    const imagePromises = Array.from(document.images || []).map((image) => {
      if (image.complete) {
        return Promise.resolve();
      }

      return new Promise((resolve) => {
        const done = () => {
          image.removeEventListener("load", done);
          image.removeEventListener("error", done);
          resolve();
        };

        image.addEventListener("load", done, { once: true });
        image.addEventListener("error", done, { once: true });
      });
    });

    const fontPromise = document.fonts && document.fonts.ready
      ? document.fonts.ready.catch(() => undefined)
      : Promise.resolve();

    await Promise.race([
      Promise.all([fontPromise, ...imagePromises]),
      timeoutPromise,
    ]);
  }, timeoutMs);
}

async function withExportPage(html, options, callback) {
  const browser = await getPdfBrowser();
  const context = await browser.newContext({
    viewport: {
      width: 1440,
      height: 900,
    },
    deviceScaleFactor: Math.max(1, Number(options && options.deviceScaleFactor) || 1),
  });

  try {
    const timeoutMs = Math.max(1000, Number(options && options.timeoutMs) || PDF_EXPORT_TIMEOUT_MS);

    context.setDefaultTimeout(timeoutMs);
    context.setDefaultNavigationTimeout(timeoutMs);
    await context.route("**/*", fulfillExportAsset);

    const page = await context.newPage();

    await page.setContent(String(html || ""), {
      waitUntil: "domcontentloaded",
      timeout: timeoutMs,
    });
    await waitForNetworkAssets(page);
    return await callback(page, timeoutMs);
  } finally {
    await context.close();
  }
}

async function renderPdfBufferFromPage(page, timeoutMs, scale = PDF_EXPORT_SCALE) {
  const hasInfiniteCanvas = await page.evaluate(() => {
    const root = document.querySelector("[data-canvas-mode='infinite']");

    if (!root) {
      return false;
    }

    if (!document.getElementById("infiniteCanvasPdfStyle")) {
      const style = document.createElement("style");
      style.id = "infiniteCanvasPdfStyle";
      style.textContent = `
        @media print {
          [data-canvas-mode='infinite'],
          [data-canvas-mode='infinite'] .page-sheet,
          [data-canvas-mode='infinite'] .page-sheet-frame,
          [data-canvas-mode='infinite'] .page-sheet-body,
          [data-canvas-mode='infinite'] .page-sheet-article {
            height: auto !important;
            max-height: none !important;
            overflow: visible !important;
            break-after: auto !important;
            page-break-after: auto !important;
            break-inside: auto !important;
            page-break-inside: auto !important;
          }
        }
      `;
      document.head.appendChild(style);
    }

    return true;
  });

  await page.emulateMedia({
    media: "print",
  });

  if (hasInfiniteCanvas) {
    const infiniteCanvasSize = await page.evaluate(() => {
      const root = document.querySelector("[data-canvas-mode='infinite']");
      const sheet = root?.querySelector?.(".page-sheet") || null;

      if (!root || !sheet) {
        return null;
      }

      const rect = sheet.getBoundingClientRect();
      const width = Math.max(1, Math.ceil(sheet.scrollWidth || sheet.offsetWidth || rect.width || 1));
      const height = Math.max(1, Math.ceil(Math.max(
        sheet.scrollHeight || 0,
        sheet.offsetHeight || 0,
        rect.height || 0,
        root.scrollHeight || 0,
        root.offsetHeight || 0,
        document.body?.scrollHeight || 0,
        document.documentElement?.scrollHeight || 0,
      ) + 96));

      return {
        width,
        height,
      };
    });

    if (!infiniteCanvasSize) {
      throw new Error("Missing infinite canvas export size.");
    }

    await page.evaluate((size) => {
      let style = document.getElementById("infiniteCanvasPdfPageStyle");

      if (!style) {
        style = document.createElement("style");
        style.id = "infiniteCanvasPdfPageStyle";
        document.head.appendChild(style);
      }

      style.textContent = `
        @page {
          size: ${Math.max(1, Number(size.width) || 1)}px ${Math.max(1, Number(size.height) || 1)}px;
          margin: 0;
        }

        @media print {
          html,
          body,
          [data-canvas-mode='infinite'] {
            width: ${Math.max(1, Number(size.width) || 1)}px !important;
            min-width: ${Math.max(1, Number(size.width) || 1)}px !important;
            max-width: ${Math.max(1, Number(size.width) || 1)}px !important;
            min-height: ${Math.max(1, Number(size.height) || 1)}px !important;
          }
        }
      `;
    }, infiniteCanvasSize);

    return page.pdf({
      printBackground: true,
      displayHeaderFooter: false,
      preferCSSPageSize: true,
      scale: 1,
      margin: {
        top: "0",
        right: "0",
        bottom: "0",
        left: "0",
      },
      timeout: timeoutMs,
    });
  }

  return page.pdf({
    printBackground: true,
    displayHeaderFooter: false,
    preferCSSPageSize: true,
    scale,
    margin: {
      top: "0",
      right: "0",
      bottom: "0",
      left: "0",
    },
    timeout: timeoutMs,
  });
}

function shouldFallbackToRasterizedPdfExport(html) {
  return /class\s*=\s*["'][^"']*\bquestion-column-spread\b[^"']*["']/i.test(String(html || ""));
}

function shouldUseSinglePageRasterizedPdfExport(html) {
  return /data-canvas-mode\s*=\s*["']infinite["']/i.test(String(html || ""));
}

function getExportDocumentTitle(html) {
  const match = String(html || "").match(/<title>([\s\S]*?)<\/title>/i);
  return match ? normalizeTextField(match[1], 200, "Export PDF") : "Export PDF";
}

function buildRasterizedPdfHtml(pages, documentTitle = "Export PDF") {
  const firstPage = pages[0];

  if (!firstPage) {
    throw new Error("Missing raster export pages.");
  }

  const pageWidth = Math.max(1, Number(firstPage.width) || 1);
  const pageHeight = Math.max(1, Number(firstPage.height) || 1);
  const imagesHtml = pages.map((page, index) => {
    const imageBuffer = Buffer.isBuffer(page.imageBuffer) ? page.imageBuffer : Buffer.from(page.imageBuffer || []);
    const imageMimeType = String(page.imageMimeType || "image/png");
    return `<img class="pdf-raster-page" src="data:${imageMimeType};base64,${imageBuffer.toString("base64")}" alt="${escapeHtml(`Page ${index + 1}`)}">`;
  }).join("");

  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <title>${escapeHtml(documentTitle)}</title>
  <style>
    @page {
      size: ${pageWidth}px ${pageHeight}px;
      margin: 0;
    }

    html,
    body {
      margin: 0;
      padding: 0;
      width: ${pageWidth}px;
      background: #ffffff;
    }

    .pdf-raster-export {
      width: ${pageWidth}px;
      margin: 0;
      padding: 0;
    }

    .pdf-raster-page {
      display: block;
      width: ${pageWidth}px;
      height: ${pageHeight}px;
      margin: 0;
      break-after: page;
      page-break-after: always;
    }

    .pdf-raster-page:last-child {
      break-after: auto;
      page-break-after: auto;
    }
  </style>
</head>
<body>
  <main class="pdf-raster-export">${imagesHtml}</main>
</body>
</html>`;
}

async function exportRasterizedPdfFromHtml(html, options = {}) {
  const pages = await withExportPage(html, {
    timeoutMs: PNG_EXPORT_TIMEOUT_MS,
    deviceScaleFactor: PNG_EXPORT_DEVICE_SCALE_FACTOR,
  }, async (page) => captureExportPages(page, {
    imageType: options.imageType === "png" ? "png" : "jpeg",
    quality: options.imageType === "png" ? undefined : RASTERIZED_PDF_JPEG_QUALITY,
  }));
  const rasterizedHtml = buildRasterizedPdfHtml(pages, getExportDocumentTitle(html));

  return withExportPage(rasterizedHtml, {
    timeoutMs: PDF_EXPORT_TIMEOUT_MS,
    deviceScaleFactor: 1,
  }, async (page, timeoutMs) => renderPdfBufferFromPage(page, timeoutMs, 1));
}

async function exportDirectPdfFromHtml(html) {
  return withExportPage(html, {
    timeoutMs: PDF_EXPORT_TIMEOUT_MS,
    deviceScaleFactor: 1,
  }, async (page, timeoutMs) => renderPdfBufferFromPage(page, timeoutMs));
}

async function exportPdfFromHtml(html) {
  if (shouldUseSinglePageRasterizedPdfExport(html)) {
    await closePdfBrowser();
    return exportRasterizedPdfFromHtml(html, {
      imageType: "png",
    });
  }

  try {
    return await exportDirectPdfFromHtml(html);
  } catch (error) {
    if (!shouldFallbackToRasterizedPdfExport(html)) {
      throw error;
    }

    await closePdfBrowser();
    return exportRasterizedPdfFromHtml(html);
  }
}

function getZipCrc32(bytes) {
  let crc = 0xffffffff;

  for (let index = 0; index < bytes.length; index += 1) {
    crc = ZIP_CRC32_TABLE[(crc ^ bytes[index]) & 0xff] ^ (crc >>> 8);
  }

  return (crc ^ 0xffffffff) >>> 0;
}

function writeZipUint16(target, offset, value) {
  target[offset] = value & 0xff;
  target[offset + 1] = (value >>> 8) & 0xff;
}

function writeZipUint32(target, offset, value) {
  target[offset] = value & 0xff;
  target[offset + 1] = (value >>> 8) & 0xff;
  target[offset + 2] = (value >>> 16) & 0xff;
  target[offset + 3] = (value >>> 24) & 0xff;
}

function getZipDateTime(date = new Date()) {
  const year = Math.max(1980, Math.min(2107, Number(date.getFullYear()) || 1980));
  const month = Math.max(1, Math.min(12, (Number(date.getMonth()) || 0) + 1));
  const day = Math.max(1, Math.min(31, Number(date.getDate()) || 1));
  const hours = Math.max(0, Math.min(23, Number(date.getHours()) || 0));
  const minutes = Math.max(0, Math.min(59, Number(date.getMinutes()) || 0));
  const seconds = Math.max(0, Math.min(29, Math.floor((Number(date.getSeconds()) || 0) / 2)));

  return {
    date: ((year - 1980) << 9) | (month << 5) | day,
    time: (hours << 11) | (minutes << 5) | seconds,
  };
}

function buildZipBuffer(entries) {
  const encoder = new TextEncoder();
  const zipDateTime = getZipDateTime();
  const chunks = [];
  const centralDirectory = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBytes = encoder.encode(String(entry.name || "file"));
    const dataBytes = Buffer.isBuffer(entry.data) ? entry.data : Buffer.from(entry.data || []);
    const crc32 = getZipCrc32(dataBytes);
    const localHeader = Buffer.alloc(30 + nameBytes.length);
    const localOffset = offset;

    writeZipUint32(localHeader, 0, 0x04034b50);
    writeZipUint16(localHeader, 4, 20);
    writeZipUint16(localHeader, 6, 0x0800);
    writeZipUint16(localHeader, 8, 0);
    writeZipUint16(localHeader, 10, zipDateTime.time);
    writeZipUint16(localHeader, 12, zipDateTime.date);
    writeZipUint32(localHeader, 14, crc32);
    writeZipUint32(localHeader, 18, dataBytes.length);
    writeZipUint32(localHeader, 22, dataBytes.length);
    writeZipUint16(localHeader, 26, nameBytes.length);
    writeZipUint16(localHeader, 28, 0);
    Buffer.from(nameBytes).copy(localHeader, 30);

    chunks.push(localHeader, dataBytes);
    offset += localHeader.length + dataBytes.length;

    const centralHeader = Buffer.alloc(46 + nameBytes.length);

    writeZipUint32(centralHeader, 0, 0x02014b50);
    writeZipUint16(centralHeader, 4, 20);
    writeZipUint16(centralHeader, 6, 20);
    writeZipUint16(centralHeader, 8, 0x0800);
    writeZipUint16(centralHeader, 10, 0);
    writeZipUint16(centralHeader, 12, zipDateTime.time);
    writeZipUint16(centralHeader, 14, zipDateTime.date);
    writeZipUint32(centralHeader, 16, crc32);
    writeZipUint32(centralHeader, 20, dataBytes.length);
    writeZipUint32(centralHeader, 24, dataBytes.length);
    writeZipUint16(centralHeader, 28, nameBytes.length);
    writeZipUint16(centralHeader, 30, 0);
    writeZipUint16(centralHeader, 32, 0);
    writeZipUint16(centralHeader, 34, 0);
    writeZipUint16(centralHeader, 36, 0);
    writeZipUint32(centralHeader, 38, 0);
    writeZipUint32(centralHeader, 42, localOffset);
    Buffer.from(nameBytes).copy(centralHeader, 46);
    centralDirectory.push(centralHeader);
  }

  const centralDirectoryOffset = offset;
  const centralDirectorySize = centralDirectory.reduce((sum, chunk) => sum + chunk.length, 0);

  centralDirectory.forEach((chunk) => {
    chunks.push(chunk);
    offset += chunk.length;
  });

  const endRecord = Buffer.alloc(22);

  writeZipUint32(endRecord, 0, 0x06054b50);
  writeZipUint16(endRecord, 4, 0);
  writeZipUint16(endRecord, 6, 0);
  writeZipUint16(endRecord, 8, entries.length);
  writeZipUint16(endRecord, 10, entries.length);
  writeZipUint32(endRecord, 12, centralDirectorySize);
  writeZipUint32(endRecord, 16, centralDirectoryOffset);
  writeZipUint16(endRecord, 20, 0);
  chunks.push(endRecord);

  return Buffer.concat(chunks);
}

async function captureExportPages(page, options = {}) {
  await page.emulateMedia({
    media: "screen",
  });

  const imageType = options.imageType === "jpeg" ? "jpeg" : "png";
  const quality = imageType === "jpeg"
    ? Math.max(40, Math.min(100, Number(options.quality) || RASTERIZED_PDF_JPEG_QUALITY))
    : null;

  const pageInfos = await page.evaluate(() => {
    return Array.from(document.querySelectorAll(".page-sheet")).map((element, index) => {
      const rect = element.getBoundingClientRect();
      return {
        index,
        width: Math.max(1, Math.round(rect.width)),
        height: Math.max(1, Math.round(rect.height)),
      };
    });
  });

  if (!pageInfos.length) {
    throw new Error("Missing paginated export pages.");
  }

  const results = [];

  for (const info of pageInfos) {
    const handle = await page.locator(".page-sheet").nth(info.index).elementHandle();

    if (!handle) {
      throw new Error(`Missing export page at index ${info.index}.`);
    }

    const imageBuffer = await handle.screenshot({
      type: imageType,
      quality: quality == null ? undefined : quality,
      omitBackground: false,
    });
    await handle.dispose();
    results.push({
      ...info,
      imageBuffer,
      imageMimeType: imageType === "jpeg" ? "image/jpeg" : "image/png",
    });
  }

  return results;
}

async function exportPngZipFromHtml(html, fileBaseName) {
  return withExportPage(html, {
    timeoutMs: PNG_EXPORT_TIMEOUT_MS,
    deviceScaleFactor: PNG_EXPORT_DEVICE_SCALE_FACTOR,
  }, async (page) => {
    const pages = await captureExportPages(page);
    const digitWidth = String(pages.length).length < 2 ? 2 : String(pages.length).length;
    const entries = [];

    for (const info of pages) {
      entries.push({
        name: `${fileBaseName}-${String(info.index + 1).padStart(digitWidth, "0")}.png`,
        data: info.imageBuffer,
      });
    }

    return {
      buffer: buildZipBuffer(entries),
      count: entries.length,
    };
  });
}

function collectRequestBody(request) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let totalLength = 0;

    request.on("data", (chunk) => {
      totalLength += chunk.length;

      if (totalLength > MAX_REQUEST_BODY_BYTES) {
        reject(new Error("Request body is too large."));
        request.destroy();
        return;
      }

      chunks.push(chunk);
    });

    request.on("end", () => {
      resolve(Buffer.concat(chunks).toString("utf8"));
    });

    request.on("error", reject);
  });
}

function parseLoginPayload(rawBody, contentType) {
  const normalizedType = String(contentType || "").toLowerCase();

  if (normalizedType.includes("application/json")) {
    const payload = JSON.parse(rawBody || "{}");
    return {
      password: String(payload.password || ""),
      next: normalizeNextPath(payload.next),
    };
  }

  const params = new URLSearchParams(rawBody || "");
  return {
    password: String(params.get("password") || ""),
    next: normalizeNextPath(params.get("next")),
  };
}

async function handleLogin(request, response) {
  const rawBody = await collectRequestBody(request);
  const payload = parseLoginPayload(rawBody, request.headers["content-type"]);

  if (!verifyPassword(payload.password)) {
    sendHtml(response, 401, renderLoginPage(payload.next, "Password is incorrect."));
    return;
  }

  redirect(response, payload.next || "/", 303, {
    "Set-Cookie": buildAuthCookie(createSessionToken(), request),
  });
}

function handleLogout(request, response) {
  redirect(response, LOGIN_PATH, 303, {
    "Set-Cookie": buildLogoutCookie(request),
  });
}

function normalizeGeneratedMarkdown(value) {
  return normalizeRedundantHtmlBreaksOutsideFences(String(value || "")
    .replace(/\r\n?/g, "\n")
    .replace(/^```(?:markdown|md)?\s*\n/i, "")
    .replace(/\n```\s*$/i, ""))
    .trim();
}

function buildAttachmentContentDisposition(fileName, fallbackBaseName = "export") {
  const normalized = String(fileName || "").replace(/[\r\n]/g, "").trim() || fallbackBaseName;
  const extension = path.extname(normalized);
  const baseName = extension ? normalized.slice(0, -extension.length) : normalized;
  const asciiBaseName = baseName
    .normalize("NFKD")
    .replace(/[^\x20-\x7e]/g, "")
    .replace(/["\\]/g, "-")
    .trim();
  const asciiExtension = extension.replace(/[^\x20-\x7e]/g, "");
  const asciiFileName = `${asciiBaseName || fallbackBaseName}${asciiExtension}`.replace(/["\\]/g, "-");
  const encodedFileName = encodeURIComponent(normalized).replace(/['()*]/g, (character) => (
    `%${character.charCodeAt(0).toString(16).toUpperCase()}`
  ));

  return `attachment; filename="${asciiFileName}"; filename*=UTF-8''${encodedFileName}`;
}

function getChatCompletionText(payload) {
  const choice = payload && Array.isArray(payload.choices) ? payload.choices[0] : null;
  const messageContent = choice && choice.message ? choice.message.content : "";

  if (Array.isArray(messageContent)) {
    return messageContent
      .map((part) => {
        if (typeof part === "string") {
          return part;
        }

        return part && typeof part.text === "string" ? part.text : "";
      })
      .join("");
  }

  return String(messageContent || "");
}

function renderPromptTemplate(template, values = {}) {
  return String(template || "").replace(/\{\{\s*([a-zA-Z][a-zA-Z0-9_]*)\s*\}\}/g, (match, key) => (
    Object.prototype.hasOwnProperty.call(values, key) ? String(values[key] == null ? "" : values[key]) : match
  ));
}

function buildModeStudyNotesMessages({ mode, subject, topic, sourceText }) {
  const subjectLabel = subject || "未指定学科";
  const topicLabel = topic || mode.title || "未命名主题";
  const syntax = readModeSyntaxTemplate();
  const modeTemplate = readModeTemplate(mode);
  const renderedTemplate = renderPromptTemplate(modeTemplate, {
    sourceContent: sourceText,
    subject: subjectLabel,
    topic: topicLabel,
  });

  return [
    {
      role: "system",
      content: [
        "你是一个严谨的 Markdown 整理助手，擅长把原始资料改写成结构清楚、适合小红书学习笔记的内容。",
        "只输出 Markdown 正文，不要输出解释、寒暄、脚注或来源说明。",
        "不得编造原文没有的信息，不得改变原文结论。",
      ].join("\n"),
    },
    {
      role: "user",
      content: [
        `考试/学科：${subjectLabel}`,
        `章节/主题：${topicLabel}`,
        `目标模式：${mode.title}`,
        "",
        "请严格按下面的项目语法和模式模板整理内容。",
        "",
        "【项目 Markdown 语法】",
        syntax,
        "",
        "【模式模板】",
        renderedTemplate,
      ].join("\n"),
    },
  ];
}

function buildStudyNotesMessages({ subject, topic, sourceText, mode }) {
  if (mode) {
    return buildModeStudyNotesMessages({
      mode,
      subject,
      topic,
      sourceText,
    });
  }

  const subjectLabel = subject || "CPA经济法";
  const topicLabel = topic || "第一章";

  return [
    {
      role: "system",
      content: [
        "你是一名${subjectLabel}考试辅导老师，擅长将教材、各个主流机构的培训、真题等结合考试大纲整理成高密度、可背诵、适合制作知识卡片的结构化学习笔记。",
        "只输出 Markdown 正文，不要输出解释、寒暄、脚注或来源说明。",
      ].join("\n"),
    },
    {
      role: "user",
      content: [
        `考试/学科：${subjectLabel}`,
        `章节/主题：${topicLabel}`,
        "",
        "请生成一份结构化考试学习笔记，严格遵循以下要求。",
        "",
        "一、输出结构（按此顺序）",
        `1. # ${topicLabel} 章节标题`,
        "2. 考情概述：使用表格，包含三列：考试分值、考查形式、复习权重",
        "3. 核心考点：至少3个，必须完整覆盖本章重点内容",
        "4. 本章知识导图",
        "5. 备考建议",
        "",
        "二、考情概述",
        "必须使用下列表格格式：",
        "",
        "| 考试分值 | 考查形式 | 复习权重 |",
        "|---|---|---|",
        "| 待补充 | 待补充 | 待补充 |",
        "",
        "三、核心考点",
        "每个考点标题必须使用二级标题，格式为：",
        "## 考点X：考点名称 ⭐⭐",
        "",
        "星级标准：",
        "- ⭐⭐⭐：高频核心，必背",
        "- ⭐⭐：中频重要，常考",
        "- ⭐：低频了解，偶尔出现",
        "",
        "每个考点内部必须严格按以下顺序输出；标签名称不可改：",
        "",
        "核心：用{{red:文字}}标记最核心结论。",
        "",
        "概念：",
        ":::brush-mist",
        "用简洁语言解释概念。关键概念可用{{blue:文字}}标记。",
        ":::",
        "",
        "核心要素：",
        "- 要素1",
        "- 要素2",
        "- 要素3",
        "",
        "对比/分类：",
        "如教材中存在可比较、可分类、易混淆的内容，必须用表格呈现；如无可比内容，则省略本部分。",
        "表格列数控制在3～5列，表头简洁，单元格内容短小。",
        "",
        "经典真题/母题+解析：",
        "可根据教材内容设计典型母题，题目和解析必须紧扣教材，不得引入教材外知识。若该考点不适合出题，可省略本部分。",
        "",
        "易错提醒：",
        "必须使用{{brush-underline:文字}}标记易错点，语言要短、准、适合考前提醒。",
        "",
        "记忆口诀/收束：",
        "{{gold:用高度压缩的话收住该考点，适合直接背诵。}}",
        "",
        "四、格式规范",
        "1. 标题层级只能使用：# 一级标题、## 二级标题、### 三级标题；禁止四级及以下标题。",
        "2. 颜色标记仅允许使用：{{blue:文字}}、{{red:文字}}、{{green:文字}}、{{gold:文字}}、{{brush-underline:文字}}。",
        "3. 特殊区块仅允许使用：:::brush-mist、:::brush-tag、:::mindmap、:::brush-tip。",
        "4. 概念说明整段必须用:::brush-mist包裹。",
        "5. 重要收束内容整段可用:::brush-tag包裹。",
        "6. 表格仅用于对比、分类、条件关系；列数3～5列，表头简洁，单元格内容短小。",
        "7. 每段只讲一个意思，避免长段落、重复解释、无关例子。",
        "8. 禁止出现HTML标签、脚注、解释性开场白或结尾说明。",
        "",
        "五、本章知识导图",
        "必须使用以下格式，且:::mindmap内部只能使用无序列表，不得出现表格、编号、颜色标记或解释性段落：",
        "",
        "本章知识导图：",
        ":::mindmap",
        "- 一级知识点",
        "  - 二级知识点",
        "  - 二级知识点",
        "- 一级知识点",
        "  - 二级知识点",
        ":::",
        "",
        "六、备考建议",
        "必须使用以下格式：",
        "",
        "备考建议：",
        ":::brush-tip",
        "用简洁语言说明本章复习优先级、背诵重点、易错点和做题策略。",
        ":::",
        "",
        "七、生成前自检",
        "- 是否只依据教材内容",
        "- 是否至少包含3个核心考点",
        "- 每个考点是否包含固定标签且顺序正确",
        "- 星级是否符合重要程度",
        "- 概念说明是否使用:::brush-mist",
        "- 易错提醒是否使用{{brush-underline:文字}}",
        "- 记忆结论是否整段使用{{gold:文字}}",
        "- 本章知识导图是否只包含无序列表",
        "- 是否没有HTML标签、脚注和多余说明",
        "",
        "【教材原文】",
        "<<<",
        sourceText,
        ">>>",
      ].join("\n"),
    },
  ];
}

async function callStudyNotesModel({ subject, topic, sourceText, mode }) {
  if (!LLM_API_KEY) {
    throw new Error("缺少 LLM_API_KEY 或 OPENAI_API_KEY。请在 .env.local 或启动命令里配置后重启服务。");
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), LLM_TIMEOUT_MS);
  const promptCacheOptions = buildPromptCacheOptions();

  try {
    const response = await fetch(LLM_CHAT_COMPLETIONS_URL, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${LLM_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: LLM_MODEL,
        messages: buildStudyNotesMessages({ subject, topic, sourceText, mode }),
        temperature: 0.25,
        max_tokens: LLM_MAX_TOKENS,
        ...promptCacheOptions,
      }),
      signal: controller.signal,
    });

    const responseText = await response.text();
    let payload = {};

    try {
      payload = responseText ? JSON.parse(responseText) : {};
    } catch (_error) {
      payload = {};
    }

    if (!response.ok) {
      const message = payload && payload.error && payload.error.message
        ? payload.error.message
        : `LLM request failed with status ${response.status}.`;
      throw new Error(message);
    }

    return normalizeGeneratedMarkdown(getChatCompletionText(payload));
  } catch (error) {
    if (error && error.name === "AbortError") {
      throw new Error("大模型请求超时。请缩短原始资料，或调大 LLM_TIMEOUT_MS。");
    }

    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

async function handleGenerateStudyNotes(request, response) {
  const rawBody = await collectRequestBody(request);
  const payload = JSON.parse(rawBody || "{}");
  const subject = String(payload.subject || "").trim().slice(0, 80);
  const topic = String(payload.topic || "").trim().slice(0, 120);
  const sourceText = String(payload.sourceText || "").trim();
  const requestedMode = findModeRegistryEntry(payload.modeId || payload.mode);
  const fallbackMode = findModeRegistryEntry(DEFAULT_MARKDOWN_MODE_ID) || listEnabledModes()[0] || null;
  const mode = requestedMode || fallbackMode;

  if (!sourceText) {
    sendJson(response, 400, {
      error: "缺少原始资料。",
    });
    return;
  }

  if (sourceText.length > MAX_STUDY_NOTES_SOURCE_CHARS) {
    sendJson(response, 400, {
      error: `原始资料过长，请控制在 ${MAX_STUDY_NOTES_SOURCE_CHARS} 字以内。`,
    });
    return;
  }

  if (!mode) {
    sendJson(response, 500, {
      error: "No enabled modes are configured.",
    });
    return;
  }

  const markdown = await callStudyNotesModel({
    sourceText,
    subject,
    topic,
    mode,
  });

  if (!markdown) {
    sendJson(response, 502, {
      error: "大模型返回了空内容。",
    });
    return;
  }

  sendJson(response, 200, {
    markdown,
    modeId: mode.id,
    modeName: mode.name,
  });
}

async function handleExportPdf(request, response) {
  const rawBody = await collectRequestBody(request);
  const payload = JSON.parse(rawBody || "{}");
  const fileName = String(payload.fileName || "export.pdf").replace(/[\\/:*?\"<>|]/g, "-");
  const html = String(payload.html || "");

  if (!html.trim()) {
    sendJson(response, 400, {
      error: "Missing export HTML.",
    });
    return;
  }

  const pdfBuffer = await exportPdfFromHtml(html);

  setCorsHeaders(response);
  response.writeHead(200, {
    "Content-Type": "application/pdf",
    "Content-Disposition": buildAttachmentContentDisposition(fileName, "export"),
    "Content-Length": pdfBuffer.length,
    "Cache-Control": "no-store",
  });
  response.end(pdfBuffer);
}

async function handleExportPngZip(request, response) {
  const rawBody = await collectRequestBody(request);
  const payload = JSON.parse(rawBody || "{}");
  const requestedFileName = String(payload.fileName || "export.zip").replace(/[\\/:*?\"<>|]/g, "-");
  const html = String(payload.html || "");

  if (!html.trim()) {
    sendJson(response, 400, {
      error: "Missing export HTML.",
    });
    return;
  }

  const zipFileName = requestedFileName.toLowerCase().endsWith(".zip") ? requestedFileName : `${requestedFileName}.zip`;
  const fileBaseName = zipFileName.replace(/\.zip$/i, "") || "export";
  const result = await exportPngZipFromHtml(html, fileBaseName);

  setCorsHeaders(response);
  response.writeHead(200, {
    "Content-Type": "application/zip",
    "Content-Disposition": buildAttachmentContentDisposition(zipFileName, "export"),
    "Content-Length": result.buffer.length,
    "Cache-Control": "no-store",
    "X-Export-Page-Count": String(result.count),
  });
  response.end(result.buffer);
}

function handleStaticFile(requestUrl, response) {
  const filePath = sanitizeLocalPath(requestUrl.pathname);

  if (!filePath || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    sendJson(response, 404, {
      error: "Not found.",
    });
    return;
  }

  const extension = path.extname(filePath).toLowerCase();
  const mimeType = MIME_TYPES[extension] || "application/octet-stream";
  const fileBuffer = fs.readFileSync(filePath);
  const cacheHeaders = buildStaticCacheHeaders(requestUrl, extension);

  setCorsHeaders(response);
  response.writeHead(200, {
    "Content-Type": mimeType,
    "Content-Length": fileBuffer.length,
    ...cacheHeaders,
  });
  response.end(fileBuffer);
}

function buildStaticCacheHeaders(requestUrl, extension) {
  if (extension === ".html") {
    return {
      "Cache-Control": "no-cache, max-age=0, must-revalidate",
      "Pragma": "no-cache",
      "Expires": "0",
    };
  }

  if (requestUrl.searchParams.has("v") || LONG_LIVED_STATIC_EXTENSIONS.has(extension)) {
    return {
      "Cache-Control": "public, max-age=31536000, immutable",
      "Surrogate-Control": "public, max-age=31536000, immutable",
    };
  }

  if (extension === ".css" || extension === ".js" || extension === ".mjs") {
    return {
      "Cache-Control": "public, max-age=300, must-revalidate",
    };
  }

  return {
    "Cache-Control": "no-cache, max-age=0, must-revalidate",
    "Pragma": "no-cache",
    "Expires": "0",
  };
}

function handleAuthenticationGate(request, response, requestUrl) {
  // Access password is temporarily disabled. Remove this return and uncomment the
  // original gate below when password protection should be restored.
  return false;

  /*
  if (shouldBypassAuth(requestUrl.pathname)) {
    return false;
  }

  if (isAuthenticated(request)) {
    return false;
  }

  if (requestUrl.pathname.startsWith("/api/")) {
    sendJson(response, 401, {
      error: "Authentication required.",
      loginUrl: LOGIN_PATH,
    });
    return true;
  }

  const next = normalizeNextPath(`${requestUrl.pathname}${requestUrl.search || ""}`);
  redirect(response, `${LOGIN_PATH}?next=${encodeURIComponent(next)}`);
  return true;
  */
}

const server = http.createServer(async (request, response) => {
  try {
    if (!request.url) {
      sendJson(response, 400, {
        error: "Invalid request.",
      });
      return;
    }

    const requestUrl = getRequestUrl(request);

    if (request.method === "OPTIONS") {
      setCorsHeaders(response);
      response.writeHead(204);
      response.end();
      return;
    }

    if (requestUrl.pathname === "/health") {
      sendJson(response, 200, {
        ok: true,
      });
      return;
    }

    /*
    Access password is temporarily disabled for the frontend page.
    Uncomment these login/logout routes together with the auth config and gate to restore.

    if (request.method === "GET" && requestUrl.pathname === LOGIN_PATH) {
      if (isAuthenticated(request)) {
        redirect(response, normalizeNextPath(requestUrl.searchParams.get("next")));
        return;
      }

      sendHtml(response, 200, renderLoginPage(requestUrl.searchParams.get("next")));
      return;
    }

    if (request.method === "POST" && requestUrl.pathname === LOGIN_PATH) {
      await handleLogin(request, response);
      return;
    }

    if (request.method === "GET" && requestUrl.pathname === LOGOUT_PATH) {
      handleLogout(request, response);
      return;
    }
    */

    if (handleAuthenticationGate(request, response, requestUrl)) {
      return;
    }

    if (requestUrl.pathname === "/api/v1/markdown-documents") {
      await handleV1MarkdownDocumentsRequest(request, response);
      return;
    }

    if (requestUrl.pathname === "/api/v1/markdown-templates") {
      await handleV1MarkdownTemplatesRequest(request, response);
      return;
    }

    if (
      requestUrl.pathname === "/api/v1/modes"
      || requestUrl.pathname.startsWith("/api/v1/modes/")
    ) {
      await handleV1ModesRequest(request, response, requestUrl);
      return;
    }

    if (request.method === "POST" && requestUrl.pathname === "/api/export-pdf") {
      await handleExportPdf(request, response);
      return;
    }

    if (request.method === "POST" && requestUrl.pathname === "/api/export-png-zip") {
      await handleExportPngZip(request, response);
      return;
    }

    if (request.method === "POST" && requestUrl.pathname === "/api/generate-study-notes") {
      await handleGenerateStudyNotes(request, response);
      return;
    }

    if (requestUrl.pathname === "/api/layout-history") {
      await handleLayoutHistoryRequest(request, response, requestUrl);
      return;
    }

    if (requestUrl.pathname === "/api/element-style-presets") {
      await handleElementStylePresetsRequest(request, response, requestUrl);
      return;
    }

    if (request.method === "GET") {
      handleStaticFile(requestUrl, response);
      return;
    }

    sendJson(response, 405, {
      error: "Method not allowed.",
    });
  } catch (error) {
    sendJson(response, 500, {
      error: getPublicErrorMessage(error),
    });
  }
});

server.requestTimeout = Math.max(server.requestTimeout || 0, PDF_EXPORT_TIMEOUT_MS + 60000);
server.headersTimeout = Math.max(server.headersTimeout || 0, PDF_EXPORT_TIMEOUT_MS + 65000);

["SIGINT", "SIGTERM"].forEach((signal) => {
  process.once(signal, async () => {
    await closePdfBrowser();
    process.exit(0);
  });
});

server.listen(PORT, HOST, () => {
  console.log(`Layout For XHS server running at http://${HOST}:${PORT}`);
});
