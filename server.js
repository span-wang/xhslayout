const crypto = require("crypto");
const fs = require("fs");
const http = require("http");
const mysql = require("mysql2/promise");
const path = require("path");
const { chromium } = require("playwright-core");
const {
  createHttpError,
  parseJsonRequestBody,
  setCorsHeaders,
  sendHtml,
  sendJson,
  sendApiSuccess,
  sendApiError,
  redirect,
  collectRequestBody: collectRequestBodyBase,
} = require("./server/http");
const { createApiV1RouteHandlers } = require("./server/routes/api-v1");
const { createStudyNotesRequestHandler } = require("./server/routes/study-notes");
const { createExportRouteHandlers } = require("./server/routes/export");
const { createLayoutHistoryRequestHandler } = require("./server/routes/layout-history");
const { createElementStylePresetsRequestHandler } = require("./server/routes/element-style-presets");
const { createStudyNotesService } = require("./server/services/study-notes");
const { createModeRegistryService } = require("./server/services/mode-registry");
const { createStaticAssetsService } = require("./server/services/static-assets");
const { createMysqlBootstrap } = require("./server/db/bootstrap");
const { createLayoutHistoryRepository } = require("./server/repositories/layout-history");
const { createElementStylePresetsRepository } = require("./server/repositories/element-style-presets");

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
  "daily-foreign-press",
  "daily-foreign-press-2",
  "question",
  "exam",
  "article",
  "margin-notes",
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

function collectRequestBody(request) {
  return collectRequestBodyBase(request, MAX_REQUEST_BODY_BYTES);
}

// Access password is temporarily disabled for the frontend page.
// Restore by uncommenting this config block, the login routes, and the auth gate below.
// const ACCESS_CONFIG = loadAccessConfig();
// const AUTH_SESSION_SECRET = crypto
//   .createHash("sha256")
//   .update(`${ACCESS_CONFIG.salt}:${ACCESS_CONFIG.hash}`)
//   .digest();
let pdfBrowserPromise = null;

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

const {
  listModeRegistryEntries,
  listEnabledModes,
  findModeRegistryEntry,
  publicModeSummary,
  readModeTemplate,
  readModeSyntaxTemplate,
  buildModeTemplatePayload,
} = createModeRegistryService({
  modeRegistryDir: MODE_REGISTRY_DIR,
  modeTemplateDir: MODE_TEMPLATE_DIR,
  modeSyntaxTemplatePath: MODE_SYNTAX_TEMPLATE_PATH,
  modeSyntaxVersion: MODE_SYNTAX_VERSION,
  sanitizeModeId,
  sanitizeRenderMode,
  sanitizeTemplateFileName,
  normalizeTextField,
  normalizeStringList,
  normalizePlaceholders,
  getRequestOrigin,
});

function parseMarkdownDocumentPayload(rawBody, contentType) {
  const normalizedType = String(contentType || "").toLowerCase();

  if (!normalizedType || normalizedType.includes("application/json")) {
    const payload = parseJsonRequestBody(rawBody, "Markdown 文档请求体不是合法的 JSON。");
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

const {
  handleV1ModesRequest,
  handleV1MarkdownTemplatesRequest,
  handleV1MarkdownDocumentsRequest,
} = createApiV1RouteHandlers({
  sendApiSuccess,
  sendApiError,
  collectRequestBody,
  parseMarkdownDocumentPayload,
  getMarkdownDocumentTitle,
  findModeRegistryEntry,
  listEnabledModes,
  publicModeSummary,
  buildModeTemplatePayload,
  buildMarkdownDocumentId,
  getMarkdownStats,
  defaultMarkdownModeId: DEFAULT_MARKDOWN_MODE_ID,
  maxMarkdownDocumentBytes: MAX_MARKDOWN_DOCUMENT_BYTES,
});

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

const {
  withMysqlConnection,
  getMysqlRuntimeConfig,
  ensureMysqlReady,
} = createMysqlBootstrap({
  mysqlHost: MYSQL_HOST,
  mysqlPort: MYSQL_PORT,
  mysqlUser: MYSQL_USER,
  mysqlPassword: MYSQL_PASSWORD,
  mysqlDatabase: MYSQL_DATABASE,
  mysqlCharset: MYSQL_CHARSET,
  mysqlConnectTimeoutMs: MYSQL_CONNECT_TIMEOUT_MS,
  quoteMysqlIdentifier,
  layoutHistoryTable: LAYOUT_HISTORY_TABLE,
  elementStylePresetsTable: ELEMENT_STYLE_PRESETS_TABLE,
});

const {
  listLayoutHistoryEntries,
  upsertLayoutHistoryEntry,
  deleteLayoutHistoryEntry,
  clearLayoutHistoryEntries,
} = createLayoutHistoryRepository({
  ensureMysqlReady,
  withMysqlConnection,
  getMysqlRuntimeConfig,
  quoteMysqlIdentifier,
  normalizeLayoutHistoryEntryPayload,
  normalizeLayoutHistorySnapshot,
  mapLayoutHistoryRow,
  layoutHistoryTable: LAYOUT_HISTORY_TABLE,
  layoutHistoryMaxEntries: LAYOUT_HISTORY_MAX_ENTRIES,
});

const {
  listElementStylePresets,
  upsertElementStylePreset,
  deleteElementStylePreset,
  clearElementStylePresets,
} = createElementStylePresetsRepository({
  ensureMysqlReady,
  withMysqlConnection,
  getMysqlRuntimeConfig,
  quoteMysqlIdentifier,
  normalizeElementStylePresetPayload,
  mapElementStylePresetRow,
  elementStylePresetsTable: ELEMENT_STYLE_PRESETS_TABLE,
  elementStylePresetMaxEntries: ELEMENT_STYLE_PRESET_MAX_ENTRIES,
});

const handleLayoutHistoryRequest = createLayoutHistoryRequestHandler({
  sendJson,
  collectRequestBody,
  parseJsonRequestBody,
  listLayoutHistoryEntries,
  upsertLayoutHistoryEntry,
  deleteLayoutHistoryEntry,
  clearLayoutHistoryEntries,
});

const handleElementStylePresetsRequest = createElementStylePresetsRequestHandler({
  sendJson,
  collectRequestBody,
  parseJsonRequestBody,
  listElementStylePresets,
  upsertElementStylePreset,
  deleteElementStylePreset,
  clearElementStylePresets,
});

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

const {
  isAllowedPublicPath,
  sanitizeLocalPath,
  buildStaticCacheHeaders,
  handleStaticFile,
} = createStaticAssetsService({
  rootDir: ROOT,
  blockedPathSegments: BLOCKED_PATH_SEGMENTS,
  blockedFileNames: BLOCKED_FILE_NAMES,
  mimeTypes: MIME_TYPES,
  longLivedStaticExtensions: LONG_LIVED_STATIC_EXTENSIONS,
  sendJson,
  setCorsHeaders,
});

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

function getExportBodyMarkup(html) {
  // The embedded stylesheet mentions both layout modes; only rendered elements
  // should select the raster fallback, not CSS attribute/class selectors.
  const source = String(html || "").replace(/<style\b[^>]*>[\s\S]*?<\/style\s*>/gi, "");
  return source.match(/<body\b[^>]*>([\s\S]*?)<\/body\s*>/i)?.[1] ?? source;
}

function shouldFallbackToRasterizedPdfExport(html) {
  return /<[a-z][^>]*\sclass\s*=\s*["'][^"']*\bquestion-column-spread\b[^"']*["']/i.test(getExportBodyMarkup(html));
}

function shouldUseSinglePageRasterizedPdfExport(html) {
  return /<main\b[^>]*\sdata-canvas-mode\s*=\s*["']infinite["']/i.test(getExportBodyMarkup(html));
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

function parseLoginPayload(rawBody, contentType) {
  const normalizedType = String(contentType || "").toLowerCase();

  if (normalizedType.includes("application/json")) {
    const payload = parseJsonRequestBody(rawBody, "登录请求体不是合法的 JSON。");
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

const {
  callStudyNotesModel,
} = createStudyNotesService({
  llmApiKey: LLM_API_KEY,
  llmChatCompletionsUrl: LLM_CHAT_COMPLETIONS_URL,
  llmModel: LLM_MODEL,
  llmMaxTokens: LLM_MAX_TOKENS,
  llmTimeoutMs: LLM_TIMEOUT_MS,
  buildPromptCacheOptions,
  readModeSyntaxTemplate,
  readModeTemplate,
  fetchImpl: fetch,
});

const handleGenerateStudyNotes = createStudyNotesRequestHandler({
  sendJson,
  collectRequestBody,
  parseJsonRequestBody,
  findModeRegistryEntry,
  listEnabledModes,
  callStudyNotesModel,
  defaultMarkdownModeId: DEFAULT_MARKDOWN_MODE_ID,
  maxStudyNotesSourceChars: MAX_STUDY_NOTES_SOURCE_CHARS,
});

const {
  handleExportPdf,
  handleExportPngZip,
  handleExportDocx,
} = createExportRouteHandlers({
  sendJson,
  setCorsHeaders,
  collectRequestBody,
  parseJsonRequestBody,
  buildAttachmentContentDisposition,
  exportPdfFromHtml,
  exportPngZipFromHtml,
  exportDocxFromMarkdown: require("./server/services/docx-export.js").exportDocxFromMarkdown,
});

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

    if (request.method === "POST" && requestUrl.pathname === "/api/export-docx") {
      await handleExportDocx(request, response);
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
    const statusCode = Number.isInteger(error && error.statusCode) ? error.statusCode : 500;
    sendJson(response, statusCode, {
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
