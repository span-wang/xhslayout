const fs = require("fs");

function read(file) {
  return fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n");
}

function write(file, content) {
  fs.writeFileSync(file, content.replace(/\n/g, "\r\n"), "utf8");
}

function removeBetween(text, startMarker, endMarker) {
  const start = text.indexOf(startMarker);
  if (start === -1) {
    return text;
  }

  const end = text.indexOf(endMarker, start);
  if (end === -1) {
    throw new Error(`Missing end marker after: ${startMarker}`);
  }

  return text.slice(0, start) + text.slice(end);
}

function removeCssRule(text, selector) {
  const start = text.indexOf(selector);
  if (start === -1) {
    return text;
  }

  const open = text.indexOf("{", start);
  if (open === -1) {
    throw new Error(`Missing rule body for: ${selector}`);
  }

  let depth = 1;
  let cursor = open + 1;
  while (cursor < text.length && depth > 0) {
    const char = text[cursor];
    if (char === "{") depth += 1;
    if (char === "}") depth -= 1;
    cursor += 1;
  }

  return text.slice(0, start) + text.slice(cursor).replace(/^\n+/, "\n");
}

function removeLineContaining(text, needle) {
  return text
    .split("\n")
    .filter((line) => !line.includes(needle))
    .join("\n");
}

function replaceExact(text, source, target) {
  return text.includes(source) ? text.replace(source, target) : text;
}

function cleanupAppCore() {
  let text = read("app-core.js");

  text = removeBetween(text, "  lecture: {", '  "daily-foreign-press": {');
  text = removeBetween(text, '  "annotated-study": {', "  mindmap: {");
  text = removeBetween(text, '  "case-study": {', '  "recite-dictation": {');

  text = removeBetween(text, "  lecture: Object.freeze([", '  "daily-foreign-press": Object.freeze([');
  text = removeBetween(text, '  "annotated-study": Object.freeze([', "  question: Object.freeze([");
  text = removeBetween(text, '  "memory-list": Object.freeze([', '  "recite-dictation": Object.freeze([');

  text = removeBetween(text, "function expandLectureSubsectionForPagination(", "function buildMarginNoteLayoutScope(");
  text = removeBetween(text, "function wrapAnnotatedStudyLaneContentFragment(", "function expandDailyForeignPressSourceUnitForPagination(");
  text = removeBetween(text, "function expandRibbonOutlineGroupForPagination(", "function createReciteDictationPanelFragment(");
  text = removeBetween(text, "function createLectureSubsection(", "const DAILY_FOREIGN_PRESS_HERO_LABELS = Object.freeze([" );
  text = removeBetween(text, "function decorateRibbonOutlineRoles(", "function escapePatternToken(");
  text = removeBetween(text, "const ANNOTATED_STUDY_FLOW_LABELS = Object.freeze([", "function createReciteDictationPanel(kind, label, summary) {");

  text = removeBetween(text, '} else if (kind === ANNOTATED_STUDY_MODE) {', '} else if (kind === MARGIN_NOTES_MODE) {');
  text = removeBetween(text, '} else if (kind === RIBBON_OUTLINE_MODE) {', '} else if (kind === "blueprint") {');

  [
    '  lecture: "lecture-snowpeak",',
    '  "annotated-study": "annotated-study-atlas-margin",',
    '  "ribbon-outline": "ribbon-outline-band",',
    '  "memory-list": "memory-list-recall-grid",',
    'const LECTURE_MODE = "lecture";',
    'const ANNOTATED_STUDY_MODE = "annotated-study";',
    'const RIBBON_OUTLINE_MODE = "ribbon-outline";',
    'const MEMORY_LIST_MODE = "memory-list";',
    '  if (mode === ANNOTATED_STUDY_MODE || id.includes("annotated-study-")) return ANNOTATED_STUDY_MODE;',
    '  if (mode === MEMORY_LIST_MODE || id.includes("memory-list-")) return MEMORY_LIST_MODE;',
    '  if (mode === RIBBON_OUTLINE_MODE || id.includes("ribbon-outline-")) return RIBBON_OUTLINE_MODE;',
    '  if (mode === LECTURE_MODE || id.includes("lecture-")) return "research";',
    '  if (id.includes("annotated-study")) return "research";',
    '  if (id.includes("memory-list")) return "compact";',
    '    || preset?.id === "lecture-compact-elegant"',
    '    || classList.contains("annotated-study-chapter-fragment-header")',
    '    || classList.contains("annotated-study-lane-title-fragment")',
    '    || classList.contains("ribbon-outline-section-fragment-header")',
    '    || classList.contains("ribbon-outline-group-fragment-title")',
    '    || classList.contains("memory-list-board-fragment-header")',
    '    || classList.contains("memory-list-cell-fragment-title")',
    '    || classList?.contains("annotated-study-chapter-index")',
    '    || classList?.contains("annotated-study-lane-thread")',
    '    || classList?.contains("annotated-study-note-label")',
    '    || classList?.contains("memory-list-board-index")',
    '    || classList?.contains("memory-list-bucket-label")',
  ].forEach((needle) => {
    text = removeLineContaining(text, needle);
  });

  text = text.replace(/\n\s*if \(block\.classList && block\.classList\.contains\("lecture-section"\)\) \{\n\s*blocks\.push\(\.\.\.expandLectureSectionForPagination\(block\)\);\n\s*return;\n\s*\}\n/g, "\n");
  text = text.replace(/\n\s*if \(block\.classList && block\.classList\.contains\("annotated-study-chapter"\)\) \{\n\s*blocks\.push\(\.\.\.expandAnnotatedStudyChapterForPagination\(block\)\);\n\s*return;\n\s*\}\n/g, "\n");
  text = text.replace(/\n\s*if \(block\.classList && block\.classList\.contains\("ribbon-outline-section"\)\) \{\n\s*blocks\.push\(\.\.\.expandRibbonOutlineSectionForPagination\(block\)\);\n\s*return;\n\s*\}\n/g, "\n");
  text = text.replace(/\n\s*if \(block\.classList && block\.classList\.contains\("memory-list-board"\)\) \{\n\s*blocks\.push\(\.\.\.expandMemoryListBoardForPagination\(block\)\);\n\s*return;\n\s*\}\n/g, "\n");

  text = text.replace(/if \(renderMode === ANNOTATED_STUDY_MODE\) \{\n\s*enhanceAnnotatedStudyMode\(root\);\n\s*\} else if \(renderMode === DAILY_FOREIGN_PRESS_MODE\) \{/m, "if (renderMode === DAILY_FOREIGN_PRESS_MODE) {");
  text = text.replace(/\n\s*\} else if \(renderMode === MEMORY_LIST_MODE\) \{\n\s*enhanceMemoryListMode\(root\);/m, "");
  text = text.replace(/\n\s*\} else if \(renderMode === RIBBON_OUTLINE_MODE\) \{\n\s*enhanceRibbonOutlineMode\(root\);/m, "");
  text = text.replace(/\n\s*\} else if \(renderMode === LECTURE_MODE\) \{\n\s*enhanceLectureMode\(root\);/m, "");

  write("app-core.js", text);
}

function cleanupStyles() {
  let text = read("styles.css");

  [
    '.segmented-chip[data-mode-option="lecture"]::after',
    '.segmented-chip[data-mode-option="annotated-study"]::after',
    '.segmented-chip[data-mode-option="memory-list"]::after',
    '.segmented-chip[data-mode-option="lecture"].is-active',
    '.segmented-chip[data-mode-option="annotated-study"].is-active',
    '.segmented-chip[data-mode-option="memory-list"].is-active',
    '.option-panel-mode .segmented-chip[data-mode-option="lecture"]::before',
    '.option-panel-mode .segmented-chip[data-mode-option="annotated-study"]::before',
    '.option-panel-mode .segmented-chip[data-mode-option="memory-list"]::before',
  ].forEach((selector) => {
    text = removeCssRule(text, selector);
  });

  text = removeBetween(text, '/* 精读讲义模式：导读、章节、小节、结论的长文阅读结构。 */', '/* 边注手札模式：连续正文优先，用边注和签条贴着正文走。 */');
  text = removeBetween(text, '/* 条带纲要模式：条带分节，但正文仍保持连续，不做卡片堆叠。 */', '/* Exam mode real-page override: make question-proof look like a paper spread, not a note page. */');
  text = removeBetween(text, '/* Independent first-layer mode: annotated study */', '/* Independent first-layer mode: recite dictation */');

  [
    '  .annotated-study-chapter-fragment,',
    '  .annotated-study-lane-fragment,',
    '  .annotated-study-lane-content-fragment,',
    '  .ribbon-outline-section-fragment,',
    '  .ribbon-outline-group-fragment,',
    '  .ribbon-outline-group-content-fragment,',
    '  .memory-list-board-fragment,',
    '  .memory-list-cell-fragment,',
    '  .memory-list-content-fragment,',
    '.page-sheet .article-canvas[data-mode="annotated-study"] .annotated-study-chapter-fragment-header,',
    '.page-sheet .article-canvas[data-mode="memory-list"] .memory-list-board-fragment-header,',
    '.page-sheet .article-canvas[data-mode="annotated-study"] .annotated-study-lane-prose-fragment,',
    '.page-sheet .article-canvas[data-mode="annotated-study"] .annotated-study-lane-notes-fragment {',
    '.page-sheet .article-canvas[data-mode="annotated-study"] .annotated-study-lane-notes-fragment {',
    '.page-sheet .article-canvas[data-mode="annotated-study"] .annotated-study-lane-content-fragment,',
    '.page-sheet .article-canvas[data-mode="memory-list"] .memory-list-content-fragment {',
    '.page-sheet .article-canvas[data-mode="memory-list"] .memory-list-cell-fragment {',
    '.page-sheet .article-canvas[data-mode="memory-list"] .memory-list-cell-grid-fragment {',
    '.page-sheet .article-canvas[data-mode="memory-list"] .memory-list-bucket-fragment {',
    '.page-sheet .article-canvas[data-mode="memory-list"] .memory-list-bucket-body-fragment > :last-child,',
    '.page-sheet .article-canvas[data-mode="annotated-study"] :is(.annotated-study-lane-prose-fragment, .annotated-study-note-stack-fragment) > :last-child {',
  ].forEach((needle) => {
    text = removeLineContaining(text, needle);
  });

  text = replaceExact(
    text,
    `.page-sheet .article-canvas[data-mode="margin-notes"] .margin-notes-subsection-fragment-title,\n.page-sheet .article-canvas[data-mode="recite-dictation"] .recite-dictation-sheet-fragment-header,\n.page-sheet .article-canvas[data-mode="ribbon-outline"] .ribbon-outline-section-fragment-header {`,
    `.page-sheet .article-canvas[data-mode="margin-notes"] .margin-notes-subsection-fragment-title,\n.page-sheet .article-canvas[data-mode="recite-dictation"] .recite-dictation-sheet-fragment-header {`,
  );

  text = removeBetween(text, '.page-sheet .article-canvas[data-mode="annotated-study"] .annotated-study-lane-fragment {', '.page-sheet .article-canvas[data-mode="margin-notes"] :is(.margin-notes-flow-block-fragment, .margin-notes-rail-note-fragment),');
  text = removeBetween(text, '.page-sheet .article-canvas[data-mode="ribbon-outline"] .ribbon-outline-group-fragment {', '.page-sheet .article-canvas[data-mode="recite-dictation"] .recite-dictation-panel-fragment {');

  text = replaceExact(
    text,
    `.page-sheet .article-canvas[data-mode="margin-notes"] :is(.margin-notes-flow-block-fragment, .margin-notes-rail-note-fragment),\n.page-sheet .article-canvas[data-mode="ribbon-outline"] .ribbon-outline-group-content-fragment,\n.page-sheet .article-canvas[data-mode="memory-list"] .memory-list-content-fragment {\n  margin-top: 0 !important;\n  margin-bottom: 10px !important;\n}`,
    `.page-sheet .article-canvas[data-mode="margin-notes"] :is(.margin-notes-flow-block-fragment, .margin-notes-rail-note-fragment) {\n  margin-top: 0 !important;\n  margin-bottom: 10px !important;\n}`,
  );

  text = replaceExact(
    text,
    `.page-sheet .article-canvas[data-mode="recite-dictation"] .recite-dictation-panel-body-fragment > :last-child,\n.page-sheet .article-canvas[data-mode="ribbon-outline"] .ribbon-outline-group-body-fragment-inner > :last-child,\n.page-sheet .article-canvas[data-mode="annotated-study"] :is(.annotated-study-lane-prose-fragment, .annotated-study-note-stack-fragment) > :last-child {\n  margin-bottom: 0 !important;\n}`,
    `.page-sheet .article-canvas[data-mode="recite-dictation"] .recite-dictation-panel-body-fragment > :last-child {\n  margin-bottom: 0 !important;\n}`,
  );

  text = replaceExact(
    text,
    `.article-canvas[data-mode="margin-notes"] :is(p, li, .list-item-copy, .list-item-text, td, th),\n.page-sheet .article-canvas[data-mode="margin-notes"] :is(p, li, .list-item-copy, .list-item-text, td, th),\n.article-canvas[data-mode="ribbon-outline"] :is(p, li, .list-item-copy, .list-item-text, td, th),\n.page-sheet .article-canvas[data-mode="ribbon-outline"] :is(p, li, .list-item-copy, .list-item-text, td, th) {`,
    `.article-canvas[data-mode="margin-notes"] :is(p, li, .list-item-copy, .list-item-text, td, th),\n.page-sheet .article-canvas[data-mode="margin-notes"] :is(p, li, .list-item-copy, .list-item-text, td, th) {`,
  );

  text = replaceExact(
    text,
    `.article-canvas[data-mode="margin-notes"] :is(ul, ol, .note-list),\n.page-sheet .article-canvas[data-mode="margin-notes"] :is(ul, ol, .note-list),\n.article-canvas[data-mode="ribbon-outline"] :is(ul, ol, .note-list),\n.page-sheet .article-canvas[data-mode="ribbon-outline"] :is(ul, ol, .note-list) {`,
    `.article-canvas[data-mode="margin-notes"] :is(ul, ol, .note-list),\n.page-sheet .article-canvas[data-mode="margin-notes"] :is(ul, ol, .note-list) {`,
  );

  text = replaceExact(
    text,
    `.article-canvas[data-mode="margin-notes"] .note-list .note-list,\n.page-sheet .article-canvas[data-mode="margin-notes"] .note-list .note-list,\n.article-canvas[data-mode="ribbon-outline"] .note-list .note-list,\n.page-sheet .article-canvas[data-mode="ribbon-outline"] .note-list .note-list {`,
    `.article-canvas[data-mode="margin-notes"] .note-list .note-list,\n.page-sheet .article-canvas[data-mode="margin-notes"] .note-list .note-list {`,
  );

  text = replaceExact(
    text,
    `.article-canvas[data-mode="margin-notes"] :is(.list-item-line, .list-item-line-bullet, .list-item-line-ordered),\n.page-sheet .article-canvas[data-mode="margin-notes"] :is(.list-item-line, .list-item-line-bullet, .list-item-line-ordered),\n.article-canvas[data-mode="ribbon-outline"] :is(.list-item-line, .list-item-line-bullet, .list-item-line-ordered),\n.page-sheet .article-canvas[data-mode="ribbon-outline"] :is(.list-item-line, .list-item-line-bullet, .list-item-line-ordered) {`,
    `.article-canvas[data-mode="margin-notes"] :is(.list-item-line, .list-item-line-bullet, .list-item-line-ordered),\n.page-sheet .article-canvas[data-mode="margin-notes"] :is(.list-item-line, .list-item-line-bullet, .list-item-line-ordered) {`,
  );

  text = replaceExact(
    text,
    `.article-canvas[data-mode="margin-notes"] .list-item-line-bullet,\n.page-sheet .article-canvas[data-mode="margin-notes"] .list-item-line-bullet,\n.article-canvas[data-mode="ribbon-outline"] .list-item-line-bullet,\n.page-sheet .article-canvas[data-mode="ribbon-outline"] .list-item-line-bullet {`,
    `.article-canvas[data-mode="margin-notes"] .list-item-line-bullet,\n.page-sheet .article-canvas[data-mode="margin-notes"] .list-item-line-bullet {`,
  );

  text = replaceExact(
    text,
    `.article-canvas[data-mode="margin-notes"] .list-item-line-ordered,\n.page-sheet .article-canvas[data-mode="margin-notes"] .list-item-line-ordered,\n.article-canvas[data-mode="ribbon-outline"] .list-item-line-ordered,\n.page-sheet .article-canvas[data-mode="ribbon-outline"] .list-item-line-ordered {`,
    `.article-canvas[data-mode="margin-notes"] .list-item-line-ordered,\n.page-sheet .article-canvas[data-mode="margin-notes"] .list-item-line-ordered {`,
  );

  text = replaceExact(
    text,
    `.article-canvas[data-mode="margin-notes"] .inline-list-marker-bullet,\n.page-sheet .article-canvas[data-mode="margin-notes"] .inline-list-marker-bullet,\n.article-canvas[data-mode="ribbon-outline"] .inline-list-marker-bullet,\n.page-sheet .article-canvas[data-mode="ribbon-outline"] .inline-list-marker-bullet,\n.article-canvas[data-mode="margin-notes"] .inline-list-marker-ordered,\n.page-sheet .article-canvas[data-mode="margin-notes"] .inline-list-marker-ordered,\n.article-canvas[data-mode="ribbon-outline"] .inline-list-marker-ordered,\n.page-sheet .article-canvas[data-mode="ribbon-outline"] .inline-list-marker-ordered {`,
    `.article-canvas[data-mode="margin-notes"] .inline-list-marker-bullet,\n.page-sheet .article-canvas[data-mode="margin-notes"] .inline-list-marker-bullet,\n.article-canvas[data-mode="margin-notes"] .inline-list-marker-ordered,\n.page-sheet .article-canvas[data-mode="margin-notes"] .inline-list-marker-ordered {`,
  );

  text = removeBetween(text, '.article-canvas[data-mode="ribbon-outline"] .ribbon-outline-note,', '/* Screenshot-style highlighter brush: flat translucent color blocks behind text. */');

  write("styles.css", text);
}

function removeFiles() {
  const files = [
    "data/modes/lecture.json",
    "data/modes/annotated-study.json",
    "data/modes/ribbon-outline.json",
    "data/modes/framework-map.json",
    "data/modes/case-study.json",
    "data/modes/comparison-matrix.json",
    "data/modes/timeline-flow.json",
    "data/modes/review-checklist.json",
    "data/modes/memory-list.json",
    "data/mode-templates/lecture.txt",
    "data/mode-templates/annotated-study.txt",
    "data/mode-templates/ribbon-outline.txt",
    "data/mode-templates/framework-map.txt",
    "data/mode-templates/case-study.txt",
    "data/mode-templates/comparison-matrix.txt",
    "data/mode-templates/timeline-flow.txt",
    "data/mode-templates/review-checklist.txt",
    "data/mode-templates/memory-list.txt",
  ];

  files.forEach((file) => {
    if (fs.existsSync(file)) {
      fs.rmSync(file);
    }
  });
}

cleanupAppCore();
cleanupStyles();
removeFiles();
console.log("Removed target mode code, styles, and registry/template files.");