// 应用入口与交互逻辑。依赖先加载的 app-core.js / app-markdown.js。
function getMarkdownPipeline() {
  if (typeof window !== "undefined" && window.LayoutForXhsMarkdown) {
    return window.LayoutForXhsMarkdown;
  }

  return {
    renderMarkdownToHtml(markdown, options = {}) {
      return renderMarkdown(markdown, options);
    },
    extractMarkdownTitle(markdown, fallback = "未命名文档") {
      return extractTitle(markdown) || fallback;
    },
    applyPreviewSourcePatches(markdown, blocks = []) {
      return applyPreviewSourcePatchesToMarkdown(markdown, blocks);
    },
    getPreviewSourcePatchBlock(target) {
      return getPreviewSourcePatchBlock(target);
    },
    collectPreviewSourcePatchBlocksFromRange(root, range, fallbackHost = null) {
      return collectPreviewSourcePatchBlocksFromRange(root, range, fallbackHost);
    },
    getSourcePatchLineNumber(value) {
      return getSourcePatchLineNumber(value);
    },
  };
}

async function initPagedApp() {
  if (typeof document === "undefined") {
    return;
  }

  const markdownPipeline = getMarkdownPipeline();

  const textarea = document.getElementById("markdownInput");
  const canvas = document.getElementById("articleCanvas");
  const statusText = document.getElementById("statusText");
  const exportProgress = document.getElementById("exportProgress");
  const exportProgressBar = document.getElementById("exportProgressBar");
  const exportProgressText = document.getElementById("exportProgressText");
  const previewNote = document.querySelector(".preview-note");
  const fileInput = document.getElementById("fileInput");
  const pdfInput = document.getElementById("pdfInput");
  const pdfImportLabel = document.getElementById("pdfImportLabel");
  const loadSampleBtn = document.getElementById("loadSampleBtn");
  const saveLayoutBtn = document.getElementById("saveLayoutBtn");
  const layoutHistoryBtn = document.getElementById("layoutHistoryBtn");
  const toolbarExportToggle = document.getElementById("toolbarExportToggle");
  const toolbarExportMenu = document.getElementById("toolbarExportMenu");
  const downloadHtmlBtn = document.getElementById("downloadHtmlBtn");
  const downloadWordBtn = document.getElementById("downloadWordBtn");
  const downloadWpsMindmapBtn = document.getElementById("downloadWpsMindmapBtn");
  const printBtn = document.getElementById("printBtn");
  const downloadPngBtn = document.getElementById("downloadPngBtn");
  const aiSubjectInput = document.getElementById("aiSubjectInput");
  const aiTopicInput = document.getElementById("aiTopicInput");
  const aiSourceInput = document.getElementById("aiSourceInput");
  const aiGenerateBtn = document.getElementById("generateStudyNotesBtn");
  const aiNoteStatus = document.getElementById("aiNoteStatus");
  const modeBenefitTitle = document.getElementById("modeBenefitTitle");
  const modeBenefitSummary = document.getElementById("modeBenefitSummary");
  const modeBenefitList = document.getElementById("modeBenefitList");
  const modePicker = document.getElementById("modePicker");
  const viewCurrentModePromptBtn = document.getElementById("viewCurrentModePromptBtn");
  await loadRemoteModeRegistry();
  const layoutPresetPicker = ensureLayoutPresetPicker();
  const questionAnswerLayoutPicker = ensureQuestionAnswerLayoutPicker();
  const questionTwoColumnToggle = ensureQuestionTwoColumnToggle();
  const reciteDictationViewPicker = ensureReciteDictationViewPicker();
  const marginNotePlacementPicker = ensureMarginNotePlacementPicker();
  const articleStyleControls = ARTICLE_STYLE_CONTROLS.map((control) => ({
    ...control,
    range: document.getElementById(control.inputId),
    value: document.getElementById(control.valueId),
  }));
  const paragraphControls = ARTICLE_PARAGRAPH_CONTROLS.map((control) => ({
    ...control,
    range: document.getElementById(control.inputId),
    value: document.getElementById(control.valueId),
  }));
  const headingLineHeightControls = HEADING_LINE_HEIGHT_CONTROLS.map((control) => ({
    ...control,
    range: document.getElementById(control.inputId),
    value: document.getElementById(control.valueId),
  }));
  const headingSpaceControls = HEADING_SPACE_CONTROLS.map((control) => ({
    ...control,
    range: document.getElementById(control.inputId),
    value: document.getElementById(control.valueId),
  }));
  const pageStyleControls = PAGE_STYLE_CONTROLS.map((control) => ({
    ...control,
    range: document.getElementById(control.inputId),
    value: document.getElementById(control.valueId),
  }));
  const fontFamilyControls = [
    { suffix: "FontFamily", options: FONT_FAMILY_OPTIONS, bodyDefault: DEFAULT_BODY_FONT_FAMILY, headingDefault: DEFAULT_HEADING_FONT_FAMILY },
    { suffix: "EnglishFontFamily", options: ENGLISH_FONT_FAMILY_OPTIONS, bodyDefault: DEFAULT_ENGLISH_FONT_FAMILY, headingDefault: DEFAULT_ENGLISH_FONT_FAMILY },
  ].map(({ suffix, ...control }) => ({
    ...control,
    globalSelect: document.getElementById(`global${suffix}Select`),
    bodySelect: document.getElementById(`body${suffix}Select`),
    headingSelect: document.getElementById(`heading${suffix}Select`),
    bodyKey: `body${suffix}`,
    headingKey: `heading${suffix}`,
  }));
  const customFontImportBtn = document.getElementById("customFontImportBtn");
  const customFontInput = document.getElementById("customFontInput");
  const customFontStatus = document.getElementById("customFontStatus");
  const previewFontFamilySelect = document.getElementById("previewFontFamilySelect");
  const previewFontSizeSelect = document.getElementById("previewFontSizeSelect");
  const previewTextColorInput = document.getElementById("previewTextColorInput");
  const previewToolsToggle = document.getElementById("previewToolsToggle");
  const inspectorToggle = document.getElementById("inspectorToggle");
  const previewEditorTools = document.getElementById("previewEditorTools");
  const elementStylePanel = document.getElementById("elementStylePanel");
  const previewWorkbenchPanel = document.getElementById("previewWorkbenchPanel");
  const previewWorkbenchRunCheck = document.getElementById("previewWorkbenchRunCheck");
  const previewWorkbenchContent = document.getElementById("previewWorkbenchContent");
  const settingsRibbon = document.getElementById("settingsRibbon");
  const elementStyleTitle = elementStylePanel?.querySelector(".element-style-title");
  const elementStyleNote = elementStylePanel?.querySelector(".element-style-note");
  const elementStyleGrid = elementStylePanel?.querySelector(".element-style-grid");
  const layoutDataPresetBtn = document.getElementById("layoutDataPresetBtn");
  let cardLayoutPanel = null;
  let cardLayoutFields = null;
  let cardLayoutTarget = null;
  let cardLayoutResetBtn = null;
  let cardLayoutControls = [];
  let activeSettingsSection = "";
  let previewWorkbenchRefreshFrame = 0;
  let previewWorkbenchFlashTimer = 0;
  let activePreviewWorkbenchBlockId = "";
  const textColorButtons = Array.from(document.querySelectorAll("[data-text-color]"));
  const selectionAlignButtons = Array.from(document.querySelectorAll("[data-selection-align]"));
  const paragraphStepButtons = Array.from(document.querySelectorAll("[data-paragraph-step]"));
  const clearTextStyleBtn = document.getElementById("clearTextStyleBtn");
  const clearParagraphStyleBtn = document.getElementById("clearParagraphStyleBtn");
  const lineHeightRange = document.getElementById("lineHeightRange");
  const lineHeightValue = document.getElementById("lineHeightValue");
  const letterSpacingRange = document.getElementById("letterSpacingRange");
  const letterSpacingValue = document.getElementById("letterSpacingValue");
  const pageHeaderToggle = document.getElementById("pageHeaderToggle");
  const pageHeaderInput = document.getElementById("pageHeaderInput");
  const footerLogoTextInput = document.getElementById("footerLogoTextInput");
  const footerLogoSubtextInput = document.getElementById("footerLogoSubtextInput");
  const footerLogoImageInput = document.getElementById("footerLogoImageInput");
  const footerLogoImageName = document.getElementById("footerLogoImageName");
  const watermarkToggle = document.getElementById("watermarkToggle");
  const watermarkInput = document.getElementById("watermarkInput");
  const paginationStrategySelect = document.getElementById("paginationStrategySelect");
  const exportBackgroundInput = document.getElementById("exportBackgroundInput");
  const exportBackgroundName = document.getElementById("exportBackgroundName");
  const clearFooterLogoImageBtn = document.getElementById("clearFooterLogoImageBtn");
  const pdfIgnoreBackgroundToggle = document.getElementById("pdfIgnoreBackgroundToggle");

  const renderMarkdownToHtml = (markdown, options = {}) => markdownPipeline.renderMarkdownToHtml(markdown, options);
  const extractMarkdownTitle = (markdown, fallback = "未命名文档") => markdownPipeline.extractMarkdownTitle(markdown, fallback);
  const applyPreviewSourcePatches = (markdown, blocks = []) => markdownPipeline.applyPreviewSourcePatches(markdown, blocks);
  const getPreviewSourcePatchBlock = (target) => markdownPipeline.getPreviewSourcePatchBlock(target);
  const collectPreviewSourcePatchBlocksFromRange = (root, range, fallbackHost = null) => markdownPipeline.collectPreviewSourcePatchBlocksFromRange(root, range, fallbackHost);
  const getSourcePatchLineNumber = (value) => markdownPipeline.getSourcePatchLineNumber(value);

  [document.getElementById("paragraphSpacingValue"), document.getElementById("blockInnerSpacingValue"), document.getElementById("blockTitleSpacingValue")]
    .forEach((display) => {
      if (display) {
        display.dataset.numericControl = "plain";
        display.dataset.valueFormat = "plain-number";
      }
    });
  const clearExportBackgroundBtn = document.getElementById("clearExportBackgroundBtn");
  const exportBackgroundPresetGrid = document.getElementById("exportBackgroundPresetGrid");
  let exportBackgroundPresetButtons = [];
  let layoutPresetButtons = [];
  let questionAnswerLayoutButtons = [];
  let reciteDictationViewButtons = [];
  let marginNotePlacementButtons = [];
  let mountedLayoutPresetMode = "";
  const ribbonTabs = Array.from(document.querySelectorAll("[data-ribbon-tab]"));
  const ribbonPanels = Array.from(document.querySelectorAll("[data-ribbon-panel]"));
  const themeButtons = Array.from(document.querySelectorAll("[data-theme-option]"));
  let modeButtons = [];
  const brushButtons = Array.from(document.querySelectorAll("[data-brush-style]"));
  const inlineStyleButtons = Array.from(document.querySelectorAll("[data-inline-style]"));
  const formulaEditorBtn = document.getElementById("formulaEditorBtn");
  const paragraphAlignButtons = Array.from(document.querySelectorAll("[data-paragraph-align]"));
  const mergeCellsBtn = document.getElementById("mergeCellsBtn");
  const splitCellBtn = document.getElementById("splitCellBtn");
  const forcePageBreakBtn = document.getElementById("forcePageBreakBtn");

  if (!textarea || !canvas || !statusText) {
    return;
  }

  if (settingsRibbon && elementStylePanel && elementStylePanel.parentElement !== settingsRibbon) {
    settingsRibbon.appendChild(elementStylePanel);
  }

  function getSettingsSectionLabel(panel) {
    if (!panel) {
      return "";
    }

    if (panel.id === "elementStylePanel") {
      return "元素参数";
    }

    const heading = panel.querySelector(":scope > .option-heading .option-label, :scope > .element-style-head .element-style-title");
    const presetKicker = panel.querySelector(":scope > .layout-preset-head .layout-preset-kicker, :scope > .question-answer-layout-head .question-answer-layout-kicker");
    const clusterTitle = panel.querySelector(":scope > .cluster-head .cluster-title");
    return (heading || presetKicker || clusterTitle)?.textContent?.trim() || "参数组";
  }

  function getSettingsSectionSummary(panel) {
    if (!panel) {
      return "";
    }

    if (panel.id === "elementStylePanel") {
      return elementStyleNote?.textContent?.trim() || "选中标题、段落或卡片后精调。";
    }

    const note = panel.querySelector(":scope > .option-heading .option-note, :scope > .element-style-head .element-style-note, :scope > .layout-preset-head .layout-preset-note, :scope > .question-answer-layout-head .question-answer-layout-note, :scope > .cluster-head .cluster-note");
    return note?.textContent?.trim() || "";
  }

  function ensureSettingsSection(panel, sectionId, fallbackSummary = "") {
    if (!settingsRibbon || !panel || panel.dataset.settingsSectionReady === "true") {
      return;
    }

    const header = document.createElement("button");
    const label = document.createElement("span");
    const summary = document.createElement("span");
    const body = document.createElement("div");
    const content = Array.from(panel.childNodes);
    const safeId = sectionId || panel.id || `settings-section-${Math.random().toString(36).slice(2)}`;

    panel.dataset.settingsSectionReady = "true";
    panel.dataset.settingsSection = safeId;
    panel.classList.add("settings-section");

    header.type = "button";
    header.className = "settings-section-trigger";
    header.dataset.settingsSectionTrigger = safeId;
    header.setAttribute("aria-expanded", "false");

    label.className = "settings-section-label";
    label.textContent = getSettingsSectionLabel(panel);
    summary.className = "settings-section-summary";
    summary.textContent = getSettingsSectionSummary(panel) || fallbackSummary;

    body.className = "settings-section-body";
    body.id = `${safeId}Body`;
    body.hidden = true;
    header.setAttribute("aria-controls", body.id);

    content.forEach((node) => body.appendChild(node));
    header.append(label, summary);
    panel.append(header, body);

    header.addEventListener("click", () => {
      setActiveSettingsSection(activeSettingsSection === safeId ? "" : safeId);
      schedulePreviewCanvasFit();
    });
  }

  function refreshSettingsSectionSummaries() {
    if (!settingsRibbon) {
      return;
    }

    settingsRibbon.querySelectorAll(".settings-section").forEach((panel) => {
      const summary = panel.querySelector(":scope > .settings-section-trigger .settings-section-summary");
      if (summary) {
        summary.textContent = getSettingsSectionSummary(panel) || summary.textContent;
      }
    });
  }

  function setActiveSettingsSection(sectionId) {
    if (!settingsRibbon) {
      return;
    }

    activeSettingsSection = sectionId;

    settingsRibbon.querySelectorAll(".settings-section").forEach((panel) => {
      const selected = panel.dataset.settingsSection === activeSettingsSection;
      const trigger = panel.querySelector(":scope > .settings-section-trigger");
      panel.classList.toggle("is-open", selected);
      panel.querySelector(":scope > .settings-section-body").hidden = !selected;
      trigger?.setAttribute("aria-expanded", String(selected));
    });
  }

  function getDefaultSettingsSectionForRibbon(tab) {
    if (tab === "layout") return "page";
    if (tab === "design") return "theme";
    if (tab === "review") return "review";
    return "mode";
  }

  function setupSettingsSections() {
    if (!settingsRibbon || settingsRibbon.dataset.settingsSectionsMounted === "true") {
      return;
    }

    settingsRibbon.dataset.settingsSectionsMounted = "true";
    ensureSettingsSection(document.querySelector(".option-panel-spacing"), "spacing", "块间距、块内间距、标题正文距");
    ensureSettingsSection(document.querySelector(".option-panel-mode"), "mode", "版式模式、预览卡片、答案结构");
    ensureSettingsSection(document.querySelector(".option-panel-type"), "type", "字体、字号、行距、标题节奏");
    ensureSettingsSection(document.querySelector(".option-panel-review"), "review", "内容定位与自动排版检查");
    ensureSettingsSection(document.querySelector(".option-panel-page"), "page", "纸张、页边距、页眉与背景");
    ensureSettingsSection(document.querySelector(".option-panel-theme"), "theme", "主题配色");
    ensureSettingsSection(document.querySelector(".option-panel-brush"), "brush", "重点标记与画笔");
    ensureSettingsSection(document.querySelector(".option-panel-advanced"), "advanced", "查看各模式的生成提示词");
    ensureSettingsSection(elementStylePanel, "element", "选中标题、段落或卡片后精调");
    setActiveSettingsSection("mode");
  }

  function ensureLayoutPresetPicker() {
    const existingPicker = document.getElementById("layoutPresetPicker");

    if (existingPicker) {
      return existingPicker;
    }

    const anchor = modeBenefitList?.closest(".mode-benefit-card") || document.querySelector(".option-panel-mode");

    if (!anchor) {
      return null;
    }

    const panel = document.createElement("div");
    const heading = document.createElement("div");
    const kicker = document.createElement("p");
    const note = document.createElement("p");
    const select = document.createElement("select");
    const picker = document.createElement("div");

    panel.className = "layout-preset-panel mode-subpanel mode-subpanel-layout";
    panel.dataset.settingsSubsection = "layout-preset";
    heading.className = "layout-preset-head";
    kicker.className = "layout-preset-kicker";
    note.className = "layout-preset-note";
    select.id = "layoutPresetSelect";
    select.className = "layout-preset-select";
    select.setAttribute("aria-label", "\u9009\u62e9\u7248\u5f0f\u9884\u8bbe");
    picker.id = "layoutPresetPicker";
    picker.className = "layout-preset-grid";
    picker.setAttribute("role", "group");
    picker.setAttribute("aria-label", "\u9009\u62e9\u7248\u5f0f\u9884\u8bbe");

    kicker.textContent = "\u7248\u5f0f\u9884\u89c8";
    note.textContent = "\u5148\u7528\u4e0b\u62c9\u9009\u7248\u5f0f\uff0c\u4e5f\u53ef\u6a2a\u5411\u6d4f\u89c8\u5361\u7247";

    heading.appendChild(kicker);
    heading.appendChild(note);
    panel.appendChild(heading);
    panel.appendChild(select);
    panel.appendChild(picker);
    anchor.insertAdjacentElement("afterend", panel);
    panel.closest(".settings-section")?.classList.add("has-layout-presets");

    return picker;
  }

  function ensureQuestionAnswerLayoutPicker() {
    const existingPicker = document.getElementById("questionAnswerLayoutPicker");

    if (existingPicker) {
      return existingPicker;
    }

    const anchor = document.getElementById("layoutPresetPicker")?.closest(".layout-preset-panel")
      || modeBenefitList?.closest(".mode-benefit-card")
      || document.querySelector(".option-panel-mode");

    if (!anchor) {
      return null;
    }

    const panel = document.createElement("div");
    const heading = document.createElement("div");
    const kicker = document.createElement("p");
    const note = document.createElement("p");
    const select = document.createElement("select");
    const picker = document.createElement("div");

    panel.className = "question-answer-layout-panel mode-subpanel mode-subpanel-answer";
    panel.dataset.settingsSubsection = "question-answer-layout";
    heading.className = "question-answer-layout-head";
    kicker.className = "question-answer-layout-kicker";
    note.className = "question-answer-layout-note";
    select.id = "questionAnswerLayoutSelect";
    select.className = "question-answer-layout-select";
    select.setAttribute("aria-label", "Select answer layout");
    picker.id = "questionAnswerLayoutPicker";
    picker.className = "question-answer-layout-grid";
    picker.setAttribute("role", "group");
    picker.setAttribute("aria-label", "选择答案结构");

    kicker.textContent = "答案结构";
    note.textContent = "逐题 / 后置";

    Object.entries(QUESTION_ANSWER_LAYOUTS).forEach(([layout, meta]) => {
      const button = document.createElement("button");
      const preview = createQuestionAnswerLayoutPreviewSvg(layout);
      const title = document.createElement("span");
      const summary = document.createElement("span");

      button.type = "button";
      button.className = "question-answer-layout-button";
      button.dataset.questionAnswerLayout = layout;
      button.setAttribute("aria-pressed", "false");

      title.className = "question-answer-layout-title";
      summary.className = "question-answer-layout-summary";
      title.textContent = meta.label;
      summary.textContent = meta.summary;

      button.appendChild(preview);
      button.appendChild(title);
      button.appendChild(summary);
      picker.appendChild(button);
    });

    heading.appendChild(kicker);
    heading.appendChild(note);
    panel.appendChild(heading);
    panel.appendChild(select);
    panel.appendChild(picker);
    anchor.insertAdjacentElement("afterend", panel);

    return picker;
  }

  function ensureQuestionTwoColumnToggle() {
    const existingToggle = document.getElementById("questionTwoColumnToggle");

    if (existingToggle) {
      return existingToggle;
    }

    const anchor = document.getElementById("questionAnswerLayoutPicker")?.closest(".question-answer-layout-panel")
      || document.getElementById("layoutPresetPicker")?.closest(".layout-preset-panel")
      || modeBenefitList?.closest(".mode-benefit-card")
      || document.querySelector(".option-panel-mode");

    if (!anchor) {
      return null;
    }

    const panel = document.createElement("div");
    const heading = document.createElement("div");
    const kicker = document.createElement("p");
    const note = document.createElement("p");
    const row = document.createElement("div");
    const label = document.createElement("label");
    const title = document.createElement("span");
    const input = document.createElement("input");

    panel.className = "question-answer-layout-panel mode-subpanel mode-subpanel-question-two-column";
    panel.dataset.settingsSubsection = "question-two-column";
    heading.className = "question-answer-layout-head";
    kicker.className = "question-answer-layout-kicker";
    note.className = "question-answer-layout-note";
    row.className = "question-two-column-toggle-row";
    label.className = "page-inline-item page-inline-toggle question-two-column-toggle";
    label.htmlFor = "questionTwoColumnToggle";
    title.className = "page-inline-title";
    input.id = "questionTwoColumnToggle";
    input.type = "checkbox";
    input.setAttribute("aria-label", "切换题目模式双栏排版");

    kicker.textContent = "题面布局";
    note.textContent = "双栏 / 中间分割线";
    title.textContent = "双栏排版";

    label.appendChild(title);
    label.appendChild(input);
    row.appendChild(label);
    heading.appendChild(kicker);
    heading.appendChild(note);
    panel.appendChild(heading);
    panel.appendChild(row);
    anchor.insertAdjacentElement("afterend", panel);

    return input;
  }

  function ensureReciteDictationViewPicker() {
    const existingPicker = document.getElementById("reciteDictationViewPicker");

    if (existingPicker) {
      return existingPicker;
    }

    const anchor = document.getElementById("layoutPresetPicker")?.closest(".layout-preset-panel")
      || modeBenefitList?.closest(".mode-benefit-card")
      || document.querySelector(".option-panel-mode");

    if (!anchor) {
      return null;
    }

    const panel = document.createElement("div");
    const heading = document.createElement("div");
    const kicker = document.createElement("p");
    const note = document.createElement("p");
    const select = document.createElement("select");
    const picker = document.createElement("div");

    panel.className = "question-answer-layout-panel mode-subpanel mode-subpanel-recite-dictation-view";
    panel.dataset.settingsSubsection = "recite-dictation-view";
    heading.className = "question-answer-layout-head";
    kicker.className = "question-answer-layout-kicker";
    note.className = "question-answer-layout-note";
    select.id = "reciteDictationViewSelect";
    select.className = "question-answer-layout-select";
    select.setAttribute("aria-label", "选择早背完默子模式");
    picker.id = "reciteDictationViewPicker";
    picker.className = "question-answer-layout-grid";
    picker.setAttribute("role", "group");
    picker.setAttribute("aria-label", "选择早背完默子模式");

    kicker.textContent = "早背完默";
    note.textContent = "对照 / 仅早背 / 仅晚默";

    Object.entries(RECITE_DICTATION_VIEW_MODES).forEach(([viewMode, meta]) => {
      const button = document.createElement("button");
      const title = document.createElement("span");
      const summary = document.createElement("span");

      button.type = "button";
      button.className = "question-answer-layout-button";
      button.dataset.reciteDictationViewMode = viewMode;
      button.setAttribute("aria-pressed", "false");

      title.className = "question-answer-layout-title";
      summary.className = "question-answer-layout-summary";
      title.textContent = meta.label;
      summary.textContent = meta.summary;

      button.appendChild(title);
      button.appendChild(summary);
      picker.appendChild(button);
    });

    heading.appendChild(kicker);
    heading.appendChild(note);
    panel.appendChild(heading);
    panel.appendChild(select);
    panel.appendChild(picker);
    anchor.insertAdjacentElement("afterend", panel);

    return picker;
  }

  function ensureMarginNotePlacementPicker() {
    const existingPicker = document.getElementById("marginNotePlacementPicker");

    if (existingPicker) {
      return existingPicker;
    }

    const anchor = document.getElementById("layoutPresetPicker")?.closest(".layout-preset-panel")
      || modeBenefitList?.closest(".mode-benefit-card")
      || document.querySelector(".option-panel-mode");

    if (!anchor) {
      return null;
    }

    const panel = document.createElement("div");
    const heading = document.createElement("div");
    const kicker = document.createElement("p");
    const note = document.createElement("p");
    const picker = document.createElement("div");

    panel.className = "question-answer-layout-panel mode-subpanel mode-subpanel-margin-note-placement";
    panel.dataset.settingsSubsection = "margin-note-placement";
    heading.className = "question-answer-layout-head";
    kicker.className = "question-answer-layout-kicker";
    note.className = "question-answer-layout-note";
    picker.id = "marginNotePlacementPicker";
    picker.className = "question-answer-layout-grid";
    picker.setAttribute("role", "group");
    picker.setAttribute("aria-label", "选择边注方式");

    kicker.textContent = "边注方式";
    note.textContent = "嵌入 / 浮动";

    heading.appendChild(kicker);
    heading.appendChild(note);
    panel.appendChild(heading);
    panel.appendChild(picker);
    anchor.insertAdjacentElement("afterend", panel);

    return picker;
  }

  const workbench = getPageLayoutWorkbench();
  workbench.innerHTML = "";
  canvas.classList.add("page-preview");
  canvas.classList.remove("article-canvas");

  const measureCanvas = document.createElement("article");
  measureCanvas.className = "article-canvas article-measure-canvas";
  measureCanvas.dataset.mode = DEFAULT_MODE;
  measureCanvas.setAttribute("aria-hidden", "true");
  workbench.appendChild(measureCanvas);

  const state = {
    theme: DEFAULT_THEME,
    mode: DEFAULT_MODE,
    questionAnswerLayout: DEFAULT_QUESTION_ANSWER_LAYOUT,
    questionTwoColumn: DEFAULT_QUESTION_TWO_COLUMN,
    reciteDictationViewMode: DEFAULT_RECITE_DICTATION_VIEW_MODE,
    marginNotePlacementMode: DEFAULT_MARGIN_NOTE_PLACEMENT_MODE,
    layoutPreset: getDefaultLayoutPresetForMode(DEFAULT_MODE),
    layoutPresetByMode: normalizeLayoutPresetByMode({}),
    bodyFontFamily: DEFAULT_BODY_FONT_FAMILY,
    headingFontFamily: DEFAULT_HEADING_FONT_FAMILY,
    bodyEnglishFontFamily: DEFAULT_ENGLISH_FONT_FAMILY,
    headingEnglishFontFamily: DEFAULT_ENGLISH_FONT_FAMILY,
    paragraphAlign: DEFAULT_PARAGRAPH_ALIGN,
    fontSize: DEFAULT_FONT_SIZE,
    heading1Size: DEFAULT_HEADING1_SIZE,
    heading2Size: DEFAULT_HEADING2_SIZE,
    heading3Size: DEFAULT_HEADING3_SIZE,
    heading4Size: DEFAULT_HEADING4_SIZE,
    tableFontSize: DEFAULT_TABLE_FONT_SIZE,
    accentFontSize: DEFAULT_ACCENT_FONT_SIZE,
    mindmapNodeWidth: DEFAULT_MINDMAP_NODE_WIDTH,
    mindmapContainerWidth: DEFAULT_MINDMAP_CONTAINER_WIDTH,
    mindmapContainerHeight: DEFAULT_MINDMAP_CONTAINER_HEIGHT,
    lineHeight: DEFAULT_LINE_HEIGHT,
    letterSpacing: DEFAULT_LETTER_SPACING,
    paragraphSpacing: DEFAULT_PARAGRAPH_SPACING,
    blockInnerSpacing: DEFAULT_BLOCK_INNER_SPACING,
    blockTitleSpacing: DEFAULT_BLOCK_TITLE_SPACING,
    paragraphIndent: DEFAULT_PARAGRAPH_INDENT,
    heading1LineHeight: DEFAULT_HEADING1_LINE_HEIGHT,
    heading2LineHeight: DEFAULT_HEADING2_LINE_HEIGHT,
    heading3LineHeight: DEFAULT_HEADING3_LINE_HEIGHT,
    heading4LineHeight: DEFAULT_HEADING4_LINE_HEIGHT,
    headingSpaceH1: DEFAULT_HEADING_SPACE_H1,
    headingSpaceH2: DEFAULT_HEADING_SPACE_H2,
    headingSpaceH3: DEFAULT_HEADING_SPACE_H3,
    headingSpaceH4: DEFAULT_HEADING_SPACE_H4,
    pageWidth: DEFAULT_PAGE_WIDTH,
    pageHeight: DEFAULT_PAGE_HEIGHT,
    pageMarginTop: DEFAULT_PAGE_MARGIN_TOP,
    pageMarginRight: DEFAULT_PAGE_MARGIN_RIGHT,
    pageMarginBottom: DEFAULT_PAGE_MARGIN_BOTTOM,
    pageMarginLeft: DEFAULT_PAGE_MARGIN_LEFT,
    pageHeaderEnabled: DEFAULT_PAGE_HEADER_ENABLED,
    pageHeaderText: DEFAULT_PAGE_HEADER_TEXT,
    footerLogoText: DEFAULT_FOOTER_LOGO_TEXT,
    footerLogoSubtext: DEFAULT_FOOTER_LOGO_SUBTEXT,
    footerLogoImageSrc: DEFAULT_FOOTER_LOGO_IMAGE_SRC,
    footerLogoImageName: DEFAULT_FOOTER_LOGO_IMAGE_NAME,
    watermarkEnabled: DEFAULT_WATERMARK_ENABLED,
    watermarkText: DEFAULT_WATERMARK_TEXT,
    watermarkOpacity: DEFAULT_WATERMARK_OPACITY,
    exportBackgroundSrc: DEFAULT_EXPORT_BACKGROUND_SRC,
    exportBackgroundName: DEFAULT_EXPORT_BACKGROUND_NAME,
    pdfIgnoreBackground: DEFAULT_PDF_IGNORE_BACKGROUND,
    paginationStrategy: DEFAULT_PAGINATION_STRATEGY,
    elementStyles: getElementStyleDefaults(),
    elementStylePresets: {},
    cardLayouts: {},
    cardOrder: [],
    cardOrderScope: "",
    marginNoteLayouts: {},
    layoutHistoryEntries: [],
    activeElementStyleGroup: ELEMENT_STYLE_SCHEMA[0].id,
    tableLayouts: {},
    latestCharacterCount: 0,
    latestBlockCount: 0,
    latestPageCount: 0,
    examPageLayout: buildExamPageLayout(),
    standardPageLayout: buildStandardPageLayout(),
  };

  function isExamSourceMode(mode = state.mode) {
    return getModeRenderMode(sanitizeChoice(mode, MODE_METADATA, DEFAULT_MODE)) === EXAM_MODE;
  }

  function isFixedA3CanvasSourceMode(mode = state.mode) {
    return isExamSourceMode(mode) || isMindmapSourceMode(mode);
  }

  function enforceMindmapCanvasLayout() {
    if (!isMindmapSourceMode(state.mode)) {
      return;
    }

    applyPageLayoutToState(state, buildMindmapCanvasLayout(state), "standard");
  }

  function switchMode(nextMode, { updateUi = true } = {}) {
    if (isLayoutPresetForMode(state.layoutPreset, state.mode)) {
      state.layoutPresetByMode[state.mode] = state.layoutPreset;
    }

    const resolvedNextMode = sanitizeChoice(nextMode, MODE_METADATA, DEFAULT_MODE);

    if (isExamSourceMode()) {
      state.examPageLayout = readCurrentPageLayout(state);
    } else if (!isMindmapSourceMode(state.mode)) {
      state.standardPageLayout = buildStandardPageLayout(state);
    }

    state.mode = resolvedNextMode;
    state.layoutPreset = sanitizeLayoutPresetForMode(state.layoutPresetByMode[state.mode], state.mode);

    if (isExamSourceMode()) {
      applyPageLayoutToState(state, state.examPageLayout, EXAM_MODE);
    } else if (isMindmapSourceMode(state.mode)) {
      applyPageLayoutToState(state, buildMindmapCanvasLayout(state), "standard");
    } else {
      applyPageLayoutToState(state, state.standardPageLayout, "standard");
    }

    syncModePromptUi();
    if (updateUi) applyUiState({ rerender: true });
  }

  function createModeButton(modeId) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "segmented-chip";
    button.dataset.modeOption = modeId;
    button.dataset.renderMode = getModeRenderMode(modeId);
    button.textContent = getModeDisplayName(modeId);
    button.addEventListener("click", () => {
      switchMode(button.getAttribute("data-mode-option"));
    });
    return button;
  }

  function renderModePicker() {
    if (!modePicker) {
      modeButtons = Array.from(document.querySelectorAll("[data-mode-option]"));
      return;
    }

    modePicker.replaceChildren(
      ...Object.entries(MODE_METADATA)
        .sort((left, right) => (left[1].sort || 1000) - (right[1].sort || 1000) || left[0].localeCompare(right[0]))
        .map(([modeId]) => createModeButton(modeId)),
    );
    modeButtons = Array.from(modePicker.querySelectorAll("[data-mode-option]"));
    syncOptionButtons(modeButtons, "data-mode-option", state.mode);
  }

  let modePromptController = globalThis.LayoutForXhsModePrompts?.createModePromptController({
    getModeMetadata: () => MODE_METADATA,
    getDefaultModeId: () => DEFAULT_MODE,
    getCurrentModeId: () => state.mode,
    switchMode,
    requestModeTemplates,
    requestModeTemplate,
    copyTextToClipboard,
    sanitizeChoice,
    flashStatus,
    viewCurrentModePromptBtn,
  }) || null;

  modePromptController?.bind();

  let layoutHistoryController = globalThis.LayoutForXhsLayoutHistory?.createLayoutHistoryController({
    state,
    textarea,
    saveLayoutBtn,
    layoutHistoryBtn,
    flashStatus,
    normalizeMarkdown,
    buildSnapshot: buildLayoutHistorySnapshot,
    sanitizeEntry: sanitizeLayoutHistoryEntry,
    filterEntries: filterManualLayoutHistoryEntries,
    requestEntries: requestLayoutHistoryEntries,
    saveEntryRemote: saveLayoutHistoryEntryRemote,
    deleteEntryRemote: deleteLayoutHistoryEntryRemote,
    clearEntriesRemote: clearLayoutHistoryEntriesRemote,
    persistLegacyEntries: persistLegacyLayoutHistoryEntries,
    formatEntryTime: formatLayoutHistoryTime,
    getEntryTitle: getLayoutHistoryTitle,
    escapeAttribute,
    escapeHtml,
    manualLabel: LAYOUT_HISTORY_MANUAL_LABEL,
    getModeTitle: (modeId) => MODE_METADATA[modeId]?.title
      || DEFAULT_MODE_METADATA[modeId]?.title
      || "排版",
    getThemeLabel: (themeId) => THEME_LABELS[themeId] || "",
    applyEntry: applyLayoutHistoryEntry,
  }) || null;

  saveLayoutBtn?.addEventListener("click", () => {
    if (previewHasPendingSync) syncPreviewToTextarea();
  }, { capture: true });
  layoutHistoryController?.bind();

  function syncModePromptUi() {
    modePromptController?.sync();
  }

  async function openModePromptViewer(options = {}) {
    if (!modePromptController) {
      return;
    }

    await modePromptController.openViewer(options);
  }

  function mountExportBackgroundPresets() {
    if (!exportBackgroundPresetGrid) {
      return;
    }

    exportBackgroundPresetGrid.replaceChildren();

    EXPORT_BACKGROUND_PRESETS.forEach((preset) => {
      const button = document.createElement("button");
      const thumb = document.createElement("span");
      const label = document.createElement("span");

      button.type = "button";
      button.className = "background-preset-button";
      button.dataset.backgroundPreset = preset.id;
      button.setAttribute("aria-pressed", "false");
      button.title = preset.label;
      button.style.setProperty("--background-preset-image", buildCssUrlValue(preset.src));

      thumb.className = "background-preset-thumb";
      label.className = "background-preset-label";
      label.textContent = preset.label;

      button.appendChild(thumb);
      button.appendChild(label);
      exportBackgroundPresetGrid.appendChild(button);
    });

    exportBackgroundPresetButtons = Array.from(exportBackgroundPresetGrid.querySelectorAll("[data-background-preset]"));
    exportBackgroundPresetButtons.forEach((button) => {
      button.addEventListener("click", () => {
        const preset = getExportBackgroundPreset(button.getAttribute("data-background-preset"));

        if (!preset) {
          return;
        }

        state.exportBackgroundSrc = preset.src;
        state.exportBackgroundName = preset.label;
        applyUiState({ rerender: true });
        flashStatus(`已应用${preset.label}背景，导出会同步带上`);
      });
    });
  }

  function syncExportBackgroundPresets() {
    exportBackgroundPresetButtons.forEach((button) => {
      const preset = getExportBackgroundPreset(button.getAttribute("data-background-preset"));
      const isActive = Boolean(preset && preset.src === state.exportBackgroundSrc);

      button.classList.toggle("is-active", isActive);
      button.setAttribute("aria-pressed", String(isActive));
    });
  }

  function mountLayoutPresetPicker() {
    if (!layoutPresetPicker) {
      return;
    }

    const layoutPresetSelect = document.getElementById("layoutPresetSelect");

    if (mountedLayoutPresetMode === state.mode && layoutPresetButtons.length) {
      return;
    }

    mountedLayoutPresetMode = state.mode;
    layoutPresetPicker.replaceChildren();
    layoutPresetSelect?.replaceChildren();

    getLayoutPresetPickerPresets(state.mode).forEach((preset) => {
      const button = document.createElement("button");
      const preview = createLayoutPresetPreviewSvg(preset, state.mode);
      const title = document.createElement("span");
      const summary = document.createElement("span");
      const option = document.createElement("option");

      button.type = "button";
      button.className = "layout-preset-button";
      button.dataset.layoutPreset = preset.id;
      button.setAttribute("aria-pressed", "false");
      button.setAttribute("aria-label", `${preset.label} - ${preset.summary}`);
      button.title = `${preset.label} - ${preset.summary}`;

      title.className = "layout-preset-title";
      summary.className = "layout-preset-summary";
      title.textContent = formatLayoutPresetShortLabel(preset.label);
      summary.textContent = preset.summary;

      button.appendChild(preview);
      button.appendChild(title);
      button.appendChild(summary);
      layoutPresetPicker.appendChild(button);

      option.value = preset.id;
      option.textContent = `${preset.label} - ${preset.summary}`;
      option.label = `${preset.label} - ${preset.summary}`;
      layoutPresetSelect?.appendChild(option);

      button.addEventListener("click", () => {
        state.layoutPreset = sanitizeLayoutPresetForMode(button.dataset.layoutPreset, state.mode);
        state.layoutPresetByMode[state.mode] = state.layoutPreset;
        applyUiState({ rerender: true });

        const meta = getLayoutPresetMetadata(state.layoutPreset, state.mode);
        flashStatus(meta ? `\u5df2\u5e94\u7528 ${meta.label} \u7248\u5f0f` : "\u5df2\u5e94\u7528\u7248\u5f0f\u9884\u8bbe");
      });
    });

    layoutPresetButtons = Array.from(layoutPresetPicker.querySelectorAll("[data-layout-preset]"));

    if (layoutPresetSelect && layoutPresetSelect.dataset.bound !== "true") {
      layoutPresetSelect.dataset.bound = "true";
      layoutPresetSelect.addEventListener("change", () => {
        state.layoutPreset = sanitizeLayoutPresetForMode(layoutPresetSelect.value, state.mode);
        state.layoutPresetByMode[state.mode] = state.layoutPreset;
        applyUiState({ rerender: true });

        const meta = getLayoutPresetMetadata(state.layoutPreset, state.mode);
        flashStatus(meta ? `\u5df2\u5e94\u7528 ${meta.label} \u7248\u5f0f` : "\u5df2\u5e94\u7528\u7248\u5f0f\u9884\u8bbe");
      });
    }
  }

  function syncLayoutPresetButtons() {
    mountLayoutPresetPicker();

    layoutPresetButtons.forEach((button) => {
      const isActive = button.getAttribute("data-layout-preset") === state.layoutPreset;
      button.classList.toggle("is-active", isActive);
      button.setAttribute("aria-pressed", String(isActive));
    });

    const layoutPresetSelect = document.getElementById("layoutPresetSelect");
    if (layoutPresetSelect) {
      layoutPresetSelect.value = state.layoutPreset;
    }
  }

  function syncQuestionAnswerLayoutControls() {
    if (!questionAnswerLayoutPicker) {
      return;
    }

    const questionAnswerLayoutSelect = document.getElementById("questionAnswerLayoutSelect");

    if (questionAnswerLayoutSelect && !questionAnswerLayoutSelect.options.length) {
      Object.entries(QUESTION_ANSWER_LAYOUTS).forEach(([layout, meta]) => {
        const option = document.createElement("option");
        option.value = layout;
        option.textContent = meta.label;
        option.label = meta.summary;
        questionAnswerLayoutSelect.appendChild(option);
      });
    }

    if (questionAnswerLayoutSelect && questionAnswerLayoutSelect.dataset.bound !== "true") {
      questionAnswerLayoutSelect.dataset.bound = "true";
      questionAnswerLayoutSelect.addEventListener("change", () => {
        state.questionAnswerLayout = sanitizeChoice(
          questionAnswerLayoutSelect.value,
          QUESTION_ANSWER_LAYOUTS,
          DEFAULT_QUESTION_ANSWER_LAYOUT,
        );
        applyUiState({ rerender: true });

        const meta = QUESTION_ANSWER_LAYOUTS[state.questionAnswerLayout];
        flashStatus(meta ? `\u5df2\u5207\u6362\u4e3a ${meta.label}` : "\u5df2\u5207\u6362\u7b54\u6848\u7ed3\u6784");
      });
    }

    if (!questionAnswerLayoutButtons.length) {
      questionAnswerLayoutButtons = Array.from(questionAnswerLayoutPicker.querySelectorAll("[data-question-answer-layout]"));
      questionAnswerLayoutButtons.forEach((button) => {
        button.addEventListener("click", () => {
          state.questionAnswerLayout = sanitizeChoice(
            button.dataset.questionAnswerLayout,
            QUESTION_ANSWER_LAYOUTS,
            DEFAULT_QUESTION_ANSWER_LAYOUT,
          );
          applyUiState({ rerender: true });

          const meta = QUESTION_ANSWER_LAYOUTS[state.questionAnswerLayout];
          flashStatus(meta ? `已切换为${meta.label}` : "已切换答案结构");
        });
      });
    }

    const isQuestionMode = isQuestionLikeMode(state.mode);
    const panel = questionAnswerLayoutPicker.closest(".question-answer-layout-panel");
    if (panel) {
      panel.hidden = !isQuestionMode;
    }

    questionAnswerLayoutButtons.forEach((button) => {
      const isActive = button.dataset.questionAnswerLayout === state.questionAnswerLayout;
      button.classList.toggle("is-active", isActive);
      button.setAttribute("aria-pressed", String(isActive));
    });

    if (questionAnswerLayoutSelect) {
      questionAnswerLayoutSelect.value = state.questionAnswerLayout;
    }
  }

  function syncQuestionTwoColumnControl() {
    if (!questionTwoColumnToggle) {
      return;
    }

    const panel = questionTwoColumnToggle.closest(".question-answer-layout-panel");
    const isStandaloneQuestionMode = getSourceModeAttributeValue(state.mode) === QUESTION_STYLE_MODE;

    if (panel) {
      panel.hidden = !isStandaloneQuestionMode;
    }

    questionTwoColumnToggle.checked = Boolean(state.questionTwoColumn);
  }

  function syncReciteDictationViewControls() {
    if (!reciteDictationViewPicker) {
      return;
    }

    const panel = reciteDictationViewPicker.closest(".question-answer-layout-panel");
    const isReciteDictationMode = state.mode === RECITE_DICTATION_MODE;

    if (panel) {
      panel.hidden = !isReciteDictationMode;
    }

    if (!isReciteDictationMode) {
      return;
    }

    const reciteDictationViewSelect = document.getElementById("reciteDictationViewSelect");

    if (reciteDictationViewSelect && !reciteDictationViewSelect.options.length) {
      Object.entries(RECITE_DICTATION_VIEW_MODES).forEach(([viewMode, meta]) => {
        const option = document.createElement("option");
        option.value = viewMode;
        option.textContent = meta.label;
        option.label = meta.summary;
        reciteDictationViewSelect.appendChild(option);
      });
    }

    if (reciteDictationViewSelect && reciteDictationViewSelect.dataset.bound !== "true") {
      reciteDictationViewSelect.dataset.bound = "true";
      reciteDictationViewSelect.addEventListener("change", () => {
        state.reciteDictationViewMode = sanitizeChoice(
          reciteDictationViewSelect.value,
          RECITE_DICTATION_VIEW_MODES,
          DEFAULT_RECITE_DICTATION_VIEW_MODE,
        );
        applyUiState({ rerender: true });

        const meta = RECITE_DICTATION_VIEW_MODES[state.reciteDictationViewMode];
        flashStatus(meta ? `已切换为${meta.label}` : "已切换早背完默子模式");
      });
    }

    if (!reciteDictationViewButtons.length) {
      reciteDictationViewButtons = Array.from(reciteDictationViewPicker.querySelectorAll("[data-recite-dictation-view-mode]"));
      reciteDictationViewButtons.forEach((button) => {
        button.addEventListener("click", () => {
          state.reciteDictationViewMode = sanitizeChoice(
            button.dataset.reciteDictationViewMode,
            RECITE_DICTATION_VIEW_MODES,
            DEFAULT_RECITE_DICTATION_VIEW_MODE,
          );
          applyUiState({ rerender: true });

          const meta = RECITE_DICTATION_VIEW_MODES[state.reciteDictationViewMode];
          flashStatus(meta ? `已切换为${meta.label}` : "已切换早背完默子模式");
        });
      });
    }

    reciteDictationViewButtons.forEach((button) => {
      const isActive = button.dataset.reciteDictationViewMode === state.reciteDictationViewMode;
      button.classList.toggle("is-active", isActive);
      button.setAttribute("aria-pressed", String(isActive));
    });

    if (reciteDictationViewSelect) {
      reciteDictationViewSelect.value = state.reciteDictationViewMode;
    }
  }

  function syncMarginNotePlacementControls() {
    if (!marginNotePlacementPicker) {
      return;
    }

    const panel = marginNotePlacementPicker.closest(".question-answer-layout-panel");
    if (panel) {
      panel.hidden = state.mode !== MARGIN_NOTES_MODE;
    }

    if (state.mode !== MARGIN_NOTES_MODE) {
      return;
    }

    if (!marginNotePlacementButtons.length) {
      marginNotePlacementPicker.replaceChildren();
      Object.entries(MARGIN_NOTE_PLACEMENT_MODES).forEach(([modeId, meta]) => {
        const button = document.createElement("button");
        const title = document.createElement("span");
        const summary = document.createElement("span");

        button.type = "button";
        button.className = "question-answer-layout-button";
        button.dataset.marginNotePlacementMode = modeId;
        button.setAttribute("aria-pressed", "false");

        title.className = "question-answer-layout-title";
        summary.className = "question-answer-layout-summary";
        title.textContent = meta.label;
        summary.textContent = meta.summary;

        button.appendChild(title);
        button.appendChild(summary);
        button.addEventListener("click", () => {
          state.marginNotePlacementMode = sanitizeChoice(
            button.dataset.marginNotePlacementMode,
            MARGIN_NOTE_PLACEMENT_MODES,
            DEFAULT_MARGIN_NOTE_PLACEMENT_MODE,
          );
          applyUiState({ rerender: true });
          flashStatus(`已切换为${MARGIN_NOTE_PLACEMENT_MODES[state.marginNotePlacementMode].label}`);
        });
        marginNotePlacementPicker.appendChild(button);
      });
      marginNotePlacementButtons = Array.from(marginNotePlacementPicker.querySelectorAll("[data-margin-note-placement-mode]"));
    }

    marginNotePlacementButtons.forEach((button) => {
      const isActive = button.dataset.marginNotePlacementMode === state.marginNotePlacementMode;
      button.classList.toggle("is-active", isActive);
      button.setAttribute("aria-pressed", String(isActive));
    });
  }

  function buildLayoutHistorySnapshot() {
    const snapshot = {
      theme: state.theme,
      mode: state.mode,
      pageLayoutVersion: PAGE_LAYOUT_STORAGE_VERSION,
      questionAnswerLayout: state.questionAnswerLayout,
      questionTwoColumn: state.questionTwoColumn,
      reciteDictationViewMode: state.reciteDictationViewMode,
      marginNotePlacementMode: state.marginNotePlacementMode,
      layoutPreset: state.layoutPreset,
      layoutPresetByMode: state.layoutPresetByMode,
      bodyFontFamily: state.bodyFontFamily,
      headingFontFamily: state.headingFontFamily,
      bodyEnglishFontFamily: state.bodyEnglishFontFamily,
      headingEnglishFontFamily: state.headingEnglishFontFamily,
      paragraphAlign: state.paragraphAlign,
      lineHeight: state.lineHeight,
      letterSpacing: state.letterSpacing,
      pageHeaderEnabled: state.pageHeaderEnabled,
      pageHeaderText: state.pageHeaderText,
      footerLogoText: state.footerLogoText,
      footerLogoSubtext: state.footerLogoSubtext,
      footerLogoImageSrc: state.footerLogoImageSrc,
      footerLogoImageName: state.footerLogoImageName,
      watermarkEnabled: state.watermarkEnabled,
      watermarkText: state.watermarkText,
      exportBackgroundSrc: state.exportBackgroundSrc,
      exportBackgroundName: state.exportBackgroundName,
      pdfIgnoreBackground: state.pdfIgnoreBackground,
      paginationStrategy: state.paginationStrategy,
      elementStyles: normalizeElementStyles(state.elementStyles),
      elementStylePresets: normalizeElementStylePresets(state.elementStylePresets),
      tableLayouts: normalizeTableLayouts(state.tableLayouts),
      cardLayouts: normalizeCardLayouts(state.cardLayouts),
      cardOrder: normalizeCardOrder(state.cardOrder),
      cardOrderScope: sanitizeBlockToken(state.cardOrderScope, ""),
      marginNoteLayouts: normalizeMarginNoteLayouts(state.marginNoteLayouts),
      examPageLayout: buildExamPageLayout(state.examPageLayout),
      standardPageLayout: buildStandardPageLayout(state.standardPageLayout),
    };

    ARTICLE_STYLE_CONTROLS.forEach((control) => {
      snapshot[control.key] = state[control.key];
    });
    ARTICLE_PARAGRAPH_CONTROLS.forEach((control) => {
      snapshot[control.key] = state[control.key];
    });
    HEADING_LINE_HEIGHT_CONTROLS.forEach((control) => {
      snapshot[control.key] = state[control.key];
    });
    HEADING_SPACE_CONTROLS.forEach((control) => {
      snapshot[control.key] = state[control.key];
    });
    PAGE_STYLE_CONTROLS.forEach((control) => {
      snapshot[control.key] = state[control.key];
    });

    return sanitizeLayoutHistorySnapshot(snapshot);
  }

  function persistLegacyLayoutHistoryEntries(_entries) {
    try {
      window.localStorage.removeItem(STORAGE_KEYS.layoutHistoryEntries);
    } catch (_error) {
      // Ignore storage failures in restricted browsers.
    }
  }

  async function refreshElementStylePresets() {
    state.elementStylePresets = normalizeElementStylePresets(await requestElementStylePresets());
    clearLegacyElementStylePresets();
    syncElementStylePanel();
    return state.elementStylePresets;
  }

  function migrateDailyForeignPressV2LegacyMarkdown(markdown = "") {
    const normalized = String(markdown || "").replace(/\r\n?/g, "\n");

    if (!normalized.trim() || /^##\s+重点词汇\s*$/m.test(normalized)) {
      return normalized;
    }

    const lines = normalized.split("\n");
    const sourceStart = lines.findIndex((line) => /^##\s+(?:原文区|原文精选)\s*$/.test(line.trim()));

    if (sourceStart < 0) {
      return normalized;
    }

    let sourceEnd = lines.length;
    for (let index = sourceStart + 1; index < lines.length; index += 1) {
      if (/^##\s+/.test(lines[index].trim())) {
        sourceEnd = index;
        break;
      }
    }

    const keptLines = [];
    const vocabBlocks = [];
    let cursor = sourceStart + 1;

    const isLegacySourceMetaLine = (value) => /^(重点词|词注|边注)[:：]/.test(value.trim());
    const startsSourceContentLine = (value) => /^(原文|翻译)[:：]/.test(value.trim());
    const startsHeadingLine = (value) => /^(#{1,3})\s+/.test(value.trim());

    while (cursor < sourceEnd) {
      const line = lines[cursor];

      if (!isLegacySourceMetaLine(line)) {
        keptLines.push(line);
        cursor += 1;
        continue;
      }

      const blockLines = [];
      let blockCursor = cursor;

      while (blockCursor < sourceEnd) {
        const currentLine = lines[blockCursor];
        const trimmed = currentLine.trim();

        if (
          blockCursor > cursor
          && (
            startsHeadingLine(currentLine)
            || startsSourceContentLine(currentLine)
            || isLegacySourceMetaLine(currentLine)
          )
        ) {
          break;
        }

        if (trimmed || blockLines.length) {
          blockLines.push(currentLine);
        }

        blockCursor += 1;
      }

      if (blockLines.length) {
        vocabBlocks.push(blockLines.join("\n").trimEnd());
      }

      cursor = blockCursor;
    }

    if (!vocabBlocks.length) {
      return normalized;
    }

    const output = [
      ...lines.slice(0, sourceStart + 1),
      ...keptLines,
      "",
      "## 重点词汇",
      "",
      vocabBlocks.join("\n\n"),
      ...lines.slice(sourceEnd),
    ];

    return output.join("\n").replace(/\n{3,}/g, "\n\n").trimEnd();
  }

  function applyLayoutHistoryEntry(entry) {
    const normalized = sanitizeLayoutHistoryEntry(entry);

    if (!normalized) {
      return false;
    }

    const snapshot = normalized.snapshot;
    const restoredMarkdown = snapshot.mode === "daily-foreign-press-2"
      ? migrateDailyForeignPressV2LegacyMarkdown(normalized.markdown)
      : normalized.markdown;

    if (!replaceCurrentDraft(restoredMarkdown, "恢复这条排版历史", () => applyDraftLayout(snapshot))) {
      return null;
    }
    return true;
  }

  const draftRecoveryKey = `${STORAGE_KEYS.markdown}-previous-draft`;
  const recoverDraftBtn = document.getElementById("recoverDraftBtn");
  let previousDraft = null;
  try {
    const saved = JSON.parse(window.localStorage.getItem(draftRecoveryKey));
    if (typeof saved?.markdown === "string" && saved.snapshot) previousDraft = saved;
  } catch (_error) {
    // Keep local recovery available even when storage is restricted.
  }
  if (recoverDraftBtn) recoverDraftBtn.hidden = !previousDraft;

  function replaceCurrentDraft(markdown, action, applyLayout, { confirmEmpty = false } = {}) {
    if (previewHasPendingSync) syncPreviewToTextarea();
    if ((confirmEmpty || textarea.value.trim()) && !window.confirm(
      `${action}会替换当前草稿。替换后可用「恢复上一份草稿」找回。\n\n是否继续？`,
    )) return false;

    const backup = { markdown: textarea.value, snapshot: buildLayoutHistorySnapshot() };
    let recoveryPersisted = false;
    try {
      window.localStorage.setItem(draftRecoveryKey, JSON.stringify(backup));
      recoveryPersisted = true;
    } catch (_error) {
      // The existing recovery remains intact if the user declines.
    }
    if (!recoveryPersisted && !window.confirm("无法将备份保存到本机。关闭或刷新页面后将无法恢复，仍要替换吗？")) {
      return false;
    }
    if (!recoveryPersisted) {
      try { window.localStorage.removeItem(draftRecoveryKey); } catch (_error) { /* Storage unavailable. */ }
    }
    previousDraft = backup;
    if (recoverDraftBtn) recoverDraftBtn.hidden = false;
    cancelPendingPreviewSync();
    setPreviewSelection(null);
    textarea.value = markdown;
    applyLayout?.();
    applyUiState();
    renderNow();
    return true;
  }

  function applyDraftLayout(snapshot) {
    state.theme = snapshot.theme;
    state.mode = snapshot.mode;
    state.questionAnswerLayout = snapshot.questionAnswerLayout;
    state.questionTwoColumn = snapshot.questionTwoColumn;
    state.reciteDictationViewMode = snapshot.reciteDictationViewMode;
    state.marginNotePlacementMode = snapshot.marginNotePlacementMode;
    state.layoutPresetByMode = normalizeLayoutPresetByMode(snapshot.layoutPresetByMode);
    state.layoutPreset = sanitizeLayoutPresetForMode(snapshot.layoutPreset, state.mode);
    state.bodyFontFamily = snapshot.bodyFontFamily;
    state.headingFontFamily = snapshot.headingFontFamily;
    state.bodyEnglishFontFamily = snapshot.bodyEnglishFontFamily;
    state.headingEnglishFontFamily = snapshot.headingEnglishFontFamily;
    state.paragraphAlign = snapshot.paragraphAlign;
    state.lineHeight = snapshot.lineHeight;
    state.letterSpacing = snapshot.letterSpacing;
    state.pageHeaderEnabled = snapshot.pageHeaderEnabled;
    state.pageHeaderText = snapshot.pageHeaderText;
    state.footerLogoText = snapshot.footerLogoText;
    state.footerLogoSubtext = snapshot.footerLogoSubtext;
    state.footerLogoImageSrc = snapshot.footerLogoImageSrc;
    state.footerLogoImageName = snapshot.footerLogoImageName;
    state.watermarkEnabled = snapshot.watermarkEnabled;
    state.watermarkText = snapshot.watermarkText;
    state.exportBackgroundSrc = snapshot.exportBackgroundSrc;
    state.exportBackgroundName = snapshot.exportBackgroundName;
    state.pdfIgnoreBackground = snapshot.pdfIgnoreBackground;
    state.paginationStrategy = snapshot.paginationStrategy;
    state.elementStyles = normalizeElementStyles(snapshot.elementStyles);
    state.elementStylePresets = normalizeElementStylePresets(snapshot.elementStylePresets);
    state.tableLayouts = normalizeTableLayouts(snapshot.tableLayouts);
    state.cardLayouts = normalizeCardLayouts(snapshot.cardLayouts);
    state.cardOrder = normalizeCardOrder(snapshot.cardOrder);
    state.cardOrderScope = sanitizeBlockToken(snapshot.cardOrderScope, "");
    state.marginNoteLayouts = normalizeMarginNoteLayouts(snapshot.marginNoteLayouts);
    state.examPageLayout = buildExamPageLayout(snapshot.examPageLayout);
    state.standardPageLayout = buildStandardPageLayout(snapshot.standardPageLayout);

    ARTICLE_STYLE_CONTROLS.forEach((control) => {
      state[control.key] = snapshot[control.key];
    });
    ARTICLE_PARAGRAPH_CONTROLS.forEach((control) => {
      state[control.key] = snapshot[control.key];
    });
    HEADING_LINE_HEIGHT_CONTROLS.forEach((control) => {
      state[control.key] = snapshot[control.key];
    });
    HEADING_SPACE_CONTROLS.forEach((control) => {
      state[control.key] = snapshot[control.key];
    });
    PAGE_STYLE_CONTROLS.forEach((control) => {
      state[control.key] = snapshot[control.key];
    });
    if (isExamSourceMode(state.mode)) {
      applyPageLayoutToState(state, state.examPageLayout, EXAM_MODE);
    } else {
      applyPageLayoutToState(state, state.standardPageLayout, "standard");
    }
    syncModePromptUi();
  }

  let renderTimer = null;
  let statusTimer = null;
  let previewSyncTimer = null;
  let previewCanvasFitFrame = null;
  let exportBusy = false;
  let exportProgressTimer = 0;
  let activeRibbonTab = DEFAULT_RIBBON_TAB;
  let previewHasPendingSync = false;
  let previewSelectionRange = null;
  let previewSelectionHost = null;
  const pendingPreviewSourcePatchBlocks = new Map();
  let elementStylePresetDialog = null;
  const narrowWorkspace = window.matchMedia("(max-width: 1179px)");
  let previewToolsOverride;
  let pointerInPreviewTools = false;
  let activeTableCellSelection = null;
  let tableCellSelectionDrag = null;
  let suppressNextTableClick = false;
  let activeCardLayoutKey = "";
  let activeCardElement = null;
  let cardDragState = null;
  let marginNoteInteractionState = null;
  let suppressNextMarginNoteClick = false;

  [
    ...articleStyleControls.map((control) => ({
      rangeInput: control.range,
      display: control.value,
      min: control.min,
      max: control.max,
      step: control.range ? Number(control.range.step || 1) : 1,
      defaultValue: control.defaultValue,
      formatValue: control.formatValue || formatPixelValue,
    })),
    ...paragraphControls.map((control) => ({
      rangeInput: control.range,
      display: control.value,
      min: control.min,
      max: control.max,
      step: control.range ? Number(control.range.step || 1) : 1,
      defaultValue: control.defaultValue,
      formatValue: control.formatValue,
    })),
    ...headingLineHeightControls.map((control) => ({
      rangeInput: control.range,
      display: control.value,
      min: control.min,
      max: control.max,
      step: control.range ? Number(control.range.step || 0.05) : 0.05,
      defaultValue: control.defaultValue,
      formatValue: control.formatValue,
    })),
    ...headingSpaceControls.map((control) => ({
      rangeInput: control.range,
      display: control.value,
      min: control.min,
      max: control.max,
      step: control.range ? Number(control.range.step || 1) : 1,
      defaultValue: control.defaultValue,
      formatValue: control.formatValue,
    })),
    ...pageStyleControls.map((control) => ({
      rangeInput: control.range,
      display: control.value,
      min: control.min,
      max: control.max,
      step: control.range ? Number(control.range.step || 1) : 1,
      defaultValue: control.defaultValue,
      formatValue: control.formatValue,
    })),
    {
      rangeInput: lineHeightRange,
      display: lineHeightValue,
      min: 1.1,
      max: 2.4,
      step: 0.05,
      defaultValue: DEFAULT_LINE_HEIGHT,
      formatValue: formatLineHeight,
    },
    {
      rangeInput: letterSpacingRange,
      display: letterSpacingValue,
      min: -0.5,
      max: 2,
      step: 0.1,
      defaultValue: DEFAULT_LETTER_SPACING,
      formatValue: formatDecimalPixelValue,
    },
  ].forEach(initNumericScrubber);

  document.body.classList.add("has-compact-controls");

  function syncOptionButtons(buttons, attributeName, activeValue) {
    buttons.forEach((button) => {
      const selected = button.getAttribute(attributeName) === activeValue;
      button.classList.toggle("is-active", selected);
      button.setAttribute("aria-pressed", selected ? "true" : "false");
    });
  }

  function applyRibbonTab(nextTab) {
    activeRibbonTab = sanitizeChoice(nextTab, RIBBON_TABS, DEFAULT_RIBBON_TAB);

    ribbonTabs.forEach((button) => {
      const selected = button.getAttribute("data-ribbon-tab") === activeRibbonTab;
      button.classList.toggle("is-active", selected);
      button.setAttribute("aria-selected", selected ? "true" : "false");
      button.tabIndex = selected ? 0 : -1;
    });

    ribbonPanels.forEach((panel) => {
      const isVisible = panel.getAttribute("data-ribbon-panel") === activeRibbonTab;
      panel.hidden = !isVisible;
    });

    if (previewWorkbenchPanel) {
      previewWorkbenchPanel.hidden = activeRibbonTab !== "review";
    }

    setActiveSettingsSection(getDefaultSettingsSectionForRibbon(activeRibbonTab));
    if (settingsRibbon) settingsRibbon.scrollTop = 0;
    schedulePreviewCanvasFit();

    try {
      window.localStorage.setItem(STORAGE_KEYS.ribbonTab, activeRibbonTab);
    } catch (_error) {
      // Ignore storage failures in restricted browsers.
    }
  }

  function syncPreviewToolsVisibility() {
    const showTools = previewToolsOverride ?? !narrowWorkspace.matches;
    if (previewEditorTools) previewEditorTools.hidden = !showTools;
    previewToolsToggle?.classList.toggle("is-active", showTools);
    previewToolsToggle?.setAttribute("aria-expanded", String(showTools));
  }

  function setPreviewDrawer(openPanel) {
    const showInspector = openPanel === "inspector";
    syncPreviewToolsVisibility();

    if (elementStylePanel) {
      elementStylePanel.hidden = !showInspector;
    }

    if (showInspector) {
      setActiveSettingsSection("element");
      refreshSettingsSectionSummaries();
      if (settingsRibbon) settingsRibbon.scrollTop = 0;
    }

    inspectorToggle?.classList.toggle("is-active", showInspector);
    inspectorToggle?.setAttribute("aria-expanded", String(showInspector));
    schedulePreviewCanvasFit();
  }

  function updatePreviewCanvasFit() {
    previewCanvasFitFrame = null;

    const shell = canvas?.closest?.(".preview-canvas-shell");
    const pages = Array.from(canvas?.querySelectorAll?.(":scope > .page-sheet") || []);

    if (!shell || !canvas || !pages.length) {
      shell?.classList?.remove("is-preview-fit-active");
      shell?.style?.removeProperty("--preview-page-scaled-height");
      canvas?.style?.removeProperty("--preview-page-scale");
      return;
    }

    const naturalWidth = Math.max(
      1,
      Math.ceil(canvas.scrollWidth || 0),
      ...pages.map((page) => Math.ceil(page.offsetWidth || page.getBoundingClientRect?.().width || 0)),
    );
    const naturalHeight = Math.max(
      1,
      Math.ceil(canvas.scrollHeight || 0),
      ...pages.map((page) => Math.ceil((page.offsetTop || 0) + (page.offsetHeight || page.getBoundingClientRect?.().height || 0))),
    );
    const availableWidth = Math.max(1, shell.clientWidth || shell.getBoundingClientRect?.().width || 1);
    const scale = Math.min(1, Math.max(0.35, (availableWidth - 2) / naturalWidth));

    shell.classList.add("is-preview-fit-active");
    shell.style.setProperty("--preview-page-scaled-height", `${Math.ceil(naturalHeight * scale)}px`);
    canvas.style.setProperty("--preview-page-scale", scale.toFixed(4));
  }

  function schedulePreviewCanvasFit() {
    if (previewCanvasFitFrame) {
      window.cancelAnimationFrame(previewCanvasFitFrame);
    }

    previewCanvasFitFrame = window.requestAnimationFrame(updatePreviewCanvasFit);
  }

  function getGroupIdForPreviewElement(element) {
    const groups = [
      ["article", ".lead-paragraph, .article-pullquote, .article-insight"],
      ["question", ".question-role, .question-answer-box, .question-answer-box-row, .question-answer-box-label, .question-answer-bank-title, .question-body-title"],
      ["knowledge", ".knowledge-group, .knowledge-divider, .fact-row"],
      ["label", ".section-stamp, .content-kicker"],
      ["math", ".math-block"],
      ["mindmap", ".mindmap-root, .mindmap-node, .mindmap-card"],
      ["image", ".image-card, figure.image-card"],
      ["code", "pre[data-md-block='code']"],
      ["heading1", "h1"],
      ["heading2", "h2"],
      ["heading3", "h3"],
      ["heading4", "h4"],
      ["list", "ul, ol"],
      ["paragraph", "li, .list-item-body, .list-item-copy, .list-item-text, p"],
      ["callout", ".callout-box, .note-quote, .brush-block, blockquote"],
      ["table", "table, .article-table-editor"],
      ["card", ".knowledge-cluster, .question-card, .question-panel, figure, .mindmap-card"],
    ];

    for (const [groupId, selector] of groups) {
      const match = element?.closest?.(selector);
      if (match) {
        return groupId;
      }
    }
    return state.activeElementStyleGroup || "paragraph";
  }

  function syncElementStylePanel() {
    if (!elementStyleGrid) {
      return;
    }

    const activeGroup = getElementStyleGroup(state.activeElementStyleGroup);
    const presetCount = (normalizeElementStylePresets(state.elementStylePresets)[activeGroup.id] || []).length;

    if (elementStylePanel) {
      elementStylePanel.dataset.activeElementStyle = activeGroup.id;
    }

    elementStyleGrid.querySelectorAll("[data-element-style-group]").forEach((button) => {
      const isActive = button.getAttribute("data-element-style-group") === activeGroup.id;
      button.classList.toggle("is-active", isActive);
      button.setAttribute("aria-pressed", String(isActive));
    });

    elementStyleGrid.querySelectorAll("[data-element-style-field]").forEach((control) => {
      const groupId = control.getAttribute("data-element-style-group-field");
      const fieldKey = control.getAttribute("data-element-style-field");
      const field = getElementStyleField(groupId, fieldKey);
      const group = state.elementStyles?.[groupId];

      if (!field || !group) {
        return;
      }

      const value = normalizeElementStyleFieldValue(field, group[fieldKey]);
      const fieldEl = control.closest(".element-style-field");
      const valueEl = fieldEl?.querySelector(".element-style-value");

      if (isElementStyleToggleField(field)) {
        const enabled = Boolean(value);
        if (valueEl) {
          valueEl.textContent = field.formatValue ? field.formatValue(enabled) : (enabled ? "开启" : "关闭");
        }
        control.classList.toggle("is-active", enabled);
        control.setAttribute("aria-pressed", String(enabled));
        control.textContent = enabled ? "关闭" : "开启";
        control.title = `${enabled ? "关闭" : "开启"}${field.label}`;
        fieldEl?.classList.toggle("is-active", enabled);
        return;
      }

      control.value = String(value);
      updateRangeControlVisual(control);
      if (valueEl) {
        valueEl.textContent = field.formatValue ? field.formatValue(value) : String(value);
      }
      fieldEl?.classList.remove("is-active");
    });

    if (elementStyleNote) {
      elementStyleNote.textContent = `当前：${activeGroup.label}`;
    }

    refreshSettingsSectionSummaries();
  }

  function selectElementStyleGroup(groupId, { open = true } = {}) {
    state.activeElementStyleGroup = getElementStyleGroup(groupId).id;

    if (elementStylePanel) {
      elementStylePanel.dataset.activeElementStyle = state.activeElementStyleGroup;
    }

    syncElementStylePanel();

    if (open) {
      setPreviewDrawer("inspector");
      setActiveSettingsSection("element");
    }
  }

  function mountElementStylePanel() {
    if (!elementStylePanel || !elementStyleGrid || elementStylePanel.dataset.mounted === "true") {
      return;
    }

    elementStylePanel.dataset.mounted = "true";

    const groupPicker = document.createElement("div");
    const fieldsWrap = document.createElement("div");
    const toolsWrap = document.createElement("div");
    const presetBtn = document.createElement("button");
    const resetBtn = document.createElement("button");

    groupPicker.className = "element-style-picker";
    groupPicker.setAttribute("role", "tablist");
    fieldsWrap.className = "element-style-fields";
    toolsWrap.className = "element-style-picker";
    presetBtn.type = "button";
    presetBtn.className = "element-style-reset";
    presetBtn.textContent = "预设";
    resetBtn.type = "button";
    resetBtn.className = "element-style-reset";
    resetBtn.textContent = "重置当前";

    ELEMENT_STYLE_SCHEMA.forEach((group) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "element-style-chip";
      button.dataset.elementStyleGroup = group.id;
      button.textContent = group.label;
      button.setAttribute("aria-pressed", "false");
      button.addEventListener("click", () => selectElementStyleGroup(group.id));
      groupPicker.appendChild(button);

      const groupFields = document.createElement("div");
      groupFields.className = "element-style-group-fields";
      groupFields.dataset.elementStyleFieldsGroup = group.id;

      group.fields.forEach((field) => {
        const fieldEl = document.createElement(isElementStyleToggleField(field) ? "div" : "label");
        const label = document.createElement("span");
        const value = document.createElement("span");

        fieldEl.className = "element-style-field";
        label.className = "element-style-label";
        value.className = "element-style-value";
        label.textContent = field.label;

        if (isElementStyleToggleField(field)) {
          const toggleButton = document.createElement("button");
          toggleButton.type = "button";
          toggleButton.className = "element-style-toggle-button";
          toggleButton.dataset.elementStyleGroupField = group.id;
          toggleButton.dataset.elementStyleField = field.key;
          toggleButton.setAttribute("aria-pressed", "false");

          fieldEl.classList.add("element-style-field-toggle");
          fieldEl.append(label, value, toggleButton);
          groupFields.appendChild(fieldEl);

          toggleButton.addEventListener("click", () => {
            const normalizedStyles = normalizeElementStyles(state.elementStyles);
            normalizedStyles[group.id][field.key] = !Boolean(normalizedStyles[group.id][field.key]);
            state.elementStyles = normalizedStyles;
            syncElementStylePanel();
            applyUiState({ rerender: true });
          });
          return;
        }

        const range = document.createElement("input");
        range.type = "range";
        range.className = "precision-range";
        range.min = String(field.min);
        range.max = String(field.max);
        range.step = String(field.step || 1);
        range.dataset.elementStyleGroupField = group.id;
        range.dataset.elementStyleField = field.key;

        fieldEl.append(label, value, range);
        groupFields.appendChild(fieldEl);

        range.addEventListener("input", () => {
          const normalizedStyles = normalizeElementStyles(state.elementStyles);
          normalizedStyles[group.id][field.key] = clampNumber(range.value, field.min, field.max, field.defaultValue);
          if (group.id === "paragraph") {
            syncBodyElementStylePeers(normalizedStyles, field.key, normalizedStyles[group.id][field.key]);
          }
          state.elementStyles = normalizedStyles;
          if (isGlobalStyleControlElementSource(group.id, field.key)) {
            syncGlobalStyleControlsFromElementStyles(state);
          }
          syncElementStylePanel();
          applyUiState({ rerender: true });
        });
      });

      fieldsWrap.appendChild(groupFields);
    });

    presetBtn.addEventListener("click", () => {
      void openElementStylePresetDialog();
    });

    resetBtn.addEventListener("click", () => {
      const group = getElementStyleGroup(state.activeElementStyleGroup);
      const normalizedStyles = normalizeElementStyles(state.elementStyles);
      const defaults = getElementStyleDefaults(state);

      normalizedStyles[group.id] = { ...defaults[group.id] };
      if (group.id === "paragraph") {
        Object.entries(BODY_ELEMENT_STYLE_FIELD_MAPPINGS).forEach(([fieldKey]) => {
          syncBodyElementStylePeers(normalizedStyles, fieldKey, normalizedStyles[group.id][fieldKey]);
        });
      }
      state.elementStyles = normalizedStyles;
      if (isGlobalStyleControlElementSource(group.id)) {
        syncGlobalStyleControlsFromElementStyles(state);
      }
      syncElementStylePanel();
      applyUiState({ rerender: true });
    });

    toolsWrap.append(presetBtn, resetBtn);
    elementStyleGrid.prepend(groupPicker, fieldsWrap, toolsWrap);

    if (elementStyleTitle) {
      elementStyleTitle.textContent = "元素参数";
    }

    syncElementStylePanel();
  }

  async function openElementStylePresetDialog() {
    const dialog = ensureElementStylePresetDialog();
    const title = dialog.querySelector("#elementStylePresetTitle");
    const input = dialog.querySelector("#elementStylePresetNameInput");
    const list = dialog.querySelector("#elementStylePresetList");
    const activeGroup = getElementStyleGroup(state.activeElementStyleGroup);

    dialog.hidden = false;
    if (list) {
      list.innerHTML = "<p class=\"formula-editor-note\">正在加载预设...</p>";
    }

    try {
      await refreshElementStylePresets();
    } catch (error) {
      console.error(error);
      flashStatus(error && error.message ? error.message : "加载预设失败，请检查服务端");
    }

    const renderRemoteList = () => {
      const presets = normalizeElementStylePresets(state.elementStylePresets)[activeGroup.id] || [];

      if (!list) {
        return;
      }

      list.replaceChildren();

      if (!presets.length) {
        list.innerHTML = "<p class=\"formula-editor-note\">还没有预设，保存当前组后会显示在这里。</p>";
        return;
      }

      presets.forEach((preset) => {
        const row = document.createElement("div");
        const applyBtn = document.createElement("button");
        const deleteBtn = document.createElement("button");

        row.className = "card-layout-head";
        applyBtn.type = "button";
        applyBtn.className = "element-style-chip";
        applyBtn.textContent = preset.name;
        deleteBtn.type = "button";
        deleteBtn.className = "element-style-reset";
        deleteBtn.textContent = "删除";

        applyBtn.addEventListener("click", () => {
          const normalizedStyles = normalizeElementStyles(state.elementStyles);
          normalizedStyles[activeGroup.id] = { ...preset.styles };
          state.elementStyles = normalizedStyles;
          if (isGlobalStyleControlElementSource(activeGroup.id)) {
            syncGlobalStyleControlsFromElementStyles(state);
          }
          dialog.hidden = true;
          syncElementStylePanel();
          applyUiState({ rerender: true });
          flashStatus(`已应用 ${preset.name}`);
        });

        deleteBtn.addEventListener("click", async () => {
          try {
            await deleteElementStylePresetRemote(preset.id);
            await refreshElementStylePresets();
            renderRemoteList();
            flashStatus(`已删除 ${preset.name}`);
          } catch (error) {
            console.error(error);
            flashStatus(error && error.message ? error.message : "删除预设失败，请检查服务端");
          }
        });

        row.append(applyBtn, deleteBtn);
        list.appendChild(row);
      });
    };

    title.textContent = `${activeGroup.label}预设`;
    input.value = "";
    renderRemoteList();

    dialog.querySelectorAll("[data-element-style-preset-close]").forEach((button) => {
      button.onclick = () => {
        dialog.hidden = true;
      };
    });

    const remoteSaveBtn = dialog.querySelector("[data-element-style-preset-save]");
    remoteSaveBtn.onclick = async () => {
      const name = String(input.value || "").trim();
      if (!name) {
        flashStatus("请先输入预设名称");
        input.focus();
        return;
      }

      const nextEntry = {
        id: sanitizeBlockToken(`${activeGroup.id}-${name}`, `${activeGroup.id}-${Date.now()}`),
        groupId: activeGroup.id,
        name,
        styles: { ...normalizeElementStyles(state.elementStyles)[activeGroup.id] },
      };

      try {
        await saveElementStylePresetRemote(nextEntry);
        await refreshElementStylePresets();
        renderRemoteList();
        input.value = "";
        flashStatus(`已保存 ${name}`);
      } catch (error) {
        console.error(error);
        flashStatus(error && error.message ? error.message : "保存预设失败，请检查服务端");
      }
    };

    dialog.onclick = (event) => {
      if (event.target === dialog) {
        dialog.hidden = true;
      }
    };

    return;

    const syncList = () => {
      const presets = normalizeElementStylePresets(state.elementStylePresets)[activeGroup.id] || [];
      list.replaceChildren();

      if (!presets.length) {
        list.innerHTML = "<p class=\"formula-editor-note\">还没有预设，保存当前组后会显示在这里。</p>";
        return;
      }

      presets.forEach((preset) => {
        const row = document.createElement("div");
        const applyBtn = document.createElement("button");
        const deleteBtn = document.createElement("button");

        row.className = "card-layout-head";
        applyBtn.type = "button";
        applyBtn.className = "element-style-chip";
        applyBtn.textContent = preset.name;
        deleteBtn.type = "button";
        deleteBtn.className = "element-style-reset";
        deleteBtn.textContent = "删除";

        applyBtn.addEventListener("click", () => {
          const normalizedStyles = normalizeElementStyles(state.elementStyles);
          normalizedStyles[activeGroup.id] = { ...preset.styles };
          state.elementStyles = normalizedStyles;
          dialog.hidden = true;
          syncElementStylePanel();
          applyUiState({ rerender: true });
          flashStatus(`已应用 ${preset.name}`);
        });

        deleteBtn.addEventListener("click", () => {
          const nextPresets = normalizeElementStylePresets(state.elementStylePresets);
          nextPresets[activeGroup.id] = (nextPresets[activeGroup.id] || []).filter((entry) => entry.id !== preset.id);
          if (!nextPresets[activeGroup.id].length) {
            delete nextPresets[activeGroup.id];
          }
          state.elementStylePresets = nextPresets;
          saveUiState();
          syncList();
          flashStatus(`已删除 ${preset.name}`);
        });

        row.append(applyBtn, deleteBtn);
        list.appendChild(row);
      });
    };

    title.textContent = `${activeGroup.label}预设`;
    input.value = "";
    syncList();

    dialog.querySelectorAll("[data-element-style-preset-close]").forEach((button) => {
      button.onclick = () => {
        dialog.hidden = true;
      };
    });

    const saveBtn = dialog.querySelector("[data-element-style-preset-save]");
    saveBtn.onclick = () => {
      const name = String(input.value || "").trim();
      if (!name) {
        flashStatus("请先输入预设名称");
        input.focus();
        return;
      }

      const nextPresets = normalizeElementStylePresets(state.elementStylePresets);
      const nextEntry = {
        id: sanitizeBlockToken(`${activeGroup.id}-${name}`, `${activeGroup.id}-${Date.now()}`),
        name,
        styles: { ...normalizeElementStyles(state.elementStyles)[activeGroup.id] },
      };
      nextPresets[activeGroup.id] = [...(nextPresets[activeGroup.id] || []).filter((entry) => entry.name !== name), nextEntry]
        .slice(-ELEMENT_STYLE_PRESET_MAX_ENTRIES);
      state.elementStylePresets = nextPresets;
      saveUiState();
      syncList();
      input.value = "";
      flashStatus(`已保存 ${name}`);
    };

    dialog.hidden = false;
    dialog.onclick = (event) => {
      if (event.target === dialog) {
        dialog.hidden = true;
      }
    };
  }

  function ensureCardLayoutPanel() {
    if (cardLayoutPanel) {
      return cardLayoutPanel;
    }

    if (!elementStylePanel || !elementStyleGrid) {
      return null;
    }

    const panel = document.createElement("section");
    const head = document.createElement("div");
    const title = document.createElement("p");
    const target = document.createElement("p");
    const fields = document.createElement("div");
    const resetButton = document.createElement("button");

    panel.id = "cardLayoutPanel";
    panel.className = "card-layout-panel";
    panel.dataset.settingsSubsection = "card-layout";
    panel.hidden = true;
    head.className = "card-layout-head";
    title.className = "card-layout-title";
    target.id = "cardLayoutTarget";
    target.className = "card-layout-target";
    fields.id = "cardLayoutFields";
    fields.className = "card-layout-fields";
    resetButton.id = "cardLayoutResetBtn";
    resetButton.type = "button";
    resetButton.className = "element-style-reset card-layout-reset";

    title.textContent = "卡片参数";
    target.textContent = "点击预览里的卡片";
    resetButton.textContent = "重置卡片";

    head.append(title, target, resetButton);
    panel.append(head, fields);
    elementStyleGrid.insertAdjacentElement("afterend", panel);

    cardLayoutPanel = panel;
    cardLayoutFields = fields;
    cardLayoutTarget = target;
    cardLayoutResetBtn = resetButton;
    return panel;
  }

  function mountCardLayoutPanel() {
    ensureCardLayoutPanel();

    if (!cardLayoutPanel || !cardLayoutFields || cardLayoutPanel.dataset.mounted === "true") {
      return;
    }

    cardLayoutPanel.dataset.mounted = "true";
    cardLayoutFields.replaceChildren();
    cardLayoutControls = CARD_LAYOUT_FIELD_SCHEMA.map((field) => {
      const fieldEl = document.createElement("label");
      const label = document.createElement("span");
      const value = document.createElement("span");
      const range = document.createElement("input");

      fieldEl.className = "element-style-field card-layout-field";
      label.className = "element-style-label";
      value.className = "element-style-value";
      range.type = "range";
      range.className = "precision-range";
      range.min = String(field.min);
      range.max = String(field.max);
      range.step = String(field.step || 1);
      range.value = String(field.defaultValue);
      range.dataset.cardLayoutField = field.key;

      label.textContent = field.label;
      fieldEl.append(label, value, range);
      cardLayoutFields.appendChild(fieldEl);

      initNumericScrubber({
        rangeInput: range,
        display: value,
        min: field.min,
        max: field.max,
        step: field.step || 1,
        defaultValue: field.defaultValue,
        formatValue: field.formatValue,
      });

      range.addEventListener("input", () => {
        if (!activeCardLayoutKey) {
          return;
        }

        state.cardLayouts = setCardLayoutEntry(state.cardLayouts, activeCardLayoutKey, {
          [field.key]: clampNumber(range.value, field.min, field.max, field.defaultValue),
        });
        applyCardLayouts(canvas, state.cardLayouts);
        fitCardTextToFixedHeight(canvas);
        syncCardLayoutPanel();
        saveUiState();
        scheduleRender();
      });

      return { field, range, value };
    });

    cardLayoutResetBtn?.addEventListener("click", () => {
      if (!activeCardLayoutKey) {
        flashStatus("请先点击预览里的卡片");
        return;
      }

      state.cardLayouts = setCardLayoutEntry(state.cardLayouts, activeCardLayoutKey, CARD_LAYOUT_DEFAULTS);
      applyCardLayouts(canvas, state.cardLayouts);
      fitCardTextToFixedHeight(canvas);
      syncCardLayoutPanel();
      saveUiState();
      scheduleRender();
      flashStatus("已重置当前卡片参数");
    });

    syncCardLayoutPanel();
  }

  function getCardLayoutElementFromTarget(target) {
    const element = target && target.nodeType === Node.ELEMENT_NODE
      ? target
      : target?.parentElement;
    const card = element?.closest?.("[data-card-layout-key].layout-editable-card, .knowledge-cluster-fragment[data-card-layout-key]");

    return card && canvas.contains(card) ? card : null;
  }

  function getCardTitleForPanel(card) {
    const title = card?.querySelector?.(":scope .knowledge-cluster-title, :scope .question-card-title, :scope .question-answer-item-title");
    const text = (title?.textContent || card?.textContent || "")
      .replace(/\s+/g, " ")
      .trim();

    return text ? text.slice(0, 28) : "已选卡片";
  }

  function syncCardLayoutPanel() {
    mountCardLayoutPanel();

    if (!cardLayoutPanel || !cardLayoutFields) {
      return;
    }

    const hasActiveCard = Boolean(activeCardLayoutKey && activeCardElement);
    const entry = getCardLayoutEntry(state.cardLayouts, activeCardLayoutKey);

    cardLayoutPanel.hidden = !hasActiveCard;

    if (cardLayoutTarget) {
      cardLayoutTarget.textContent = hasActiveCard
        ? getCardTitleForPanel(activeCardElement)
        : "点击预览里的卡片";
    }

    cardLayoutControls.forEach((control) => {
      const value = hasActiveCard ? entry[control.field.key] : control.field.defaultValue;

      control.range.disabled = !hasActiveCard;
      control.range.value = String(value);
      updateRangeControlVisual(control.range);
      updateNumericDisplay(
        control.value,
        value,
        control.field.formatValue,
        control.field.step,
        !hasActiveCard,
      );
    });
  }

  function syncCardLayoutSelection() {
    Array.from(canvas.querySelectorAll(".is-card-layout-selected")).forEach((element) => {
      element.classList.remove("is-card-layout-selected");
    });

    activeCardElement = activeCardLayoutKey
      ? getInteractiveCardLayoutTargets(canvas).find((card) => getCardLayoutKey(card) === activeCardLayoutKey) || null
      : null;

    if (activeCardLayoutKey) {
      getInteractiveCardLayoutTargets(canvas).forEach((card) => {
        card.classList.toggle("is-card-layout-selected", getCardLayoutKey(card) === activeCardLayoutKey);
      });
    }

    syncCardLayoutPanel();
  }

  function selectCardLayout(card, { flash = false } = {}) {
    const key = getCardLayoutKey(card);

    if (!key) {
      return false;
    }

    activeCardLayoutKey = key;
    activeCardElement = card;
    selectElementStyleGroup("card");
    syncCardLayoutSelection();

    if (flash) {
      flashStatus("已选中卡片，可调宽高、边距和文字比例");
    }

    return true;
  }

  function clearCardLayoutSelection() {
    activeCardLayoutKey = "";
    activeCardElement = null;
    syncCardLayoutSelection();
  }

  function getCurrentPreviewCardOrder() {
    const keys = [];
    const seen = new Set();

    getInteractiveCardLayoutTargets(canvas).forEach((card) => {
      const key = getCardLayoutKey(card);

      if (!key || seen.has(key)) {
        return;
      }

      seen.add(key);
      keys.push(key);
    });

    return keys;
  }

  function moveCardOrderKey(order, key, targetKey, position) {
    if (!key || !targetKey || key === targetKey) {
      return normalizeCardOrder(order);
    }

    const keys = normalizeCardOrder(order).filter((item) => item !== key);
    const targetIndex = keys.indexOf(targetKey);

    if (targetIndex === -1) {
      keys.push(key);
      return keys;
    }

    keys.splice(position === "after" ? targetIndex + 1 : targetIndex, 0, key);
    return keys;
  }

  function clearCardLayoutDropState() {
    Array.from(canvas.querySelectorAll(".is-card-drop-before, .is-card-drop-after")).forEach((element) => {
      element.classList.remove("is-card-drop-before", "is-card-drop-after");
    });
  }

  function markCardLayoutDropTarget(card, position) {
    clearCardLayoutDropState();

    if (!card || !position) {
      return;
    }

    card.classList.add(position === "before" ? "is-card-drop-before" : "is-card-drop-after");
  }

  function getCardDropTargetFromPoint(event, draggedKey = "") {
    const target = document.elementFromPoint(event.clientX, event.clientY);
    const card = getCardLayoutElementFromTarget(target);
    const targetKey = getCardLayoutKey(card);

    if (!card || !targetKey || targetKey === draggedKey) {
      return { card: null, targetKey: "", position: "" };
    }

    const rect = card.getBoundingClientRect();
    return {
      card,
      targetKey,
      position: event.clientY > rect.top + rect.height / 2 ? "after" : "before",
    };
  }

  function getAdjacentCardDropTarget(order, key, deltaY) {
    const keys = normalizeCardOrder(order);
    const currentIndex = keys.indexOf(key);

    if (currentIndex === -1 || Math.abs(deltaY) < 10) {
      return { targetKey: "", position: "" };
    }

    if (deltaY > 0) {
      return { targetKey: keys[currentIndex + 1] || "", position: "after" };
    }

    return { targetKey: keys[currentIndex - 1] || "", position: "before" };
  }

  function mountCardDragHandles(root) {
    if (!root || !root.querySelectorAll) {
      return;
    }

    Array.from(root.querySelectorAll(".card-layout-drag-handle")).forEach((handle) => handle.remove());

    getInteractiveCardLayoutTargets(root).forEach((card) => {
      const key = getCardLayoutKey(card);

      if (!key || card.querySelector(":scope > .card-layout-drag-handle")) {
        return;
      }

      const handle = document.createElement("button");
      handle.type = "button";
      handle.className = "card-layout-drag-handle";
      handle.dataset.serializationSkip = "true";
      handle.setAttribute("contenteditable", "false");
      handle.setAttribute("aria-label", "上下拖动卡片");
      handle.title = "上下拖动卡片";
      handle.textContent = "::";
      card.appendChild(handle);
    });
  }

  function startCardLayoutDrag(card, handle, event) {
    const key = getCardLayoutKey(card);

    if (!key) {
      return false;
    }

    selectCardLayout(card);
    cardDragState = {
      key,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      lastX: event.clientX,
      lastY: event.clientY,
      targetKey: "",
      position: "",
      didMove: false,
    };

    card.classList.add("is-card-layout-dragging");
    try {
      handle.setPointerCapture?.(event.pointerId);
    } catch (_error) {
      // Synthetic pointer events may not create an active capture target.
    }
    event.preventDefault();
    event.stopPropagation();
    window.getSelection()?.removeAllRanges();
    return true;
  }

  function updateCardLayoutDrag(event) {
    if (!cardDragState || event.pointerId !== cardDragState.pointerId) {
      return;
    }

    const distance = Math.hypot(event.clientX - cardDragState.startX, event.clientY - cardDragState.startY);
    cardDragState.lastX = event.clientX;
    cardDragState.lastY = event.clientY;
    cardDragState.didMove = true;

    if (distance < 4) {
      return;
    }

    const { card, targetKey, position } = getCardDropTargetFromPoint(event, cardDragState.key);

    if (!card || !targetKey || !position) {
      cardDragState.targetKey = "";
      cardDragState.position = "";
      clearCardLayoutDropState();
      return;
    }

    cardDragState.targetKey = targetKey;
    cardDragState.position = position;
    markCardLayoutDropTarget(card, position);
    event.preventDefault();
  }

  function finishCardLayoutDrag(event) {
    if (!cardDragState || event.pointerId !== cardDragState.pointerId) {
      return;
    }

    Array.from(canvas.querySelectorAll(".is-card-layout-dragging")).forEach((card) => {
      card.classList.remove("is-card-layout-dragging");
    });
    clearCardLayoutDropState();

    const { key, startY, lastY, didMove } = cardDragState;
    let { targetKey, position } = cardDragState;
    cardDragState = null;

    const baseOrder = getCurrentPreviewCardOrder();
    const pointTarget = getCardDropTargetFromPoint(event, key);
    if (pointTarget.targetKey && pointTarget.position) {
      targetKey = pointTarget.targetKey;
      position = pointTarget.position;
    }

    if (!targetKey || !position) {
      const endY = Number.isFinite(event.clientY) ? event.clientY : lastY;
      const fallbackTarget = getAdjacentCardDropTarget(baseOrder, key, endY - startY);
      targetKey = fallbackTarget.targetKey;
      position = fallbackTarget.position;
    }

    if (!didMove || !targetKey || !position) {
      return;
    }

    state.cardOrder = moveCardOrderKey(baseOrder, key, targetKey, position);
    state.cardOrderScope = sanitizeBlockToken(measureCanvas.dataset.cardOrderScope, "")
      || buildCardOrderScope(measureCanvas, getRenderMode(state.mode));
    saveUiState();
    renderNow();
    flashStatus("已调整卡片顺序");
  }

  function fitCardTextToFixedHeight(root) {
    if (!root || !root.querySelectorAll) {
      return;
    }

    getAllCardLayoutTargets(root).forEach((card) => {
      const layout = getCardLayoutEntry(state.cardLayouts, getCardLayoutKey(card));
      card.style.removeProperty("--card-auto-text-scale");

      if (layout.height <= 0) {
        return;
      }

      const maxHeight = Math.max(1, layout.height);
      let scale = 1;

      while (scale > 0.68 && card.scrollHeight > maxHeight + 2) {
        scale = Number((scale - 0.04).toFixed(2));
        card.style.setProperty("--card-auto-text-scale", String(scale));
      }
    });
  }

  function getMarginNoteElementFromTarget(target) {
    const element = target && target.nodeType === Node.ELEMENT_NODE
      ? target
      : target?.parentElement;
    const note = element?.closest?.(".margin-notes-rail-note[data-md-block-id]");

    return note && canvas.contains(note) ? note : null;
  }

function buildCommittedMarginNoteLayout(note, layout, interaction) {
  const currentRect = note?.getBoundingClientRect?.() || { width: interaction.baseWidth, height: interaction.startHeight };
  const currentWidth = roundNumber(currentRect.width || interaction.baseWidth || 0, 0);
  const scrollHeight = Math.max(0, roundNumber(note?.scrollHeight || 0, 0));
  const minHeight = roundNumber(layout.minHeight || 0, 0);
  const shouldPersistSize = interaction?.mode === "resize";

  return normalizeMarginNoteLayoutEntry({
    x: Math.abs(layout.x) < 1 ? 0 : roundNumber(layout.x, 0),
    y: Math.abs(layout.y) < 1 ? 0 : roundNumber(layout.y, 0),
    width: shouldPersistSize && Math.abs(currentWidth - interaction.baseWidth) > 2 ? currentWidth : 0,
    minHeight: shouldPersistSize && minHeight > scrollHeight + 2 ? minHeight : 0,
  });
}

  function startMarginNoteLayoutInteraction(note, handle, event, mode) {
    if (!note || !handle || state.mode !== MARGIN_NOTES_MODE) {
      return false;
    }

    if (!isFloatingMarginNotePlacementMode(state.marginNotePlacementMode)) {
      flashStatus("当前是边栏嵌入，请先切换到浮动覆盖再拖动边注");
      return false;
    }

    const subsection = note.closest(".margin-notes-subsection");
    if (!subsection) {
      return false;
    }

    if (!applyManagedMarginNoteSubsection(subsection, state.marginNoteLayouts, { force: true })) {
      return false;
    }

    const blockId = getMarginNoteLayoutKey(note);
    if (!blockId) {
      return false;
    }

    const layout = getMarginNoteLayoutEntry(state.marginNoteLayouts, blockId);
    const rect = note.getBoundingClientRect();
    const baseTop = Number.parseFloat(note.dataset.marginNoteBaseTop || "0") || 0;
    const baseWidth = Number.parseFloat(note.dataset.marginNoteBaseWidth || "0") || rect.width || 0;
    const viewport = getMarginNoteLayoutViewport(note);

    marginNoteInteractionState = {
      blockId,
      didMove: false,
      hadExistingLayout: hasCustomMarginNoteLayout(layout),
      handle,
      mode,
      note,
      pointerId: event.pointerId,
      startHeight: roundNumber(rect.height || note.offsetHeight || 0, 2),
      startLayout: layout,
      startWidth: roundNumber(rect.width || note.offsetWidth || 0, 2),
      startX: event.clientX,
      startY: event.clientY,
      subsection,
      baseTop,
      baseWidth: roundNumber(baseWidth, 2),
      viewport,
    };

    note.classList.add("is-margin-note-layout-active");
    clearCardLayoutSelection();
    setActiveTableCellSelection(null);

    try {
      handle.setPointerCapture?.(event.pointerId);
    } catch (_error) {
      // Synthetic pointer events may not create an active capture target.
    }

    event.preventDefault();
    event.stopPropagation();
    window.getSelection()?.removeAllRanges();
    return true;
  }

  function updateMarginNoteLayoutInteraction(event) {
    if (!marginNoteInteractionState || event.pointerId !== marginNoteInteractionState.pointerId) {
      return;
    }

    const interaction = marginNoteInteractionState;
    const deltaX = event.clientX - interaction.startX;
    const deltaY = event.clientY - interaction.startY;
    const distance = Math.hypot(deltaX, deltaY);

    if (distance < 2 && !interaction.didMove) {
      return;
    }

    interaction.didMove = true;

    let nextLayout = { ...interaction.startLayout };

    if (interaction.mode === "resize") {
      const viewport = interaction.viewport || getMarginNoteLayoutViewport(interaction.note);
      const maxWidth = viewport
        ? Math.max(
          MARGIN_NOTE_LAYOUT_LIMITS.width.min,
          roundNumber(viewport.contentWidth + interaction.startLayout.x, 2),
        )
        : MARGIN_NOTE_LAYOUT_LIMITS.width.max;
      const currentTop = interaction.baseTop + interaction.startLayout.y;
      const maxMinHeight = viewport
        ? Math.max(
          MARGIN_NOTE_LAYOUT_LIMITS.minHeight.min,
          roundNumber(viewport.maxY - currentTop, 2),
        )
        : MARGIN_NOTE_LAYOUT_LIMITS.minHeight.max;
      nextLayout = {
        ...nextLayout,
        width: clampNumber(
          interaction.startWidth + deltaX,
          MARGIN_NOTE_LAYOUT_LIMITS.width.min,
          Math.min(MARGIN_NOTE_LAYOUT_LIMITS.width.max, maxWidth),
          interaction.startWidth,
        ),
        minHeight: clampNumber(
          interaction.startHeight + deltaY,
          MARGIN_NOTE_LAYOUT_LIMITS.minHeight.min,
          Math.min(MARGIN_NOTE_LAYOUT_LIMITS.minHeight.max, maxMinHeight),
          0,
        ),
      };
    } else {
      const currentHeight = Math.max(
        1,
        interaction.startHeight
        || interaction.viewport?.currentHeight
        || roundNumber(interaction.note?.getBoundingClientRect?.().height || 0, 2)
        || 1,
      );
      nextLayout = {
        ...nextLayout,
        x: clampNumber(
          interaction.startLayout.x + deltaX,
          interaction.viewport
            ? Math.max(MARGIN_NOTE_LAYOUT_LIMITS.x.min, interaction.viewport.minOffsetX)
            : MARGIN_NOTE_LAYOUT_LIMITS.x.min,
          interaction.viewport
            ? Math.min(MARGIN_NOTE_LAYOUT_LIMITS.x.max, interaction.viewport.maxOffsetX)
            : MARGIN_NOTE_LAYOUT_LIMITS.x.max,
          MARGIN_NOTE_LAYOUT_DEFAULTS.x,
        ),
        y: clampNumber(
          interaction.startLayout.y + deltaY,
          interaction.viewport
            ? Math.max(MARGIN_NOTE_LAYOUT_LIMITS.y.min, roundNumber(interaction.viewport.minY - interaction.baseTop, 2))
            : Math.max(MARGIN_NOTE_LAYOUT_LIMITS.y.min, -interaction.baseTop),
          interaction.viewport
            ? Math.min(
              MARGIN_NOTE_LAYOUT_LIMITS.y.max,
              roundNumber(
                interaction.viewport.maxY - currentHeight - interaction.baseTop,
                2,
              ),
            )
            : MARGIN_NOTE_LAYOUT_LIMITS.y.max,
          MARGIN_NOTE_LAYOUT_DEFAULTS.y,
        ),
      };
    }

    interaction.currentLayout = normalizeMarginNoteLayoutEntry(nextLayout);
    applyManagedMarginNoteSubsection(interaction.subsection, {
      ...normalizeMarginNoteLayouts(state.marginNoteLayouts),
      [interaction.blockId]: interaction.currentLayout,
    }, { force: true });
    interaction.note.classList.add("is-margin-note-layout-active");

    event.preventDefault();
    window.getSelection()?.removeAllRanges();
  }

  function finishMarginNoteLayoutInteraction(event) {
    if (!marginNoteInteractionState || event.pointerId !== marginNoteInteractionState.pointerId) {
      return;
    }

    const interaction = marginNoteInteractionState;
    marginNoteInteractionState = null;
    interaction.note.classList.remove("is-margin-note-layout-active");

    if (!interaction.didMove) {
      if (!interaction.hadExistingLayout) {
        clearManagedMarginNoteSubsection(interaction.subsection);
      }
      return;
    }

    const committedLayout = buildCommittedMarginNoteLayout(
      interaction.note,
      interaction.currentLayout || interaction.startLayout,
      interaction,
    );
    if (interaction.mode !== "resize") {
      committedLayout.width = 0;
      committedLayout.minHeight = 0;
    }

    state.marginNoteLayouts = setMarginNoteLayoutEntry(state.marginNoteLayouts, interaction.blockId, committedLayout);
    saveUiState();
    applyMarginNoteLayouts(canvas, state.marginNoteLayouts);
    mountMarginNoteLayoutHandles(canvas);
    suppressNextMarginNoteClick = true;
    event.preventDefault();
    window.getSelection()?.removeAllRanges();
    window.setTimeout(() => {
      suppressNextMarginNoteClick = false;
    }, 0);
    flashStatus(interaction.mode === "resize" ? "已调整边注大小" : "已调整边注位置");
  }

  function getDocumentOptions(title = "") {
    return {
      title,
      customFonts: getCustomFontEntries(),
      ...getArticleExportOptions(state),
      ...getPageLayoutOptions(state),
    };
  }

  function getPdfDocumentOptions(title = "") {
    const pageOptions = getPageLayoutOptions(state);

    if (state.pdfIgnoreBackground) {
      pageOptions.exportBackgroundSrc = DEFAULT_EXPORT_BACKGROUND_SRC;
      pageOptions.exportBackgroundName = DEFAULT_EXPORT_BACKGROUND_NAME;
    }

    return {
      title,
      customFonts: getCustomFontEntries(),
      ...getArticleExportOptions(state),
      ...pageOptions,
    };
  }

  function syncWpsMindmapExportButtonState() {
    if (!downloadWpsMindmapBtn) {
      return;
    }

    const hasMindmapCard = Boolean(canvas?.querySelector?.(".mindmap-card"));
    downloadWpsMindmapBtn.disabled = !hasMindmapCard;
    downloadWpsMindmapBtn.title = hasMindmapCard
      ? "导出为 WPS 可识别的思维导图 Markdown"
      : "当前内容里还没有可导出的思维导图";
  }

  function updateStatusText() {
    const modeLabel = MODE_METADATA[state.mode]?.title || DEFAULT_MODE_METADATA[DEFAULT_MODE].title;
    const themeLabel = THEME_LABELS[state.theme];

    statusText.textContent = state.latestCharacterCount
      ? `已更新 ${state.latestCharacterCount} 字 · ${Math.max(1, state.latestPageCount)} 页 · ${modeLabel} · ${themeLabel}`
      : `等待输入 · ${modeLabel} · ${themeLabel}`;
  }

  function flashStatus(message) {
    window.clearTimeout(statusTimer);
    statusText.textContent = message;
    statusTimer = window.setTimeout(updateStatusText, 1800);
  }

  function showPersistentStatus(message) {
    window.clearTimeout(statusTimer);
    statusText.textContent = message;
  }

  function getDiagnosticTargetId(item) {
    return item.blockId || (item.page ? `page:${item.page}` : "");
  }

  function findPreviewWorkbenchTarget(blockId) {
    const page = /^page:(\d+)$/.exec(blockId);
    if (page) return canvas.querySelector(`:scope > .page-sheet[data-page-number="${page[1]}"]`);
    if (!blockId) {
      return null;
    }

    return Array.from(canvas.querySelectorAll("[data-md-block-id]")).find((element) => (
      String(element.dataset.mdBlockId || "") === String(blockId)
    )) || null;
  }

  function setActivePreviewWorkbenchItem(blockId) {
    activePreviewWorkbenchBlockId = String(blockId || "");

    if (!previewWorkbenchContent) {
      return;
    }

    Array.from(previewWorkbenchContent.querySelectorAll(".preview-workbench-item[data-target-block-id]")).forEach((button) => {
      button.classList.toggle("is-active", String(button.dataset.targetBlockId || "") === activePreviewWorkbenchBlockId);
    });
  }

  function focusPreviewWorkbenchTarget(blockId, options = {}) {
    const target = findPreviewWorkbenchTarget(blockId);

    if (!target) {
      return false;
    }

    if (narrowWorkspace.matches && workspaceShell.dataset.workspaceView !== "preview") {
      setWorkspaceView("preview");
      workspaceTabs.find((tab) => tab.dataset.workspaceView === "preview")?.focus({ preventScroll: true });
    }
    setActivePreviewWorkbenchItem(blockId);
    window.clearTimeout(previewWorkbenchFlashTimer);
    target.classList.remove("is-preview-workbench-target");
    void target.offsetWidth;
    target.classList.add("is-preview-workbench-target");
    target.scrollIntoView({
      behavior: options.behavior || "smooth",
      block: options.block || "center",
      inline: "nearest",
    });
    previewWorkbenchFlashTimer = window.setTimeout(() => {
      target.classList.remove("is-preview-workbench-target");
    }, 1800);
    return true;
  }

  function buildPreviewWorkbenchMarkup(locatorEntries, diagnostics) {
    const sections = [];

    if (locatorEntries.length) {
      sections.push(`
        <section class="preview-workbench-section">
          <div class="preview-workbench-section-head">
            <h3 class="preview-workbench-section-title">内容快速定位</h3>
            <span class="preview-workbench-count">${locatorEntries.length}</span>
          </div>
          <div class="preview-workbench-list">
            ${locatorEntries.map((entry) => `
              <button
                type="button"
                class="preview-workbench-item${entry.blockId === activePreviewWorkbenchBlockId ? " is-active" : ""}"
                data-target-block-id="${escapeAttribute(entry.blockId)}"
                data-level="${escapeAttribute(String(entry.level || 1))}"
              >
                <span class="preview-workbench-item-title">${escapeHtml(entry.title)}</span>
                <span class="preview-workbench-item-meta">
                  <span class="preview-workbench-item-kind">${escapeHtml(entry.kindLabel || "内容")}</span>
                  <span class="preview-workbench-item-page">第 ${entry.page || 1} 页</span>
                </span>
              </button>
            `).join("")}
          </div>
        </section>
      `);
    }

    if (diagnostics.length) {
      sections.push(`
        <section class="preview-workbench-section">
          <div class="preview-workbench-section-head">
            <h3 class="preview-workbench-section-title">排版自动检查</h3>
            <span class="preview-workbench-count">${diagnostics.length}</span>
          </div>
          <div class="preview-workbench-list">
            ${diagnostics.map((item) => `
              <button
                type="button"
                class="preview-workbench-item${getDiagnosticTargetId(item) === activePreviewWorkbenchBlockId ? " is-active" : ""}"
                data-target-block-id="${escapeAttribute(getDiagnosticTargetId(item))}"
              >
                <span class="preview-workbench-item-title">${escapeHtml(item.title)}</span>
                <span class="preview-workbench-item-meta">
                  <span class="preview-workbench-item-severity" data-severity="${escapeAttribute(item.severity || "info")}">${item.severity === "warn" ? "建议优先处理" : "可继续优化"}</span>
                </span>
                <span class="preview-workbench-item-detail">${escapeHtml(item.detail || "")}</span>
              </button>
            `).join("")}
          </div>
        </section>
      `);
    }

    if (!sections.length) {
      return `
        <div class="preview-workbench-empty">
          <p>当前排版比较干净，暂时没有额外检查项。继续输入内容后，这里也会自动补充定位入口。</p>
        </div>
      `;
    }

    return sections.join("");
  }

  function refreshPreviewWorkbench() {
    previewWorkbenchRefreshFrame = 0;

    if (!previewWorkbenchContent) {
      return;
    }

    const locatorEntries = collectPreviewLocatorEntries(canvas);
    const diagnostics = collectPreviewLayoutDiagnostics(measureCanvas, {
      mode: state.mode,
      previewRoot: canvas,
      questionAnswerLayout: state.questionAnswerLayout,
      pageOptions: getPageMetrics(state),
    });
    previewWorkbenchContent.innerHTML = buildPreviewWorkbenchMarkup(locatorEntries, diagnostics);
    setActivePreviewWorkbenchItem(activePreviewWorkbenchBlockId);
  }

  function schedulePreviewWorkbenchRefresh() {
    if (previewWorkbenchRefreshFrame) {
      return;
    }

    previewWorkbenchRefreshFrame = window.requestAnimationFrame(refreshPreviewWorkbench);
  }

  function runPreviewWorkbenchCheck() {
    refreshPreviewWorkbench();
    const diagnostics = collectPreviewLayoutDiagnostics(measureCanvas, {
      mode: state.mode,
      previewRoot: canvas,
      questionAnswerLayout: state.questionAnswerLayout,
      pageOptions: getPageMetrics(state),
    });

    if (!diagnostics.length) {
      setActiveSettingsSection("review");
      flashStatus("暂未发现明显排版问题");
      return;
    }

    setActiveSettingsSection("review");
    const firstTarget = diagnostics.map(getDiagnosticTargetId).find(Boolean);

    if (firstTarget && !narrowWorkspace.matches) {
      focusPreviewWorkbenchTarget(firstTarget, {
        behavior: "smooth",
        block: "center",
      });
    }

    flashStatus(`发现 ${diagnostics.length} 处可优化位置${firstTarget && !narrowWorkspace.matches ? "，已定位到首处" : "，可点击检查结果查看"}`);
  }

  function setExportProgress(progress, message) {
    window.clearTimeout(exportProgressTimer);
    if (message) {
      showPersistentStatus(message);
    }

    if (!exportProgress || !exportProgressBar || !exportProgressText) {
      return;
    }

    const value = clampNumber(progress, 0, 100, 0);
    exportProgress.hidden = false;
    exportProgress.setAttribute("aria-hidden", "false");
    exportProgressBar.style.width = `${value}%`;
    exportProgressText.textContent = message || "正在导出...";
  }

  function clearExportProgress() {
    window.clearTimeout(exportProgressTimer);
    if (!exportProgress || !exportProgressBar || !exportProgressText) {
      return;
    }

    exportProgress.hidden = true;
    exportProgress.setAttribute("aria-hidden", "true");
    exportProgressBar.style.width = "0%";
    exportProgressText.textContent = "";
  }

  async function buildCurrentExportHtml(title) {
    await waitForNextPaint();
    return buildExportDocumentHtmlFromPreview(canvas, measureCanvas, getDocumentOptions(title));
  }

  async function runPngZipExportFlow({ title, fileName, statusLabel }) {
    setExportProgress(8, `正在准备${statusLabel}...`);
    setExportProgress(24, "正在整理当前预览页面...");
    const html = await buildCurrentExportHtml(title);
    setExportProgress(58, `正在生成${statusLabel}...`);
    const result = await requestNativePngZipExport(html, fileName, {
      timeoutMs: PDF_EXPORT_REQUEST_TIMEOUT_MS,
    });

    if (result?.browserHandled) {
      setExportProgress(100, `${statusLabel}已提交给浏览器下载`);
      flashStatus(`${statusLabel}已提交给浏览器下载`);
      return;
    }

    setExportProgress(92, `${statusLabel}已生成，正在下载...`);
    downloadBlob(result.fileName || fileName, result.blob);
    setExportProgress(100, `${statusLabel}已导出`);
    flashStatus(result.pageCount > 0 ? `${statusLabel}已导出，共 ${result.pageCount} 页` : `${statusLabel}已导出`);
  }

  function openBlobInPreviewWindow(previewWindow, blob) {
    const objectUrl = URL.createObjectURL(blob);
    const targetWindow = previewWindow && !previewWindow.closed ? previewWindow : null;

    if (targetWindow) {
      targetWindow.location.href = objectUrl;
    } else {
      const openedWindow = window.open(objectUrl, "_blank", "noopener");
      if (!openedWindow) {
        window.setTimeout(() => {
          URL.revokeObjectURL(objectUrl);
        }, 1000);
        return false;
      }
    }

    window.setTimeout(() => {
      URL.revokeObjectURL(objectUrl);
    }, 60000);
    return true;
  }

  async function runBrowserPrintFlow(previewWindow, title, fileName, buildOptions = getPdfDocumentOptions(title)) {
    setExportProgress(8, "正在准备浏览器打印...");
    setExportProgress(24, "正在整理当前预览页面...");
    await waitForNextPaint();
    const html = await buildExportDocumentHtmlFromPreview(canvas, measureCanvas, buildOptions);
    setExportProgress(58, "正在生成打印 PDF...");
    const result = await requestNativePdfExport(html, fileName, {
      timeoutMs: PDF_EXPORT_REQUEST_TIMEOUT_MS,
      preferBrowserDownload: false,
    });
    setExportProgress(92, "打印 PDF 已生成，正在打开...");

    if (!openBlobInPreviewWindow(previewWindow, result.blob)) {
      downloadBlob(result.fileName || fileName, result.blob);
      throw new Error("浏览器拦截了打印预览新窗口，已直接下载 PDF。");
    }

    setExportProgress(100, "打印预览已打开");
    flashStatus("打印预览已打开，请在新标签页中使用浏览器打印。");
  }

  async function runPdfExportFlow({ sourceCanvas, previewCanvas, title, fileName, buildOptions }) {
    let stallHintTimer = 0;

    try {
      setExportProgress(8, "正在准备 PDF 导出...");
      await waitForNextPaint();

      setExportProgress(24, "正在整理当前预览页面...");
      const html = previewCanvas
        ? await buildExportDocumentHtmlFromPreview(previewCanvas, sourceCanvas, buildOptions)
        : await buildExportDocumentHtml(sourceCanvas, buildOptions);

      setExportProgress(52, "正在发送到导出服务...");
      stallHintTimer = window.setTimeout(() => {
        setExportProgress(68, "导出服务响应较慢，仍在继续生成，请稍等...");
      }, PDF_EXPORT_STALL_HINT_MS);

      let result = null;

      result = await requestNativePdfExport(html, fileName, {
        timeoutMs: PDF_EXPORT_REQUEST_TIMEOUT_MS,
      });

      if (result?.browserHandled) {
        setExportProgress(100, "PDF 已提交给浏览器下载");
        flashStatus("PDF 已提交给浏览器下载");
        return;
      }

      window.clearTimeout(stallHintTimer);
      setExportProgress(92, "PDF 已生成，正在下载...");
      downloadBlob(result.fileName || fileName, result.blob);
      setExportProgress(100, "PDF 已导出");
      flashStatus("PDF 已导出");
    } catch (error) {
      window.clearTimeout(stallHintTimer);
      throw error;
    } finally {
      exportProgressTimer = window.setTimeout(clearExportProgress, 1000);
    }
  }

  function setAiNoteStatus(message) {
    if (aiNoteStatus) {
      aiNoteStatus.textContent = message || "";
    }
  }

  function updateCustomFontStatus(message = "") {
    if (!customFontStatus) {
      return;
    }

    if (message) {
      customFontStatus.textContent = message;
      return;
    }

    const entries = getCustomFontEntries();
    customFontStatus.textContent = entries.length
      ? `已导入 ${entries.length} 个字体，可在中英文下拉菜单中选择`
      : "支持 TTF / OTF / WOFF / WOFF2";
  }

  function populateFontSelect(select, options) {
    if (!select) return;
    const value = select.value;
    const placeholder = select.querySelector('option[value=""]');
    select.replaceChildren(...(placeholder ? [placeholder] : []));
    const groups = new Map();

    for (const [key, { label, group }] of Object.entries(options)) {
      if (group && !groups.has(group)) {
        const optgroup = document.createElement("optgroup");
        optgroup.label = group;
        select.appendChild(optgroup);
        groups.set(group, optgroup);
      }
      const option = new Option(label, key);
      (groups.get(group) || select).appendChild(option);
    }

    if ((value === "" && placeholder) || sanitizeChoice(value, options, "")) select.value = value;
  }

  function syncFontSelectOptions() {
    for (const { globalSelect, bodySelect, headingSelect, options } of fontFamilyControls) {
      [globalSelect, bodySelect, headingSelect].forEach((select) => populateFontSelect(select, options));
    }
    populateFontSelect(previewFontFamilySelect, FONT_FAMILY_OPTIONS);
    updateCustomFontStatus();
  }

  async function importCustomFontFiles(files) {
    const fileList = Array.from(files || []);
    const imported = [];

    for (const file of fileList) {
      if (!isSupportedCustomFontFile(file)) {
        continue;
      }

      const dataUrl = await readFileAsDataUrl(file);
      const entry = createCustomFontEntryFromFile(file, dataUrl);
      const registered = entry ? await registerCustomFontEntry(entry) : null;

      if (!registered) {
        continue;
      }

      await persistCustomFontEntry(registered);
      imported.push(registered);
    }

    return imported;
  }

  mountExportBackgroundPresets();
  mountElementStylePanel();
  mountCardLayoutPanel();
  registerEnglishFontFaces(Object.keys(ENGLISH_FONT_FAMILY_OPTIONS));
  await restoreCustomFontsFromStorage();
  syncFontSelectOptions();

  function isPreviewFormattingControl(target) {
    return Boolean(previewEditorTools?.contains(target)
      || target?.closest?.("#previewToolsToggle, [data-inline-style], [data-brush-style], [data-text-color], [data-selection-align], [data-paragraph-step]"));
  }

  function updatePreviewSelectionHighlight() {
    if (!window.CSS?.highlights || typeof Highlight !== "function") return;
    if (previewSelectionRange && (pointerInPreviewTools || isPreviewFormattingControl(document.activeElement))) {
      CSS.highlights.set("preview-format-selection", new Highlight(previewSelectionRange));
    } else {
      CSS.highlights.delete("preview-format-selection");
    }
  }

  function setPreviewSelection(range, host = getEditablePreviewHost(canvas, range?.startContainer)) {
    previewSelectionRange = range && !range.collapsed ? range.cloneRange() : null;
    previewSelectionHost = host;
    updatePreviewSelectionHighlight();
  }

  function queuePreviewSourcePatchBlocks(blocks) {
    (Array.isArray(blocks) ? blocks : []).forEach((block) => {
      if (isUnsafePreviewSourcePatchBlock(block)) {
        return;
      }

      const key = `${block.dataset.mdBlockId || ""}:${block.dataset.mdSourceStart || ""}-${block.dataset.mdSourceEnd || ""}`;
      if (key) {
        pendingPreviewSourcePatchBlocks.set(key, block);
      }
    });
  }

  function queuePreviewSourcePatchTarget(target) {
    const block = getPreviewSourcePatchBlock(target);
    if (block) {
      queuePreviewSourcePatchBlocks([block]);
    }
  }

  function insertManualPageBreakAtPreviewCursor() {
    const selection = window.getSelection();
    const liveRange = selection && selection.rangeCount ? selection.getRangeAt(0) : null;
    const range = liveRange && isRangeInsideRoot(canvas, liveRange) ? liveRange : previewSelectionRange;
    const target = previewSelectionHost || range?.startContainer || null;
    const block = getPreviewSourcePatchBlock(target);
    const endLine = getSourcePatchLineNumber(block?.dataset?.mdSourceEnd);

    if (!endLine) {
      return false;
    }

    return insertManualPageBreakAtTextIndex(textarea, getTextIndexAfterMarkdownLine(textarea.value, endLine));
  }

  function commitPreviewFormatting(message, targets, affectsPagination = false) {
    const lineCount = textarea.value.split("\n").length;
    queuePreviewSourcePatchBlocks(getPreviewFormattingPatchBlocks(canvas, targets));
    const markdown = syncPreviewToTextarea();

    if (markdown.split("\n").length !== lineCount) {
      // The source line map must be refreshed before a later edit in another block.
      renderNow();
    } else if (affectsPagination) {
      window.clearTimeout(renderTimer);
      renderTimer = window.setTimeout(renderNow, 300);
    }
    if (message) flashStatus(message);
  }

  function applySelectedTextStyle(stylePatch, message) {
    if (previewSelectionRange) {
      const result = applyInlineTextStyleToPreviewSelection(canvas, stylePatch, previewSelectionRange);
      if (!result) return false;
      setPreviewSelection(result.range);
      if (!isPreviewFormattingControl(document.activeElement)) restoreSelectionRange(result.range);
      commitPreviewFormatting(message, result.targets, "size" in stylePatch || "font" in stylePatch);
      return true;
    }

    if (applySelectedParagraphStyle(stylePatch, message)) return true;
    if (document.activeElement === textarea && applyInlineTextStyleToTextarea(textarea, stylePatch)) {
      renderNow();
      flashStatus(message);
      return true;
    }
    return false;
  }

  function applySelectedParagraphStyle(stylePatch, message) {
    const targets = getPreviewBlockStyleTargets(canvas, previewSelectionRange, previewSelectionHost);
    if (!targets.length) return false;
    targets.forEach((element) => setBlockTextStyleOnElement(element, stylePatch));
    commitPreviewFormatting(message, targets, Object.keys(stylePatch).some((key) => key !== "color"));
    return true;
  }

  function stepSelectedParagraphStyle(action) {
    const targets = getPreviewBlockStyleTargets(canvas, previewSelectionRange, previewSelectionHost);

    if (!targets.length) {
      return false;
    }

    targets.forEach((element) => {
      const currentStyle = getBlockTextStyleFromElement(element);

      if (action === "indent-increase") {
        setBlockTextStyleOnElement(element, { indent: Math.min(96, (Number(currentStyle.indent) || 0) + 8) });
        return;
      }

      if (action === "indent-decrease") {
        setBlockTextStyleOnElement(element, { indent: Math.max(0, (Number(currentStyle.indent) || 0) - 8) });
        return;
      }

      if (action === "spacing-increase") {
        setBlockTextStyleOnElement(element, { spacing: Math.min(72, (Number(currentStyle.spacing) || 0) + 4) });
        return;
      }

      if (action === "spacing-decrease") {
        setBlockTextStyleOnElement(element, { spacing: Math.max(0, (Number(currentStyle.spacing) || 0) - 4) });
      }
    });

    commitPreviewFormatting("已调整段落", targets, true);
    return true;
  }

  function findPreviewTableById(tableId, tableRowOffset = null) {
    const tables = Array.from(canvas.querySelectorAll("table.article-table[data-table-id]"))
      .filter((table) => table.dataset.tableId === tableId);

    if (tableRowOffset != null) {
      const offsetKey = String(tableRowOffset);
      const offsetMatch = tables.find((table) => getTablePaginationFragmentKey(table) === offsetKey);

      if (offsetMatch) {
        return offsetMatch;
      }

      return null;
    }

    return tables[0] || null;
  }

  function getTableCellFromEventTarget(target) {
    const element = target && target.nodeType === 1
      ? target
      : target?.parentElement;

    if (!element || element.closest?.(".table-resize-handle")) {
      return null;
    }

    const cell = element.closest?.("th, td");

    if (!cell || !canvas.contains(cell)) {
      return null;
    }

    const table = cell.closest("table.article-table[data-table-id]");
    const row = Number(cell.dataset.tableRow);
    const col = Number(cell.dataset.tableCol);

    if (!table || !Number.isInteger(row) || !Number.isInteger(col)) {
      return null;
    }

    return {
      cell,
      col,
      row,
      table,
      tableId: table.dataset.tableId,
      tableRowOffset: getTablePaginationFragmentKey(table),
    };
  }

  function setTableToolButtonState(button, available, unavailableTitle) {
    if (!button) {
      return;
    }

    button.disabled = false;
    button.classList.toggle("is-unavailable", !available);
    button.setAttribute("aria-disabled", available ? "false" : "true");
    button.title = available ? "" : unavailableTitle;
  }

  function refreshActiveTableCellSelection() {
    Array.from(canvas.querySelectorAll(".is-table-cell-selected")).forEach((cell) => {
      cell.classList.remove("is-table-cell-selected");
    });
    Array.from(canvas.querySelectorAll(".article-table-editor.has-cell-selection")).forEach((wrapper) => {
      wrapper.classList.remove("has-cell-selection");
    });

    const table = activeTableCellSelection
      ? findPreviewTableById(activeTableCellSelection.tableId, activeTableCellSelection.tableRowOffset)
      : null;

    if (!table) {
      activeTableCellSelection = null;
    } else {
      getUniqueTableEntriesInRect(table, activeTableCellSelection).forEach((entry) => {
        entry.cell.classList.add("is-table-cell-selected");
      });
      table.closest(".article-table-editor")?.classList.add("has-cell-selection");
    }

    setTableToolButtonState(
      mergeCellsBtn,
      Boolean(table && activeTableCellSelection && canMergeTableSelection(table, activeTableCellSelection)),
      "先在表格里拖拽框选连续单元格，或点一个格后按 Shift 点另一个格",
    );
    setTableToolButtonState(
      splitCellBtn,
      Boolean(table && activeTableCellSelection && canSplitTableSelection(table, activeTableCellSelection)),
      "先选中一个已经合并的单元格",
    );
  }

  function setActiveTableCellSelection(nextSelection) {
    activeTableCellSelection = nextSelection
      ? {
        anchorCol: Number(nextSelection.anchorCol),
        anchorRow: Number(nextSelection.anchorRow),
        endCol: Number(nextSelection.endCol),
        endRow: Number(nextSelection.endRow),
        startCol: Number(nextSelection.startCol),
        startRow: Number(nextSelection.startRow),
        tableId: String(nextSelection.tableId || ""),
        tableRowOffset: String(nextSelection.tableRowOffset ?? ""),
      }
      : null;

    refreshActiveTableCellSelection();
  }

  function openPreviewFormulaEditor(mathElement) {
    if (!mathElement) {
      return false;
    }

    const mathStyles = window.getComputedStyle(mathElement);
    const mathFontFamily = mathStyles.getPropertyValue("--user-body-font-family") || mathStyles.fontFamily;

    openFormulaEditor({
      source: mathElement.dataset.mdMathSource || "",
      chemSource: mathElement.dataset.mdChemSource || "",
      mode: getFormulaEditorModeForMathElement(mathElement),
      lockMode: true,
      fontFamily: mathFontFamily,
      focusTarget: canvas,
      onApply: ({ input, latex, mode }) => {
        if (!updatePreviewMathElement(mathElement, latex, mode, input)) {
          return false;
        }

        queuePreviewSourcePatchTarget(mathElement);
        syncPreviewToTextarea();
        renderNow();
        return true;
      },
      flashStatus,
    });
    return true;
  }

  function handlePreviewPointerDown(event) {
    if (event.button !== 0 || event.target.closest?.(".table-resize-handle")) {
      return;
    }

    const floatingMarginNote = event.target.closest?.(".margin-notes-floating-layer > .margin-notes-rail-note[data-md-block-id]");
    if (
      floatingMarginNote
      && !event.target.closest?.(".margin-note-resize-handle")
      && !event.target.closest?.(".margin-note-drag-handle")
      && startMarginNoteLayoutInteraction(floatingMarginNote, floatingMarginNote, event, "drag")
    ) {
      return;
    }

    const marginNoteHandle = event.target.closest?.(".margin-note-drag-handle, .margin-note-resize-handle");
    if (marginNoteHandle) {
      const note = getMarginNoteElementFromTarget(marginNoteHandle);
      const mode = marginNoteHandle.classList.contains("margin-note-resize-handle") ? "resize" : "drag";
      if (note && startMarginNoteLayoutInteraction(note, marginNoteHandle, event, mode)) {
        return;
      }
    }

    const dragHandle = event.target.closest?.(".card-layout-drag-handle");
    if (dragHandle) {
      const card = getCardLayoutElementFromTarget(dragHandle);
      if (card && startCardLayoutDrag(card, dragHandle, event)) {
        return;
      }
    }

    const anchor = getTableCellFromEventTarget(event.target);

    if (!anchor) {
      return;
    }

    tableCellSelectionDrag = {
      anchorCol: anchor.col,
      anchorRow: anchor.row,
      didDrag: false,
      startX: event.clientX,
      startY: event.clientY,
      tableId: anchor.tableId,
      tableRowOffset: anchor.tableRowOffset,
    };

    const wrapper = anchor.table.closest(".article-table-editor");
    wrapper?.classList.add("is-selecting-cells");

    const updateDragSelection = (target) => {
      const current = getTableCellFromEventTarget(target);

      if (
        !current
        || current.tableId !== tableCellSelectionDrag.tableId
        || current.tableRowOffset !== tableCellSelectionDrag.tableRowOffset
      ) {
        return false;
      }

      setActiveTableCellSelection({
        anchorCol: tableCellSelectionDrag.anchorCol,
        anchorRow: tableCellSelectionDrag.anchorRow,
        endCol: current.col,
        endRow: current.row,
        startCol: tableCellSelectionDrag.anchorCol,
        startRow: tableCellSelectionDrag.anchorRow,
        tableId: tableCellSelectionDrag.tableId,
        tableRowOffset: tableCellSelectionDrag.tableRowOffset,
      });
      return true;
    };

    const onPointerMove = (moveEvent) => {
      if (!tableCellSelectionDrag) {
        return;
      }

      const distance = Math.hypot(moveEvent.clientX - tableCellSelectionDrag.startX, moveEvent.clientY - tableCellSelectionDrag.startY);
      const target = document.elementFromPoint(moveEvent.clientX, moveEvent.clientY);

      if (distance < 4 && !tableCellSelectionDrag.didDrag) {
        return;
      }

      if (updateDragSelection(target)) {
        tableCellSelectionDrag.didDrag = true;
        moveEvent.preventDefault();
        window.getSelection()?.removeAllRanges();
      }
    };

    const stopDrag = (upEvent) => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", stopDrag);
      window.removeEventListener("pointercancel", stopDrag);
      wrapper?.classList.remove("is-selecting-cells");

      if (tableCellSelectionDrag?.didDrag) {
        suppressNextTableClick = true;
        upEvent.preventDefault();
        window.getSelection()?.removeAllRanges();
        window.setTimeout(() => {
          suppressNextTableClick = false;
        }, 0);
      }

      tableCellSelectionDrag = null;
    };

    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", stopDrag);
    window.addEventListener("pointercancel", stopDrag);
  }

  function handlePreviewClick(event) {
    if (suppressNextMarginNoteClick) {
      suppressNextMarginNoteClick = false;
      event.preventDefault();
      return;
    }

    if (event.target.closest?.(".margin-notes-floating-layer > .margin-notes-rail-note")) {
      event.preventDefault();
      setActiveTableCellSelection(null);
      return;
    }

    if (event.target.closest?.(".margin-note-drag-handle, .margin-note-resize-handle")) {
      event.preventDefault();
      return;
    }

    const clickedCard = getCardLayoutElementFromTarget(event.target);
    const targetGroup = getGroupIdForPreviewElement(event.target);
    if (clickedCard && !event.target.closest?.(".card-layout-drag-handle")) {
      selectCardLayout(clickedCard);
      selectElementStyleGroup(targetGroup === "card" ? "card" : targetGroup);
    } else if (!event.target.closest?.(".element-style-panel, .card-layout-panel")) {
      clearCardLayoutSelection();
      selectElementStyleGroup(targetGroup);
    }

    const mathElement = getPreviewMathElement(canvas, event.target);

    if (mathElement) {
      event.preventDefault();
      setActiveTableCellSelection(null);
      openPreviewFormulaEditor(mathElement);
      return;
    }

    if (suppressNextTableClick) {
      suppressNextTableClick = false;
      event.preventDefault();
      return;
    }

    const selectedCell = getTableCellFromEventTarget(event.target);

    if (!selectedCell) {
      setActiveTableCellSelection(null);
      return;
    }

    if (
      event.shiftKey
      && activeTableCellSelection
      && activeTableCellSelection.tableId === selectedCell.tableId
      && activeTableCellSelection.tableRowOffset === selectedCell.tableRowOffset
    ) {
      setActiveTableCellSelection({
        anchorCol: activeTableCellSelection.anchorCol,
        anchorRow: activeTableCellSelection.anchorRow,
        endCol: selectedCell.col,
        endRow: selectedCell.row,
        startCol: activeTableCellSelection.anchorCol,
        startRow: activeTableCellSelection.anchorRow,
        tableId: selectedCell.tableId,
        tableRowOffset: selectedCell.tableRowOffset,
      });
      return;
    }

    setActiveTableCellSelection({
      anchorCol: selectedCell.col,
      anchorRow: selectedCell.row,
      endCol: selectedCell.col,
      endRow: selectedCell.row,
      startCol: selectedCell.col,
      startRow: selectedCell.row,
      tableId: selectedCell.tableId,
      tableRowOffset: selectedCell.tableRowOffset,
    });
  }

  function persistCurrentMarkdown(markdown) {
    try {
      window.localStorage.setItem(STORAGE_KEYS.markdown, markdown);
    } catch (_error) {
      // Ignore storage failures in restricted browsers.
    }
  }

  function syncPreviewToTextarea() {
    window.clearTimeout(previewSyncTimer);

    const patchResult = applyPreviewSourcePatches(
      textarea.value,
      Array.from(pendingPreviewSourcePatchBlocks.values()),
    );
    pendingPreviewSourcePatchBlocks.clear();

    const markdown = patchResult.appliedCount
      ? patchResult.markdown
      : normalizeMarkdown(textarea.value);
    textarea.value = markdown;
    previewHasPendingSync = false;

    state.latestCharacterCount = markdown.trim().length;
    state.latestBlockCount = countTrackedBlocks(canvas);

    persistCurrentMarkdown(markdown);
    updateStatusText();
    return markdown;
  }

  function cancelPendingPreviewSync() {
    window.clearTimeout(previewSyncTimer);
    pendingPreviewSourcePatchBlocks.clear();
    previewHasPendingSync = false;
  }

  function schedulePreviewSync() {
    previewHasPendingSync = true;
    window.clearTimeout(previewSyncTimer);
    previewSyncTimer = window.setTimeout(() => {
      syncPreviewToTextarea();
      window.requestAnimationFrame(() => {
        syncMountedTableEditors(canvas);
        mountSvgMindmaps(canvas);
      });
    }, 120);
  }

  function handlePreviewSelectionChange() {
    if (pointerInPreviewTools || isPreviewFormattingControl(document.activeElement)) return;
    const selection = window.getSelection();
    const range = selection?.rangeCount ? selection.getRangeAt(0) : null;
    // Repagination can leave a caret on the canvas itself, not on a preview element.
    if (!isRangeInsideRoot(canvas, range) || (range.collapsed && range.startContainer === canvas)) {
      setPreviewSelection(null);
      return;
    }

    setPreviewSelection(range);
    const selectedElement = range.startContainer.nodeType === Node.ELEMENT_NODE
      ? range.startContainer
      : range.startContainer.parentElement;
    const selectedCard = getCardLayoutElementFromTarget(selectedElement);
    const targetGroup = getGroupIdForPreviewElement(selectedElement);
    if (selectedCard) selectCardLayout(selectedCard);
    selectElementStyleGroup(targetGroup);
  }

  function handlePreviewKeydown(event) {
    pointerInPreviewTools = false;
    updatePreviewSelectionHighlight();
    const mathElement = getPreviewMathElement(canvas, event.target);

    if (mathElement && (event.key === "Enter" || event.key === " ")) {
      event.preventDefault();
      openPreviewFormulaEditor(mathElement);
      return;
    }

    const editableHost = getEditablePreviewHost(canvas, event.target);

    if (!editableHost) {
      return;
    }

    if (event.key === "Enter") {
      event.preventDefault();
      queuePreviewSourcePatchTarget(editableHost);
      insertLineBreakAtSelection();
      schedulePreviewSync();
    }
  }

  function handlePreviewPaste(event) {
    const editableHost = getEditablePreviewHost(canvas, event.target);

    if (!editableHost) {
      return;
    }

    event.preventDefault();
    queuePreviewSourcePatchTarget(editableHost);
    insertPlainTextAtSelection(event.clipboardData ? event.clipboardData.getData("text/plain") : "");
    schedulePreviewSync();
  }

  function handlePreviewInput(event) {
    if (!getEditablePreviewHost(canvas, event.target)) {
      return;
    }

    queuePreviewSourcePatchTarget(event.target);
    schedulePreviewSync();
  }

  function handleMergeSelectedCells() {
    const table = activeTableCellSelection
      ? findPreviewTableById(activeTableCellSelection.tableId, activeTableCellSelection.tableRowOffset)
      : null;

    if (!table || !canMergeTableSelection(table, activeTableCellSelection)) {
      flashStatus("请先在预览区框选同一张表格里的连续单元格");
      return;
    }

    const mergedCell = mergeTableSelection(table, activeTableCellSelection);

    if (!mergedCell) {
      flashStatus("当前单元格区域暂时无法合并");
      return;
    }

    setActiveTableCellSelection({
      anchorCol: mergedCell.col,
      anchorRow: mergedCell.row,
      endCol: mergedCell.col,
      endRow: mergedCell.row,
      startCol: mergedCell.col,
      startRow: mergedCell.row,
      tableId: table.dataset.tableId,
      tableRowOffset: getTablePaginationFragmentKey(table),
    });
    queuePreviewSourcePatchTarget(table);
    syncPreviewToTextarea();
    renderNow();
    flashStatus("已合并单元格");
  }

  function handleSplitSelectedCell() {
    const table = activeTableCellSelection
      ? findPreviewTableById(activeTableCellSelection.tableId, activeTableCellSelection.tableRowOffset)
      : null;

    if (!table || !canSplitTableSelection(table, activeTableCellSelection)) {
      flashStatus("请先选中一个已合并的单元格");
      return;
    }

    const splitCell = splitTableSelection(table, activeTableCellSelection);

    if (!splitCell) {
      flashStatus("当前单元格暂时无法取消合并");
      return;
    }

    setActiveTableCellSelection({
      anchorCol: splitCell.col,
      anchorRow: splitCell.row,
      endCol: splitCell.col,
      endRow: splitCell.row,
      startCol: splitCell.col,
      startRow: splitCell.row,
      tableId: table.dataset.tableId,
      tableRowOffset: getTablePaginationFragmentKey(table),
    });
    queuePreviewSourcePatchTarget(table);
    syncPreviewToTextarea();
    renderNow();
    flashStatus("已取消合并");
  }

  function saveUiState() {
    try {
      window.localStorage.setItem(STORAGE_KEYS.theme, state.theme);
      window.localStorage.setItem(STORAGE_KEYS.mode, state.mode);
      window.localStorage.setItem(STORAGE_KEYS.pageLayoutVersion, PAGE_LAYOUT_STORAGE_VERSION);
      window.localStorage.setItem(STORAGE_KEYS.questionAnswerLayout, state.questionAnswerLayout);
      window.localStorage.setItem(STORAGE_KEYS.questionTwoColumn, String(state.questionTwoColumn));
      window.localStorage.setItem(STORAGE_KEYS.reciteDictationViewMode, state.reciteDictationViewMode);
      window.localStorage.setItem(STORAGE_KEYS.marginNotePlacementMode, state.marginNotePlacementMode);
      window.localStorage.setItem(STORAGE_KEYS.layoutPreset, state.layoutPreset);
      window.localStorage.setItem(STORAGE_KEYS.layoutPresetByMode, JSON.stringify(state.layoutPresetByMode));
      window.localStorage.setItem(STORAGE_KEYS.bodyFontFamily, state.bodyFontFamily);
      window.localStorage.setItem(STORAGE_KEYS.headingFontFamily, state.headingFontFamily);
      window.localStorage.setItem(STORAGE_KEYS.bodyEnglishFontFamily, state.bodyEnglishFontFamily);
      window.localStorage.setItem(STORAGE_KEYS.headingEnglishFontFamily, state.headingEnglishFontFamily);
      window.localStorage.setItem(STORAGE_KEYS.paragraphAlign, state.paragraphAlign);
      ARTICLE_STYLE_CONTROLS.forEach((control) => {
        window.localStorage.setItem(control.storageKey, String(state[control.key]));
      });
      ARTICLE_PARAGRAPH_CONTROLS.forEach((control) => {
        window.localStorage.setItem(control.storageKey, String(state[control.key]));
      });
      HEADING_LINE_HEIGHT_CONTROLS.forEach((control) => {
        window.localStorage.setItem(control.storageKey, String(state[control.key]));
      });
      HEADING_SPACE_CONTROLS.forEach((control) => {
        window.localStorage.setItem(control.storageKey, String(state[control.key]));
      });
      PAGE_STYLE_CONTROLS.forEach((control) => {
        window.localStorage.setItem(control.storageKey, String(state[control.key]));
      });
      window.localStorage.setItem(STORAGE_KEYS.lineHeight, String(state.lineHeight));
      window.localStorage.setItem(STORAGE_KEYS.letterSpacing, String(state.letterSpacing));
      window.localStorage.setItem(STORAGE_KEYS.pageHeaderEnabled, String(state.pageHeaderEnabled));
      window.localStorage.setItem(STORAGE_KEYS.pageHeaderText, state.pageHeaderText);
      window.localStorage.setItem(STORAGE_KEYS.footerLogoText, state.footerLogoText);
      window.localStorage.setItem(STORAGE_KEYS.footerLogoSubtext, state.footerLogoSubtext);
      window.localStorage.setItem(STORAGE_KEYS.watermarkEnabled, String(state.watermarkEnabled));
      window.localStorage.setItem(STORAGE_KEYS.watermarkText, state.watermarkText);
      window.localStorage.setItem(STORAGE_KEYS.pdfIgnoreBackground, String(state.pdfIgnoreBackground));
      window.localStorage.setItem(STORAGE_KEYS.paginationStrategy, state.paginationStrategy);
      window.localStorage.setItem(STORAGE_KEYS.typographyVersion, TYPOGRAPHY_BASELINE_VERSION);
      window.localStorage.setItem(STORAGE_KEYS.elementStyles, JSON.stringify(normalizeElementStyles(state.elementStyles)));
      window.localStorage.setItem(STORAGE_KEYS.compactTableSpacing, "1");
      window.localStorage.removeItem(STORAGE_KEYS.elementStylePresets);
      window.localStorage.setItem(STORAGE_KEYS.tableLayouts, JSON.stringify(state.tableLayouts));
      window.localStorage.setItem(STORAGE_KEYS.cardLayouts, JSON.stringify(normalizeCardLayouts(state.cardLayouts)));
      window.localStorage.setItem(STORAGE_KEYS.cardOrder, JSON.stringify(normalizeCardOrder(state.cardOrder)));
      window.localStorage.setItem(STORAGE_KEYS.cardOrderScope, sanitizeBlockToken(state.cardOrderScope, ""));
      window.localStorage.setItem(STORAGE_KEYS.marginNoteLayouts, JSON.stringify(normalizeMarginNoteLayouts(state.marginNoteLayouts)));
      window.localStorage.setItem(STORAGE_KEYS.examPageLayout, JSON.stringify(buildExamPageLayout(state.examPageLayout)));
      window.localStorage.setItem(STORAGE_KEYS.standardPageLayout, JSON.stringify(buildStandardPageLayout(state.standardPageLayout)));
    } catch (_error) {
      // Ignore storage failures in restricted browsers.
    }

    persistExportBackgroundStorage(state);
    persistFooterLogoStorage(state);
  }

  function updateModeBenefitCard() {
    const meta = MODE_METADATA[state.mode] || DEFAULT_MODE_METADATA[DEFAULT_MODE];

    if (!meta || !modeBenefitTitle || !modeBenefitSummary || !modeBenefitList) {
      return;
    }

    modeBenefitTitle.textContent = meta.title;
    modeBenefitSummary.textContent = meta.summary;
    modeBenefitList.innerHTML = (meta.highlights || []).map((item) => `<li>${escapeHtml(item)}</li>`).join("");
  }

  function applyUiState({ rerender = false } = {}) {
    state.examPageLayout = buildExamPageLayout(state.examPageLayout);
    state.standardPageLayout = buildStandardPageLayout(state.standardPageLayout);
    syncLayoutPresetWithMode(state);
    if (isExamSourceMode()) {
      state.examPageLayout = normalizeExamPageLayout(state.examPageLayout);
      applyPageLayoutToState(state, state.examPageLayout, EXAM_MODE);
    } else {
      state.standardPageLayout = buildStandardPageLayout(state.standardPageLayout);
      applyPageLayoutToState(state, state.standardPageLayout, "standard");
    }
    state.paginationStrategy = sanitizeChoice(
      state.paginationStrategy,
      PAGINATION_STRATEGIES,
      DEFAULT_PAGINATION_STRATEGY,
    );
    state.questionTwoColumn = normalizeBoolean(state.questionTwoColumn, DEFAULT_QUESTION_TWO_COLUMN);
    state.reciteDictationViewMode = sanitizeChoice(
      state.reciteDictationViewMode,
      RECITE_DICTATION_VIEW_MODES,
      DEFAULT_RECITE_DICTATION_VIEW_MODE,
    );
    Object.assign(state, resolveFooterLogoOptions(state));
    state.marginNotePlacementMode = sanitizeChoice(
      state.marginNotePlacementMode,
      MARGIN_NOTE_PLACEMENT_MODES,
      DEFAULT_MARGIN_NOTE_PLACEMENT_MODE,
    );
    state.elementStyles = normalizeElementStyles(state.elementStyles);
    state.elementStylePresets = normalizeElementStylePresets(state.elementStylePresets);
    state.cardLayouts = normalizeCardLayouts(state.cardLayouts);
    state.cardOrder = normalizeCardOrder(state.cardOrder);
    state.cardOrderScope = sanitizeBlockToken(state.cardOrderScope, "");
    if (!state.cardOrder.length) {
      state.cardOrderScope = "";
    }
    state.marginNoteLayouts = normalizeMarginNoteLayouts(state.marginNoteLayouts);
    enforceMindmapCanvasLayout();
    enforceTypeScale(state);
    syncDynamicPrintPageStyle(state);
    const pageMetrics = getPageMetrics(state);

    document.body.dataset.theme = state.theme;
    document.body.dataset.layoutPreset = state.layoutPreset;
    canvas.dataset.mode = state.mode;
    canvas.dataset.renderMode = getModeRenderMode(state.mode);
    canvas.dataset.layoutPreset = state.layoutPreset;
    canvas.dataset.questionAnswerLayout = state.questionAnswerLayout;
    canvas.dataset.marginNotePlacementMode = state.marginNotePlacementMode;
    canvas.dataset.reciteDictationViewMode = state.reciteDictationViewMode;
    measureCanvas.dataset.mode = getRenderMode(state.mode);
    measureCanvas.dataset.sourceMode = getSourceModeAttributeValue(state.mode);
    measureCanvas.dataset.renderMode = getModeRenderMode(state.mode);
    measureCanvas.dataset.layoutPreset = state.layoutPreset;
    measureCanvas.dataset.questionAnswerLayout = state.questionAnswerLayout;
    measureCanvas.dataset.reciteDictationViewMode = state.reciteDictationViewMode;
    applyPageBackgroundStyleProperties(canvas, state);
    textarea.style.fontSize = `${Math.max(10, getEffectiveGlobalControlValue("fontSize", state.fontSize) - 1)}px`;
    textarea.style.lineHeight = String(Math.max(1.1, state.lineHeight));
    textarea.style.letterSpacing = `${state.letterSpacing}px`;
    textarea.style.fontFamily = resolveMixedFontFamilyStack(state.bodyFontFamily, state.bodyEnglishFontFamily);

    articleStyleControls.forEach((control) => {
      if (control.range) {
        control.range.value = String(state[control.key]);
      }

      if (control.value) {
        updateNumericDisplay(
          control.value,
          state[control.key],
          control.formatValue || formatPixelValue,
          control.range ? Number(control.range.step || 1) : 1,
          Boolean(control.range && control.range.disabled),
        );
      }
    });
    paragraphControls.forEach((control) => {
      if (control.range) {
        control.range.value = String(state[control.key]);
      }

      if (control.value) {
        updateNumericDisplay(
          control.value,
          state[control.key],
          control.formatValue,
          control.range ? Number(control.range.step || 1) : 1,
          Boolean(control.range && control.range.disabled),
        );
      }
    });
    headingLineHeightControls.forEach((control) => {
      if (control.range) {
        control.range.value = String(state[control.key]);
      }

      if (control.value) {
        updateNumericDisplay(
          control.value,
          state[control.key],
          control.formatValue,
          control.range ? Number(control.range.step || 0.05) : 0.05,
          Boolean(control.range && control.range.disabled),
        );
      }
    });
    headingSpaceControls.forEach((control) => {
      if (control.range) {
        control.range.value = String(state[control.key]);
      }

      if (control.value) {
        updateNumericDisplay(
          control.value,
          state[control.key],
          control.formatValue,
          control.range ? Number(control.range.step || 1) : 1,
          Boolean(control.range && control.range.disabled),
        );
      }
    });

    pageStyleControls.forEach((control) => {
      const isMindmapPageSizeControl = isMindmapSourceMode(state.mode) && ["pageWidth", "pageHeight"].includes(control.key);
      if (control.range) {
        control.range.value = String(state[control.key]);
        control.range.disabled = isMindmapPageSizeControl;
      }

      if (control.value) {
        updateNumericDisplay(
          control.value,
          state[control.key],
          control.formatValue,
          control.range ? Number(control.range.step || 1) : 1,
          Boolean(control.range && control.range.disabled),
        );
      }
    });

    if (lineHeightRange) {
      lineHeightRange.value = String(state.lineHeight);
    }

    if (lineHeightValue) {
      updateNumericDisplay(
        lineHeightValue,
        state.lineHeight,
        formatLineHeight,
        0.05,
        Boolean(lineHeightRange && lineHeightRange.disabled),
      );
    }

    if (letterSpacingRange) {
      letterSpacingRange.value = String(state.letterSpacing);
    }

    if (letterSpacingValue) {
      updateNumericDisplay(
        letterSpacingValue,
        state.letterSpacing,
        formatDecimalPixelValue,
        0.1,
        Boolean(letterSpacingRange && letterSpacingRange.disabled),
      );
    }

    for (const { globalSelect, bodySelect, headingSelect, bodyKey, headingKey } of fontFamilyControls) {
      const bodyFont = state[bodyKey];
      const headingFont = state[headingKey];
      if (globalSelect) globalSelect.value = bodyFont === headingFont ? bodyFont : "";
      if (bodySelect) bodySelect.value = bodyFont;
      if (headingSelect) headingSelect.value = headingFont;
    }

    if (pageHeaderToggle) {
      pageHeaderToggle.checked = Boolean(state.pageHeaderEnabled);
    }

    if (pageHeaderInput) {
      pageHeaderInput.value = state.pageHeaderText;
      pageHeaderInput.disabled = !state.pageHeaderEnabled;
    }

    if (footerLogoTextInput) {
      footerLogoTextInput.value = state.footerLogoText;
    }

    if (footerLogoSubtextInput) {
      footerLogoSubtextInput.value = state.footerLogoSubtext;
    }

    if (footerLogoImageName) {
      footerLogoImageName.textContent = getFooterLogoImageLabel(state.footerLogoImageName, state.footerLogoImageSrc);
      footerLogoImageName.title = state.footerLogoImageName || "";
    }

    if (clearFooterLogoImageBtn) {
      clearFooterLogoImageBtn.disabled = !state.footerLogoImageSrc;
    }

    if (watermarkToggle) {
      watermarkToggle.checked = Boolean(state.watermarkEnabled);
    }

    if (watermarkInput) {
      watermarkInput.value = state.watermarkText;
      watermarkInput.disabled = !state.watermarkEnabled;
    }

    if (paginationStrategySelect) {
      paginationStrategySelect.disabled = isMindmapSourceMode(state.mode);
      paginationStrategySelect.value = sanitizeChoice(
        state.paginationStrategy,
        PAGINATION_STRATEGIES,
        DEFAULT_PAGINATION_STRATEGY,
      );
    }

    if (previewNote) {
      previewNote.textContent = isMindmapSourceMode(state.mode)
        ? "思维导图模式使用 A3 横向宽度的无限画布，纵向随内容延展，不分页。"
        : state.mode === MARGIN_NOTES_MODE
        ? (
          isFloatingMarginNotePlacementMode(state.marginNotePlacementMode)
            ? "按实际纸张分页预览，边注当前为浮动覆盖，可拖动调整位置和大小，导出结果与当前预览一致。"
            : "按实际纸张分页预览，边注当前为边栏嵌入；切换到浮动覆盖后可拖动调整位置和大小。"
        )
        : "按实际纸张分页预览，表格线仍可拖动调整，导出结果与当前预览一致。";
    }

    if (forcePageBreakBtn) {
      forcePageBreakBtn.disabled = isMindmapSourceMode(state.mode);
      forcePageBreakBtn.title = isMindmapSourceMode(state.mode)
        ? "思维导图模式为无限画布，不使用分页符"
        : "在光标位置强制分页";
    }

    if (exportBackgroundName) {
      exportBackgroundName.textContent = getExportBackgroundLabel(state.exportBackgroundName, state.exportBackgroundSrc);
      exportBackgroundName.title = state.exportBackgroundName || "";
    }

    if (clearExportBackgroundBtn) {
      clearExportBackgroundBtn.disabled = !state.exportBackgroundSrc;
    }

    if (pdfIgnoreBackgroundToggle) {
      pdfIgnoreBackgroundToggle.checked = Boolean(state.pdfIgnoreBackground);
    }

    syncExportBackgroundPresets();

    const watermarkOpacityControl = pageStyleControls.find((control) => control.key === "watermarkOpacity");
    if (watermarkOpacityControl && watermarkOpacityControl.range) {
      watermarkOpacityControl.range.disabled = !state.watermarkEnabled;
      updateNumericDisplay(
        watermarkOpacityControl.value,
        state.watermarkOpacity,
        watermarkOpacityControl.formatValue,
        Number(watermarkOpacityControl.range.step || 1),
        Boolean(watermarkOpacityControl.range.disabled),
      );
    }

    applyArticleStyleProperties(measureCanvas, state, pageMetrics.contentWidthPx);
    measureCanvas.style.margin = "0";
    canvas.style.margin = "0";

    syncOptionButtons(themeButtons, "data-theme-option", state.theme);
    syncOptionButtons(modeButtons, "data-mode-option", state.mode);
    syncOptionButtons(paragraphAlignButtons, "data-paragraph-align", state.paragraphAlign);
    syncRangeControlVisuals();
    syncElementStylePanel();
    syncLayoutPresetButtons();
    syncQuestionAnswerLayoutControls();
    syncQuestionTwoColumnControl();
    syncReciteDictationViewControls();
    syncMarginNotePlacementControls();
    updateModeBenefitCard();
    syncModePromptUi();
    saveUiState();
    updateStatusText();

    if (rerender) {
      scheduleRender();
      return;
    }

    window.requestAnimationFrame(() => {
      syncMountedTableEditors(canvas);
      mountSvgMindmaps(canvas);
      mountCardDragHandles(canvas);
      mountMarginNoteLayoutHandles(canvas);
      syncCardLayoutSelection();
      fitCardTextToFixedHeight(canvas);
      refreshActiveTableCellSelection();
      syncWpsMindmapExportButtonState();
    });
  }

  function renderNow() {
    window.clearTimeout(renderTimer);
    if (previewHasPendingSync) {
      if (document.activeElement === textarea) {
        cancelPendingPreviewSync();
      } else {
        syncPreviewToTextarea();
      }
    }

    const markdown = textarea.value;
    const html = renderMarkdownToHtml(markdown, { sourceMode: state.mode });
    const title = extractMarkdownTitle(markdown);
    const pageMetrics = getPageMetrics(state);
    const marginNoteLayoutScope = buildMarginNoteLayoutScope(markdown, title, state.mode, state.layoutPreset);

    measureCanvas.innerHTML = html;
    measureCanvas.dataset.mode = state.mode;
    measureCanvas.dataset.renderMode = getModeRenderMode(state.mode);
    measureCanvas.dataset.layoutPreset = state.layoutPreset;
    measureCanvas.dataset.questionAnswerLayout = state.questionAnswerLayout;
    measureCanvas.dataset.marginNotePlacementMode = state.marginNotePlacementMode;
    measureCanvas.dataset.reciteDictationViewMode = state.reciteDictationViewMode;
    measureCanvas.dataset.marginNoteLayoutScope = marginNoteLayoutScope;
    applyArticleStyleProperties(measureCanvas, state, pageMetrics.contentWidthPx);
    enhanceRenderedArticle(measureCanvas, state.mode);
    assignCardLayoutKeys(measureCanvas, getRenderMode(state.mode));
    const currentCardOrderScope = buildCardOrderScope(measureCanvas, getRenderMode(state.mode));
    measureCanvas.dataset.cardOrderScope = currentCardOrderScope;
    if (state.cardOrderScope && state.cardOrderScope === currentCardOrderScope) {
      state.cardOrder = compactCardOrder(measureCanvas, state.cardOrder);
      applyCardOrder(measureCanvas, state.cardOrder);
    } else if (state.cardOrder.length) {
      state.cardOrder = [];
      state.cardOrderScope = "";
      activeCardLayoutKey = "";
      activeCardElement = null;
      saveUiState();
    }
    applyCardLayouts(measureCanvas, state.cardLayouts);
    fitCardTextToFixedHeight(measureCanvas);
    applyManagedTableLayoutsToTables(measureCanvas, state);

    canvas.dataset.mode = getRenderMode(state.mode);
    canvas.dataset.sourceMode = getSourceModeAttributeValue(state.mode);
    canvas.dataset.renderMode = getModeRenderMode(state.mode);
    canvas.dataset.layoutPreset = state.layoutPreset;
    canvas.dataset.questionAnswerLayout = state.questionAnswerLayout;
    canvas.dataset.marginNotePlacementMode = state.marginNotePlacementMode;
    canvas.dataset.reciteDictationViewMode = state.reciteDictationViewMode;
    canvas.dataset.marginNoteLayoutScope = marginNoteLayoutScope;
    canvas.dataset.cardOrderScope = currentCardOrderScope;
    if (isMindmapSourceMode(state.mode)) {
      canvas.dataset.canvasMode = "infinite";
    } else {
      delete canvas.dataset.canvasMode;
    }
    canvas.style.margin = "0";
    const selection = window.getSelection();
    const liveRange = selection?.rangeCount ? selection.getRangeAt(0) : null;
    const restoreNative = canvas.contains(document.activeElement);
    const caret = restoreNative && liveRange?.collapsed && isRangeInsideRoot(canvas, liveRange) ? liveRange : null;
    const rangeBeforeRender = previewSelectionRange || caret;
    const startBookmark = rangeBeforeRender
      ? getPreviewTextBoundaryBookmark(canvas, rangeBeforeRender.startContainer, rangeBeforeRender.startOffset)
      : getPreviewTextBoundaryBookmark(canvas, previewSelectionHost, 0);
    const endBookmark = previewSelectionRange
      ? getPreviewTextBoundaryBookmark(canvas, previewSelectionRange.endContainer, previewSelectionRange.endOffset)
      : null;
    const paginated = buildPaginatedPreview(measureCanvas, getDocumentOptions(title), title);
    canvas.replaceChildren(...Array.from(paginated.element.childNodes));
    markPreviewEditableNodes(canvas);
    applyCardLayouts(canvas, state.cardLayouts);
    applyMathLayout(canvas);
    applyMarginNoteLayouts(canvas, state.marginNoteLayouts);
    mountCardDragHandles(canvas);
    mountMarginNoteLayoutHandles(canvas);
    syncCardLayoutSelection();
    fitCardTextToFixedHeight(canvas);
    mountManagedTableEditors(canvas, state, saveUiState, scheduleRender);
    mountSvgMindmaps(canvas);
    refreshActiveTableCellSelection();
    syncWpsMindmapExportButtonState();
    schedulePreviewCanvasFit();

    const start = resolvePreviewTextBoundaryBookmark(canvas, startBookmark, true);
    const end = endBookmark ? resolvePreviewTextBoundaryBookmark(canvas, endBookmark) : start;
    setPreviewSelection(null);
    if (start && end) {
      const range = document.createRange();
      range.setStart(start.node, start.offset);
      range.setEnd(end.node, end.offset);
      setPreviewSelection(range);
      if (restoreNative) {
        previewSelectionHost?.focus({ preventScroll: true });
        restoreSelectionRange(range);
      }
    }

    state.latestCharacterCount = markdown.trim().length;
    state.latestBlockCount = countTrackedBlocks(measureCanvas);
    state.latestPageCount = paginated.pageCount;
    previewHasPendingSync = false;

    persistCurrentMarkdown(markdown);
    updateStatusText();
    schedulePreviewWorkbenchRefresh();
    window.requestAnimationFrame(() => {
      applyMathLayout(canvas);
      syncMountedTableEditors(canvas);
      mountSvgMindmaps(canvas);
      mountCardDragHandles(canvas);
      mountMarginNoteLayoutHandles(canvas);
      syncCardLayoutSelection();
      fitCardTextToFixedHeight(canvas);
      refreshActiveTableCellSelection();
      syncWpsMindmapExportButtonState();
      schedulePreviewCanvasFit();
      schedulePreviewWorkbenchRefresh();
    });
  }

  function scheduleRender() {
    window.clearTimeout(renderTimer);
    renderTimer = window.setTimeout(renderNow, 80);
  }

  // Local faces can resolve after the first measurement; paginate again with their final metrics.
  document.fonts?.addEventListener("loadingdone", (event) => {
    if (event.fontfaces.some((face) => face.family.startsWith(ENGLISH_FONT_ALIAS_PREFIX))) scheduleRender();
  });

  requestMathRendererRefresh = () => {
    scheduleRender();
  };

  textarea.addEventListener("input", () => {
    cancelPendingPreviewSync();
    persistCurrentMarkdown(textarea.value);
    scheduleRender();
  });
  textarea.addEventListener("focus", () => {
    if (previewHasPendingSync) syncPreviewToTextarea();
    setPreviewSelection(null);
  });
  canvas.addEventListener("pointerdown", handlePreviewPointerDown);
  canvas.addEventListener("click", handlePreviewClick);
  canvas.addEventListener("keydown", handlePreviewKeydown);
  canvas.addEventListener("paste", handlePreviewPaste);
  canvas.addEventListener("input", handlePreviewInput);
  previewWorkbenchContent?.addEventListener("click", (event) => {
    const trigger = event.target instanceof Element
      ? event.target.closest("[data-target-block-id]")
      : null;

    if (!trigger) {
      return;
    }

    const blockId = String(trigger.getAttribute("data-target-block-id") || "");

    if (!blockId || !focusPreviewWorkbenchTarget(blockId)) {
      flashStatus("当前定位项暂时无法跳转，请重新渲染预览后再试");
      return;
    }

    const target = findPreviewWorkbenchTarget(blockId);
    const page = target?.dataset.pageNumber;
    flashStatus(page ? `已定位到第 ${page} 页` : `已定位到：${getPreviewLocatorLabel(target)}`);
  });
  previewWorkbenchRunCheck?.addEventListener("click", () => {
    runPreviewWorkbenchCheck();
  });
  window.addEventListener("pointermove", updateMarginNoteLayoutInteraction);
  window.addEventListener("pointerup", finishMarginNoteLayoutInteraction);
  window.addEventListener("pointercancel", finishMarginNoteLayoutInteraction);
  window.addEventListener("pointermove", updateCardLayoutDrag);
  window.addEventListener("pointerup", finishCardLayoutDrag);
  window.addEventListener("pointercancel", finishCardLayoutDrag);
  window.addEventListener("resize", () => {
    schedulePreviewWorkbenchRefresh();
    schedulePreviewCanvasFit();
  });
  document.addEventListener("selectionchange", handlePreviewSelectionChange);
  bindMindmapSvgResizeUpdates();

  document.addEventListener("pointerdown", (event) => {
    pointerInPreviewTools = isPreviewFormattingControl(event.target);
    if (!pointerInPreviewTools && !canvas.contains(event.target) && !event.target.closest?.(".preview-stage")) {
      setPreviewSelection(null);
    }
    updatePreviewSelectionHighlight();
  }, true);
  document.addEventListener("focusin", (event) => {
    if (canvas.contains(event.target)) {
      pointerInPreviewTools = false;
    } else if (!isPreviewFormattingControl(event.target)) {
      setPreviewSelection(null);
    }
    updatePreviewSelectionHighlight();
  });

  previewEditorTools?.addEventListener("mousedown", (event) => {
    if (event.target.closest?.("button") && previewSelectionHost) event.preventDefault();
  });

  previewToolsToggle?.addEventListener("click", () => {
    previewToolsOverride = previewEditorTools?.hidden ?? true;
    syncPreviewToolsVisibility();
    schedulePreviewCanvasFit();
  });

  inspectorToggle?.addEventListener("click", () => {
    const opening = narrowWorkspace.matches || elementStylePanel?.hidden;
    setPreviewDrawer(opening ? "inspector" : "");
    if (narrowWorkspace.matches) {
      setWorkspaceView("inspector");
      elementStylePanel.querySelector(".settings-section-trigger")?.focus();
    }
  });

  articleStyleControls.forEach((control) => {
    control.range?.addEventListener("input", (event) => {
      state[control.key] = clampNumber(event.target.value, control.min, control.max, control.defaultValue);
      state.elementStyles = syncElementStylesFromGlobalControl(state.elementStyles, control.key, state[control.key]);
      applyUiState({ rerender: true });
    });
  });

  paragraphControls.forEach((control) => {
    control.range?.addEventListener("input", (event) => {
      state[control.key] = clampNumber(event.target.value, control.min, control.max, control.defaultValue);
      state.elementStyles = syncElementStylesFromGlobalControl(state.elementStyles, control.key, state[control.key]);
      applyUiState({ rerender: true });
    });
  });

  headingLineHeightControls.forEach((control) => {
    control.range?.addEventListener("input", (event) => {
      state[control.key] = clampNumber(event.target.value, control.min, control.max, control.defaultValue);
      state.elementStyles = syncElementStylesFromGlobalControl(state.elementStyles, control.key, state[control.key]);
      applyUiState({ rerender: true });
    });
  });

  headingSpaceControls.forEach((control) => {
    control.range?.addEventListener("input", (event) => {
      state[control.key] = clampNumber(event.target.value, control.min, control.max, control.defaultValue);
      state.elementStyles = syncElementStylesFromGlobalControl(state.elementStyles, control.key, state[control.key]);
      applyUiState({ rerender: true });
    });
  });

  pageStyleControls.forEach((control) => {
    control.range?.addEventListener("input", (event) => {
      if (isMindmapSourceMode(state.mode) && ["pageWidth", "pageHeight"].includes(control.key)) {
        enforceMindmapCanvasLayout();
        applyUiState({ rerender: true });
        flashStatus("思维导图模式固定为 A3 横向宽度");
        return;
      }

      state[control.key] = clampNumber(event.target.value, control.min, control.max, control.defaultValue);
      if (isExamSourceMode()) {
        state.examPageLayout = readCurrentPageLayout(state);
      } else if (isMindmapSourceMode(state.mode)) {
        enforceMindmapCanvasLayout();
      } else {
        state.standardPageLayout = buildStandardPageLayout(state);
      }
      applyUiState({ rerender: true });
    });
  });

  lineHeightRange?.addEventListener("input", (event) => {
    state.lineHeight = clampNumber(event.target.value, 1.1, 2.4, DEFAULT_LINE_HEIGHT);
    state.elementStyles = syncElementStylesFromGlobalControl(state.elementStyles, "lineHeight", state.lineHeight);
    applyUiState({ rerender: true });
  });

  letterSpacingRange?.addEventListener("input", (event) => {
    state.letterSpacing = clampNumber(event.target.value, -0.5, 2, DEFAULT_LETTER_SPACING);
    applyUiState({ rerender: true });
  });

  for (const { globalSelect, bodySelect, headingSelect, bodyKey, headingKey, options, bodyDefault, headingDefault } of fontFamilyControls) {
    globalSelect?.addEventListener("change", () => {
      const font = sanitizeChoice(globalSelect.value, options, "");
      if (!font) return;
      state[bodyKey] = font;
      state[headingKey] = font;
      applyUiState({ rerender: true });
    });
    bodySelect?.addEventListener("change", () => {
      state[bodyKey] = sanitizeChoice(bodySelect.value, options, bodyDefault);
      applyUiState({ rerender: true });
    });
    headingSelect?.addEventListener("change", () => {
      state[headingKey] = sanitizeChoice(headingSelect.value, options, headingDefault);
      applyUiState({ rerender: true });
    });
  }

  customFontImportBtn?.addEventListener("click", () => {
    if (!customFontInput || customFontInput.disabled) {
      return;
    }

    if (typeof customFontInput.showPicker === "function") {
      customFontInput.showPicker();
      return;
    }

    customFontInput.click();
  });

  customFontInput?.addEventListener("change", async (event) => {
    const target = event.target;
    const files = target.files;

    if (!files || !files.length) {
      return;
    }

    customFontInput.disabled = true;
    if (customFontImportBtn) {
      customFontImportBtn.disabled = true;
    }
    updateCustomFontStatus("正在导入字体...");

    try {
      const imported = await importCustomFontFiles(files);

      if (!imported.length) {
        updateCustomFontStatus();
        flashStatus("请选择 .ttf / .otf / .woff / .woff2 字体文件");
        return;
      }

      syncFontSelectOptions();
      flashStatus(`已导入 ${imported.length} 个字体，请在下拉菜单中选择应用`);
    } catch (error) {
      console.error(error);
      updateCustomFontStatus();
      flashStatus("字体导入失败，请换一个字体文件试试");
    } finally {
      customFontInput.disabled = false;
      if (customFontImportBtn) {
        customFontImportBtn.disabled = false;
      }
      target.value = "";
    }
  });

  paragraphAlignButtons.forEach((button) => {
    button.addEventListener("mousedown", (event) => {
      event.preventDefault();
    });

    button.addEventListener("click", () => {
      state.paragraphAlign = sanitizeChoice(button.getAttribute("data-paragraph-align"), PARAGRAPH_ALIGN_OPTIONS, DEFAULT_PARAGRAPH_ALIGN);
      applyUiState({ rerender: true });
    });
  });

  previewFontFamilySelect?.addEventListener("change", (event) => {
    const font = sanitizeChoice(event.target.value, FONT_FAMILY_OPTIONS, "");

    if (!font || !applySelectedTextStyle({ font }, "已更新文字字体")) {
      flashStatus("请先在预览中选中文字，或把光标放在目标段落里");
    }

    event.target.value = "";
  });

  previewFontSizeSelect?.addEventListener("change", (event) => {
    const size = clampNumber(event.target.value, 10, 64, "");

    if (size === "" || !applySelectedTextStyle({ size }, "已更新文字字号")) {
      flashStatus("请先在预览中选中文字，或把光标放在目标段落里");
    }

    event.target.value = "";
  });

  previewTextColorInput?.addEventListener("input", (event) => {
    const color = normalizeHexColor(event.target.value, "");

    if (!color || !applySelectedTextStyle({ color }, "已更新文字颜色")) {
      flashStatus("请先在预览中选中文字，或把光标放在目标段落里");
    }
  });

  textColorButtons.forEach((button) => {
    button.addEventListener("click", () => {
      const color = normalizeHexColor(button.getAttribute("data-text-color"), "");

      if (!color || !applySelectedTextStyle({ color }, "已更新文字颜色")) {
        flashStatus("请先在预览中选中文字，或把光标放在目标段落里");
        return;
      }

      if (previewTextColorInput) {
        previewTextColorInput.value = color;
      }
    });
  });

  selectionAlignButtons.forEach((button) => {
    button.addEventListener("click", () => {
      const align = sanitizeChoice(button.getAttribute("data-selection-align"), PARAGRAPH_ALIGN_OPTIONS, "");

      if (!align || !applySelectedParagraphStyle({ align }, "已更新段落对齐")) {
        flashStatus("请先在预览中选中目标段落，或把光标放在段落里");
      }
    });
  });

  paragraphStepButtons.forEach((button) => {
    button.addEventListener("click", () => {
      if (!stepSelectedParagraphStyle(String(button.getAttribute("data-paragraph-step") || ""))) {
        flashStatus("请先在预览中选中目标段落，或把光标放在段落里");
      }
    });
  });

  clearTextStyleBtn?.addEventListener("click", () => {
    const message = previewSelectionRange ? "已清除局部文字样式" : "已清除段落文字样式";
    if (!applySelectedTextStyle({ color: "", font: "", size: "" }, message)) {
      flashStatus("请先在预览中选中文字，或把光标放在目标段落里");
    }
  });

  clearParagraphStyleBtn?.addEventListener("click", () => {
    if (!applySelectedParagraphStyle({ align: "", indent: "", spacing: "" }, "已清除段落格式")) {
      flashStatus("请先在预览中选中目标段落，或把光标放在段落里");
    }
  });

  pageHeaderToggle?.addEventListener("change", (event) => {
    state.pageHeaderEnabled = Boolean(event.target.checked);
    applyUiState({ rerender: true });
  });

  questionTwoColumnToggle?.addEventListener("change", (event) => {
    state.questionTwoColumn = Boolean(event.target.checked);
    applyUiState({ rerender: true });
    flashStatus(state.questionTwoColumn ? "题目模式已切换为双栏" : "题目模式已切换为单栏");
  });

  pageHeaderInput?.addEventListener("input", (event) => {
    state.pageHeaderText = String(event.target.value || "");
    applyUiState({ rerender: true });
  });

  footerLogoTextInput?.addEventListener("input", (event) => {
    state.footerLogoText = String(event.target.value || "");
    applyUiState({ rerender: true });
  });

  footerLogoSubtextInput?.addEventListener("input", (event) => {
    state.footerLogoSubtext = String(event.target.value || "");
    applyUiState({ rerender: true });
  });

  watermarkToggle?.addEventListener("change", (event) => {
    state.watermarkEnabled = Boolean(event.target.checked);
    applyUiState({ rerender: true });
  });

  watermarkInput?.addEventListener("input", (event) => {
    state.watermarkText = String(event.target.value || "");
    applyUiState({ rerender: true });
  });

  paginationStrategySelect?.addEventListener("change", (event) => {
    state.paginationStrategy = sanitizeChoice(
      event.target.value,
      PAGINATION_STRATEGIES,
      DEFAULT_PAGINATION_STRATEGY,
    );
    applyUiState({ rerender: true });
  });

  footerLogoImageInput?.addEventListener("change", async (event) => {
    const target = event.target;
    const file = target.files && target.files[0];

    if (!file) {
      return;
    }

    if (file.type && !file.type.startsWith("image/")) {
      flashStatus("请选择图片文件作为底部 Logo");
      target.value = "";
      return;
    }

    try {
      state.footerLogoImageSrc = normalizeBackgroundSource(
        await readImageFileAsExportDataUrl(file),
        DEFAULT_FOOTER_LOGO_IMAGE_SRC,
      );
      state.footerLogoImageName = normalizeBackgroundName(file.name, DEFAULT_FOOTER_LOGO_IMAGE_NAME);
      applyUiState({ rerender: true });
      flashStatus("底部 Logo 已更新");
    } catch (error) {
      console.error(error);
      flashStatus("底部 Logo 读取失败，请重试");
    } finally {
      target.value = "";
    }
  });

  exportBackgroundInput?.addEventListener("change", async (event) => {
    const target = event.target;
    const file = target.files && target.files[0];

    if (!file) {
      return;
    }

    if (file.type && !file.type.startsWith("image/")) {
      flashStatus("请选择图片文件作为导出背景");
      target.value = "";
      return;
    }

    try {
      state.exportBackgroundSrc = normalizeBackgroundSource(await readImageFileAsExportDataUrl(file), DEFAULT_EXPORT_BACKGROUND_SRC);
      state.exportBackgroundName = normalizeBackgroundName(file.name, DEFAULT_EXPORT_BACKGROUND_NAME);
      applyUiState({ rerender: true });
      flashStatus("背景图已更新，预览和导出会同步使用");
    } catch (error) {
      console.error(error);
      flashStatus("背景图读取失败，请重试");
    } finally {
      target.value = "";
    }
  });

  clearExportBackgroundBtn?.addEventListener("click", () => {
    state.exportBackgroundSrc = DEFAULT_EXPORT_BACKGROUND_SRC;
    state.exportBackgroundName = DEFAULT_EXPORT_BACKGROUND_NAME;
    applyUiState({ rerender: true });
    flashStatus("已清除导出背景");
  });

  clearFooterLogoImageBtn?.addEventListener("click", () => {
    state.footerLogoImageSrc = DEFAULT_FOOTER_LOGO_IMAGE_SRC;
    state.footerLogoImageName = DEFAULT_FOOTER_LOGO_IMAGE_NAME;
    applyUiState({ rerender: true });
    flashStatus("已清除底部 Logo 图片");
  });

  pdfIgnoreBackgroundToggle?.addEventListener("change", (event) => {
    state.pdfIgnoreBackground = Boolean(event.target.checked);
    applyUiState();
    flashStatus(state.pdfIgnoreBackground ? "PDF 导出将忽略背景" : "PDF 导出将保留背景");
  });

  ribbonTabs.forEach((button, index) => {
    button.addEventListener("click", () => {
      applyRibbonTab(button.getAttribute("data-ribbon-tab"));
    });

    button.addEventListener("keydown", (event) => {
      if (!ribbonTabs.length) {
        return;
      }

      let nextIndex = null;

      if (event.key === "ArrowRight") {
        nextIndex = (index + 1) % ribbonTabs.length;
      } else if (event.key === "ArrowLeft") {
        nextIndex = (index - 1 + ribbonTabs.length) % ribbonTabs.length;
      } else if (event.key === "Home") {
        nextIndex = 0;
      } else if (event.key === "End") {
        nextIndex = ribbonTabs.length - 1;
      }

      if (nextIndex == null) {
        return;
      }

      event.preventDefault();
      const nextButton = ribbonTabs[nextIndex];
      applyRibbonTab(nextButton.getAttribute("data-ribbon-tab"));
      nextButton.focus();
    });
  });

  themeButtons.forEach((button) => {
    button.addEventListener("click", () => {
      state.theme = sanitizeChoice(button.getAttribute("data-theme-option"), THEME_LABELS, DEFAULT_THEME);
      applyUiState({ rerender: true });
    });
  });

  brushButtons.forEach((button) => {
    button.addEventListener("click", () => {
      const brushStyle = sanitizeChoice(button.getAttribute("data-brush-style"), BRUSH_LABELS, "glow");

      if (!applyBrushToTextarea(textarea, brushStyle)) {
        flashStatus("先在 Markdown 输入框中选中文字，再点击笔刷");
        return;
      }

      renderNow();
      flashStatus(`已添加 ${BRUSH_LABELS[brushStyle]}`);
    });
  });

  recoverDraftBtn?.addEventListener("click", () => {
    if (!previousDraft) return;
    const { markdown, snapshot } = previousDraft;
    if (replaceCurrentDraft(markdown, "恢复上一份草稿", () => applyDraftLayout(snapshot), { confirmEmpty: true })) {
      flashStatus("已恢复上一份草稿和排版设置");
    }
  });

  loadSampleBtn?.addEventListener("click", () => {
    if (replaceCurrentDraft(SAMPLE_MARKDOWN, "载入示例", () => switchMode(DEFAULT_MODE, { updateUi: false }))) {
      flashStatus("已载入示例");
    }
  });

  layoutDataPresetBtn?.addEventListener("click", () => {
    openElementStylePresetDialog();
  });

  document.getElementById("importMarkdownBtn")?.addEventListener("click", () => fileInput?.click());
  pdfImportLabel?.addEventListener("click", () => pdfInput?.click());

  fileInput?.addEventListener("change", (event) => {
    const target = event.target;
    const file = target.files && target.files[0];

    if (!file) {
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (replaceCurrentDraft(String(reader.result || "").replace(/^\uFEFF/, ""), "导入 Markdown")) {
        flashStatus("Markdown 已导入");
      } else {
        flashStatus("已取消导入，当前草稿未替换");
      }
    };
    reader.onerror = () => flashStatus("无法读取 Markdown 文件，请重试");
    reader.readAsText(file, "utf-8");
    target.value = "";
  });

  aiGenerateBtn?.addEventListener("click", async () => {
    const subject = String(aiSubjectInput?.value || "").trim();
    const topic = String(aiTopicInput?.value || "").trim();
    if (previewHasPendingSync) syncPreviewToTextarea();
    const sourceText = String(aiSourceInput?.value || "").trim() || textarea.value.trim();

    if (!sourceText) {
      setAiNoteStatus("先粘贴原始资料，或在下方源文档区放入内容。");
      aiSourceInput?.focus();
      return;
    }

    aiGenerateBtn.disabled = true;
    setAiNoteStatus("正在生成...");
    showPersistentStatus("正在调用大模型生成学习笔记...");

    try {
      const markdown = await requestStudyNotesGeneration({
        sourceText,
        subject,
        topic,
        modeId: state.mode,
      });

      if (!replaceCurrentDraft(markdown, "使用生成的学习笔记")) {
        setAiNoteStatus("已取消替换，当前草稿未改动。");
        flashStatus("已取消替换，当前草稿未改动");
        return;
      }
      setAiNoteStatus("已返回到 Markdown 源文档区。");
      flashStatus("学习笔记已生成");
    } catch (error) {
      console.error(error);
      const message = error && error.message ? error.message : "生成失败，请稍后重试。";
      setAiNoteStatus(message);
      flashStatus(message);
    } finally {
      aiGenerateBtn.disabled = false;
    }
  });

  pdfInput?.addEventListener("change", async (event) => {
    const target = event.target;
    const file = target.files && target.files[0];

    if (!file) {
      return;
    }

    pdfInput.disabled = true;
    if (pdfImportLabel) pdfImportLabel.disabled = true;
    pdfImportLabel?.classList.add("is-busy");
    showPersistentStatus("正在识别 PDF...");

    try {
      const result = await extractPdfFileToMarkdown(file, ({ pageNumber, pageLimit, totalPages }) => {
        const totalLabel = totalPages > pageLimit ? `${pageLimit}/${totalPages}` : String(totalPages);
        showPersistentStatus(`正在识别 PDF：第 ${pageNumber} / ${totalLabel} 页`);
      });

      if (!replaceCurrentDraft(result.markdown, "导入 PDF", () => {
        switchMode(chooseModeForImportedPdf(result.markdown, result.stats), { updateUi: false });
      })) {
        flashStatus("已取消导入，当前草稿未替换");
        return;
      }

      const pageLabel = result.pageCount === result.totalPages
        ? `${result.totalPages} 页`
        : `${result.pageCount} / ${result.totalPages} 页`;
      flashStatus(`PDF 已转为 Markdown：${pageLabel}`);
    } catch (error) {
      console.error(error);
      flashStatus(error && error.message ? error.message : "PDF 识别失败，请换一个文件试试");
    } finally {
      pdfInput.disabled = false;
      if (pdfImportLabel) pdfImportLabel.disabled = false;
      pdfImportLabel?.classList.remove("is-busy");
      target.value = "";
    }
  });

  function setToolbarExportMenuOpen(isOpen) {
    if (!toolbarExportToggle || !toolbarExportMenu) {
      return;
    }

    toolbarExportMenu.hidden = !isOpen;
    toolbarExportToggle.setAttribute("aria-expanded", String(isOpen));
  }

  function closeToolbarExportMenu() {
    setToolbarExportMenuOpen(false);
  }

  toolbarExportToggle?.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    setToolbarExportMenuOpen(Boolean(toolbarExportMenu?.hidden));
  });

  toolbarExportMenu?.addEventListener("click", (event) => {
    event.stopPropagation();

    if (event.target && event.target.closest("button")) {
      closeToolbarExportMenu();
      toolbarExportToggle?.focus();
    }
  });

  document.addEventListener("click", (event) => {
    if (
      toolbarExportMenu?.hidden
      || toolbarExportMenu?.contains(event.target)
      || toolbarExportToggle?.contains(event.target)
    ) {
      return;
    }

    closeToolbarExportMenu();
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && toolbarExportMenu && !toolbarExportMenu.hidden) {
      closeToolbarExportMenu();
      toolbarExportToggle?.focus();
    }
  });

  downloadHtmlBtn?.addEventListener("click", () => {
    renderNow();
  }, { capture: true });

  downloadHtmlBtn?.addEventListener("click", async () => {
    try {
      const title = extractTitle(textarea.value);
      const html = await buildExportDocumentHtml(measureCanvas, getDocumentOptions(title));
      downloadFile(`${sanitizeFileName(title)}.html`, html, "text/html;charset=utf-8");
      flashStatus("HTML 已导出");
    } catch (error) {
      console.error(error);
      flashStatus("HTML 导出失败，请重试");
    }
  });

  downloadWordBtn?.addEventListener("click", () => {
    renderNow();
  }, { capture: true });

  downloadWordBtn?.addEventListener("click", async () => {
    if (exportBusy) {
      return;
    }

    const markdown = textarea.value;
    if (!markdown.trim()) {
      flashStatus("请输入内容后再导出 Word");
      return;
    }
    const modelTools = globalThis.LayoutForXhsDocumentModel;
    if (!modelTools?.getUnsupportedWordMath) {
      flashStatus("Word 导出组件未加载，请刷新后重试");
      return;
    }
    const model = modelTools.createDocumentModel(markdown);
    const unsupportedMath = modelTools.getUnsupportedWordMath(model);
    if (unsupportedMath.length && !window.confirm(
      `有 ${unsupportedMath.length} 处公式无法转换为 Word 公式（例如：${unsupportedMath[0].slice(0, 60)}）。将保留 LaTeX 原文；如需保留预览外观，可改为导出 PDF。\n\n仍要导出 Word 吗？`,
    )) {
      flashStatus("已取消 Word 导出");
      return;
    }

    exportBusy = true;
    downloadWordBtn.disabled = true;
    const { title } = model;

    try {
      setExportProgress(12, "正在整理 Markdown 文档...");
      const result = await requestNativeDocxExport(
        markdown,
        `${sanitizeFileName(title)}.docx`,
        {
          title,
          timeoutMs: PDF_EXPORT_REQUEST_TIMEOUT_MS,
        },
      );
      setExportProgress(90, "DOCX 已生成，正在下载...");
      downloadBlob(result.fileName || `${sanitizeFileName(title)}.docx`, result.blob);
      setExportProgress(100, "Word 已导出");
      flashStatus(unsupportedMath.length ? `Word 已导出，${unsupportedMath.length} 处公式保留为 LaTeX 原文` : "Word 已导出");
    } catch (error) {
      console.error(error);
      try {
        const wordHtml = await buildWordDocumentHtml(measureCanvas, getDocumentOptions(title));
        downloadFile(`${sanitizeFileName(title)}.doc`, wordHtml, "application/msword;charset=utf-8");
        flashStatus("DOCX 导出失败，已下载兼容 .doc 文件（非原生 DOCX）");
      } catch (fallbackError) {
        console.error(fallbackError);
        flashStatus(`Word 导出失败：${error && error.message ? error.message : "请重试"}`);
      }
    } finally {
      exportBusy = false;
      downloadWordBtn.disabled = false;
      exportProgressTimer = window.setTimeout(clearExportProgress, 1000);
    }
  });

  downloadWpsMindmapBtn?.addEventListener("click", () => {
    renderNow();
  }, { capture: true });

  downloadWpsMindmapBtn?.addEventListener("click", () => {
    try {
      if (exportBusy) {
        return;
      }

      const title = extractTitle(textarea.value);
      const markdown = buildWpsMindmapMarkdownFromPreview(canvas, title);

      if (!markdown.trim()) {
        flashStatus("当前内容里没有可导出的思维导图");
        return;
      }

      downloadFile(
        `${sanitizeFileName(title || "mindmap")}-wps-mindmap.md`,
        markdown,
        "text/markdown;charset=utf-8",
      );
      flashStatus("WPS 脑图 Markdown 已导出");
    } catch (error) {
      console.error(error);
      flashStatus("WPS 脑图 Markdown 导出失败，请重试");
    }
  });

  brushButtons.forEach((button) => {
    button.addEventListener("mousedown", (event) => {
      event.preventDefault();
    }, { capture: true });

    button.addEventListener("click", (event) => {
      const brushStyle = sanitizeChoice(button.getAttribute("data-brush-style"), BRUSH_LABELS, "glow");
      const host = previewSelectionHost;

      if (!applyBrushToPreviewSelection(canvas, brushStyle, previewSelectionRange)) {
        return;
      }

      event.preventDefault();
      event.stopImmediatePropagation();
      setPreviewSelection(window.getSelection().getRangeAt(0));
      commitPreviewFormatting(`已添加 ${BRUSH_LABELS[brushStyle]}`, [host], true);
    }, { capture: true });
  });

  inlineStyleButtons.forEach((button) => {
    button.addEventListener("mousedown", (event) => {
      event.preventDefault();
    }, { capture: true });

    button.addEventListener("click", (event) => {
      const styleKey = sanitizeChoice(button.getAttribute("data-inline-style"), INLINE_STYLE_OPTIONS, "bold");
      const host = previewSelectionHost;

      if (!applyInlineStyleToPreviewSelection(canvas, styleKey, previewSelectionRange)) {
        return;
      }

      event.preventDefault();
      event.stopImmediatePropagation();
      setPreviewSelection(window.getSelection().getRangeAt(0));
      commitPreviewFormatting(`已应用${INLINE_STYLE_OPTIONS[styleKey].label}`, [host], true);
    }, { capture: true });

    button.addEventListener("click", () => {
      const styleKey = sanitizeChoice(button.getAttribute("data-inline-style"), INLINE_STYLE_OPTIONS, "bold");

      if (!applyInlineStyleToTextarea(textarea, styleKey)) {
        flashStatus("请先在 Markdown 或预览里选中文本");
        return;
      }

      renderNow();
      flashStatus(`已应用${INLINE_STYLE_OPTIONS[styleKey].label}`);
    });
  });

  formulaEditorBtn?.addEventListener("mousedown", (event) => {
    event.preventDefault();
  }, { capture: true });

  formulaEditorBtn?.addEventListener("click", () => {
    const canvasStyles = window.getComputedStyle(canvas);
    openFormulaEditor({
      textarea,
      fontFamily: canvasStyles.getPropertyValue("--user-body-font-family") || canvasStyles.fontFamily,
      renderNow,
      flashStatus,
    });
  });

  forcePageBreakBtn?.addEventListener("mousedown", (event) => {
    event.preventDefault();
  }, { capture: true });

  forcePageBreakBtn?.addEventListener("click", (event) => {
    event.preventDefault();

    if (isMindmapSourceMode(state.mode)) {
      flashStatus("思维导图模式是不分页画布，不需要插入分页符");
      return;
    }

    if (previewHasPendingSync) {
      syncPreviewToTextarea();
    }

    const inserted = document.activeElement === textarea
      ? insertManualPageBreakAtTextarea(textarea)
      : insertManualPageBreakAtPreviewCursor() || insertManualPageBreakAtTextarea(textarea);

    if (!inserted) {
      return;
    }

    renderNow();
    flashStatus("已插入强制分页");
  });

  mergeCellsBtn?.addEventListener("mousedown", (event) => {
    event.preventDefault();
  }, { capture: true });

  mergeCellsBtn?.addEventListener("click", (event) => {
    event.preventDefault();
    handleMergeSelectedCells();
  });

  splitCellBtn?.addEventListener("mousedown", (event) => {
    event.preventDefault();
  }, { capture: true });

  splitCellBtn?.addEventListener("click", (event) => {
    event.preventDefault();
    handleSplitSelectedCell();
  });

  downloadPngBtn?.addEventListener("click", async () => {
    const button = downloadPngBtn;
    renderNow();
    if (exportBusy) {
      return;
    }

    exportBusy = true;
    button.disabled = true;

    try {
      const title = extractTitle(textarea.value);
      const fileBaseName = sanitizeFileName(title);
      await runPngZipExportFlow({
        title,
        fileName: `${fileBaseName}.zip`,
        statusLabel: "PNG ZIP",
      });
    } catch (error) {
      console.error(error);
      clearExportProgress();
      flashStatus(error && error.message ? error.message : "PNG ZIP 导出失败，请重试");
    } finally {
      exportBusy = false;
      button.disabled = false;
      exportProgressTimer = window.setTimeout(clearExportProgress, 1000);
    }
  });

  printBtn?.addEventListener("click", async () => {
    const button = printBtn;
    renderNow();
    if (exportBusy) {
      return;
    }

    try {
      const title = extractTitle(textarea.value);
      const fileName = promptForPdfFileName(title);

      if (fileName === PDF_EXPORT_CANCELLED) {
        return;
      }

      exportBusy = true;
      button.disabled = true;
      setExportProgress(4, "正在启动 PDF 导出...");
      await runPdfExportFlow({
        sourceCanvas: measureCanvas,
        previewCanvas: canvas,
        title,
        fileName,
        buildOptions: getPdfDocumentOptions(title),
      });
    } catch (error) {
      if (error === PDF_EXPORT_CANCELLED) {
        return;
      }
      console.error(error);
      clearExportProgress();
      flashStatus(error && error.message ? error.message : "PDF 导出失败，请检查服务端");
    } finally {
      exportBusy = false;
      button.disabled = false;
    }
  });

  const browserPrintBtn = document.getElementById("browserPrintBtn");
  if (browserPrintBtn) {
    browserPrintBtn.addEventListener("click", () => {
      renderNow();
    }, { capture: true });
    browserPrintBtn.addEventListener("click", async () => {
      if (exportBusy) {
        return;
      }

      let previewWindow = null;

      try {
        const title = extractTitle(textarea.value);
        const fileName = promptForPdfFileName(title);

        if (fileName === PDF_EXPORT_CANCELLED) {
          return;
        }

        previewWindow = window.open("", "_blank");

        exportBusy = true;
        browserPrintBtn.disabled = true;

        await runBrowserPrintFlow(previewWindow, title, fileName, getPdfDocumentOptions(title));
      } catch (error) {
        if (error === PDF_EXPORT_CANCELLED) {
          return;
        }
        console.error(error);
        clearExportProgress();
        if (previewWindow && !previewWindow.closed) {
          previewWindow.close();
        }
        flashStatus(error && error.message ? error.message : "浏览器打印打开失败，请重试");
      } finally {
        exportBusy = false;
        browserPrintBtn.disabled = false;
        exportProgressTimer = window.setTimeout(clearExportProgress, 1000);
      }
    });
  }

  const workspaceShell = document.querySelector(".app-shell");
  const workspaceTabs = [...document.querySelectorAll(".workspace-tab")];
  function setWorkspaceView(view) {
    if (previewHasPendingSync) syncPreviewToTextarea();
    workspaceShell.dataset.workspaceView = view;
    workspaceTabs.forEach((tab) => {
      const selected = tab.dataset.workspaceView === view;
      tab.classList.toggle("is-active", selected);
      tab.setAttribute("aria-pressed", String(selected));
    });
    schedulePreviewCanvasFit();
  }
  workspaceTabs.forEach((button) => button.addEventListener("click", () => setWorkspaceView(button.dataset.workspaceView)));
  narrowWorkspace.addEventListener("change", () => {
    syncPreviewToolsVisibility();
    schedulePreviewCanvasFit();
  });

  let initialText = SAMPLE_MARKDOWN;
  let savedElementStylePresets = "";

  try {
    const savedMarkdown = window.localStorage.getItem(STORAGE_KEYS.markdown);
    const savedTheme = window.localStorage.getItem(STORAGE_KEYS.theme);
    const savedMode = window.localStorage.getItem(STORAGE_KEYS.mode);
    const savedPageLayoutVersion = window.localStorage.getItem(STORAGE_KEYS.pageLayoutVersion);
    const savedQuestionAnswerLayout = window.localStorage.getItem(STORAGE_KEYS.questionAnswerLayout);
    const savedQuestionTwoColumn = window.localStorage.getItem(STORAGE_KEYS.questionTwoColumn);
    const savedReciteDictationViewMode = window.localStorage.getItem(STORAGE_KEYS.reciteDictationViewMode);
    const savedMarginNotePlacementMode = window.localStorage.getItem(STORAGE_KEYS.marginNotePlacementMode);
    const savedLayoutPreset = window.localStorage.getItem(STORAGE_KEYS.layoutPreset);
    const savedLayoutPresetByMode = window.localStorage.getItem(STORAGE_KEYS.layoutPresetByMode);
    const savedBodyFontFamily = window.localStorage.getItem(STORAGE_KEYS.bodyFontFamily);
    const savedHeadingFontFamily = window.localStorage.getItem(STORAGE_KEYS.headingFontFamily);
    const savedBodyEnglishFontFamily = window.localStorage.getItem(STORAGE_KEYS.bodyEnglishFontFamily);
    const savedHeadingEnglishFontFamily = window.localStorage.getItem(STORAGE_KEYS.headingEnglishFontFamily);
    const savedParagraphAlign = window.localStorage.getItem(STORAGE_KEYS.paragraphAlign);
    const savedLineHeight = window.localStorage.getItem(STORAGE_KEYS.lineHeight);
    const savedLetterSpacing = window.localStorage.getItem(STORAGE_KEYS.letterSpacing);
    const savedPageHeaderEnabled = window.localStorage.getItem(STORAGE_KEYS.pageHeaderEnabled);
    const savedPageHeaderText = window.localStorage.getItem(STORAGE_KEYS.pageHeaderText);
    const savedFooterLogoText = window.localStorage.getItem(STORAGE_KEYS.footerLogoText);
    const savedFooterLogoSubtext = window.localStorage.getItem(STORAGE_KEYS.footerLogoSubtext);
    const savedFooterLogoImageSrc = window.localStorage.getItem(STORAGE_KEYS.footerLogoImageSrc);
    const savedFooterLogoImageName = window.localStorage.getItem(STORAGE_KEYS.footerLogoImageName);
    const savedWatermarkEnabled = window.localStorage.getItem(STORAGE_KEYS.watermarkEnabled);
    const savedWatermarkText = window.localStorage.getItem(STORAGE_KEYS.watermarkText);
    const savedPdfIgnoreBackground = window.localStorage.getItem(STORAGE_KEYS.pdfIgnoreBackground);
    const savedExportBackgroundSrc = window.localStorage.getItem(STORAGE_KEYS.exportBackgroundSrc);
    const savedExportBackgroundName = window.localStorage.getItem(STORAGE_KEYS.exportBackgroundName);
    const savedPaginationStrategy = window.localStorage.getItem(STORAGE_KEYS.paginationStrategy);
    const savedRibbonTab = window.localStorage.getItem(STORAGE_KEYS.ribbonTab);
    const savedTypographyVersion = window.localStorage.getItem(STORAGE_KEYS.typographyVersion);
    const savedElementStyles = window.localStorage.getItem(STORAGE_KEYS.elementStyles);
    savedElementStylePresets = window.localStorage.getItem(STORAGE_KEYS.elementStylePresets);
    const savedTableLayouts = window.localStorage.getItem(STORAGE_KEYS.tableLayouts);
    const savedCardLayouts = window.localStorage.getItem(STORAGE_KEYS.cardLayouts);
    const savedCardOrder = window.localStorage.getItem(STORAGE_KEYS.cardOrder);
    const savedCardOrderScope = window.localStorage.getItem(STORAGE_KEYS.cardOrderScope);
    const savedMarginNoteLayouts = window.localStorage.getItem(STORAGE_KEYS.marginNoteLayouts);
    const savedLayoutHistoryEntries = window.localStorage.getItem(STORAGE_KEYS.layoutHistoryEntries);

    if (savedMarkdown !== null) {
      initialText = savedMarkdown;
    }

    state.theme = sanitizeChoice(savedTheme, THEME_LABELS, DEFAULT_THEME);
    state.mode = sanitizeChoice(savedMode, MODE_METADATA, DEFAULT_MODE);
    state.questionAnswerLayout = sanitizeChoice(
      savedQuestionAnswerLayout,
      QUESTION_ANSWER_LAYOUTS,
      DEFAULT_QUESTION_ANSWER_LAYOUT,
    );
    state.questionTwoColumn = normalizeBoolean(savedQuestionTwoColumn, DEFAULT_QUESTION_TWO_COLUMN);
    state.reciteDictationViewMode = sanitizeChoice(
      savedReciteDictationViewMode,
      RECITE_DICTATION_VIEW_MODES,
      DEFAULT_RECITE_DICTATION_VIEW_MODE,
    );
    state.marginNotePlacementMode = sanitizeChoice(
      savedMarginNotePlacementMode,
      MARGIN_NOTE_PLACEMENT_MODES,
      DEFAULT_MARGIN_NOTE_PLACEMENT_MODE,
    );
    state.layoutPresetByMode = parseLayoutPresetByMode(savedLayoutPresetByMode);
    state.layoutPreset = isLayoutPresetForMode(savedLayoutPreset, state.mode)
      ? savedLayoutPreset
      : sanitizeLayoutPresetForMode(state.layoutPresetByMode[state.mode], state.mode);
    state.bodyFontFamily = sanitizeChoice(savedBodyFontFamily, FONT_FAMILY_OPTIONS, DEFAULT_BODY_FONT_FAMILY);
    state.headingFontFamily = sanitizeChoice(savedHeadingFontFamily, FONT_FAMILY_OPTIONS, DEFAULT_HEADING_FONT_FAMILY);
    state.bodyEnglishFontFamily = sanitizeEnglishFontFamily(savedBodyEnglishFontFamily);
    state.headingEnglishFontFamily = sanitizeEnglishFontFamily(savedHeadingEnglishFontFamily);
    state.paragraphAlign = sanitizeChoice(savedParagraphAlign, PARAGRAPH_ALIGN_OPTIONS, DEFAULT_PARAGRAPH_ALIGN);
    const hadSavedElementStyles = Boolean(savedElementStyles);

    ARTICLE_STYLE_CONTROLS.forEach((control) => {
      const savedValue = window.localStorage.getItem(control.storageKey);
      state[control.key] = clampNumber(savedValue, control.min, control.max, control.defaultValue);
      if (!hadSavedElementStyles) {
        state.elementStyles = syncElementStylesFromGlobalControl(state.elementStyles, control.key, state[control.key]);
      }
    });
    ARTICLE_PARAGRAPH_CONTROLS.forEach((control) => {
      const savedValue = window.localStorage.getItem(control.storageKey);
      state[control.key] = clampNumber(savedValue, control.min, control.max, control.defaultValue);
      if (!hadSavedElementStyles) {
        state.elementStyles = syncElementStylesFromGlobalControl(state.elementStyles, control.key, state[control.key]);
      }
    });
    HEADING_LINE_HEIGHT_CONTROLS.forEach((control) => {
      const savedValue = window.localStorage.getItem(control.storageKey);
      state[control.key] = clampNumber(savedValue, control.min, control.max, control.defaultValue);
      if (!hadSavedElementStyles) {
        state.elementStyles = syncElementStylesFromGlobalControl(state.elementStyles, control.key, state[control.key]);
      }
    });
    HEADING_SPACE_CONTROLS.forEach((control) => {
      const savedValue = window.localStorage.getItem(control.storageKey);
      state[control.key] = clampNumber(savedValue, control.min, control.max, control.defaultValue);
      if (!hadSavedElementStyles) {
        state.elementStyles = syncElementStylesFromGlobalControl(state.elementStyles, control.key, state[control.key]);
      }
    });

    PAGE_STYLE_CONTROLS.forEach((control) => {
      const savedValue = window.localStorage.getItem(control.storageKey);
      state[control.key] = clampNumber(savedValue, control.min, control.max, control.defaultValue);
    });
    const savedExamPageLayout = window.localStorage.getItem(STORAGE_KEYS.examPageLayout);
    const savedStandardPageLayout = window.localStorage.getItem(STORAGE_KEYS.standardPageLayout);
    if (savedExamPageLayout) {
      try {
        state.examPageLayout = buildStoredExamPageLayout(
          JSON.parse(savedExamPageLayout),
          savedPageLayoutVersion,
        );
      } catch (_error) {
        state.examPageLayout = buildExamPageLayout();
      }
    } else {
      state.examPageLayout = buildExamPageLayout();
    }
    if (savedStandardPageLayout) {
      try {
        state.standardPageLayout = buildStoredStandardPageLayout(
          JSON.parse(savedStandardPageLayout),
          savedPageLayoutVersion,
        );
      } catch (_error) {
        state.standardPageLayout = buildStoredStandardPageLayout(
          {
            pageWidth: state.pageWidth,
            pageHeight: state.pageHeight,
            pageMarginTop: state.pageMarginTop,
            pageMarginRight: state.pageMarginRight,
            pageMarginBottom: state.pageMarginBottom,
            pageMarginLeft: state.pageMarginLeft,
          },
          savedPageLayoutVersion,
        );
      }
    } else {
      state.standardPageLayout = buildStoredStandardPageLayout(
        {
          pageWidth: state.pageWidth,
          pageHeight: state.pageHeight,
          pageMarginTop: state.pageMarginTop,
          pageMarginRight: state.pageMarginRight,
          pageMarginBottom: state.pageMarginBottom,
          pageMarginLeft: state.pageMarginLeft,
        },
        savedPageLayoutVersion,
      );
    }
    if (isExamSourceMode()) {
      applyPageLayoutToState(state, state.examPageLayout, EXAM_MODE);
    } else {
      applyPageLayoutToState(state, state.standardPageLayout, "standard");
    }

    state.lineHeight = clampNumber(
      migrateLegacyCompactValue(savedLineHeight, LEGACY_COMPACT_DEFAULTS.lineHeight, DEFAULT_LINE_HEIGHT),
      1.1,
      2.4,
      DEFAULT_LINE_HEIGHT,
    );
    if (!hadSavedElementStyles) {
      state.elementStyles = syncElementStylesFromGlobalControl(state.elementStyles, "lineHeight", state.lineHeight);
    }
    state.letterSpacing = clampNumber(savedLetterSpacing, -0.5, 2, DEFAULT_LETTER_SPACING);
    state.headingSpaceH1 = clampNumber(
      migrateLegacyCompactValue(state.headingSpaceH1, LEGACY_COMPACT_DEFAULTS.headingSpaceH1, DEFAULT_HEADING_SPACE_H1),
      0,
      44,
      DEFAULT_HEADING_SPACE_H1,
    );
    state.headingSpaceH2 = clampNumber(
      migrateLegacyCompactValue(state.headingSpaceH2, LEGACY_COMPACT_DEFAULTS.headingSpaceH2, DEFAULT_HEADING_SPACE_H2),
      0,
      36,
      DEFAULT_HEADING_SPACE_H2,
    );
    state.headingSpaceH3 = clampNumber(
      migrateLegacyCompactValue(state.headingSpaceH3, LEGACY_COMPACT_DEFAULTS.headingSpaceH3, DEFAULT_HEADING_SPACE_H3),
      0,
      28,
      DEFAULT_HEADING_SPACE_H3,
    );
    if (savedTypographyVersion !== TYPOGRAPHY_BASELINE_VERSION) {
      applyReadableTypographyBaseline(state);
    }
    state.pageHeaderEnabled = normalizeBoolean(savedPageHeaderEnabled, DEFAULT_PAGE_HEADER_ENABLED);
    state.pageHeaderText = savedPageHeaderText == null ? DEFAULT_PAGE_HEADER_TEXT : String(savedPageHeaderText);
    Object.assign(state, resolveFooterLogoOptions({
      footerLogoText: savedFooterLogoText,
      footerLogoSubtext: savedFooterLogoSubtext,
      footerLogoImageSrc: (
        normalizeBackgroundSource(savedFooterLogoImageSrc, DEFAULT_FOOTER_LOGO_IMAGE_SRC).length <= MAX_PERSISTED_FOOTER_LOGO_LENGTH
          ? normalizeBackgroundSource(savedFooterLogoImageSrc, DEFAULT_FOOTER_LOGO_IMAGE_SRC)
          : DEFAULT_FOOTER_LOGO_IMAGE_SRC
      ),
      footerLogoImageName: savedFooterLogoImageName,
    }));
    state.watermarkEnabled = normalizeBoolean(savedWatermarkEnabled, DEFAULT_WATERMARK_ENABLED);
    state.watermarkText = savedWatermarkText == null ? DEFAULT_WATERMARK_TEXT : String(savedWatermarkText);
    state.pdfIgnoreBackground = normalizeBoolean(savedPdfIgnoreBackground, DEFAULT_PDF_IGNORE_BACKGROUND);
    state.paginationStrategy = sanitizeChoice(
      savedPaginationStrategy,
      PAGINATION_STRATEGIES,
      DEFAULT_PAGINATION_STRATEGY,
    );
    state.elementStyles = hadSavedElementStyles
      ? normalizeElementStyles(savedElementStyles)
      : getElementStyleDefaults(state);
    if (hadSavedElementStyles) {
      // The previous default was persisted even when the table controls were untouched.
      if (!window.localStorage.getItem(STORAGE_KEYS.compactTableSpacing) && state.elementStyles.table.cellPaddingY === 8) {
        state.elementStyles.table.cellPaddingY = getElementStyleField("table", "cellPaddingY").defaultValue;
      }
      syncGlobalStyleControlsFromElementStyles(state);
    }
    state.elementStylePresets = {};
    state.exportBackgroundSrc = normalizeBackgroundSource(savedExportBackgroundSrc, DEFAULT_EXPORT_BACKGROUND_SRC);
    state.exportBackgroundName = state.exportBackgroundSrc
      ? normalizeBackgroundName(savedExportBackgroundName, DEFAULT_EXPORT_BACKGROUND_NAME)
      : DEFAULT_EXPORT_BACKGROUND_NAME;
    activeRibbonTab = sanitizeChoice(savedRibbonTab, RIBBON_TABS, DEFAULT_RIBBON_TAB);
    state.tableLayouts = normalizeTableLayouts(savedTableLayouts ? JSON.parse(savedTableLayouts) : {});
    state.cardLayouts = normalizeCardLayouts(savedCardLayouts);
    state.cardOrder = normalizeCardOrder(savedCardOrder);
    state.cardOrderScope = sanitizeBlockToken(savedCardOrderScope, "");
    state.marginNoteLayouts = normalizeMarginNoteLayouts(savedMarginNoteLayouts);
    state.layoutHistoryEntries = filterManualLayoutHistoryEntries(normalizeLayoutHistoryEntries(savedLayoutHistoryEntries));
  } catch (_error) {
    // Ignore storage failures in restricted browsers.
  }

  try {
    const remoteEntries = filterManualLayoutHistoryEntries(await requestLayoutHistoryEntries());

    if (remoteEntries.length) {
      state.layoutHistoryEntries = remoteEntries;
      persistLegacyLayoutHistoryEntries(remoteEntries);
    } else if (state.layoutHistoryEntries.length) {
      for (const entry of state.layoutHistoryEntries) {
        try {
          await saveLayoutHistoryEntryRemote(entry);
        } catch (_error) {
          // Continue migrating remaining entries.
        }
      }

      state.layoutHistoryEntries = filterManualLayoutHistoryEntries(await requestLayoutHistoryEntries());
      persistLegacyLayoutHistoryEntries(state.layoutHistoryEntries);
      clearLegacyLayoutHistoryEntries();
    }
  } catch (error) {
    console.error(error);
  }

  try {
    const remotePresets = await requestElementStylePresets();
    const legacyPresets = normalizeElementStylePresets(savedElementStylePresets);

    if (Object.keys(legacyPresets).length) {
      for (const preset of flattenElementStylePresets(legacyPresets)) {
        try {
          await saveElementStylePresetRemote(preset);
        } catch (_error) {
          // Continue migrating remaining presets.
        }
      }
      state.elementStylePresets = normalizeElementStylePresets(await requestElementStylePresets());
    } else {
      state.elementStylePresets = remotePresets;
    }

    clearLegacyElementStylePresets();
  } catch (error) {
    console.error(error);
    clearLegacyElementStylePresets();
  }

  textarea.value = initialText;
  renderModePicker();
  syncModePromptUi();
  setupRibbonTabIcons(ribbonTabs);
  setupSettingsSections();
  applyRibbonTab(activeRibbonTab);
  applyUiState();
  setPreviewDrawer("");
  renderNow();
  cachedExportStyles = getExportStyles();
}

if (typeof document !== "undefined") {
  initPagedApp();
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = require("./app-markdown.js");
}
