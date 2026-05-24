// Markdown roundtrip 基础模块：收拢预览回写所需的安全过滤、块定位、序列化与 patch 应用逻辑。
(function attachMarkdownRoundtrip(root, factory) {
  if (typeof module !== "undefined" && module.exports) {
    module.exports = factory;
    return;
  }

  root.createLayoutForXhsMarkdownRoundtrip = factory;
})(typeof globalThis !== "undefined" ? globalThis : this, function createMarkdownRoundtripFactory(deps = {}) {
  function fallbackNormalizeMarkdown(value) {
    return String(value || "").replace(/\r\n?/g, "\n").trimEnd();
  }

  function getElementNodeType() {
    return typeof Node !== "undefined" && Number.isInteger(Node.ELEMENT_NODE)
      ? Node.ELEMENT_NODE
      : 1;
  }

  function fallbackIsRangeInsideRoot(root, range) {
    if (!root || !range) {
      return false;
    }

    const common = range.commonAncestorContainer;
    const element = common && common.nodeType === getElementNodeType() ? common : common && common.parentElement;
    return Boolean(element && typeof root.contains === "function" && root.contains(element));
  }

  const normalizeMarkdown = typeof deps.normalizeMarkdown === "function"
    ? deps.normalizeMarkdown
    : fallbackNormalizeMarkdown;
  const serializeBlockNode = typeof deps.serializeBlockNode === "function"
    ? deps.serializeBlockNode
    : null;
  const isRangeInsideRoot = typeof deps.isRangeInsideRoot === "function"
    ? deps.isRangeInsideRoot
    : fallbackIsRangeInsideRoot;
  const PATCH_BLOCK_SELECTOR = "[data-md-block-id][data-md-source-start][data-md-source-end]";

  function getSourcePatchLineNumber(value) {
    const number = Number.parseInt(String(value || ""), 10);
    return Number.isFinite(number) && number > 0 ? number : 0;
  }

  function isUnsafePreviewSourcePatchBlock(block) {
    if (!block || block.nodeType !== getElementNodeType() || !block.dataset) {
      return true;
    }

    const className = String(block.className || "");
    const hasUnsafeAncestor = typeof block.closest === "function"
      ? Boolean(block.closest("[data-serialization-skip='true'], .page-sheet-header, .page-sheet-footer"))
      : false;

    return Boolean(
      block.dataset.serializationSkip === "true"
      || hasUnsafeAncestor
      || /\b(?:article-table-page-fragment|article-list-page-fragment|article-paragraph-page-fragment|question-answer-box-page-fragment)\b/.test(className)
      || /\b[\w-]*(?:fragment|continuation)[\w-]*\b/.test(className)
    );
  }

  function getPreviewSourcePatchBlock(target) {
    const base = target && target.nodeType === getElementNodeType() ? target : target?.parentElement;
    const block = base?.closest?.(PATCH_BLOCK_SELECTOR);

    if (isUnsafePreviewSourcePatchBlock(block)) {
      return null;
    }

    return block;
  }

  function collectPreviewSourcePatchBlocksFromRange(root, range, fallbackHost = null) {
    const blocks = [];
    const seen = new Set();

    const addBlock = (block) => {
      if (!block || isUnsafePreviewSourcePatchBlock(block)) {
        return;
      }

      const key = `${block.dataset.mdBlockId || ""}:${block.dataset.mdSourceStart || ""}-${block.dataset.mdSourceEnd || ""}`;
      if (!key || seen.has(key)) {
        return;
      }

      seen.add(key);
      blocks.push(block);
    };

    if (root && range && isRangeInsideRoot(root, range)) {
      const blockNodes = typeof root.querySelectorAll === "function"
        ? Array.from(root.querySelectorAll(PATCH_BLOCK_SELECTOR))
        : [];

      blockNodes.forEach((block) => {
        try {
          if (typeof range.intersectsNode === "function" && range.intersectsNode(block)) {
            addBlock(block);
          }
        } catch (_error) {
          // Ignore detached or browser-incompatible range checks.
        }
      });
    }

    if (!blocks.length) {
      addBlock(getPreviewSourcePatchBlock(fallbackHost));
    }

    return blocks;
  }

  function serializeSourcePatchBlock(block) {
    if (!serializeBlockNode || typeof block?.cloneNode !== "function") {
      return "";
    }

    const serialized = serializeBlockNode(block.cloneNode(true), 0);
    const markdown = Array.isArray(serialized)
      ? serialized.filter(Boolean).join("\n\n")
      : String(serialized || "");

    return markdown.replace(/\s+$/g, "");
  }

  function applyPreviewSourcePatchesToMarkdown(markdown, blocks) {
    const source = String(markdown || "").replace(/\r\n?/g, "\n");
    const lines = source.split("\n");
    const seen = new Set();
    const patches = [];

    (Array.isArray(blocks) ? blocks : []).forEach((block) => {
      if (isUnsafePreviewSourcePatchBlock(block)) {
        return;
      }

      const startLine = getSourcePatchLineNumber(block.dataset.mdSourceStart);
      const endLine = getSourcePatchLineNumber(block.dataset.mdSourceEnd);
      const key = `${block.dataset.mdBlockId || ""}:${startLine}-${endLine}`;

      if (!startLine || !endLine || endLine < startLine || startLine > lines.length || seen.has(key)) {
        return;
      }

      const serialized = serializeSourcePatchBlock(block);
      if (!serialized.trim()) {
        return;
      }

      seen.add(key);
      patches.push({
        startIndex: startLine - 1,
        endIndex: Math.min(endLine, lines.length),
        markdown: serialized,
      });
    });

    patches.sort((left, right) => right.startIndex - left.startIndex);

    let previousStart = Number.POSITIVE_INFINITY;
    let appliedCount = 0;
    patches.forEach((patch) => {
      if (patch.endIndex > previousStart) {
        return;
      }

      lines.splice(patch.startIndex, patch.endIndex - patch.startIndex, ...patch.markdown.split("\n"));
      previousStart = patch.startIndex;
      appliedCount += 1;
    });

    return {
      appliedCount,
      markdown: appliedCount ? normalizeMarkdown(lines.join("\n")) : normalizeMarkdown(source),
    };
  }

  return {
    getSourcePatchLineNumber,
    isUnsafePreviewSourcePatchBlock,
    getPreviewSourcePatchBlock,
    collectPreviewSourcePatchBlocksFromRange,
    serializeSourcePatchBlock,
    applyPreviewSourcePatchesToMarkdown,
  };
});