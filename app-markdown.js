// Markdown 渲染适配层：收拢语法能力暴露，避免页面层直接耦合 app-core.js 的内部实现。
(function attachMarkdownPipeline(root, factory) {
  if (typeof module !== "undefined" && module.exports) {
    module.exports = factory(require("./app-core.js"));
    return;
  }

  root.LayoutForXhsMarkdown = factory(root || {});
})(typeof globalThis !== "undefined" ? globalThis : this, function createMarkdownPipelineModule(source) {
  const PIPELINE_VERSION = "2026-05-23-markdown-pipeline-v2";
  const MARKDOWN_SYNTAX_SPEC = Object.freeze({
    standard: Object.freeze([
      "heading",
      "paragraph",
      "blockquote",
      "unordered-list",
      "ordered-list",
      "code-fence",
      "table",
      "image",
      "horizontal-rule",
    ]),
    extensions: Object.freeze({
      inline: Object.freeze([
        "{{red:内容}}",
        "{{blue:内容}}",
        "{{green:内容}}",
        "{{gold:内容}}",
        "{{brush-glow:内容}}",
        "{{brush-mist:内容}}",
        "{{brush-underline:内容}}",
        "{{brush-tag:内容}}",
        "{{blank:答案|长度}}",
        "{{chem:公式}}",
      ]),
      block: Object.freeze([
        ":::mindmap 标题",
        ":::answer-block 标题",
        ":::brush-tag",
        ":::brush-mist",
        ":::brush-glow",
        ":::brush-underline",
      ]),
      math: Object.freeze([
        "$...$",
        "$$...$$",
        "\\(...\\)",
        "\\[...\\]",
      ]),
    }),
  });

  function fallbackNormalizeMarkdown(value) {
    return String(value == null ? "" : value).replace(/\r\n?/g, "\n").trimEnd();
  }

  function resolveFunction(runtimeSource, name) {
    if (runtimeSource && typeof runtimeSource[name] === "function") {
      return runtimeSource[name].bind(runtimeSource);
    }

    if (
      typeof globalThis !== "undefined"
      && globalThis !== runtimeSource
      && typeof globalThis[name] === "function"
    ) {
      return globalThis[name].bind(globalThis);
    }

    return null;
  }

  function createMarkdownPipeline(runtimeSource = {}) {
    const renderMarkdown = resolveFunction(runtimeSource, "renderMarkdown");
    const extractTitle = resolveFunction(runtimeSource, "extractTitle");
    const extractPlainTitle = resolveFunction(runtimeSource, "getLayoutHistoryTitle");
    const extractBlockDirectives = resolveFunction(runtimeSource, "extractLeadingBlockDirectives");
    const applyPreviewSourcePatchesToMarkdown = resolveFunction(runtimeSource, "applyPreviewSourcePatchesToMarkdown");
    const getPreviewSourcePatchBlock = resolveFunction(runtimeSource, "getPreviewSourcePatchBlock");
    const collectPreviewSourcePatchBlocksFromRange = resolveFunction(runtimeSource, "collectPreviewSourcePatchBlocksFromRange");
    const getSourcePatchLineNumber = resolveFunction(runtimeSource, "getSourcePatchLineNumber");
    const normalizeMarkdown = resolveFunction(runtimeSource, "normalizeMarkdown");
    const buildExportHtml = resolveFunction(runtimeSource, "buildExportHtml");
    const buildExportDocumentHtml = resolveFunction(runtimeSource, "buildExportDocumentHtml");
    const buildExportDocumentHtmlFromPreview = resolveFunction(runtimeSource, "buildExportDocumentHtmlFromPreview");
    const createDocumentModel = resolveFunction(runtimeSource, "createDocumentModel");

    return {
      version: PIPELINE_VERSION,
      syntaxSpec: MARKDOWN_SYNTAX_SPEC,
      createMarkdownRenderOptions(options = {}) {
        return {
          sourceMode: options.sourceMode ?? options.mode ?? "",
          ...options,
        };
      },
      renderMarkdownToHtml(markdown, options = {}) {
        if (!renderMarkdown) {
          throw new Error("Markdown 渲染器未就绪：缺少 renderMarkdown 实现。");
        }

        return renderMarkdown(markdown, this.createMarkdownRenderOptions(options));
      },
      extractMarkdownTitle(markdown, fallback = "未命名文档") {
        const extracted = extractTitle ? String(extractTitle(markdown) || "").trim() : "";
        return extracted || String(fallback || "未命名文档").trim() || "未命名文档";
      },
      extractPlainMarkdownTitle(markdown, fallback) {
        return extractPlainTitle ? extractPlainTitle(markdown, fallback) : this.extractMarkdownTitle(markdown, fallback);
      },
      extractLeadingBlockDirectives(text) {
        return extractBlockDirectives ? extractBlockDirectives(text) : { text, style: {} };
      },
      applyPreviewSourcePatches(markdown, blocks = []) {
        if (applyPreviewSourcePatchesToMarkdown) {
          return applyPreviewSourcePatchesToMarkdown(markdown, blocks);
        }

        return {
          appliedCount: 0,
          markdown: (normalizeMarkdown || fallbackNormalizeMarkdown)(markdown),
        };
      },
      getPreviewSourcePatchBlock(target) {
        return typeof getPreviewSourcePatchBlock === "function"
          ? getPreviewSourcePatchBlock(target)
          : null;
      },
      collectPreviewSourcePatchBlocksFromRange(root, range, fallbackHost = null) {
        return typeof collectPreviewSourcePatchBlocksFromRange === "function"
          ? collectPreviewSourcePatchBlocksFromRange(root, range, fallbackHost)
          : [];
      },
      getSourcePatchLineNumber(value) {
        if (typeof getSourcePatchLineNumber === "function") {
          return getSourcePatchLineNumber(value);
        }

        const number = Number.parseInt(String(value || ""), 10);
        return Number.isFinite(number) && number > 0 ? number : 0;
      },
      buildExportHtml: typeof buildExportHtml === "function"
        ? (articleHtml, title, options = {}) => buildExportHtml(articleHtml, title, options)
        : null,
      buildExportDocumentHtml: typeof buildExportDocumentHtml === "function"
        ? (sourceCanvas, options = {}) => buildExportDocumentHtml(sourceCanvas, options)
        : null,
      buildExportDocumentHtmlFromPreview: typeof buildExportDocumentHtmlFromPreview === "function"
        ? (previewRoot, sourceCanvas, options = {}) => buildExportDocumentHtmlFromPreview(previewRoot, sourceCanvas, options)
        : null,
      createDocumentModel: typeof createDocumentModel === "function"
        ? (markdown, options = {}) => createDocumentModel(markdown, options)
        : null,
    };
  }

  const pipeline = createMarkdownPipeline(source);

  return {
    ...(source && typeof source === "object" ? source : {}),
    MARKDOWN_PIPELINE_VERSION: PIPELINE_VERSION,
    MARKDOWN_SYNTAX_SPEC,
    createMarkdownPipeline,
    ...pipeline,
  };
});
