function createExportRouteHandlers(deps) {
  const {
    sendJson,
    setCorsHeaders,
    collectRequestBody,
    parseJsonRequestBody,
    buildAttachmentContentDisposition,
    exportPdfFromHtml,
    exportPngZipFromHtml,
  } = deps;

  async function handleExportPdf(request, response) {
    const rawBody = await collectRequestBody(request);
    const payload = parseJsonRequestBody(rawBody, "PDF 导出请求体不是合法的 JSON。");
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
    const payload = parseJsonRequestBody(rawBody, "PNG 导出请求体不是合法的 JSON。");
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

  return {
    handleExportPdf,
    handleExportPngZip,
  };
}

module.exports = {
  createExportRouteHandlers,
};