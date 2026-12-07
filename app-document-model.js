(function attachDocumentModel(root, factory) {
  if (typeof module !== "undefined" && module.exports) {
    module.exports = factory(require("./app-markdown.js"));
    return;
  }

  root.LayoutForXhsDocumentModel = factory(root.LayoutForXhsMarkdown || {});
})(typeof globalThis !== "undefined" ? globalThis : this, function createDocumentModelModule(markdownPipeline) {
  function normalizeMarkdown(value) {
    return String(value || "").replace(/\r\n?/g, "\n").trimEnd();
  }

  function splitBlocks(markdown) {
    const lines = normalizeMarkdown(markdown).split("\n");
    const blocks = [];
    let index = 0;

    while (index < lines.length) {
      const line = lines[index];
      const trimmed = line.trim();

      if (!trimmed) {
        index += 1;
        continue;
      }

      if (/^#{1,4}\s+/.test(trimmed)) {
        blocks.push({
          type: "heading",
          level: Math.min(4, trimmed.match(/^#+/)[0].length),
          text: trimmed.replace(/^#{1,4}\s+/, ""),
        });
        index += 1;
        continue;
      }

      if (/^```/.test(trimmed)) {
        const language = trimmed.slice(3).trim();
        const body = [];
        index += 1;

        while (index < lines.length && !/^```/.test(lines[index].trim())) {
          body.push(lines[index]);
          index += 1;
        }

        if (index < lines.length) {
          index += 1;
        }

        blocks.push({
          type: "code",
          language,
          text: body.join("\n"),
        });
        continue;
      }

      if (/^:::[a-zA-Z][\w-]*/.test(trimmed)) {
        const open = trimmed.match(/^:::([a-zA-Z][\w-]*)(?:\s+(.*))?$/);
        const blockType = open ? open[1] : "custom";
        const title = open ? String(open[2] || "").trim() : "";
        const body = [];
        index += 1;

        while (index < lines.length && lines[index].trim() !== ":::") {
          body.push(lines[index]);
          index += 1;
        }

        if (index < lines.length) {
          index += 1;
        }

        blocks.push({
          type: blockType === "answer-block" ? "answer-block" : "custom-block",
          blockType,
          title,
          text: body.join("\n").trim(),
        });
        continue;
      }

      if (/^>\s?/.test(trimmed)) {
        const quoteLines = [];
        while (index < lines.length && /^>\s?/.test(lines[index].trim())) {
          quoteLines.push(lines[index].replace(/^>\s?/, ""));
          index += 1;
        }

        blocks.push({
          type: "blockquote",
          text: quoteLines.join("\n").trim(),
        });
        continue;
      }

      if (/^[-*+]\s+/.test(trimmed) || /^\d+\.\s+/.test(trimmed)) {
        const ordered = /^\d+\.\s+/.test(trimmed);
        const items = [];

        while (index < lines.length) {
          const current = lines[index].trim();
          if (!(ordered ? /^\d+\.\s+/.test(current) : /^[-*+]\s+/.test(current))) {
            break;
          }

          items.push(current.replace(ordered ? /^\d+\.\s+/ : /^[-*+]\s+/, ""));
          index += 1;
        }

        blocks.push({
          type: "list",
          ordered,
          items,
        });
        continue;
      }

      if (/^\|.+\|$/.test(trimmed) && index + 1 < lines.length && /^\|(?:\s*:?-+:?\s*\|)+\s*$/.test(lines[index + 1].trim())) {
        const tableLines = [trimmed];
        index += 2;
        while (index < lines.length && /^\|.+\|$/.test(lines[index].trim())) {
          tableLines.push(lines[index].trim());
          index += 1;
        }

        const rows = tableLines.map((row) => row.replace(/^\||\|$/g, "").split("|").map((cell) => cell.trim()));
        blocks.push({
          type: "table",
          rows,
        });
        continue;
      }

      if (/^!\[[^\]]*\]\([^)]+\)/.test(trimmed)) {
        const match = trimmed.match(/^!\[([^\]]*)\]\(([^)\s]+)(?:\s+"([^"]+)")?\)$/);
        blocks.push({
          type: "image",
          alt: match ? match[1] : "",
          src: match ? match[2] : "",
          title: match ? (match[3] || "") : "",
        });
        index += 1;
        continue;
      }

      if (/^---+$/.test(trimmed)) {
        blocks.push({ type: "divider" });
        index += 1;
        continue;
      }

      const paragraphLines = [line];
      index += 1;
      while (index < lines.length) {
        const current = lines[index];
        const currentTrimmed = current.trim();
        if (!currentTrimmed) {
          index += 1;
          break;
        }
        if (
          /^#{1,4}\s+/.test(currentTrimmed)
          || /^```/.test(currentTrimmed)
          || /^:::[a-zA-Z][\w-]*/.test(currentTrimmed)
          || /^>\s?/.test(currentTrimmed)
          || /^[-*+]\s+/.test(currentTrimmed)
          || /^\d+\.\s+/.test(currentTrimmed)
          || /^\|.+\|$/.test(currentTrimmed)
          || /^!\[[^\]]*\]\([^)]+\)/.test(currentTrimmed)
          || /^---+$/.test(currentTrimmed)
        ) {
          break;
        }

        paragraphLines.push(current);
        index += 1;
      }

      blocks.push({
        type: "paragraph",
        inlines: parseInlineNodes(paragraphLines.join("\n")),
      });
    }

    return blocks;
  }

  function parseInlineNodes(text) {
    const source = String(text || "");
    const nodes = [];
    const tokenPattern = /\{\{(red|blue|green|gold|brush-glow|brush-mist|brush-underline|brush-tag|blank):([\s\S]*?)\}\}/g;
    let lastIndex = 0;
    let match = tokenPattern.exec(source);

    while (match) {
      if (match.index > lastIndex) {
        nodes.push({
          type: "text",
          text: source.slice(lastIndex, match.index),
        });
      }

      const tokenType = match[1];
      const tokenValue = match[2];

      if (tokenType === "blank") {
        const blankParts = tokenValue.split("|");
        nodes.push({
          type: "blank",
          text: blankParts[0] || "",
          length: blankParts[1] || "",
        });
      } else {
        nodes.push({
          type: "mark",
          mark: tokenType,
          text: tokenValue,
        });
      }

      lastIndex = match.index + match[0].length;
      match = tokenPattern.exec(source);
    }

    if (lastIndex < source.length) {
      nodes.push({
        type: "text",
        text: source.slice(lastIndex),
      });
    }

    return nodes.length ? nodes : [{ type: "text", text: source }];
  }

  function createDocumentModel(markdown, options = {}) {
    const normalized = normalizeMarkdown(markdown);
    return {
      version: "2026-06-03-document-model-v1",
      title: typeof markdownPipeline.extractMarkdownTitle === "function"
        ? markdownPipeline.extractMarkdownTitle(normalized, options.fallbackTitle || "未命名文档")
        : (options.fallbackTitle || "未命名文档"),
      markdown: normalized,
      blocks: splitBlocks(normalized),
    };
  }

  return {
    createDocumentModel,
    parseInlineNodes,
  };
});
