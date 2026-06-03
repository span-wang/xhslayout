(function attachLayoutForXhsApi(globalObject) {
  async function readJsonSafely(response) {
    try {
      return await response.json();
    } catch (_error) {
      return null;
    }
  }

  function createApiClient(options = {}) {
    const fetchImpl = typeof options.fetchImpl === "function"
      ? options.fetchImpl
      : (...args) => window.fetch(...args);
    const endpoints = {
      modeRegistry: "/api/v1/modes",
      markdownTemplates: "/api/v1/markdown-templates",
      markdownDocuments: "/api/v1/markdown-documents",
      studyNotes: "/api/generate-study-notes",
      layoutHistory: "/api/layout-history",
      ...(options.endpoints && typeof options.endpoints === "object" ? options.endpoints : {}),
    };

    async function requestModeRegistry() {
      const response = await fetchImpl(endpoints.modeRegistry, {
        method: "GET",
        headers: {
          Accept: "application/json",
        },
      });

      const payload = await readJsonSafely(response);

      if (!response.ok) {
        const message = payload?.error?.message || payload?.error || `加载模式失败，状态码 ${response.status}`;
        throw new Error(message);
      }

      return payload;
    }

    async function requestModeTemplates() {
      const response = await fetchImpl(endpoints.markdownTemplates, {
        method: "GET",
        cache: "no-store",
        headers: {
          Accept: "application/json",
        },
      });

      const payload = await readJsonSafely(response);

      if (!response.ok) {
        const message = payload?.error?.message || payload?.error || `加载提示词失败，状态码 ${response.status}`;
        throw new Error(message);
      }

      return payload;
    }

    async function requestModeTemplate(requestUrl) {
      const response = await fetchImpl(String(requestUrl || endpoints.markdownTemplates), {
        method: "GET",
        cache: "no-store",
        headers: {
          Accept: "application/json",
        },
      });

      const payload = await readJsonSafely(response);

      if (!response.ok) {
        const message = payload?.error?.message || payload?.error || `加载提示词失败，状态码 ${response.status}`;
        throw new Error(message);
      }

      return payload;
    }

    async function requestStudyNotesGeneration({ subject, topic, sourceText, modeId }) {
      const response = await fetchImpl(endpoints.studyNotes, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          sourceText,
          subject,
          topic,
          modeId,
        }),
      });

      const payload = await readJsonSafely(response);

      if (!response.ok) {
        throw new Error(payload && payload.error ? payload.error : `生成失败，状态码 ${response.status}。`);
      }

      return payload;
    }

    async function submitMarkdownDocument({ markdown, modeId, title = "", source = "app", metadata = {} }) {
      const response = await fetchImpl(endpoints.markdownDocuments, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          markdown,
          modeId,
          title,
          source,
          metadata,
        }),
      });

      const payload = await readJsonSafely(response);

      if (!response.ok) {
        const message = payload?.error?.message || payload?.error || `提交 Markdown 失败，状态码 ${response.status}`;
        throw new Error(message);
      }

      return payload;
    }

    async function requestLayoutHistoryEntries() {
      const response = await fetchImpl(endpoints.layoutHistory, {
        method: "GET",
        headers: {
          Accept: "application/json",
        },
      });

      const payload = await readJsonSafely(response);

      if (!response.ok) {
        const message = payload?.error?.message || payload?.error || `加载排版历史失败，状态码 ${response.status}`;
        throw new Error(message);
      }

      return payload;
    }

    async function saveLayoutHistoryEntryRemote(entry) {
      const response = await fetchImpl(endpoints.layoutHistory, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          entry,
        }),
      });

      const payload = await readJsonSafely(response);

      if (!response.ok) {
        const message = payload?.error?.message || payload?.error || `保存排版历史失败，状态码 ${response.status}`;
        throw new Error(message);
      }

      return payload;
    }

    async function deleteLayoutHistoryEntryRemote(entryId) {
      const requestUrl = `${endpoints.layoutHistory}?id=${encodeURIComponent(String(entryId || ""))}`;
      const response = await fetchImpl(requestUrl, {
        method: "DELETE",
        headers: {
          Accept: "application/json",
        },
      });

      const payload = await readJsonSafely(response);

      if (!response.ok) {
        const message = payload?.error?.message || payload?.error || `删除排版历史失败，状态码 ${response.status}`;
        throw new Error(message);
      }

      return payload;
    }

    async function clearLayoutHistoryEntriesRemote() {
      const response = await fetchImpl(endpoints.layoutHistory, {
        method: "DELETE",
        headers: {
          Accept: "application/json",
        },
      });

      const payload = await readJsonSafely(response);

      if (!response.ok) {
        const message = payload?.error?.message || payload?.error || `清空排版历史失败，状态码 ${response.status}`;
        throw new Error(message);
      }

      return payload;
    }

    return {
      requestModeRegistry,
      requestModeTemplates,
      requestModeTemplate,
      requestStudyNotesGeneration,
      submitMarkdownDocument,
      requestLayoutHistoryEntries,
      saveLayoutHistoryEntryRemote,
      deleteLayoutHistoryEntryRemote,
      clearLayoutHistoryEntriesRemote,
    };
  }

  globalObject.LayoutForXhsApi = {
    createApiClient,
  };
})(window);
