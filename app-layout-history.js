;(function (global) {
  function createLayoutHistoryController(options = {}) {
    const state = options.state || null;
    const textarea = options.textarea || null;
    const saveLayoutBtn = options.saveLayoutBtn || null;
    const layoutHistoryBtn = options.layoutHistoryBtn || null;
    const flashStatus = typeof options.flashStatus === "function"
      ? options.flashStatus
      : () => {};
    const normalizeMarkdown = typeof options.normalizeMarkdown === "function"
      ? options.normalizeMarkdown
      : (value) => String(value || "").trim();
    const buildSnapshot = typeof options.buildSnapshot === "function"
      ? options.buildSnapshot
      : () => ({});
    const sanitizeEntry = typeof options.sanitizeEntry === "function"
      ? options.sanitizeEntry
      : (entry) => entry;
    const filterEntries = typeof options.filterEntries === "function"
      ? options.filterEntries
      : (entries) => (Array.isArray(entries) ? entries : []);
    const requestEntries = typeof options.requestEntries === "function"
      ? options.requestEntries
      : async () => [];
    const saveEntryRemote = typeof options.saveEntryRemote === "function"
      ? options.saveEntryRemote
      : async (entry) => entry;
    const deleteEntryRemote = typeof options.deleteEntryRemote === "function"
      ? options.deleteEntryRemote
      : async () => {};
    const clearEntriesRemote = typeof options.clearEntriesRemote === "function"
      ? options.clearEntriesRemote
      : async () => {};
    const persistLegacyEntries = typeof options.persistLegacyEntries === "function"
      ? options.persistLegacyEntries
      : () => {};
    const formatEntryTime = typeof options.formatEntryTime === "function"
      ? options.formatEntryTime
      : () => "";
    const getEntryTitle = typeof options.getEntryTitle === "function"
      ? options.getEntryTitle
      : (_markdown, fallback = "") => fallback;
    const escapeAttribute = typeof options.escapeAttribute === "function"
      ? options.escapeAttribute
      : (value) => String(value == null ? "" : value);
    const escapeHtml = typeof options.escapeHtml === "function"
      ? options.escapeHtml
      : (value) => String(value == null ? "" : value);
    const manualLabel = options.manualLabel == null ? "手动保存" : String(options.manualLabel);
    const getModeTitle = typeof options.getModeTitle === "function"
      ? options.getModeTitle
      : (modeId) => String(modeId || "排版");
    const getThemeLabel = typeof options.getThemeLabel === "function"
      ? options.getThemeLabel
      : () => "";
    const applyEntry = typeof options.applyEntry === "function"
      ? options.applyEntry
      : () => false;

    let layoutHistoryDialog = null;
    let saveLayoutDialog = null;
    let eventsBound = false;

    function logError(error) {
      if (typeof console !== "undefined" && typeof console.error === "function") {
        console.error(error);
      }
    }

    function scheduleTask(callback) {
      if (typeof global.requestAnimationFrame === "function") {
        global.requestAnimationFrame(callback);
        return;
      }

      setTimeout(callback, 0);
    }

    function focusInput(input) {
      if (!input || typeof input.focus !== "function") {
        return;
      }

      scheduleTask(() => {
        input.focus();
        if (typeof input.select === "function") {
          input.select();
        }
      });
    }

    function isHtmlInputElement(value) {
      return typeof HTMLInputElement !== "undefined" && value instanceof HTMLInputElement;
    }

    function getEntries() {
      return state && Array.isArray(state.layoutHistoryEntries) ? state.layoutHistoryEntries : [];
    }

    function setEntries(entries) {
      const nextEntries = filterEntries(entries);

      if (state) {
        state.layoutHistoryEntries = nextEntries;
      }

      return getEntries();
    }

    function persistEntries() {
      persistLegacyEntries(getEntries());
    }

    async function refreshEntries() {
      setEntries(await requestEntries());
      return getEntries();
    }

    async function addEntry(options = {}) {
      const markdown = normalizeMarkdown(options.markdown != null ? options.markdown : textarea?.value);

      if (!markdown) {
        return null;
      }

      const source = options.source === "manual" ? "manual" : "auto";
      const nextEntry = sanitizeEntry({
        id: options.id,
        name: options.name,
        markdown,
        savedAt: options.savedAt || Date.now(),
        source,
        snapshot: buildSnapshot(),
      });

      if (!nextEntry) {
        return null;
      }

      const savedEntry = await saveEntryRemote(nextEntry);
      await refreshEntries();
      persistEntries();
      return savedEntry || nextEntry;
    }

    async function saveManualEntry(options = {}) {
      const entry = await addEntry({
        name: options.name,
        source: "manual",
      });

      if (!entry) {
        flashStatus("请先输入或导入要排版的内容");
        return null;
      }

      if (isHtmlInputElement(options.input)) {
        options.input.value = "";
      }

      renderHistoryList();
      flashStatus(`已保存排版：${entry.name}`);
      return entry;
    }

    function ensureLayoutHistoryDialog() {
      if (typeof document === "undefined") {
        return null;
      }

      if (layoutHistoryDialog) {
        return layoutHistoryDialog;
      }

      const dialog = document.createElement("div");
      dialog.id = "layoutHistoryDialog";
      dialog.className = "formula-editor-backdrop";
      dialog.hidden = true;
      dialog.innerHTML = `
        <section class="formula-editor-panel layout-history-panel" role="dialog" aria-modal="true" aria-labelledby="layoutHistoryTitle">
          <div class="formula-editor-head">
            <div>
              <h2 id="layoutHistoryTitle" class="formula-editor-title">排版历史</h2>
              <p class="formula-editor-note">手动保存常用排版版本，之后可在这里快速恢复。</p>
            </div>
            <button type="button" class="formula-editor-close" data-layout-history-close aria-label="关闭">×</button>
          </div>
          <div class="layout-history-toolbar">
            <label class="font-field">
              <span class="font-title">保存名称</span>
              <input id="layoutHistoryNameInput" type="text" maxlength="40" placeholder="留空则自动取标题">
            </label>
            <div class="layout-history-toolbar-actions">
              <button type="button" class="page-inline-item page-inline-button" data-layout-history-save>保存当前排版</button>
              <button type="button" class="page-inline-item page-inline-button" data-layout-history-clear>清空历史</button>
            </div>
          </div>
          <div id="layoutHistoryList" class="layout-history-list"></div>
        </section>
      `;

      dialog.addEventListener("click", (event) => {
        if (event.target === dialog) {
          closeLayoutHistoryDialog();
          return;
        }

        const target = event.target instanceof Element ? event.target : null;

        if (!target) {
          return;
        }

        const closeTrigger = target.closest("[data-layout-history-close]");
        if (closeTrigger) {
          event.preventDefault();
          closeLayoutHistoryDialog();
          return;
        }

        const saveTrigger = target.closest("[data-layout-history-save]");
        if (saveTrigger) {
          event.preventDefault();
          const nameInput = dialog.querySelector("#layoutHistoryNameInput");

          (async () => {
            try {
              const entry = await saveManualEntry({
                name: String(nameInput?.value || "").trim(),
                input: nameInput,
              });

              if (!entry) {
                focusInput(nameInput);
              }
            } catch (error) {
              logError(error);
              flashStatus(error && error.message ? error.message : "保存排版历史失败，请检查服务端");
              focusInput(nameInput);
            }
          })();
          return;
        }

        const clearTrigger = target.closest("[data-layout-history-clear]");
        if (clearTrigger) {
          event.preventDefault();

          (async () => {
            try {
              await clearEntriesRemote();
              setEntries([]);
              persistEntries();
              renderHistoryList();
              flashStatus("已清空排版历史");
            } catch (error) {
              logError(error);
              flashStatus(error && error.message ? error.message : "清空排版历史失败，请检查服务端");
            }
          })();
          return;
        }

        const deleteTrigger = target.closest("[data-layout-history-delete]");
        if (deleteTrigger) {
          event.preventDefault();

          const entryId = String(deleteTrigger.getAttribute("data-layout-history-delete") || "");
          const targetEntry = getEntries().find((item) => item.id === entryId);

          (async () => {
            try {
              await deleteEntryRemote(entryId);
              setEntries(getEntries().filter((item) => item.id !== entryId));
              persistEntries();
              renderHistoryList();
              flashStatus(targetEntry ? `已删除：${targetEntry.name}` : "已删除历史记录");
            } catch (error) {
              logError(error);
              flashStatus(error && error.message ? error.message : "删除排版历史失败，请检查服务端");
            }
          })();
          return;
        }

        const applyTrigger = target.closest("[data-layout-history-apply]");
        if (applyTrigger) {
          event.preventDefault();

          const entryId = String(applyTrigger.getAttribute("data-layout-history-apply") || "");
          const entry = getEntries().find((item) => item.id === entryId);

          const result = entry ? applyEntry(entry) : false;
          if (result === null) return; // The user declined to replace the current draft.
          if (!result) {
            flashStatus("该历史记录已失效，请删除后重新保存");
            return;
          }

          closeLayoutHistoryDialog();
          flashStatus(`已恢复：${entry.name}`);
        }
      });

      document.body.appendChild(dialog);
      layoutHistoryDialog = dialog;
      return dialog;
    }

    function ensureSaveLayoutDialog() {
      if (typeof document === "undefined") {
        return null;
      }

      if (saveLayoutDialog) {
        return saveLayoutDialog;
      }

      const dialog = document.createElement("div");
      dialog.id = "saveLayoutDialog";
      dialog.className = "formula-editor-backdrop";
      dialog.hidden = true;
      dialog.innerHTML = `
        <section class="formula-editor-panel save-layout-dialog" role="dialog" aria-modal="true" aria-labelledby="saveLayoutDialogTitle">
          <div class="formula-editor-head">
            <div>
              <h2 id="saveLayoutDialogTitle" class="formula-editor-title">保存排版</h2>
              <p class="formula-editor-note">填写排版名称，方便之后在排版历史里快速恢复。</p>
            </div>
            <button type="button" class="formula-editor-close" data-save-layout-close aria-label="关闭">×</button>
          </div>
          <div class="save-layout-dialog-body">
            <label class="font-field save-layout-dialog-field" for="saveLayoutDialogInput">
              <span class="font-title">排版名称</span>
              <input id="saveLayoutDialogInput" type="text" maxlength="40" placeholder="留空则自动取标题">
            </label>
          </div>
          <div class="formula-editor-actions">
            <button type="button" class="formula-editor-secondary" data-save-layout-close>取消</button>
            <button type="button" class="formula-editor-primary" data-save-layout-confirm>保存</button>
          </div>
        </section>
      `;

      const input = dialog.querySelector("#saveLayoutDialogInput");
      input?.addEventListener("keydown", async (event) => {
        if (event.key !== "Enter" || event.isComposing) {
          return;
        }

        event.preventDefault();
        await submitSaveLayoutDialog();
      });

      dialog.addEventListener("click", (event) => {
        if (event.target === dialog) {
          closeSaveLayoutDialog();
          return;
        }

        const target = event.target instanceof Element ? event.target : null;

        if (!target) {
          return;
        }

        const closeTrigger = target.closest("[data-save-layout-close]");
        if (closeTrigger) {
          event.preventDefault();
          closeSaveLayoutDialog();
          return;
        }

        const confirmTrigger = target.closest("[data-save-layout-confirm]");
        if (confirmTrigger) {
          event.preventDefault();
          void submitSaveLayoutDialog();
        }
      });

      document.body.appendChild(dialog);
      saveLayoutDialog = dialog;
      return dialog;
    }

    function renderHistoryList() {
      const dialog = ensureLayoutHistoryDialog();
      const list = dialog?.querySelector("#layoutHistoryList");

      if (!list) {
        return;
      }

      if (!getEntries().length) {
        list.innerHTML = `
          <div class="layout-history-empty">
            <p>还没有历史记录。输入内容后点“保存排版”，手动保存当前排版。</p>
          </div>
        `;
        return;
      }

      list.innerHTML = getEntries().map((entry) => {
        const snapshot = entry.snapshot || {};
        const savedAt = formatEntryTime(entry.savedAt);
        const modeLabel = getModeTitle(snapshot.mode);
        const themeLabel = getThemeLabel(snapshot.theme);

        return `
          <article class="layout-history-item" data-layout-history-id="${escapeAttribute(entry.id)}">
            <div class="layout-history-item-main">
              <div class="layout-history-item-head">
                <h3 class="layout-history-item-title">${escapeHtml(entry.name || entry.title)}</h3>
                <span class="layout-history-item-badge" data-source="${escapeAttribute(entry.source)}">${escapeHtml(manualLabel)}</span>
              </div>
              <p class="layout-history-item-meta">${escapeHtml([savedAt, modeLabel, themeLabel].filter(Boolean).join(" · "))}</p>
              <p class="layout-history-item-summary">${escapeHtml(entry.summary || "暂无摘要")}</p>
            </div>
            <div class="layout-history-item-actions">
              <button type="button" class="page-inline-item page-inline-button" data-layout-history-apply="${escapeAttribute(entry.id)}">恢复</button>
              <button type="button" class="page-inline-item page-inline-button" data-layout-history-delete="${escapeAttribute(entry.id)}">删除</button>
            </div>
          </article>
        `;
      }).join("");
    }

    function openLayoutHistoryDialog() {
      const dialog = ensureLayoutHistoryDialog();

      if (!dialog) {
        return false;
      }

      renderHistoryList();
      dialog.hidden = false;
      focusInput(dialog.querySelector("#layoutHistoryNameInput"));
      return true;
    }

    function closeLayoutHistoryDialog() {
      if (!layoutHistoryDialog) {
        return;
      }

      layoutHistoryDialog.hidden = true;
    }

    function openSaveLayoutDialog() {
      if (!normalizeMarkdown(textarea?.value)) {
        flashStatus("请先输入或导入要排版的内容");
        return false;
      }

      const dialog = ensureSaveLayoutDialog();
      const input = dialog?.querySelector("#saveLayoutDialogInput");
      const suggestedName = getEntryTitle(textarea?.value || "", "");

      if (isHtmlInputElement(input)) {
        input.value = suggestedName;
      }

      if (!dialog) {
        return false;
      }

      dialog.hidden = false;
      focusInput(input);
      return true;
    }

    function closeSaveLayoutDialog() {
      if (!saveLayoutDialog) {
        return;
      }

      saveLayoutDialog.hidden = true;
    }

    async function submitSaveLayoutDialog() {
      const dialog = ensureSaveLayoutDialog();
      const input = dialog?.querySelector("#saveLayoutDialogInput");

      try {
        const entry = await saveManualEntry({
          name: String(input?.value || "").trim(),
          input,
        });

        if (!entry) {
          focusInput(input);
          return false;
        }

        closeSaveLayoutDialog();
        return true;
      } catch (error) {
        logError(error);
        flashStatus(error && error.message ? error.message : "保存排版历史失败，请检查服务端");
        focusInput(input);
        return false;
      }
    }

    function bind() {
      if (eventsBound) {
        return;
      }

      eventsBound = true;

      saveLayoutBtn?.addEventListener("click", () => {
        openSaveLayoutDialog();
      });

      layoutHistoryBtn?.addEventListener("click", () => {
        openLayoutHistoryDialog();
      });

      if (typeof document !== "undefined") {
        document.addEventListener("keydown", (event) => {
          if (event.key !== "Escape") {
            return;
          }

          if (saveLayoutDialog && !saveLayoutDialog.hidden) {
            closeSaveLayoutDialog();
            return;
          }

          if (layoutHistoryDialog && !layoutHistoryDialog.hidden) {
            closeLayoutHistoryDialog();
          }
        });
      }
    }

    return {
      bind,
      openHistoryDialog: openLayoutHistoryDialog,
      openSaveDialog: openSaveLayoutDialog,
      refreshEntries,
      renderList: renderHistoryList,
    };
  }

  const api = {
    createLayoutHistoryController,
  };

  global.LayoutForXhsLayoutHistory = api;

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this);