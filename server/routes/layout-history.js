function createLayoutHistoryRequestHandler(deps) {
  const {
    sendJson,
    collectRequestBody,
    parseJsonRequestBody,
    listLayoutHistoryEntries,
    upsertLayoutHistoryEntry,
    deleteLayoutHistoryEntry,
    clearLayoutHistoryEntries,
  } = deps;

  return async function handleLayoutHistoryRequest(request, response, requestUrl) {
    if (request.method === "GET") {
      sendJson(response, 200, {
        entries: await listLayoutHistoryEntries(),
      });
      return;
    }

    if (request.method === "POST") {
      const rawBody = await collectRequestBody(request);
      const payload = parseJsonRequestBody(rawBody, "排版历史请求体不是合法的 JSON。");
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
  };
}

module.exports = {
  createLayoutHistoryRequestHandler,
};