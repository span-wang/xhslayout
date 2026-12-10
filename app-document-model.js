(function attachDocumentModel(root, factory) {
  if (typeof module !== "undefined" && module.exports) {
    module.exports = factory(require("./app-markdown.js"), require("./app-markdown-inline.js"));
    return;
  }

  root.LayoutForXhsDocumentModel = factory(root.LayoutForXhsMarkdown || {}, root.LayoutForXhsMarkdownInline);
})(typeof globalThis !== "undefined" ? globalThis : this, function createDocumentModelModule(markdownPipeline, { parseInlineNodes }) {
  function normalizeMarkdown(value) {
    return String(value || "").replace(/\r\n?/g, "\n").trimEnd();
  }

  function readDisplayMath(lines, index) {
    const line = lines[index].trim();
    const fence = line.startsWith("$$") ? ["$$", "$$"]
      : line === "\\[" || (line.startsWith("\\[") && line.endsWith("\\]")) ? ["\\[", "\\]"] : null;
    if (!fence) return null;
    const [open, close] = fence;
    const first = line.slice(open.length);
    if (first.endsWith(close)) return { text: first.slice(0, -close.length).trim(), end: index + 1 };
    const parts = [first];
    for (let next = index + 1; next < lines.length; next += 1) {
      const rest = lines[next].trimEnd();
      if (rest.endsWith(close)) return { text: [...parts, rest.slice(0, -close.length)].join("\n").trim(), end: next + 1 };
      parts.push(rest);
    }
    return null;
  }

  function splitTableRow(row) {
    const cells = [];
    let start = 1;
    for (let index = 1; index < row.length - 1; index += 1) {
      if (row[index] === "|" && !isEscaped(row, index)) {
        cells.push(row.slice(start, index).trim().replace(/\\\|/g, "|"));
        start = index + 1;
      }
    }
    return [...cells, row.slice(start, -1).trim().replace(/\\\|/g, "|")];
  }

  function parseStyledText(source) {
    const { text, style } = markdownPipeline.extractLeadingBlockDirectives(source);
    return { style, inlines: parseInlineNodes(text) };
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

      const math = readDisplayMath(lines, index);
      if (math) {
        blocks.push({ type: "math", text: math.text });
        index = math.end;
        continue;
      }

      if (/^#{1,4}\s+/.test(trimmed)) {
        blocks.push({
          type: "heading",
          level: Math.min(4, trimmed.match(/^#+/)[0].length),
          ...parseStyledText(trimmed.replace(/^#{1,4}\s+/, "")),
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
          title: title ? parseStyledText(title) : null,
          blocks: splitBlocks(body.join("\n")),
        });
        continue;
      }

      if (/^>\s?/.test(trimmed)) {
        const quoteLines = [];
        while (index < lines.length && /^>\s?/.test(lines[index].trim())) {
          quoteLines.push(lines[index].trimStart().replace(/^>\s?/, ""));
          index += 1;
        }

        blocks.push({
          type: "blockquote",
          blocks: splitBlocks(quoteLines.join("\n")),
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

          items.push(parseStyledText(current.replace(ordered ? /^\d+\.\s+/ : /^[-*+]\s+/, "")));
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

        const rows = tableLines.map(splitTableRow);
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

      const { text, style } = markdownPipeline.extractLeadingBlockDirectives(line);
      index += 1;
      if (!text.trim() && Object.values(style).every((value) => value === "")) continue;

      const paragraphLines = text.trim() ? [text] : [];
      while (index < lines.length) {
        const current = lines[index];
        const currentTrimmed = current.trim();
        if (!currentTrimmed) {
          index += 1;
          break;
        }
        if (
          /^#{1,4}\s+/.test(currentTrimmed)
          || /^\$\$/.test(currentTrimmed)
          || currentTrimmed === "\\["
          || (currentTrimmed.startsWith("\\[") && currentTrimmed.endsWith("\\]"))
          || /^```/.test(currentTrimmed)
          || /^:::[a-zA-Z][\w-]*/.test(currentTrimmed)
          || /^>\s?/.test(currentTrimmed)
          || /^[-*+]\s+/.test(currentTrimmed)
          || /^\d+\.\s+/.test(currentTrimmed)
          || /^\|.+\|$/.test(currentTrimmed)
          || /^!\[[^\]]*\]\([^)]+\)/.test(currentTrimmed)
          || /^---+$/.test(currentTrimmed)
          || markdownPipeline.extractLeadingBlockDirectives(current).text !== current
        ) {
          break;
        }

        paragraphLines.push(current);
        index += 1;
      }

      if (paragraphLines.length) {
        blocks.push({
          type: "paragraph",
          style,
          inlines: parseInlineNodes(paragraphLines.join("\n")),
        });
      }
    }

    return blocks;
  }

  function isEscaped(source, index) {
    let slashes = 0;
    while (source[--index] === "\\") slashes += 1;
    return slashes % 2 === 1;
  }

  const MATH_SYMBOLS = Object.freeze({
    alpha: "α", beta: "β", gamma: "γ", delta: "δ", epsilon: "ε", theta: "θ", lambda: "λ", mu: "μ",
    pi: "π", rho: "ρ", sigma: "σ", phi: "φ", omega: "ω", Delta: "Δ", Sigma: "Σ", Omega: "Ω",
    times: "×", cdot: "⋅", div: "÷", pm: "±", le: "≤", leq: "≤", ge: "≥", geq: "≥", neq: "≠",
    approx: "≈", infty: "∞", to: "→", in: "∈", sin: "sin", cos: "cos", tan: "tan", log: "log", ln: "ln",
  });

  // A deliberately bounded LaTeX subset; unsupported formulas stay intact as source.
  function parseWordMath(value) {
    const source = String(value || "").trim();
    if (!source || source.length > 4096) return null;
    let index = 0;
    const skipSpace = () => { while (/\s/.test(source[index] || "")) index += 1; };
    const invalid = () => { throw new Error("Unsupported LaTeX"); };
    function sequence(close, depth) {
      if (depth > 24) invalid();
      const result = [];
      skipSpace();
      while (index < source.length && source[index] !== close) {
        const base = atom(depth);
        const scripts = {};
        skipSpace();
        while (source[index] === "^" || source[index] === "_") {
          const key = source[index++] === "^" ? "sup" : "sub";
          if (scripts[key]) invalid();
          scripts[key] = atom(depth + 1);
          skipSpace();
        }
        result.push(scripts.sup || scripts.sub ? { type: "script", base, ...scripts } : base);
      }
      if (close && source[index++] !== close) invalid();
      return result;
    }
    function group(depth, required = false) {
      skipSpace();
      if (source[index] !== "{") {
        if (required) invalid();
        return [atom(depth)];
      }
      index += 1;
      return sequence("}", depth + 1);
    }
    function atom(depth) {
      if (depth > 24) invalid();
      skipSpace();
      const char = source[index];
      if (!char) invalid();
      if (char === "{") return { type: "group", children: group(depth) };
      index += 1;
      if (char === "\\") {
        const command = /^[a-zA-Z]+/.exec(source.slice(index))?.[0];
        if (!command) {
          const escaped = source[index++];
          if (escaped && "{}_%#$&".includes(escaped)) return { type: "text", text: escaped };
          invalid();
        }
        index += command.length;
        if (command === "frac") return { type: "fraction", numerator: group(depth + 1, true), denominator: group(depth + 1, true) };
        if (command === "sqrt") {
          skipSpace();
          const degree = source[index] === "[" ? (++index, sequence("]", depth + 1)) : undefined;
          return { type: "root", degree, children: group(depth + 1) };
        }
        if (Object.hasOwn(MATH_SYMBOLS, command)) return { type: "text", text: MATH_SYMBOLS[command] };
        invalid();
      }
      if (/[\p{L}\p{N}\p{Sm}.,:;!?'()\[\]|+\-/*]/u.test(char) && !"^_".includes(char)) return { type: "text", text: char };
      invalid();
    }
    try {
      const nodes = sequence(null, 0);
      return nodes.length ? nodes : null;
    } catch (_error) {
      return null;
    }
  }

  function getUnsupportedWordMath(model) {
    const unsupported = [];
    const walk = (nodes) => nodes.forEach((node) => {
      if (node.type === "math" && !parseWordMath(node.text)) unsupported.push(node.text);
      if (node.children) walk(node.children);
    });
    const walkBlocks = (blocks) => blocks.forEach((block) => {
      if (block.type === "math") walk([block]);
      else if (block.type === "table") block.rows.flat().forEach((cell) => walk(parseInlineNodes(cell)));
      else if (block.type === "list") block.items.forEach((item) => walk(item.inlines));
      else {
        if (block.title) walk(block.title.inlines);
        if (block.inlines) walk(block.inlines);
        if (block.blocks) walkBlocks(block.blocks);
      }
    });
    walkBlocks(model.blocks);
    return unsupported;
  }

  function createDocumentModel(markdown, options = {}) {
    const normalized = normalizeMarkdown(markdown);
    return {
      version: "2026-12-10-document-model-v3",
      title: markdownPipeline.extractPlainMarkdownTitle(normalized, options.fallbackTitle || "未命名文档"),
      markdown: normalized,
      blocks: splitBlocks(normalized),
    };
  }

  return {
    createDocumentModel,
    parseInlineNodes,
    parseWordMath,
    getUnsupportedWordMath,
  };
});
