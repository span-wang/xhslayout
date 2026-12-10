// Markdown serializer 基础模块：收拢序列化 helper，作为 app-core.js 进一步拆分的下一步。
(function attachMarkdownSerializer(root, factory) {
  if (typeof module !== "undefined" && module.exports) {
    module.exports = (deps) => factory(deps, require("./app-markdown-inline.js"));
    return;
  }

  root.createLayoutForXhsMarkdownSerializer = (deps) => factory(deps, root.LayoutForXhsMarkdownInline);
})(typeof globalThis !== "undefined" ? globalThis : this, function createMarkdownSerializerFactory(deps = {}, inlineMarkdown) {
  function fallbackNormalizeRedundantHtmlBreaks(value) {
    return String(value || "");
  }

  function fallbackNormalizeMarkdown(markdown) {
    return String(markdown || "")
      .replace(/\r\n?/g, "\n")
      .trimEnd();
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

  function fallbackClampNumber(value, min, max, fallback) {
    if (value == null || (typeof value === "string" && value.trim() === "")) {
      return fallback;
    }

    const number = Number(value);

    if (!Number.isFinite(number)) {
      return fallback;
    }

    return Math.min(max, Math.max(min, number));
  }

  function fallbackSafeUrl(url) {
    const value = String(url || "").trim();

    if (!value || /^(javascript|vbscript):/i.test(value)) {
      return "#";
    }

    return value;
  }

  function fallbackNormalizeBlankLengthToken(rawLength) {
    const match = String(rawLength || "").trim().toLowerCase().match(/^(\d+(?:\.\d+)?)(ch|px|em|rem)?$/);

    if (!match) {
      return null;
    }

    const unit = match[2] || "ch";
    const min = unit === "px" ? 8 : 1;
    const max = unit === "px" ? 960 : 80;
    const value = fallbackClampNumber(match[1], min, max, null);

    if (value == null) {
      return null;
    }

    const normalizedValue = String(Number(value.toFixed(2)));

    return {
      token: match[2] ? `${normalizedValue}${unit}` : normalizedValue,
      css: `${normalizedValue}${unit}`,
    };
  }

  function fallbackGetInlineTextStyleFromElement(element) {
    if (!element || !element.dataset) {
      return {
        color: "",
        font: "",
        size: "",
      };
    }

    return {
      color: element.dataset.mdTextColor || "",
      font: element.dataset.mdTextFont || "",
      size: element.dataset.mdTextSize || "",
    };
  }

  function fallbackGetBlockTextStyleFromElement(element) {
    if (!element || !element.dataset) {
      return {
        color: "",
        font: "",
        size: "",
        align: "",
        indent: "",
        spacing: "",
      };
    }

    return {
      color: element.dataset.mdBlockColor || "",
      font: element.dataset.mdBlockFont || "",
      size: element.dataset.mdBlockSize || "",
      align: element.dataset.mdBlockAlign || "",
      indent: element.dataset.mdBlockIndent || "",
      spacing: element.dataset.mdBlockSpacing || "",
    };
  }

  function fallbackSerializeTextStyleMap(style, keys) {
    if (!style) {
      return "";
    }

    return (Array.isArray(keys) ? keys : [])
      .map((key) => {
        const value = style[key];
        return value === "" || value == null ? "" : `${key}=${value}`;
      })
      .filter(Boolean)
      .join(";");
  }

  function fallbackHasBlockTextStyle(style) {
    return Boolean(style && (style.font || style.size || style.color || style.align || style.indent !== "" || style.spacing !== ""));
  }

  function fallbackSerializeBlockNode() {
    return "";
  }

  function getTextNodeType() {
    return typeof Node !== "undefined" && Number.isInteger(Node.TEXT_NODE)
      ? Node.TEXT_NODE
      : 3;
  }

  function getElementNodeType() {
    return typeof Node !== "undefined" && Number.isInteger(Node.ELEMENT_NODE)
      ? Node.ELEMENT_NODE
      : 1;
  }

  const normalizeRedundantHtmlBreaks = typeof deps.normalizeRedundantHtmlBreaks === "function"
    ? deps.normalizeRedundantHtmlBreaks
    : fallbackNormalizeRedundantHtmlBreaks;
  const normalizeMarkdown = typeof deps.normalizeMarkdown === "function"
    ? deps.normalizeMarkdown
    : fallbackNormalizeMarkdown;
  const getInlineTextStyleFromElement = typeof deps.getInlineTextStyleFromElement === "function"
    ? deps.getInlineTextStyleFromElement
    : fallbackGetInlineTextStyleFromElement;
  const getBlockTextStyleFromElement = typeof deps.getBlockTextStyleFromElement === "function"
    ? deps.getBlockTextStyleFromElement
    : fallbackGetBlockTextStyleFromElement;
  const serializeTextStyleMap = typeof deps.serializeTextStyleMap === "function"
    ? deps.serializeTextStyleMap
    : fallbackSerializeTextStyleMap;
  const hasBlockTextStyle = typeof deps.hasBlockTextStyle === "function"
    ? deps.hasBlockTextStyle
    : fallbackHasBlockTextStyle;
  const safeUrl = typeof deps.safeUrl === "function"
    ? deps.safeUrl
    : fallbackSafeUrl;
  const normalizeBlankLengthToken = typeof deps.normalizeBlankLengthToken === "function"
    ? deps.normalizeBlankLengthToken
    : fallbackNormalizeBlankLengthToken;
  const sanitizeBlockControl = typeof deps.sanitizeBlockControl === "function"
    ? deps.sanitizeBlockControl
    : fallbackSanitizeBlockControl;
  const serializeBlockNode = typeof deps.serializeBlockNode === "function"
    ? deps.serializeBlockNode
    : fallbackSerializeBlockNode;
  const inlineTextStyleToken = String(deps.inlineTextStyleToken || "text-style").trim() || "text-style";
  const blockTextStyleToken = String(deps.blockTextStyleToken || "block-style").trim() || "block-style";
  const blockControlToken = String(deps.blockControlToken || "block").trim() || "block";
  const answerBlockType = String(deps.answerBlockType || "answer-block").trim() || "answer-block";
  const tableSkipToken = String(deps.tableSkipToken || "{{table-skip}}").trim() || "{{table-skip}}";

  function escapeMarkdownPlainText(value) {
    return String(value || "")
      .replace(/\u200B/g, "")
      .replace(/\u00a0/g, " ")
      .replace(/\r\n?/g, "\n")
      .replace(/\\/g, "\\\\")
      .replace(/([`*_[\]{}<$&]|\+(?=\+)|~(?=~)|=(?==))/g, "\\$1");
  }

  function serializeInlineMarkdownChildren(element) {
    if (!element) {
      return "";
    }

    return normalizeRedundantHtmlBreaks(Array.from(element.childNodes || [])
      .map(serializeInlineMarkdownNode)
      .join(""))
      .replace(/[ \t]+\n/g, "\n")
      .replace(/\n{3,}/g, "\n\n");
  }

  function serializeInlineMarkdownNode(node) {
    if (!node) {
      return "";
    }

    if (node.nodeType === getTextNodeType()) {
      return escapeMarkdownPlainText(node.textContent || "");
    }

    if (node.nodeType !== getElementNodeType()) {
      return "";
    }

    const element = node;
    const tagName = String(element.tagName || "").toUpperCase();
    const classList = element.classList;
    const hasClass = (className) => Boolean(classList && typeof classList.contains === "function" && classList.contains(className));
    const getAttribute = (name) => (typeof element.getAttribute === "function" ? element.getAttribute(name) : null);

    if (element.dataset?.serializationSkip === "true" || getAttribute("aria-hidden") === "true") {
      return "";
    }

    if (tagName === "BR") {
      return "<br>";
    }

    if (hasClass("inline-list-marker")) {
      return "";
    }

    if (hasClass("math-inline") || element.dataset?.mdMathMode === "inline") {
      const source = String(element.dataset?.mdMathSource || element.textContent || "").trim();

      if (!source) {
        return "";
      }

      if (element.dataset?.mdMathVariant === "chem" && element.dataset.mdChemSource) {
        return /^\\ce\s*\{/.test(source) ? `{{chem:${element.dataset.mdChemSource}}}` : source;
      }

      return `$${source}$`;
    }

    if (hasClass("content-kicker")) {
      if (element.dataset?.mdLabel) {
        return `${element.dataset.mdLabel}：`;
      }

      return serializeInlineMarkdownChildren(element);
    }

    if (hasClass("inline-text-style") || element.dataset?.mdTextColor || element.dataset?.mdTextFont || element.dataset?.mdTextSize) {
      const style = getInlineTextStyleFromElement(element);
      const styleText = serializeTextStyleMap(style, ["color", "font", "size"]);
      return styleText
        ? `{{${inlineTextStyleToken} ${styleText}:${serializeInlineMarkdownChildren(element)}}}`
        : serializeInlineMarkdownChildren(element);
    }

    if (hasClass("tone-red")) {
      return `{{red:${serializeInlineMarkdownChildren(element)}}}`;
    }

    if (hasClass("tone-blue")) {
      return `{{blue:${serializeInlineMarkdownChildren(element)}}}`;
    }

    if (hasClass("tone-green")) {
      return `{{green:${serializeInlineMarkdownChildren(element)}}}`;
    }

    if (hasClass("tone-gold")) {
      return `{{gold:${serializeInlineMarkdownChildren(element)}}}`;
    }

    if (hasClass("brush-mark")) {
      return `{{highlight:${serializeInlineMarkdownChildren(element)}}}`;
    }

    if (hasClass("brush-inline")) {
      const brushKind = ["glow", "mist", "underline", "tag"].find((kind) => hasClass(`brush-inline-${kind}`));
      return brushKind
        ? `{{brush-${brushKind}:${serializeInlineMarkdownChildren(element)}}}`
        : serializeInlineMarkdownChildren(element);
    }

    if (hasClass("recite-blank") || element.dataset?.mdInline === "blank") {
      const length = normalizeBlankLengthToken(element.dataset?.mdBlankLength);
      const lengthSuffix = length ? `|${length.token}` : "";
      return `{{blank:${serializeInlineMarkdownChildren(element)}${lengthSuffix}}}`;
    }

    // Named marks stay unambiguous next to other marks or spaces.
    if (tagName === "STRONG") {
      return `{{bold:${serializeInlineMarkdownChildren(element)}}}`;
    }

    if (tagName === "EM") {
      return `{{italic:${serializeInlineMarkdownChildren(element)}}}`;
    }

    if (tagName === "U") {
      return `{{underline:${serializeInlineMarkdownChildren(element)}}}`;
    }

    if (tagName === "DEL") {
      return `{{strike:${serializeInlineMarkdownChildren(element)}}}`;
    }

    if (tagName === "CODE" && element.parentElement && String(element.parentElement.tagName || "").toUpperCase() !== "PRE") {
      return inlineMarkdown.serializeCodeSpan(element.textContent);
    }

    if (tagName === "A") {
      const label = serializeInlineMarkdownChildren(element);
      const href = safeUrl(getAttribute("href") || element.href || "#");
      return `[${label}](${href})`;
    }

    return serializeInlineMarkdownChildren(element);
  }

  function indentMarkdownBlock(markdown, indent) {
    const text = String(markdown || "").replace(/\s+$/g, "");

    if (!text || !indent) {
      return text;
    }

    const prefix = " ".repeat(indent);
    return text
      .split("\n")
      .map((line) => (line ? `${prefix}${line}` : line))
      .join("\n");
  }

  function getBlockControlFromElement(element) {
    if (!element || !element.dataset) {
      return sanitizeBlockControl({});
    }

    return sanitizeBlockControl({
      id: element.dataset.mdExplicitId === "true" ? (element.dataset.mdAnchor || element.dataset.mdBlockId || "") : "",
      role: element.dataset.mdRole || "",
      variant: element.dataset.mdVariant || "",
    });
  }

  function serializeBlockControlPrefix(element) {
    const control = getBlockControlFromElement(element);
    const parts = [];

    if (control.id) {
      parts.push(`id=${control.id}`);
    }

    if (control.role) {
      parts.push(`role=${control.role}`);
    }

    if (control.variant) {
      parts.push(`variant=${control.variant}`);
    }

    return parts.length ? `{{${blockControlToken} ${parts.join(";")}}}` : "";
  }

  function serializeMarkdownBlockWithControl(markdown, element, indent = 0) {
    const body = String(markdown || "").replace(/\s+$/g, "");
    const controlPrefix = serializeBlockControlPrefix(element);
    const controlled = controlPrefix ? `${controlPrefix}${body ? `\n${body}` : ""}` : body;
    return indentMarkdownBlock(controlled, indent);
  }

  function isStructuralMarkdownLeadLine(line) {
    const text = String(line || "").trim();

    if (!text) {
      return false;
    }

    return /^(?:[-*+]\s+|\d+\.\s+|>\s?|```|\$\$|:::[a-zA-Z][\w-]*|#{1,6}\s+|\|.+\||---+$)/.test(text);
  }

  function serializeAnswerBlockRowMarkdown(label, bodyMarkdown) {
    const normalizedLabel = String(label || "").trim() || "解析";
    const lines = String(bodyMarkdown || "").replace(/\r\n?/g, "\n").split("\n");
    const firstContentIndex = lines.findIndex((line) => line.trim());

    if (firstContentIndex === -1) {
      return [`${normalizedLabel}：`];
    }

    if (isStructuralMarkdownLeadLine(lines[firstContentIndex])) {
      return [`${normalizedLabel}：`, ...lines];
    }

    const mergedLines = lines.slice();
    mergedLines[firstContentIndex] = `${normalizedLabel}：${mergedLines[firstContentIndex].trimStart()}`;
    return mergedLines;
  }

  function serializeTableCellMarkdown(cell) {
    return serializeInlineMarkdownChildren(cell)
      .split(/<br>/i)
      .map((segment) => segment.replace(/\s+/g, " ").trim())
      .join("<br>")
      .trim();
  }

  function serializeBlockContainer(container, indent = 0) {
    if (!container) {
      return [];
    }

    const blocks = [];

    Array.from(container.childNodes || []).forEach((node) => {
      const serialized = serializeBlockNode(node, indent);

      if (!serialized) {
        return;
      }

      if (Array.isArray(serialized)) {
        serialized.forEach((block) => {
          if (block) {
            blocks.push(block);
          }
        });
        return;
      }

      blocks.push(serialized);
    });

    return blocks;
  }

  function serializeAnswerBlockMarkdown(element, indent = 0) {
    const title = serializeInlineMarkdownChildren(
      element?.querySelector?.(":scope > .answer-analysis-block-title") || null,
    ).trim();
    const lines = [`:::${answerBlockType}${title ? ` ${title}` : ""}`];
    const directRows = Array.from(
      element?.querySelectorAll?.(":scope > .question-answer-box-row, :scope > .answer-analysis-block-body > .question-answer-box-row") || [],
    );

    if (!directRows.length) {
      const body = element?.querySelector?.(":scope > .answer-analysis-block-body, :scope > .answer-analysis-block-row-body") || null;
      const bodyMarkdown = body ? serializeBlockContainer(body, 0).join("\n\n").trim() : "";

      if (bodyMarkdown) {
        lines.push(bodyMarkdown);
      }
    } else {
      directRows.forEach((row, index) => {
        const label = String(
          row?.dataset?.answerBlockLabel
          || row?.querySelector?.(":scope > .question-answer-box-label")?.dataset?.mdLabel
          || "",
        ).trim() || "解析";
        const body = row?.querySelector?.(":scope > .answer-analysis-block-row-body") || null;
        const bodyMarkdown = body ? serializeBlockContainer(body, 0).join("\n\n").trim() : "";

        if (index > 0) {
          lines.push("");
        }

        lines.push(...serializeAnswerBlockRowMarkdown(label, bodyMarkdown));
      });
    }

    lines.push(":::");
    return serializeMarkdownBlockWithControl(lines.join("\n"), element, indent);
  }

  function serializeListMarkdown(list, indent = 0) {
    if (!list) {
      return "";
    }

    const ordered = String(list.tagName || "").toUpperCase() === "OL" || list.dataset?.mdListKind === "ordered";
    const lines = [];

    Array.from(list.children || []).forEach((item, index) => {
      if (!item || String(item.tagName || "").toUpperCase() !== "LI") {
        return;
      }

      const body = item.querySelector?.(":scope > .list-item-body") || item;
      const copy = body.querySelector?.(":scope > .list-item-copy") || body;
      const paragraph = copy.querySelector?.(":scope > p") || copy;
      const orderedMarkerText = ordered
        ? String(body.querySelector?.(":scope > .list-item-copy .inline-list-marker-ordered")?.textContent || "").trim()
        : "";
      const marker = ordered
        ? `${/^\d+\.$/.test(orderedMarkerText) ? orderedMarkerText : `${index + 1}.`} `
        : "- ";
      const blockStyle = getBlockTextStyleFromElement(paragraph);
      const stylePrefix = hasBlockTextStyle(blockStyle)
        ? `{{${blockTextStyleToken} ${serializeTextStyleMap(blockStyle, ["align", "indent", "spacing", "font", "size", "color"])}}}`
        : "";
      const text = `${stylePrefix}${serializeInlineMarkdownChildren(paragraph).trim()}`;
      const textLines = text ? text.split("\n") : [""];

      lines.push(`${" ".repeat(indent)}${marker}${textLines[0]}`.trimEnd());

      textLines.slice(1).forEach((line) => {
        lines.push(`${" ".repeat(indent + 2)}${line}`.trimEnd());
      });

      Array.from(body.children || []).forEach((child) => {
        if (child === copy) {
          return;
        }

        const nestedBlocks = serializeBlockNode(child, indent + 2);
        if (!nestedBlocks) {
          return;
        }

        if (Array.isArray(nestedBlocks)) {
          nestedBlocks.forEach((block) => {
            if (block) {
              lines.push(block);
            }
          });
          return;
        }

        lines.push(nestedBlocks);
      });
    });

    const controlPrefix = serializeBlockControlPrefix(list);
    if (controlPrefix) {
      lines.unshift(`${" ".repeat(indent)}${controlPrefix}`);
    }

    return lines.join("\n");
  }

  function serializeMindmapItemLines(item, indent = 0) {
    if (!item || String(item.tagName || "").toUpperCase() !== "LI") {
      return [];
    }

    const lines = [];
    const node = item.querySelector?.(":scope > .mindmap-node") || null;
    const nested = item.querySelector?.(":scope > ul") || null;
    const label = node ? serializeInlineMarkdownChildren(node).trim() : "";

    if (label) {
      lines.push(`${" ".repeat(indent)}- ${label}`);
    }

    if (nested) {
      lines.push(...serializeMindmapLines(nested, indent + 2));
    }

    return lines;
  }

  function serializeMindmapLines(list, indent = 0) {
    if (!list) {
      return [];
    }

    return Array.from(list.children || []).flatMap((item) => serializeMindmapItemLines(item, indent));
  }

  function serializeMindmapCardLines(element) {
    const sideItems = Array.from(element?.querySelectorAll?.(":scope .mindmap-side > .mindmap-list > li") || []);

    if (sideItems.length) {
      return sideItems
        .map((item, fallbackOrder) => ({
          item,
          order: Number.isFinite(Number(item?.dataset?.mindmapOrder))
            ? Number(item.dataset.mindmapOrder)
            : fallbackOrder,
        }))
        .sort((a, b) => a.order - b.order)
        .flatMap((entry) => serializeMindmapItemLines(entry.item, 0));
    }

    return serializeMindmapLines(element?.querySelector?.(":scope > .mindmap-list, :scope .mindmap-list"));
  }

  function normalizeWpsMindmapPlainText(value) {
    return String(value || "")
      .replace(/\u00a0/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function getWpsMindmapNodeLabel(node) {
    return normalizeWpsMindmapPlainText(node?.textContent || "");
  }

  function getWpsMindmapTopLevelItems(card) {
    if (!card?.querySelector) {
      return [];
    }

    const axisListItems = Array.from(card.querySelectorAll?.(":scope > .mindmap-axis-shell > .mindmap-axis-list > li") || []);
    if (axisListItems.length) {
      return axisListItems;
    }

    const sideItems = Array.from(card.querySelectorAll?.(":scope .mindmap-side > .mindmap-list > li") || []);
    if (sideItems.length) {
      return sideItems
        .map((item, fallbackOrder) => ({
          item,
          order: Number.isFinite(Number(item?.dataset?.mindmapOrder))
            ? Number(item.dataset.mindmapOrder)
            : fallbackOrder,
        }))
        .sort((left, right) => left.order - right.order)
        .map((entry) => entry.item);
    }

    return Array.from(card.querySelectorAll?.(":scope > .mindmap-list > li") || []);
  }

  function serializeWpsMindmapItemLines(item, indent = 0) {
    if (!item || String(item.tagName || "").toUpperCase() !== "LI") {
      return [];
    }

    const node = item.querySelector?.(":scope > .mindmap-node") || null;
    const label = getWpsMindmapNodeLabel(node);
    const lines = [];

    if (label) {
      lines.push(`${" ".repeat(indent)}- ${label}`);
    }

    const nestedList = item.querySelector?.(":scope > .mindmap-list") || null;
    Array.from(nestedList?.children || []).forEach((child) => {
      lines.push(...serializeWpsMindmapItemLines(child, indent + 2));
    });

    return lines;
  }

  function buildWpsMindmapMarkdownFromCard(card, fallbackTitle = "") {
    if (!card) {
      return "";
    }

    const title = getWpsMindmapNodeLabel(card.querySelector?.(":scope > .mindmap-root, :scope .mindmap-root") || null)
      || normalizeWpsMindmapPlainText(fallbackTitle)
      || "思维导图";
    const branchLines = getWpsMindmapTopLevelItems(card)
      .flatMap((item) => serializeWpsMindmapItemLines(item, 0))
      .filter(Boolean);

    if (!branchLines.length) {
      return title ? `# ${title}` : "";
    }

    return normalizeMarkdown([`# ${title}`, "", ...branchLines].join("\n"));
  }

  function buildTableGrid(table) {
    if (!table) {
      return {
        anchors: [],
        columnCount: 0,
        matrix: [],
        rowCount: 0,
      };
    }

    const rows = Array.from(table.rows || []);
    const matrix = [];
    const anchors = [];
    let columnCount = 0;

    rows.forEach((row, rowIndex) => {
      if (!matrix[rowIndex]) {
        matrix[rowIndex] = [];
      }

      let columnIndex = 0;

      Array.from(row.cells || []).forEach((cell) => {
        while (matrix[rowIndex][columnIndex]) {
          columnIndex += 1;
        }

        const rowspan = Math.max(1, Number(cell?.rowSpan) || 1);
        const colspan = Math.max(1, Number(cell?.colSpan) || 1);
        const entry = {
          cell,
          col: columnIndex,
          colspan,
          row: rowIndex,
          rowElement: row,
          rowspan,
        };

        anchors.push(entry);

        for (let rowOffset = 0; rowOffset < rowspan; rowOffset += 1) {
          if (!matrix[rowIndex + rowOffset]) {
            matrix[rowIndex + rowOffset] = [];
          }

          for (let columnOffset = 0; columnOffset < colspan; columnOffset += 1) {
            matrix[rowIndex + rowOffset][columnIndex + columnOffset] = {
              ...entry,
              isAnchor: rowOffset === 0 && columnOffset === 0,
            };
          }
        }

        columnIndex += colspan;
        columnCount = Math.max(columnCount, columnIndex);
      });
    });

    return {
      anchors,
      columnCount,
      matrix,
      rowCount: rows.length,
    };
  }

  function formatTableSpanToken(rowspan, colspan) {
    return `{{table-span:${rowspan}x${colspan}}}`;
  }

  function serializeTableMarkdown(table, indent = 0) {
    const headerRow = table?.querySelector?.("thead tr") || table?.querySelector?.("tr") || null;

    if (!headerRow) {
      return "";
    }

    const grid = buildTableGrid(table);
    const columnCount = grid.columnCount;

    if (!columnCount) {
      return "";
    }

    const matrix = Array.from({ length: grid.rowCount }, () => Array.from({ length: columnCount }, () => ""));

    grid.anchors.forEach((entry) => {
      const content = serializeTableCellMarkdown(entry.cell);
      matrix[entry.row][entry.col] = entry.rowspan > 1 || entry.colspan > 1
        ? `${formatTableSpanToken(entry.rowspan, entry.colspan)}${content}`
        : content;

      for (let rowIndex = entry.row; rowIndex < entry.row + entry.rowspan; rowIndex += 1) {
        for (let columnIndex = entry.col; columnIndex < entry.col + entry.colspan; columnIndex += 1) {
          if (rowIndex === entry.row && columnIndex === entry.col) {
            continue;
          }

          matrix[rowIndex][columnIndex] = tableSkipToken;
        }
      }
    });

    const headerCells = matrix[0];
    if (!headerCells.length) {
      return "";
    }

    const alignments = Array.from({ length: columnCount }, () => "---");
    const lines = [
      `| ${headerCells.join(" | ")} |`,
      `| ${alignments.join(" | ")} |`,
      ...matrix.slice(1).map((row) => `| ${row.join(" | ")} |`),
    ];

    return serializeMarkdownBlockWithControl(lines.join("\n"), table, indent);
  }

  return {
    escapeMarkdownPlainText,
    serializeInlineMarkdownNode,
    serializeInlineMarkdownChildren,
    indentMarkdownBlock,
    getBlockControlFromElement,
    serializeBlockControlPrefix,
    serializeMarkdownBlockWithControl,
    isStructuralMarkdownLeadLine,
    serializeAnswerBlockRowMarkdown,
    serializeAnswerBlockMarkdown,
    serializeListMarkdown,
    serializeTableCellMarkdown,
    serializeTableMarkdown,
    serializeBlockContainer,
    serializeMindmapItemLines,
    serializeMindmapLines,
    serializeMindmapCardLines,
    serializeWpsMindmapItemLines,
    buildWpsMindmapMarkdownFromCard,
  };
});