function createExportRouteHandlers(deps) {
  const {
    sendJson,
    setCorsHeaders,
    collectRequestBody,
    parseJsonRequestBody,
    buildAttachmentContentDisposition,
    exportPdfFromHtml,
    exportPngZipFromHtml,
    exportDocxFromMarkdown,
  } = deps;

  function parseExportPayload(rawBody, contentType, invalidMessage) {
    const normalizedType = String(contentType || "").toLowerCase();

    if (!normalizedType || normalizedType.includes("application/json")) {
      return parseJsonRequestBody(rawBody, invalidMessage);
    }

    if (normalizedType.includes("application/x-www-form-urlencoded")) {
      const params = new URLSearchParams(String(rawBody || ""));
      return {
        html: params.get("html") || "",
        fileName: params.get("fileName") || "",
      };
    }

    throw new Error(invalidMessage);
  }

  async function handleExportPdf(request, response) {
    const rawBody = await collectRequestBody(request);
    const payload = parseExportPayload(rawBody, request.headers["content-type"], "PDF 导出请求体不是合法的 JSON。");
    const fileName = String(payload.fileName || "export.pdf").replace(/[\\/:*?\"<>|]/g, "-");
    const html = String(payload.html || "");

    if (!html.trim()) {
      sendJson(response, 400, {
        error: "Missing export HTML.",
      });
      return;
    }

    let pdfBuffer = null;

    try {
      pdfBuffer = await exportPdfFromHtml(html);
    } catch (error) {
      console.error("[export-pdf]", error);
      throw error;
    }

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
    const payload = parseExportPayload(rawBody, request.headers["content-type"], "PNG 导出请求体不是合法的 JSON。");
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
    let result = null;

    try {
      result = await exportPngZipFromHtml(html, fileBaseName);
    } catch (error) {
      console.error("[export-png-zip]", error);
      throw error;
    }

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

  async function handleExportDocx(request, response) {
    const rawBody = await collectRequestBody(request);
    const payload = parseExportPayload(rawBody, request.headers["content-type"], "DOCX 导出请求体不是合法的 JSON。");
    const fileName = String(payload.fileName || "export.docx").replace(/[\\/:*?\"<>|]/g, "-");
    const markdown = String(payload.markdown || "");

    if (!markdown.trim()) {
      sendJson(response, 400, {
        error: "Missing export markdown.",
      });
      return;
    }

    let result = null;

    try {
      result = await exportDocxFromMarkdown(markdown, {
        fallbackTitle: payload.title || "",
      });
    } catch (error) {
      console.error("[export-docx]", error);
      throw error;
    }

    setCorsHeaders(response);
    response.writeHead(200, {
      "Content-Type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "Content-Disposition": buildAttachmentContentDisposition(fileName.toLowerCase().endsWith(".docx") ? fileName : `${fileName}.docx`, "export"),
      "Content-Length": result.buffer.length,
      "Cache-Control": "no-store",
    });
    response.end(result.buffer);
  }

  return {
    handleExportPdf,
    handleExportPngZip,
    handleExportDocx,
  };
}

module.exports = {
  createExportRouteHandlers,
};
