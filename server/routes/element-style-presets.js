function createElementStylePresetsRequestHandler(deps) {
  const {
    sendJson,
    collectRequestBody,
    parseJsonRequestBody,
    listElementStylePresets,
    upsertElementStylePreset,
    deleteElementStylePreset,
    clearElementStylePresets,
  } = deps;

  return async function handleElementStylePresetsRequest(request, response, requestUrl) {
    if (request.method === "GET") {
      sendJson(response, 200, {
        presets: await listElementStylePresets(),
      });
      return;
    }

    if (request.method === "POST") {
      const rawBody = await collectRequestBody(request);
      const payload = parseJsonRequestBody(rawBody, "元素样式预设请求体不是合法的 JSON。");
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
  };
}

module.exports = {
  createElementStylePresetsRequestHandler,
};