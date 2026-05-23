function createStudyNotesRequestHandler(deps) {
  const {
    sendJson,
    collectRequestBody,
    parseJsonRequestBody,
    findModeRegistryEntry,
    listEnabledModes,
    callStudyNotesModel,
    defaultMarkdownModeId,
    maxStudyNotesSourceChars,
  } = deps;

  return async function handleGenerateStudyNotes(request, response) {
    const rawBody = await collectRequestBody(request);
    const payload = parseJsonRequestBody(rawBody, "学习笔记生成请求体不是合法的 JSON。");
    const subject = String(payload.subject || "").trim().slice(0, 80);
    const topic = String(payload.topic || "").trim().slice(0, 120);
    const sourceText = String(payload.sourceText || "").trim();
    const requestedMode = findModeRegistryEntry(payload.modeId || payload.mode);
    const fallbackMode = findModeRegistryEntry(defaultMarkdownModeId) || listEnabledModes()[0] || null;
    const mode = requestedMode || fallbackMode;

    if (!sourceText) {
      sendJson(response, 400, {
        error: "缺少原始资料。",
      });
      return;
    }

    if (sourceText.length > maxStudyNotesSourceChars) {
      sendJson(response, 400, {
        error: `原始资料过长，请控制在 ${maxStudyNotesSourceChars} 字以内。`,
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
  };
}

module.exports = {
  createStudyNotesRequestHandler,
};