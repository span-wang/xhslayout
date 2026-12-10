(function attachMarkdownInline(root, factory) {
  if (typeof module !== "undefined" && module.exports) {
    module.exports = factory(require("./vendor/markdown-it/markdown-it.min.js"));
    return;
  }
  root.LayoutForXhsMarkdownInline = factory(root.markdownit);
})(typeof globalThis !== "undefined" ? globalThis : this, function createMarkdownInline(markdownIt) {
  // Use the same local markdown-it build in the browser and in Node.
  const parser = markdownIt({ html: false, maxNesting: 24 });
  parser.disable(["image", "autolink"]);

  const CUSTOM_OPEN = /\{\{(?:(text-style) ([^:{}\n]*):|(chem|red|blue|green|gold|brush-(?:glow|mist|underline|tag)|blank|code|bold|italic|underline|strike|highlight):)/y;
  const BLANK_LENGTH = /^(\d+(?:\.\d+)?)(ch|px|em|rem)?$/i;
  const MATH_LIKE = /\\[A-Za-z]+|[_^{}=<>+\-*/]/;

  function isEscaped(source, index) {
    let slashes = 0;
    while (source[--index] === "\\") slashes += 1;
    return slashes % 2 === 1;
  }

  function findDelimiter(source, marker, start, limit) {
    for (let end = source.indexOf(marker, start); end !== -1 && end + marker.length <= limit;
      end = source.indexOf(marker, end + marker.length)) {
      if (!isEscaped(source, end)) return end;
    }
    return -1;
  }

  function readMath(source, start, limit) {
    const first = source[start];
    if (first === "\\") {
      const second = source[start + 1];
      if (second === "(" || second === "[") {
        const end = findDelimiter(source, second === "(" ? "\\)" : "\\]", start + 2, limit);
        if (end === -1) return null;
        const text = source.slice(start + 2, end).trim();
        if (text && (second === "(" || MATH_LIKE.test(text) || /^[a-z]\d*$|^[-+]?\d+(?:\.\d+)?$/.test(text))) {
          return { text, end: end + 2 };
        }
        return null;
      }
      if (second !== "c" && second !== "p") return null;
      const command = /\\(?:ce|pu)[ \t]*\{/y;
      command.lastIndex = start;
      if (!command.test(source)) return null;
      const body = command.lastIndex;
      let depth = 1;
      for (let end = body; end < limit; end += 1) {
        if (source[end] === "\\") end += 1;
        else if (source[end] === "{") depth += 1;
        else if (source[end] === "}" && --depth === 0) {
          return { text: source.slice(start, end + 1), chemSource: source.slice(body, end), end: end + 1 };
        }
      }
      return null;
    }
    if (first !== "$" || source[start - 1] === "$") return null;
    const marker = source[start + 1] === "$" ? "$$" : "$";
    const contentStart = start + marker.length;
    const end = findDelimiter(source, marker, contentStart, limit);
    if (end === -1) return null;
    const raw = source.slice(contentStart, end);
    const text = raw.trim();
    return text && !raw.includes("\n") && (text === raw || MATH_LIKE.test(text))
      ? { text, end: end + marker.length } : null;
  }

  function findCodeEnd(source, start, limit) {
    for (let i = start; i + 1 < limit; i += 1) {
      if (source[i] === "\\") i += 1;
      else if (source.startsWith("}}", i)) return i;
    }
    return -1;
  }

  // A bracket scan only locates the end of our custom token; it doesn't rewrite
  // content. Code, escapes and math can contain literal braces and are opaque.
  function findCustomEnd(state, start, mark) {
    const { src, posMax } = state;
    if (mark === "code") return findCodeEnd(src, start, posMax);
    const scopes = [mark === "chem"];
    let braceDepth = 0;
    for (let i = start; i < posMax; i += 1) {
      const ch = src[i];
      const inChem = scopes[scopes.length - 1];
      if (!inChem && ch === "`") {
        const pos = state.pos;
        state.pos = i;
        parser.inline.skipToken(state);
        i = state.pos - 1;
        state.pos = pos;
        continue;
      }
      if (!inChem && (ch === "$" || ch === "\\")) {
        const math = readMath(src, i, posMax);
        if (math) {
          i = math.end - 1;
          continue;
        }
      }
      if (ch === "\\") i += 1;
      else if (!inChem && src.startsWith("{{", i)) {
        if (src.startsWith("{{code:", i)) {
          const close = findCodeEnd(src, i + 7, posMax);
          if (close !== -1) {
            i = close + 1;
            continue;
          }
        }
        const chem = src.startsWith("{{chem:", i);
        scopes.push(chem);
        i += chem ? 6 : 1;
      } else if (inChem && ch === "{") braceDepth += 1;
      else if (inChem && ch === "}" && braceDepth) braceDepth -= 1;
      else if (ch === "}" && src[i + 1] === "}" && i + 1 < posMax) {
        scopes.pop();
        if (!scopes.length) return i;
        i += 1;
      }
    }
    return -1;
  }

  parser.inline.ruler.before("escape", "layout_inline", (state, silent) => {
    const { src, pos, posMax } = state;
    const ch = src[pos];
    let node;
    let end;
    if (ch === "$" || ch === "\\") {
      const math = readMath(src, pos, posMax);
      if (!math) return false;
      ({ end, ...node } = math);
      node.type = "math";
    } else if (ch === "{" && src[pos + 1] === "{") {
      CUSTOM_OPEN.lastIndex = pos;
      const opener = CUSTOM_OPEN.exec(src);
      if (!opener || CUSTOM_OPEN.lastIndex >= posMax) return false;
      const start = CUSTOM_OPEN.lastIndex;
      const mark = opener[1] ? `text-style ${opener[2]}` : opener[3];
      const close = findCustomEnd(state, start, mark);
      if (close === -1) return false;
      end = close + 2;
      if (!silent) {
        const body = src.slice(start, close);
        if (mark === "chem") node = { type: "math", text: `\\ce{${body.trim()}}`, chemSource: body.trim() };
        else if (mark === "code") node = { type: "code", text: body.replace(/\\([\\{}])/g, "$1") };
        else if (mark === "blank") {
          const separator = body.lastIndexOf("|");
          const length = separator !== -1 && !isEscaped(body, separator) ? body.slice(separator + 1).trim() : "";
          node = BLANK_LENGTH.test(length)
            ? { type: "blank", text: body.slice(0, separator).trimEnd(), length }
            : { type: "blank", text: body, length: "" };
        } else node = { type: "mark", mark, text: body };
      }
    } else if (ch === "<") {
      const breakTag = /<br\s*\/?>/iy;
      breakTag.lastIndex = pos;
      if (!breakTag.test(src) || breakTag.lastIndex > posMax) return false;
      end = breakTag.lastIndex;
      node = { type: "break" };
    } else return false;

    if (!silent) state.push("layout_inline", "", 0).meta = node;
    state.pos = end;
    return true;
  });

  // Pair ++ and == with markdown-it's delimiter machinery so they nest with
  // emphasis and never run over code, link destinations or generated HTML.
  const PAIR_MARKS = { 43: "underline", 61: "highlight" };
  parser.inline.ruler.before("emphasis", "layout_pairs", (state, silent) => {
    const marker = state.src.charCodeAt(state.pos);
    if (silent || !PAIR_MARKS[marker]) return false;
    const { length, can_open, can_close } = state.scanDelims(state.pos, true);
    if (length < 2) return false;
    const char = String.fromCharCode(marker);
    if (length % 2) state.push("text", "", 0).content = char;
    for (let i = length % 2; i < length; i += 2) {
      state.push("text", "", 0).content = char.repeat(2);
      state.delimiters.push({ marker, length: 0, token: state.tokens.length - 1, end: -1, open: can_open, close: can_close });
    }
    state.pos += length;
    return true;
  });
  parser.inline.ruler2.after("balance_pairs", "layout_pairs", (state) => {
    for (const delimiters of [state.delimiters, ...state.tokens_meta.map((meta) => meta?.delimiters)]) {
      if (!delimiters) continue;
      for (const start of delimiters) {
        const mark = PAIR_MARKS[start.marker];
        if (!mark || start.end === -1) continue;
        Object.assign(state.tokens[start.token], { type: "layout_mark_open", nesting: 1, meta: mark, content: "" });
        Object.assign(state.tokens[delimiters[start.end].token], { type: "layout_mark_close", nesting: -1, content: "" });
      }
    }
  });

  const STANDARD_MARKS = { strong_open: "bold", em_open: "italic", s_open: "strike" };
  function parseInlineNodes(text, depth = 0, inLink = false) {
    const source = String(text ?? "");
    if (!source) return [];
    if (depth >= 24) return [{ type: "text", text: source }];
    const tokens = [];
    parser.inline.parse(source, parser, {}, tokens);
    const nodes = [];
    const stack = [nodes];
    let linkDepth = inLink ? 1 : 0;
    for (const token of tokens) {
      const target = stack[stack.length - 1];
      // Beyond the nesting budget, preserve text without adding more wrappers.
      const canNest = depth + stack.length < 24;
      if (token.nesting === -1) {
        if (token.type === "link_close") linkDepth -= 1;
        stack.pop();
      } else if (token.nesting === 1) {
        const isLink = token.type === "link_open";
        if (canNest && (!isLink || !linkDepth)) {
          const children = [];
          target.push(isLink ? { type: "link", url: token.attrGet("href"), children }
            : { type: "mark", mark: STANDARD_MARKS[token.type] || token.meta, children });
          stack.push(children);
        } else stack.push(target);
        if (isLink) linkDepth += 1;
      } else if (token.type === "layout_inline") {
        const node = token.meta;
        if (node.type === "blank" || node.type === "mark") {
          const children = parseInlineNodes(node.text, Math.min(24, depth + stack.length), linkDepth > 0);
          target.push(node.type === "blank" ? { ...node, children } : { type: "mark", mark: node.mark, children });
        } else target.push(node);
      } else if (token.type === "code_inline") target.push({ type: "code", text: token.content });
      else if (token.type === "softbreak" || token.type === "hardbreak") target.push({ type: "break" });
      else if (token.content) target.push({ type: "text", text: token.content });
    }
    return nodes;
  }

  function serializeCodeSpan(value) {
    const text = String(value ?? "");
    // An explicit boundary also works for adjacent code runs after a style is cleared.
    return `{{code:${text.replace(/\r?\n/g, " ").replace(/[\\{}]/g, "\\$&")}}}`;
  }

  return { parseInlineNodes, serializeCodeSpan };
});
