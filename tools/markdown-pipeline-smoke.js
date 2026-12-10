const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "..");
const createMarkdownRoundtrip = require(path.join(root, "app-markdown-roundtrip.js"));
const createMarkdownRuntime = require(path.join(root, "app-markdown-runtime.js"));
const createMarkdownSerializer = require(path.join(root, "app-markdown-serializer.js"));
const pipeline = require(path.join(root, "app-markdown.js"));
const { deepEqual, equal, match } = require("node:assert/strict");
const { parseInlineNodes } = require(path.join(root, "app-document-model.js"));
const { serializeCodeSpan } = require(path.join(root, "app-markdown-inline.js"));
const { getLayoutHistoryTitle } = require(path.join(root, "app-core.js"));

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

function createMockPatchBlock(markdown, startLine, endLine, blockId = "mock-block") {
  return {
    nodeType: 1,
    className: "",
    dataset: {
      mdBlockId: blockId,
      mdSourceStart: String(startLine),
      mdSourceEnd: String(endLine),
      mockMarkdown: markdown,
    },
    closest() {
      return null;
    },
    cloneNode() {
      return createMockPatchBlock(markdown, startLine, endLine, blockId);
    },
  };
}

function createMockPreviewTarget(block) {
  return {
    nodeType: 3,
    parentElement: {
      closest(selector) {
        return selector === "[data-md-block-id][data-md-source-start][data-md-source-end]"
          ? block
          : null;
      },
    },
  };
}

function createMockClassList(classNames = []) {
  const values = new Set(classNames);
  return {
    contains(className) {
      return values.has(className);
    },
  };
}

function createMockMindmapNode(label) {
  return {
    childNodes: [
      { nodeType: 3, textContent: label },
    ],
  };
}

function createMockMindmapList(items = []) {
  return {
    children: items,
  };
}

function createMockMindmapItem(label, nestedItems = [], dataset = {}) {
  const node = createMockMindmapNode(label);
  const nestedList = nestedItems.length ? createMockMindmapList(nestedItems) : null;

  return {
    tagName: "LI",
    dataset,
    querySelector(selector) {
      if (selector === ":scope > .mindmap-node") {
        return node;
      }

      if (selector === ":scope > ul") {
        return nestedList;
      }

      return null;
    },
  };
}

function createMockMindmapCard(sideItems = [], rootItems = []) {
  const rootList = rootItems.length ? createMockMindmapList(rootItems) : null;

  return {
    querySelectorAll(selector) {
      if (selector === ":scope .mindmap-side > .mindmap-list > li") {
        return sideItems;
      }

      return [];
    },
    querySelector(selector) {
      if (selector === ":scope > .mindmap-list, :scope .mindmap-list") {
        return rootList;
      }

      return null;
    },
  };
}

function createMockWpsMindmapItem(label, nestedItems = [], dataset = {}) {
  const node = {
    textContent: label,
  };
  const nestedList = nestedItems.length
    ? {
      children: nestedItems,
    }
    : null;

  return {
    tagName: "LI",
    dataset,
    querySelector(selector) {
      if (selector === ":scope > .mindmap-node") {
        return node;
      }

      if (selector === ":scope > .mindmap-list") {
        return nestedList;
      }

      return null;
    },
  };
}

function createMockWpsMindmapCard(title = "", sideItems = [], axisItems = [], rootItems = []) {
  const rootNode = title
    ? {
      textContent: title,
    }
    : null;

  return {
    querySelector(selector) {
      if (selector === ":scope > .mindmap-root, :scope .mindmap-root") {
        return rootNode;
      }

      return null;
    },
    querySelectorAll(selector) {
      if (selector === ":scope > .mindmap-axis-shell > .mindmap-axis-list > li") {
        return axisItems;
      }

      if (selector === ":scope .mindmap-side > .mindmap-list > li") {
        return sideItems;
      }

      if (selector === ":scope > .mindmap-list > li") {
        return rootItems;
      }

      return [];
    },
  };
}

function createMockTableCell(text = "", options = {}) {
  const childNodes = Array.isArray(options.childNodes)
    ? options.childNodes
    : [{ nodeType: 3, textContent: text }];

  return {
    rowSpan: options.rowspan || 1,
    colSpan: options.colspan || 1,
    childNodes,
  };
}

function createMockTable(rows = []) {
  const normalizedRows = rows.map((row) => ({
    cells: Array.isArray(row) ? row : [],
  }));

  return {
    rows: normalizedRows,
    querySelector(selector) {
      if (selector === "thead tr" || selector === "tr") {
        return normalizedRows[0] || null;
      }

      return null;
    },
  };
}

function createMockListItem(text = "", options = {}) {
  const paragraph = {
    childNodes: Array.isArray(options.childNodes)
      ? options.childNodes
      : [{ nodeType: 3, textContent: text }],
    dataset: options.paragraphDataset || {},
  };
  const copy = {
    querySelector(selector) {
      if (selector === ":scope > p") {
        return paragraph;
      }

      return null;
    },
  };
  const orderedMarker = options.orderedMarkerText
    ? { textContent: options.orderedMarkerText }
    : null;
  const nestedChildren = Array.isArray(options.nestedChildren) ? options.nestedChildren : [];
  const body = {
    children: [copy, ...nestedChildren],
    querySelector(selector) {
      if (selector === ":scope > .list-item-copy") {
        return copy;
      }

      if (selector === ":scope > .list-item-copy .inline-list-marker-ordered") {
        return orderedMarker;
      }

      return null;
    },
  };

  return {
    tagName: "LI",
    querySelector(selector) {
      if (selector === ":scope > .list-item-body") {
        return body;
      }

      return null;
    },
  };
}

function createMockList(items = [], options = {}) {
  return {
    tagName: options.ordered ? "OL" : "UL",
    dataset: options.dataset || {},
    children: items,
  };
}

function createMockAnswerBlock(title = "", bodyChildNodes = []) {
  const titleNode = title
    ? {
      childNodes: [
        { nodeType: 3, textContent: title },
      ],
    }
    : null;
  const body = {
    childNodes: bodyChildNodes,
  };

  return {
    querySelector(selector) {
      if (selector === ":scope > .answer-analysis-block-title") {
        return titleNode;
      }

      if (selector === ":scope > .answer-analysis-block-body, :scope > .answer-analysis-block-row-body") {
        return body;
      }

      return null;
    },
    querySelectorAll(selector) {
      if (selector === ":scope > .question-answer-box-row, :scope > .answer-analysis-block-body > .question-answer-box-row") {
        return [];
      }

      return [];
    },
  };
}

function main() {
  equal(getLayoutHistoryTitle("# {{block-style align=center}}2026年12月四级作文"), "2026年12月四级作文");
  equal(getLayoutHistoryTitle("导语\n# {{#essay}}{{block-style align=center}}**四级** {{text-style color=#3155aa:{{red:作文}}}} [范文](https://example.test) ##"), "四级 作文 范文");
  equal(getLayoutHistoryTitle("{{block-style align=center}}\n{{brush-tag:第一篇范文}}"), "第一篇范文");
  equal(getLayoutHistoryTitle("## *复习标题*"), "复习标题");
  equal(getLayoutHistoryTitle("{{block-style align=center}}**ABCDEFGHIJKLMNOPQRSTUVWXYZ**"), "ABCDEFGHIJKLMNOPQRSTUVWX");
  equal(getLayoutHistoryTitle("# {{block-style align=center}}", "未填写"), "未填写");

  const markdown = fs.readFileSync(path.join(root, "sample.md"), "utf8");
  const runtime = createMarkdownRuntime({
    modeMetadata: { knowledge: { id: "knowledge" } },
    defaultMode: "knowledge",
  });
  const serializer = createMarkdownSerializer({
    answerBlockType: "answer-block",
    blockTextStyleToken: "block-style",
    normalizeMarkdown: runtime.normalizeMarkdown,
    normalizeRedundantHtmlBreaks(value) {
      return String(value || "");
    },
    sanitizeBlockControl(control = {}) {
      return {
        id: String(control.id || "").trim(),
        role: String(control.role || "").trim(),
        variant: String(control.variant || "").trim(),
      };
    },
    blockControlToken: "block",
    inlineTextStyleToken: "text-style",
    getBlockTextStyleFromElement(element) {
      return {
        color: element?.dataset?.mdBlockColor || "",
        font: element?.dataset?.mdBlockFont || "",
        size: element?.dataset?.mdBlockSize || "",
        align: element?.dataset?.mdBlockAlign || "",
        indent: element?.dataset?.mdBlockIndent || "",
        spacing: element?.dataset?.mdBlockSpacing || "",
      };
    },
    hasBlockTextStyle(style) {
      return Boolean(style && (style.font || style.size || style.color || style.align || style.indent !== "" || style.spacing !== ""));
    },
    tableSkipToken: "{{table-skip}}",
    serializeBlockNode(node, indent = 0) {
      if (!node) {
        return "";
      }

      if (typeof node.mockMarkdown === "string") {
        return node.mockMarkdown;
      }

      if (node.nodeType === 3) {
        const text = String(node.textContent || "").trim();
        return text ? `${" ".repeat(indent)}${text}` : "";
      }

      return "";
    },
  });
  const roundtrip = createMarkdownRoundtrip({
    normalizeMarkdown: runtime.normalizeMarkdown,
    serializeBlockNode(block) {
      return block?.dataset?.mockMarkdown || "";
    },
  });

  assert(typeof pipeline.renderMarkdownToHtml === "function", "renderMarkdownToHtml should be exported");
  assert(typeof pipeline.getPreviewSourcePatchBlock === "function", "pipeline getPreviewSourcePatchBlock should be exported");
  assert(typeof pipeline.collectPreviewSourcePatchBlocksFromRange === "function", "pipeline collectPreviewSourcePatchBlocksFromRange should be exported");
  assert(typeof pipeline.getSourcePatchLineNumber === "function", "pipeline getSourcePatchLineNumber should be exported");
  assert(typeof pipeline.extractMarkdownTitle === "function", "extractMarkdownTitle should be exported");
  assert(typeof pipeline.applyPreviewSourcePatches === "function", "applyPreviewSourcePatches should be exported");
  assert(typeof runtime.createMarkdownRenderContext === "function", "createMarkdownRenderContext should be exported");
  assert(typeof runtime.buildMarkdownBlockTrackingAttributes === "function", "buildMarkdownBlockTrackingAttributes should be exported");
  assert(typeof serializer.escapeMarkdownPlainText === "function", "escapeMarkdownPlainText should be exported");
  assert(typeof serializer.serializeInlineMarkdownNode === "function", "serializeInlineMarkdownNode should be exported");
  assert(typeof serializer.serializeMarkdownBlockWithControl === "function", "serializeMarkdownBlockWithControl should be exported");
  assert(typeof serializer.serializeAnswerBlockRowMarkdown === "function", "serializeAnswerBlockRowMarkdown should be exported");
  assert(typeof serializer.serializeAnswerBlockMarkdown === "function", "serializeAnswerBlockMarkdown should be exported");
  assert(typeof serializer.serializeListMarkdown === "function", "serializeListMarkdown should be exported");
  assert(typeof serializer.serializeTableCellMarkdown === "function", "serializeTableCellMarkdown should be exported");
  assert(typeof serializer.serializeTableMarkdown === "function", "serializeTableMarkdown should be exported");
  assert(typeof serializer.serializeBlockContainer === "function", "serializeBlockContainer should be exported");
  assert(typeof serializer.serializeMindmapItemLines === "function", "serializeMindmapItemLines should be exported");
  assert(typeof serializer.serializeMindmapLines === "function", "serializeMindmapLines should be exported");
  assert(typeof serializer.serializeMindmapCardLines === "function", "serializeMindmapCardLines should be exported");
  assert(typeof serializer.serializeWpsMindmapItemLines === "function", "serializeWpsMindmapItemLines should be exported");
  assert(typeof serializer.buildWpsMindmapMarkdownFromCard === "function", "buildWpsMindmapMarkdownFromCard should be exported");
  assert(typeof roundtrip.applyPreviewSourcePatchesToMarkdown === "function", "applyPreviewSourcePatchesToMarkdown should be exported");

  const title = pipeline.extractMarkdownTitle(markdown);
  const html = pipeline.renderMarkdownToHtml(markdown, { mode: "knowledge" });
  const patchResult = pipeline.applyPreviewSourcePatches(markdown, []);
  const pipelineResolvedBlock = pipeline.getPreviewSourcePatchBlock(
    createMockPreviewTarget(createMockPatchBlock("适配层命中块", 4, 4, "pipeline-target-block")),
  );
  const pipelineRangeBlock = createMockPatchBlock("适配层范围块", 5, 5, "pipeline-range-block");
  const pipelineRangeRoot = {
    querySelectorAll() {
      return [pipelineRangeBlock];
    },
    contains(node) {
      return node === this.rangeHost;
    },
    rangeHost: { nodeType: 1 },
  };
  const pipelineRangeBlocks = pipeline.collectPreviewSourcePatchBlocksFromRange(
    pipelineRangeRoot,
    {
      commonAncestorContainer: pipelineRangeRoot.rangeHost,
      intersectsNode(node) {
        return node === pipelineRangeBlock;
      },
    },
    createMockPreviewTarget(pipelineRangeBlock),
  );
  const serializerInlineChildren = serializer.serializeInlineMarkdownChildren({
    childNodes: [
      { nodeType: 3, textContent: "A \n" },
      { nodeType: 3, textContent: "\n\nB" },
    ],
  });
  const serializerInlineText = serializer.serializeInlineMarkdownNode({
    nodeType: 3,
    textContent: "*[]",
  });
  const serializerLink = serializer.serializeInlineMarkdownNode({
    nodeType: 1,
    tagName: "A",
    classList: createMockClassList(),
    dataset: {},
    getAttribute(name) {
      if (name === "href") {
        return "javascript:alert(1)";
      }
      return null;
    },
    childNodes: [
      { nodeType: 3, textContent: "点我" },
    ],
  });
  const serializerStyledInline = serializer.serializeInlineMarkdownNode({
    nodeType: 1,
    tagName: "SPAN",
    classList: createMockClassList(["inline-text-style"]),
    dataset: {
      mdTextColor: "#123456",
      mdTextFont: "serif",
      mdTextSize: "18",
    },
    getAttribute() {
      return null;
    },
    childNodes: [
      { nodeType: 3, textContent: "样式" },
    ],
  });
  const serializerBlankInline = serializer.serializeInlineMarkdownNode({
    nodeType: 1,
    tagName: "SPAN",
    classList: createMockClassList(["recite-blank"]),
    dataset: {
      mdInline: "blank",
      mdBlankLength: "8",
    },
    getAttribute() {
      return null;
    },
    childNodes: [
      { nodeType: 3, textContent: "答案" },
    ],
  });
  const serializerAnswerBlockRow = serializer.serializeAnswerBlockRowMarkdown("解析", "- 关键点\n- 例子");
  const serializerTableCell = serializer.serializeTableCellMarkdown({
    childNodes: [
      { nodeType: 3, textContent: "  单元格  " },
      { nodeType: 1, tagName: "BR", dataset: {}, classList: createMockClassList() },
      { nodeType: 3, textContent: " 第二行 " },
    ],
  });
  const serializerBlockContainer = serializer.serializeBlockContainer({
    childNodes: [
      { nodeType: 3, textContent: "甲" },
      { mockMarkdown: "乙" },
    ],
  });
  const serializerAnswerBlockMarkdown = serializer.serializeAnswerBlockMarkdown(
    createMockAnswerBlock("讲解", [{ mockMarkdown: "正文块" }]),
  );
  const serializerMindmapLines = serializer.serializeMindmapCardLines(createMockMindmapCard([
    createMockMindmapItem("右二", [], { mindmapOrder: "2" }),
    createMockMindmapItem("右一", [createMockMindmapItem("子项")], { mindmapOrder: "1" }),
  ]));
  const serializerWpsMindmapLines = serializer.serializeWpsMindmapItemLines(
    createMockWpsMindmapItem("主题", [createMockWpsMindmapItem("子项")]),
  );
  const serializerWpsMindmapMarkdown = serializer.buildWpsMindmapMarkdownFromCard(createMockWpsMindmapCard(
    "导图标题",
    [
      createMockWpsMindmapItem("右二", [], { mindmapOrder: "2" }),
      createMockWpsMindmapItem("右一", [createMockWpsMindmapItem("子项")], { mindmapOrder: "1" }),
    ],
  ));
  const serializerListMarkdown = serializer.serializeListMarkdown(createMockList([
    createMockListItem("第一项", {
      orderedMarkerText: "3.",
      paragraphDataset: {
        mdBlockAlign: "center",
        mdBlockColor: "#123456",
      },
      nestedChildren: [
        { nodeType: 3, textContent: "补充" },
      ],
    }),
    createMockListItem("第二项"),
  ], {
    ordered: true,
    dataset: {
      mdRole: "steps",
    },
  }));
  const serializerTableMarkdown = serializer.serializeTableMarkdown(createMockTable([
    [
      createMockTableCell("列一"),
      createMockTableCell("列二"),
    ],
    [
      createMockTableCell("合并", { colspan: 2 }),
    ],
  ]));
  const serializerControlPrefix = serializer.serializeBlockControlPrefix({
    dataset: {
      mdExplicitId: "true",
      mdAnchor: "demo-block",
      mdRole: "note",
      mdVariant: "tip",
    },
  });
  const serializerControlledBlock = serializer.serializeMarkdownBlockWithControl(
    "正文\n第二行  ",
    {
      dataset: {
        mdRole: "note",
      },
    },
    2,
  );
  const resolvedBlock = roundtrip.getPreviewSourcePatchBlock(
    createMockPreviewTarget(createMockPatchBlock("命中块", 2, 2, "target-block")),
  );
  const rangeBlock = createMockPatchBlock("范围块", 3, 3, "range-block");
  const mockRangeRoot = {
    querySelectorAll() {
      return [rangeBlock];
    },
    contains(node) {
      return node === this.rangeHost;
    },
    rangeHost: { nodeType: 1 },
  };
  const rangeBlocks = roundtrip.collectPreviewSourcePatchBlocksFromRange(
    mockRangeRoot,
    {
      commonAncestorContainer: mockRangeRoot.rangeHost,
      intersectsNode(node) {
        return node === rangeBlock;
      },
    },
  );
  const fallbackBlocks = roundtrip.collectPreviewSourcePatchBlocksFromRange(
    null,
    null,
    createMockPreviewTarget(rangeBlock),
  );
  const roundtripResult = roundtrip.applyPreviewSourcePatchesToMarkdown(
    "# 标题\n旧内容\n尾部",
    [createMockPatchBlock("新内容", 2, 2)],
  );
  const blockAttrs = runtime.buildMarkdownBlockTrackingAttributes(
    runtime.createMarkdownRenderContext({ sourceMode: "knowledge", lineOffset: 2 }),
    0,
    2,
    { control: { id: "smoke-block", role: "demo" } },
  );

  const nestedFormattingHtml = pipeline.renderMarkdownToHtml(
    "{{red:{{brush-glow:{{text-style color=#204a73;size=24:局部}}}}}} **{{text-style size=20:粗体}}** {{text-style size=18:`code`}}",
    { mode: "knowledge" },
  );
  assert(/class="tone-red"><span class="brush-inline brush-inline-glow"><span class="inline-text-style" data-md-text-color="#204a73" data-md-text-size="24"[^>]*>局部<\/span><\/span><\/span>/.test(nestedFormattingHtml), "formatting should survive nested tone and brush tokens");
  assert(/<strong><span class="inline-text-style" data-md-text-size="20"[^>]*>粗体<\/span><\/strong>/.test(nestedFormattingHtml), "formatting should preserve surrounding bold markup");
  assert(/data-md-text-size="18"[^>]*><code>code<\/code><\/span>/.test(nestedFormattingHtml), "formatting should preserve nested inline code");

  // Escape/render only once, and do not let formatting reach a URL or a code span.
  const { parseInlines } = pipeline;
  equal(parseInlines("**粗体 *斜体* 粗体**"), "<strong>粗体 <em>斜体</em> 粗体</strong>");
  equal(parseInlines("==***++~~中文~~++***=="), '<span class="brush-mark"><em><strong><u><del>中文</del></u></strong></em></span>');
  equal(parseInlines("{{bold:甲}}{{bold:乙}}"), "<strong>甲</strong><strong>乙</strong>");
  equal(parseInlines("**甲\n乙**"), "<strong>甲<br>乙</strong>");
  equal(parseInlines("**未闭合"), "**未闭合");
  equal(parseInlines("甲<br><br/><br />乙"), "甲<br><br>乙");
  equal(parseInlines("[中文 **粗体**](https://example.com/a_b_c?x=1&y=2)"),
    '<a href="https://example.com/a_b_c?x=1&amp;y=2" target="_blank" rel="noreferrer">中文 <strong>粗体</strong></a>');
  equal(parseInlines("%%LAYOUTCODE0%% `中文 $& $1`"), "%%LAYOUTCODE0%% <code>中文 $&amp; $1</code>");
  match(parseInlines("%%LAYOUTMATH0%% {{red:**$x^2$**}}"), /^%%LAYOUTMATH0%% <span class="tone-red"><strong><span class="math-inline" data-md-math-source="x\^2"/);
  match(parseInlines(String.raw`{{red:{{chem:\text{A}}}}}`), /data-md-chem-source="\\text\{A}"/);
  match(parseInlines("{{blank:{{text-style color=#acf:**料 &amp; 事**}}|8px}}"), /data-md-blank-length="8px".*data-md-text-color="#aaccff".*<strong>料 &amp; 事<\/strong>/);
  equal(parseInlines("{{red:`{{ }}` **中文**}}"), '<span class="tone-red"><code>{{ }}</code> <strong>中文</strong></span>');
  equal(parseInlines("{{red:<b>中文</b>}}"), '<span class="tone-red">&lt;b&gt;中文&lt;/b&gt;</span>');
  const literal = "🧪 {{red:文字}} *[]* $x$ ++ ~~~~ == &amp; <br>";
  equal(parseInlines(serializer.escapeMarkdownPlainText(literal)), literal.replace(/&/g, "&amp;").replace(/<br>/g, "&lt;br&gt;"));
  const code = "`中文` $& $1 \\ {{ }}";
  deepEqual(parseInlineNodes(`${serializeCodeSpan(code)}${serializeCodeSpan("相邻")}`), [
    { type: "code", text: code }, { type: "code", text: "相邻" },
  ]);
  deepEqual(parseInlineNodes("**粗体 *斜体***"), [{ type: "mark", mark: "bold", children: [
    { type: "text", text: "粗体 " }, { type: "mark", mark: "italic", children: [{ type: "text", text: "斜体" }] },
  ] }]);

  assert(title === "第一章 总论", `unexpected title: ${title}`);
  assert(/mindmap|brush-inline|answer-analysis-block/.test(html), "rendered html is missing expected extended syntax markers");
  assert(patchResult && typeof patchResult.markdown === "string", "patch result is invalid");
  assert(pipelineResolvedBlock?.dataset?.mdBlockId === "pipeline-target-block", "pipeline should resolve preview target block");
  assert(pipelineRangeBlocks.length === 1 && pipelineRangeBlocks[0] === pipelineRangeBlock, "pipeline should collect preview source patch blocks from range");
  assert(pipeline.getSourcePatchLineNumber("6") === 6, "pipeline should expose source patch line number helper");
  assert(serializer.escapeMarkdownPlainText("*[]") === "\\*\\[\\]", "serializer should escape markdown plain text");
  assert(serializerInlineText === "\\*\\[\\]", `unexpected serialized inline text node: ${serializerInlineText}`);
  assert(serializerInlineChildren === "A\n\nB", `unexpected serialized inline children: ${serializerInlineChildren}`);
  assert(serializerLink === "[点我](#)", `unexpected serialized link: ${serializerLink}`);
  assert(serializerStyledInline === "{{text-style color=#123456;font=serif;size=18:样式}}", `unexpected styled inline markdown: ${serializerStyledInline}`);
  assert(serializerBlankInline === "{{blank:答案|8}}", `unexpected blank inline markdown: ${serializerBlankInline}`);
  assert(serializerAnswerBlockRow.join("\n") === "解析：\n- 关键点\n- 例子", `unexpected answer block row markdown: ${serializerAnswerBlockRow.join("\\n")}`);
  assert(serializerTableCell === "单元格<br>第二行", `unexpected table cell markdown: ${serializerTableCell}`);
  assert(serializerBlockContainer.join("\n") === "甲\n乙", `unexpected block container markdown: ${serializerBlockContainer.join("\\n")}`);
  assert(serializerAnswerBlockMarkdown === ":::answer-block 讲解\n正文块\n:::", `unexpected answer block markdown: ${serializerAnswerBlockMarkdown}`);
  assert(serializerMindmapLines.join("\n") === "- 右一\n  - 子项\n- 右二", `unexpected mindmap lines: ${serializerMindmapLines.join("\\n")}`);
  assert(serializerWpsMindmapLines.join("\n") === "- 主题\n  - 子项", `unexpected WPS mindmap item lines: ${serializerWpsMindmapLines.join("\\n")}`);
  assert(serializerWpsMindmapMarkdown === "# 导图标题\n\n- 右一\n  - 子项\n- 右二", `unexpected WPS mindmap markdown: ${serializerWpsMindmapMarkdown}`);
  assert(serializerListMarkdown === "{{block role=steps}}\n3. {{block-style align=center;color=#123456}}第一项\n  补充\n2. 第二项", `unexpected list markdown: ${serializerListMarkdown}`);
  assert(serializerTableMarkdown === "| 列一 | 列二 |\n| --- | --- |\n| {{table-span:1x2}}合并 | {{table-skip}} |", `unexpected table markdown: ${serializerTableMarkdown}`);
  assert(serializerControlPrefix === "{{block id=demo-block;role=note;variant=tip}}", `unexpected control prefix: ${serializerControlPrefix}`);
  assert(serializerControlledBlock === "  {{block role=note}}\n  正文\n  第二行", `unexpected controlled block: ${serializerControlledBlock}`);
  assert(resolvedBlock?.dataset?.mdBlockId === "target-block", "preview target should resolve to source patch block");
  assert(rangeBlocks.length === 1 && rangeBlocks[0] === rangeBlock, "range collection should return intersecting source patch block");
  assert(fallbackBlocks.length === 1 && fallbackBlocks[0] === rangeBlock, "fallback host should resolve a source patch block");
  assert(roundtripResult.appliedCount === 1, "roundtrip patch should apply exactly once");
  assert(roundtripResult.markdown === "# 标题\n新内容\n尾部", `unexpected roundtrip markdown: ${roundtripResult.markdown}`);
  assert(runtime.normalizeMarkdown("A\r\nB\r\n") === "A\nB", "normalizeMarkdown should normalize line endings");
  assert(/data-md-block-id=/.test(blockAttrs), "block tracking attrs are missing block id");
  assert(/data-md-source-range="3-4"/.test(blockAttrs), "block tracking attrs are missing source range");

  console.log("[smoke] markdown pipeline ok");
}

try {
  main();
} catch (error) {
  console.error("[smoke] markdown pipeline failed");
  console.error(error);
  process.exit(1);
}