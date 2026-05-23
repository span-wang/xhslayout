;(function (global) {
  function createModePromptController(options = {}) {
    const getModeMetadata = typeof options.getModeMetadata === "function"
      ? options.getModeMetadata
      : () => ({});
    const getDefaultModeId = typeof options.getDefaultModeId === "function"
      ? options.getDefaultModeId
      : () => "knowledge";
    const getCurrentModeId = typeof options.getCurrentModeId === "function"
      ? options.getCurrentModeId
      : getDefaultModeId;
    const switchMode = typeof options.switchMode === "function"
      ? options.switchMode
      : () => {};
    const requestModeTemplates = typeof options.requestModeTemplates === "function"
      ? options.requestModeTemplates
      : async () => ({});
    const requestModeTemplate = typeof options.requestModeTemplate === "function"
      ? options.requestModeTemplate
      : async () => ({});
    const copyTextToClipboard = typeof options.copyTextToClipboard === "function"
      ? options.copyTextToClipboard
      : async () => {};
    const sanitizeChoice = typeof options.sanitizeChoice === "function"
      ? options.sanitizeChoice
      : (value, collection, fallback) => (
        collection && Object.prototype.hasOwnProperty.call(collection, value) ? value : fallback
      );
    const flashStatus = typeof options.flashStatus === "function"
      ? options.flashStatus
      : () => {};

    const modePromptCurrentLabel = options.modePromptCurrentLabel || null;
    const modePromptVersion = options.modePromptVersion || null;
    const viewCurrentModePromptBtn = options.viewCurrentModePromptBtn || null;
    const viewAllModePromptsBtn = options.viewAllModePromptsBtn || null;

    let modePromptTemplateCache = {};
    let modePromptTemplateCachePromise = null;
    let modePromptViewerSelectedMode = "";
    let modePromptViewerDialog = null;
    let modePromptViewerLoadToken = 0;
    let buttonsBound = false;

    function getModeMetadataMap() {
      return getModeMetadata() || {};
    }

    function resolveDefaultModeId() {
      const modeMetadata = getModeMetadataMap();
      const fallbackModeId = Object.keys(modeMetadata)[0] || String(getDefaultModeId() || "knowledge");
      return sanitizeChoice(getDefaultModeId(), modeMetadata, fallbackModeId);
    }

    function sanitizeModeId(modeId) {
      return sanitizeChoice(modeId, getModeMetadataMap(), resolveDefaultModeId());
    }

    function getModeMeta(modeId) {
      const modeMetadata = getModeMetadataMap();
      const resolvedModeId = sanitizeModeId(modeId);
      return modeMetadata[resolvedModeId] || modeMetadata[resolveDefaultModeId()] || null;
    }

    function syncModePromptPanel() {
      const resolvedModeId = sanitizeModeId(getCurrentModeId());
      const meta = getModeMeta(resolvedModeId);

      if (modePromptCurrentLabel) {
        modePromptCurrentLabel.textContent = `当前测试：${meta?.title || resolvedModeId}`;
      }

      if (modePromptVersion) {
        modePromptVersion.textContent = meta?.templateVersion
          ? `模板版本 ${meta.templateVersion}`
          : "模板版本待加载";
      }

      if (viewCurrentModePromptBtn) {
        viewCurrentModePromptBtn.textContent = "查看当前模式提示词";
        viewCurrentModePromptBtn.title = `查看 ${meta?.title || resolvedModeId} 的完整 API 提示词`;
      }
    }

    async function ensureModePromptTemplates(forceReload = false) {
      if (!forceReload && Object.keys(modePromptTemplateCache).length) {
        return modePromptTemplateCache;
      }

      if (!forceReload && modePromptTemplateCachePromise) {
        return modePromptTemplateCachePromise;
      }

      modePromptTemplateCachePromise = requestModeTemplates()
        .then((entries) => {
          modePromptTemplateCache = { ...modePromptTemplateCache, ...(entries || {}) };
          return modePromptTemplateCache;
        })
        .finally(() => {
          modePromptTemplateCachePromise = null;
        });

      return modePromptTemplateCachePromise;
    }

    async function ensureModePromptTemplate(modeId, requestOptions = {}) {
      const resolvedModeId = sanitizeModeId(modeId);

      if (requestOptions.forceSingleReload) {
        const entry = await requestModeTemplate(resolvedModeId);
        modePromptTemplateCache[resolvedModeId] = entry;
        return entry;
      }

      if (!requestOptions.forceReload && modePromptTemplateCache[resolvedModeId]?.template) {
        return modePromptTemplateCache[resolvedModeId];
      }

      try {
        const entries = await ensureModePromptTemplates(requestOptions.forceReload);
        if (entries[resolvedModeId]?.template) {
          return entries[resolvedModeId];
        }
      } catch (error) {
        console.warn(error);
      }

      const entry = await requestModeTemplate(resolvedModeId);
      modePromptTemplateCache[resolvedModeId] = entry;
      return entry;
    }

    function formatModePromptMeta(templateEntry, modeId = templateEntry?.modeId || getCurrentModeId()) {
      const meta = getModeMeta(modeId);
      const parts = [];

      if (templateEntry?.templateVersion || meta?.templateVersion) {
        parts.push(`模板 ${templateEntry?.templateVersion || meta?.templateVersion}`);
      }

      if (templateEntry?.syntaxVersion) {
        parts.push(`语法 ${templateEntry.syntaxVersion}`);
      }

      if (meta?.summary) {
        parts.push(meta.summary);
      }

      return parts.join(" · ");
    }

    function ensureModePromptViewerDialog() {
      if (typeof document === "undefined") {
        return null;
      }

      if (modePromptViewerDialog) {
        return modePromptViewerDialog;
      }

      const dialog = document.createElement("div");
      dialog.id = "modePromptViewerDialog";
      dialog.className = "formula-editor-backdrop";
      dialog.hidden = true;
      dialog.innerHTML = `
        <section class="formula-editor-panel mode-prompt-viewer-panel" role="dialog" aria-modal="true" aria-labelledby="modePromptViewerTitle">
          <div class="formula-editor-head">
            <div>
              <h2 id="modePromptViewerTitle" class="formula-editor-title">模式提示词查看器</h2>
              <p class="formula-editor-note">左侧切换模式，右侧查看完整 API 提示词，方便逐个测试。</p>
            </div>
            <button type="button" class="formula-editor-close" data-mode-prompt-close aria-label="关闭">×</button>
          </div>
          <div class="mode-prompt-viewer-layout">
            <aside class="mode-prompt-viewer-sidebar">
              <div id="modePromptViewerModeList" class="mode-prompt-viewer-mode-list" role="listbox" aria-label="模式提示词列表"></div>
            </aside>
            <div class="mode-prompt-viewer-main">
              <div class="mode-prompt-viewer-toolbar">
                <div>
                  <p id="modePromptViewerActiveMode" class="mode-prompt-viewer-active-mode">提示词加载中</p>
                  <p id="modePromptViewerMeta" class="mode-prompt-viewer-meta-text">请稍候…</p>
                </div>
                <div class="mode-prompt-viewer-actions">
                  <button type="button" data-mode-prompt-apply>切换到这个模式</button>
                  <button type="button" data-mode-prompt-copy>复制提示词</button>
                  <button type="button" data-mode-prompt-refresh>重新加载</button>
                </div>
              </div>
              <p id="modePromptViewerStatus" class="mode-prompt-viewer-status" aria-live="polite"></p>
              <textarea id="modePromptViewerContent" class="formula-editor-input mode-prompt-viewer-content" readonly spellcheck="false"></textarea>
            </div>
          </div>
        </section>
      `;

      const closeDialog = () => {
        dialog.hidden = true;
      };

      dialog.querySelectorAll("[data-mode-prompt-close]").forEach((button) => {
        button.addEventListener("click", closeDialog);
      });

      dialog.addEventListener("click", (event) => {
        if (event.target === dialog) {
          closeDialog();
        }
      });

      dialog.querySelector("[data-mode-prompt-apply]")?.addEventListener("click", () => {
        const selectedModeId = sanitizeModeId(modePromptViewerSelectedMode);

        if (selectedModeId !== sanitizeModeId(getCurrentModeId())) {
          switchMode(selectedModeId);
          flashStatus(`已切换为${getModeMeta(selectedModeId)?.title || selectedModeId}，可以直接测试`);
        } else {
          flashStatus("当前已经是这个模式");
        }
      });

      dialog.querySelector("[data-mode-prompt-copy]")?.addEventListener("click", async () => {
        const content = dialog.querySelector("#modePromptViewerContent");

        try {
          await copyTextToClipboard(content?.value || "");
          flashStatus("提示词已复制");
        } catch (error) {
          flashStatus(error && error.message ? error.message : "复制失败，请手动复制");
        }
      });

      dialog.querySelector("[data-mode-prompt-refresh]")?.addEventListener("click", () => {
        void loadModePromptViewerMode(modePromptViewerSelectedMode, { forceSingleReload: true });
      });

      document.addEventListener("keydown", (event) => {
        if (dialog.hidden) {
          return;
        }

        if (event.key === "Escape") {
          event.preventDefault();
          closeDialog();
        }
      });

      document.body.appendChild(dialog);
      modePromptViewerDialog = dialog;
      return dialog;
    }

    function renderModePromptViewerModeList(dialog) {
      const list = dialog?.querySelector("#modePromptViewerModeList");

      if (!list) {
        return;
      }

      list.replaceChildren(
        ...Object.entries(getModeMetadataMap())
          .sort((left, right) => (left[1].sort || 1000) - (right[1].sort || 1000) || left[0].localeCompare(right[0]))
          .map(([modeId, meta]) => {
            const button = document.createElement("button");
            const title = document.createElement("p");
            const note = document.createElement("p");

            button.type = "button";
            button.className = "mode-prompt-viewer-mode";
            button.dataset.modePromptMode = modeId;
            button.setAttribute("role", "option");
            button.title = meta.title || modeId;

            title.className = "mode-prompt-viewer-mode-title";
            title.textContent = meta.title || modeId;
            note.className = "mode-prompt-viewer-mode-meta";
            note.textContent = meta.templateVersion
              ? `模板 ${meta.templateVersion}`
              : (meta.summary || "点击查看完整提示词");

            button.append(title, note);
            button.addEventListener("click", () => {
              void loadModePromptViewerMode(modeId, { forceSingleReload: true });
            });
            return button;
          }),
      );
    }

    function syncModePromptViewerSelection(dialog) {
      if (!dialog) {
        return;
      }

      Array.from(dialog.querySelectorAll("[data-mode-prompt-mode]")).forEach((button) => {
        const modeId = button.getAttribute("data-mode-prompt-mode") || "";
        const isSelected = modeId === modePromptViewerSelectedMode;
        const isCurrent = modeId === sanitizeModeId(getCurrentModeId());
        button.classList.toggle("is-active", isSelected);
        button.classList.toggle("is-current", isCurrent);
        button.setAttribute("aria-selected", String(isSelected));
      });

      const applyButton = dialog.querySelector("[data-mode-prompt-apply]");

      if (applyButton) {
        const isCurrent = sanitizeModeId(modePromptViewerSelectedMode) === sanitizeModeId(getCurrentModeId());
        applyButton.disabled = isCurrent;
        applyButton.textContent = isCurrent ? "当前已使用该模式" : "切换到这个模式";
      }
    }

    function updateModePromptViewerHeader(dialog, templateEntry = null) {
      if (!dialog) {
        return;
      }

      const resolvedModeId = sanitizeModeId(modePromptViewerSelectedMode || getCurrentModeId());
      const meta = getModeMeta(resolvedModeId);
      const activeMode = dialog.querySelector("#modePromptViewerActiveMode");
      const metaText = dialog.querySelector("#modePromptViewerMeta");

      if (activeMode) {
        activeMode.textContent = templateEntry?.modeTitle || meta?.title || resolvedModeId;
      }

      if (metaText) {
        metaText.textContent = formatModePromptMeta(templateEntry, resolvedModeId) || "正在准备提示词信息";
      }
    }

    async function loadModePromptViewerMode(modeId, openOptions = {}) {
      const dialog = ensureModePromptViewerDialog();
      const content = dialog?.querySelector("#modePromptViewerContent");
      const status = dialog?.querySelector("#modePromptViewerStatus");
      const resolvedModeId = sanitizeModeId(modeId);
      const loadToken = ++modePromptViewerLoadToken;

      modePromptViewerSelectedMode = resolvedModeId;
      syncModePromptViewerSelection(dialog);
      updateModePromptViewerHeader(dialog, modePromptTemplateCache[resolvedModeId] || null);

      if (status) {
        status.textContent = `正在加载 ${getModeMeta(resolvedModeId)?.title || resolvedModeId} 的提示词…`;
      }

      if (content) {
        content.setAttribute("aria-busy", "true");
      }

      try {
        const templateEntry = await ensureModePromptTemplate(resolvedModeId, openOptions);

        if (loadToken !== modePromptViewerLoadToken) {
          return;
        }

        updateModePromptViewerHeader(dialog, templateEntry);
        if (content) {
          content.value = templateEntry.template || "";
          content.removeAttribute("aria-busy");
        }
        if (status) {
          status.textContent = "已加载完整提示词，可继续切换模式逐个测试。";
        }
        syncModePromptViewerSelection(dialog);
      } catch (error) {
        if (loadToken !== modePromptViewerLoadToken) {
          return;
        }

        if (content) {
          content.value = "";
          content.removeAttribute("aria-busy");
        }
        if (status) {
          status.textContent = error && error.message ? error.message : "提示词加载失败，请重试。";
        }
        flashStatus(error && error.message ? error.message : "提示词加载失败，请重试");
      }
    }

    async function openModePromptViewer(openOptions = {}) {
      const dialog = ensureModePromptViewerDialog();

      if (!dialog) {
        return;
      }

      dialog.hidden = false;
      renderModePromptViewerModeList(dialog);

      if (openOptions.prefetchAll) {
        ensureModePromptTemplates(Boolean(openOptions.forceReload)).catch((error) => {
          console.warn(error);
        });
      }

      await loadModePromptViewerMode(openOptions.modeId || getCurrentModeId(), openOptions);
    }

    function bind() {
      if (buttonsBound) {
        return;
      }

      buttonsBound = true;

      viewCurrentModePromptBtn?.addEventListener("click", () => {
        openModePromptViewer({
          modeId: getCurrentModeId(),
          forceSingleReload: true,
        }).catch((error) => {
          console.error(error);
          flashStatus(error && error.message ? error.message : "提示词加载失败，请重试");
        });
      });

      viewAllModePromptsBtn?.addEventListener("click", () => {
        openModePromptViewer({
          modeId: getCurrentModeId(),
          prefetchAll: true,
          forceReload: true,
        }).catch((error) => {
          console.error(error);
          flashStatus(error && error.message ? error.message : "提示词加载失败，请重试");
        });
      });
    }

    function sync() {
      modePromptViewerSelectedMode = sanitizeModeId(modePromptViewerSelectedMode || getCurrentModeId());
      syncModePromptPanel();

      if (modePromptViewerDialog && !modePromptViewerDialog.hidden) {
        syncModePromptViewerSelection(modePromptViewerDialog);
        updateModePromptViewerHeader(
          modePromptViewerDialog,
          modePromptTemplateCache[modePromptViewerSelectedMode] || null,
        );
      }
    }

    sync();

    return {
      bind,
      openViewer: openModePromptViewer,
      sync,
    };
  }

  const api = {
    createModePromptController,
  };

  global.LayoutForXhsModePrompts = api;

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this);
