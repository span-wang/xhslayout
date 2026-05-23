function createApiV1RouteHandlers(deps) {
  const {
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
    defaultMarkdownModeId,
    maxMarkdownDocumentBytes,
  } = deps;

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

    if (Buffer.byteLength(rawBody || "", "utf8") > maxMarkdownDocumentBytes) {
      sendApiError(response, 413, `Markdown 文档过大，请控制在 ${maxMarkdownDocumentBytes} bytes 以内。`);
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
    const fallbackMode = findModeRegistryEntry(defaultMarkdownModeId) || listEnabledModes()[0] || null;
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

  return {
    handleV1ModesRequest,
    handleV1MarkdownTemplatesRequest,
    handleV1MarkdownDocumentsRequest,
  };
}

module.exports = {
  createApiV1RouteHandlers,
};