// Markdown 运行时基础模块：收拢标准化、渲染上下文和块追踪，作为 app-core.js 进一步拆分的第一步。
(function attachMarkdownRuntime(root, factory) {
  if (typeof module !== "undefined" && module.exports) {
    module.exports = factory;
    return;
  }

  root.createLayoutForXhsMarkdownRuntime = factory;
})(typeof globalThis !== "undefined" ? globalThis : this, function createMarkdownRuntimeFactory(deps = {}) {
  function fallbackEscapeHtml(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function fallbackEscapeAttribute(value) {
    return fallbackEscapeHtml(value).replace(/`/g, "&#96;");
  }

  function fallbackSanitizeChoice(value, collection, fallback) {
    return collection && Object.prototype.hasOwnProperty.call(collection, value) ? value : fallback;
  }

  function fallbackSanitizeBlockToken(value, fallback = "") {
    const normalized = String(value == null ? "" : value)
      .trim()
      .replace(/\s+/g, "-")
      .replace(/[^a-zA-Z0-9_-]/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 80);

    return normalized || fallback;
  }

  function fallbackSanitizeBlockControl(rawControl = {}) {
    return {
      id: fallbackSanitizeBlockToken(rawControl.id || rawControl.anchor || rawControl.name || ""),
      role: fallbackSanitizeBlockToken(rawControl.role || rawControl.type || ""),
      variant: fallbackSanitizeBlockToken(rawControl.variant || rawControl.layout || ""),
    };
  }

  function resolveModeMetadata() {
    if (typeof deps.getModeMetadata === "function") {
      const value = deps.getModeMetadata();
      if (value && typeof value === "object") {
        return value;
      }
    }

    if (deps.modeMetadata && typeof deps.modeMetadata === "object") {
      return deps.modeMetadata;
    }

    return Object.freeze({ knowledge: { id: "knowledge" } });
  }

  function resolveDefaultMode() {
    const explicit = typeof deps.getDefaultMode === "function"
      ? deps.getDefaultMode()
      : deps.defaultMode;
    const normalized = String(explicit || "").trim();

    if (normalized) {
      return normalized;
    }

    const metadata = resolveModeMetadata();
    if (Object.prototype.hasOwnProperty.call(metadata, "knowledge")) {
      return "knowledge";
    }

    const firstMode = Object.keys(metadata)[0];
    return firstMode || "knowledge";
  }

  const sanitizeChoice = typeof deps.sanitizeChoice === "function"
    ? deps.sanitizeChoice
    : fallbackSanitizeChoice;
  const sanitizeBlockToken = typeof deps.sanitizeBlockToken === "function"
    ? deps.sanitizeBlockToken
    : fallbackSanitizeBlockToken;
  const sanitizeBlockControl = typeof deps.sanitizeBlockControl === "function"
    ? deps.sanitizeBlockControl
    : fallbackSanitizeBlockControl;
  const escapeAttribute = typeof deps.escapeAttribute === "function"
    ? deps.escapeAttribute
    : fallbackEscapeAttribute;

  function normalizeMarkdown(markdown) {
    return String(markdown || "").replace(/\r\n?/g, "\n").trimEnd();
  }

  function createMarkdownRenderContext(options = {}) {
    const modeMetadata = resolveModeMetadata();
    const defaultMode = resolveDefaultMode();
    const sourceMode = sanitizeChoice(options.sourceMode ?? options.mode, modeMetadata, defaultMode);
    return {
      tableSignatureCounts: options.tableSignatureCounts || Object.create(null),
      blockTracker: options.blockTracker || {
        count: 0,
        ids: Object.create(null),
      },
      lineOffset: Number.isFinite(Number(options.lineOffset)) ? Number(options.lineOffset) : 0,
      sourceMode,
    };
  }

  function normalizeMarkdownRenderContext(context = {}) {
    if (!context || typeof context !== "object") {
      return createMarkdownRenderContext();
    }

    if (!context.tableSignatureCounts) {
      context.tableSignatureCounts = Object.create(null);
    }

    if (!context.blockTracker) {
      context.blockTracker = {
        count: 0,
        ids: Object.create(null),
      };
    }

    if (!context.blockTracker.ids) {
      context.blockTracker.ids = Object.create(null);
    }

    if (!Number.isFinite(Number(context.lineOffset))) {
      context.lineOffset = 0;
    }

    context.sourceMode = sanitizeChoice(context.sourceMode ?? context.mode, resolveModeMetadata(), resolveDefaultMode());

    return context;
  }

  function createChildRenderContext(context, lineOffset) {
    const parent = normalizeMarkdownRenderContext(context);
    return {
      tableSignatureCounts: parent.tableSignatureCounts,
      blockTracker: parent.blockTracker,
      lineOffset: Number.isFinite(Number(lineOffset)) ? Number(lineOffset) : parent.lineOffset,
      sourceMode: parent.sourceMode,
    };
  }

  function getUniqueMarkdownBlockId(context, preferredId) {
    const tracker = normalizeMarkdownRenderContext(context).blockTracker;
    const base = sanitizeBlockToken(preferredId, `md-block-${String(tracker.count).padStart(3, "0")}`);
    const usedCount = tracker.ids[base] || 0;
    tracker.ids[base] = usedCount + 1;
    return usedCount ? `${base}-${usedCount + 1}` : base;
  }

  function buildMarkdownBlockTrackingAttributes(context, startIndex, nextIndex, options = {}) {
    const renderContext = normalizeMarkdownRenderContext(context);
    const control = sanitizeBlockControl(options.control);
    renderContext.blockTracker.count += 1;

    const blockIndex = renderContext.blockTracker.count;
    const blockId = getUniqueMarkdownBlockId(renderContext, control.id || `md-block-${String(blockIndex).padStart(3, "0")}`);
    const sourceStartIndex = Number.isFinite(Number(options.controlSourceIndex))
      ? Math.min(Number(options.controlSourceIndex), startIndex)
      : startIndex;
    const sourceStart = renderContext.lineOffset + sourceStartIndex + 1;
    const sourceEnd = renderContext.lineOffset + Math.max(sourceStartIndex, nextIndex - 1) + 1;
    const attrs = [
      ` data-md-block-id="${escapeAttribute(blockId)}"`,
      ` data-md-block-index="${blockIndex}"`,
      ` data-md-source-start="${sourceStart}"`,
      ` data-md-source-end="${sourceEnd}"`,
      ` data-md-source-range="${sourceStart}-${sourceEnd}"`,
    ];

    if (control.id) {
      attrs.push(` id="${escapeAttribute(blockId)}"`);
      attrs.push(` data-md-anchor="${escapeAttribute(control.id)}"`);
      attrs.push(' data-md-explicit-id="true"');
    }

    if (control.role) {
      attrs.push(` data-md-role="${escapeAttribute(control.role)}"`);
    }

    if (control.variant) {
      attrs.push(` data-md-variant="${escapeAttribute(control.variant)}"`);
    }

    return attrs.join("");
  }

  function injectMarkdownBlockTrackingAttributes(html, attrs) {
    if (!attrs) {
      return html;
    }

    return String(html || "").replace(/^(\s*<[a-zA-Z][\w:-]*)(?=[\s>])/, `$1${attrs}`);
  }

  return {
    normalizeMarkdown,
    createMarkdownRenderContext,
    normalizeMarkdownRenderContext,
    createChildRenderContext,
    getUniqueMarkdownBlockId,
    buildMarkdownBlockTrackingAttributes,
    injectMarkdownBlockTrackingAttributes,
  };
});