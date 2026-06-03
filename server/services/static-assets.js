const fs = require("fs");
const path = require("path");

function createStaticAssetsService(deps) {
  const {
    rootDir,
    blockedPathSegments,
    blockedFileNames,
    mimeTypes,
    longLivedStaticExtensions,
    sendJson,
    setCorsHeaders,
  } = deps;

  function isAllowedPublicPath(relativePath) {
    const normalized = String(relativePath || "").replace(/\\/g, "/");
    const segments = normalized.split("/").filter(Boolean);

    if (!segments.length) {
      return true;
    }

    if (segments.some((segment) => segment.startsWith("."))) {
      return false;
    }

    if (segments.some((segment) => blockedPathSegments.has(segment.toLowerCase()))) {
      return false;
    }

    const fileName = path.basename(normalized).toLowerCase();

    if (blockedFileNames.has(fileName)) {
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

    const absolutePath = path.join(rootDir, normalized);
    const resolvedRoot = path.resolve(rootDir) + path.sep;
    const resolvedPath = path.resolve(absolutePath);

    if (!resolvedPath.startsWith(resolvedRoot) && resolvedPath !== path.resolve(rootDir)) {
      return null;
    }

    return resolvedPath;
  }

  function buildStaticCacheHeaders(requestUrl, extension) {
    if (extension === ".html") {
      return {
        "Cache-Control": "no-cache, max-age=0, must-revalidate",
        "Pragma": "no-cache",
        "Expires": "0",
      };
    }

    // This tool is used as a local editor during active iteration.
    // Keep CSS/JS revalidating even when a version query is present so the
    // browser does not pin stale frontend code across quick local changes.
    if (extension === ".css" || extension === ".js" || extension === ".mjs") {
      return {
        "Cache-Control": "no-cache, max-age=0, must-revalidate",
        "Pragma": "no-cache",
        "Expires": "0",
      };
    }

    if (requestUrl.searchParams.has("v") || longLivedStaticExtensions.has(extension)) {
      return {
        "Cache-Control": "public, max-age=31536000, immutable",
        "Surrogate-Control": "public, max-age=31536000, immutable",
      };
    }

    return {
      "Cache-Control": "no-cache, max-age=0, must-revalidate",
      "Pragma": "no-cache",
      "Expires": "0",
    };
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
    const mimeType = mimeTypes[extension] || "application/octet-stream";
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

  return {
    isAllowedPublicPath,
    sanitizeLocalPath,
    buildStaticCacheHeaders,
    handleStaticFile,
  };
}

module.exports = {
  createStaticAssetsService,
};
