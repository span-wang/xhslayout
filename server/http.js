function createHttpError(statusCode, message) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function parseJsonRequestBody(rawBody, message = "请求体不是合法的 JSON。") {
  const text = String(rawBody || "");

  if (!text.trim()) {
    return {};
  }

  try {
    const parsed = JSON.parse(text);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch (_error) {
    throw createHttpError(400, message);
  }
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

function collectRequestBody(request, maxRequestBodyBytes) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let totalLength = 0;

    request.on("data", (chunk) => {
      totalLength += chunk.length;

      if (totalLength > maxRequestBodyBytes) {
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

module.exports = {
  createHttpError,
  parseJsonRequestBody,
  setCorsHeaders,
  sendHtml,
  sendJson,
  sendApiSuccess,
  sendApiError,
  redirect,
  collectRequestBody,
};