function createStudyNotesService(deps) {
  const {
    llmApiKey,
    llmChatCompletionsUrl,
    llmModel,
    llmMaxTokens,
    llmTimeoutMs,
    buildPromptCacheOptions,
    readModeSyntaxTemplate,
    readModeTemplate,
    fetchImpl,
  } = deps;

  function normalizeGeneratedMarkdown(value) {
    return String(value || "")
      .replace(/\r\n?/g, "\n")
      .replace(/^```(?:markdown|md)?\s*\n/i, "")
      .replace(/\n```\s*$/i, "")
      .trim();
  }

  function getChatCompletionText(payload) {
    const choice = payload && Array.isArray(payload.choices) ? payload.choices[0] : null;
    const messageContent = choice && choice.message ? choice.message.content : "";

    if (Array.isArray(messageContent)) {
      return messageContent
        .map((part) => {
          if (typeof part === "string") {
            return part;
          }

          return part && typeof part.text === "string" ? part.text : "";
        })
        .join("");
    }

    return String(messageContent || "");
  }

  function renderPromptTemplate(template, values = {}) {
    return String(template || "").replace(/\{\{\s*([a-zA-Z][a-zA-Z0-9_]*)\s*\}\}/g, (match, key) => (
      Object.prototype.hasOwnProperty.call(values, key) ? String(values[key] == null ? "" : values[key]) : match
    ));
  }

  function buildModeStudyNotesMessages({ mode, subject, topic, sourceText }) {
    const subjectLabel = subject || "未指定学科";
    const topicLabel = topic || mode.title || "未命名主题";
    const syntax = readModeSyntaxTemplate();
    const modeTemplate = readModeTemplate(mode);
    const renderedTemplate = renderPromptTemplate(modeTemplate, {
      sourceContent: sourceText,
      subject: subjectLabel,
      topic: topicLabel,
    });

    return [
      {
        role: "system",
        content: [
          "你是一个严谨的 Markdown 整理助手，擅长把原始资料改写成结构清楚、适合小红书学习笔记的内容。",
          "只输出 Markdown 正文，不要输出解释、寒暄、脚注或来源说明。",
          "不得编造原文没有的信息，不得改变原文结论。",
        ].join("\n"),
      },
      {
        role: "user",
        content: [
          `考试/学科：${subjectLabel}`,
          `章节/主题：${topicLabel}`,
          `目标模式：${mode.title}`,
          "",
          "请严格按下面的项目语法和模式模板整理内容。",
          "",
          "【项目 Markdown 语法】",
          syntax,
          "",
          "【模式模板】",
          renderedTemplate,
        ].join("\n"),
      },
    ];
  }

  function buildStudyNotesMessages({ subject, topic, sourceText, mode }) {
    if (mode) {
      return buildModeStudyNotesMessages({
        mode,
        subject,
        topic,
        sourceText,
      });
    }

    const subjectLabel = subject || "CPA经济法";
    const topicLabel = topic || "第一章";

    return [
      {
        role: "system",
        content: [
          "你是一名${subjectLabel}考试辅导老师，擅长将教材、各个主流机构的培训、真题等结合考试大纲整理成高密度、可背诵、适合制作知识卡片的结构化学习笔记。",
          "只输出 Markdown 正文，不要输出解释、寒暄、脚注或来源说明。",
        ].join("\n"),
      },
      {
        role: "user",
        content: [
          `考试/学科：${subjectLabel}`,
          `章节/主题：${topicLabel}`,
          "",
          "请生成一份结构化考试学习笔记，严格遵循以下要求。",
          "",
          "一、输出结构（按此顺序）",
          `1. # ${topicLabel} 章节标题`,
          "2. 考情概述：使用表格，包含三列：考试分值、考查形式、复习权重",
          "3. 核心考点：至少3个，必须完整覆盖本章重点内容",
          "4. 本章知识导图",
          "5. 备考建议",
          "",
          "二、考情概述",
          "必须使用下列表格格式：",
          "",
          "| 考试分值 | 考查形式 | 复习权重 |",
          "|---|---|---|",
          "| 待补充 | 待补充 | 待补充 |",
          "",
          "三、核心考点",
          "每个考点标题必须使用二级标题，格式为：",
          "## 考点X：考点名称 ⭐⭐",
          "",
          "星级标准：",
          "- ⭐⭐⭐：高频核心，必背",
          "- ⭐⭐：中频重要，常考",
          "- ⭐：低频了解，偶尔出现",
          "",
          "每个考点内部必须严格按以下顺序输出；标签名称不可改：",
          "",
          "核心：用{{red:文字}}标记最核心结论。",
          "",
          "概念：",
          ":::brush-mist",
          "用简洁语言解释概念。关键概念可用{{blue:文字}}标记。",
          ":::",
          "",
          "核心要素：",
          "- 要素1",
          "- 要素2",
          "- 要素3",
          "",
          "对比/分类：",
          "如教材中存在可比较、可分类、易混淆的内容，必须用表格呈现；如无可比内容，则省略本部分。",
          "表格列数控制在3～5列，表头简洁，单元格内容短小。",
          "",
          "经典真题/母题+解析：",
          "可根据教材内容设计典型母题，题目和解析必须紧扣教材，不得引入教材外知识。若该考点不适合出题，可省略本部分。",
          "",
          "易错提醒：",
          "必须使用{{brush-underline:文字}}标记易错点，语言要短、准、适合考前提醒。",
          "",
          "记忆口诀/收束：",
          "{{gold:用高度压缩的话收住该考点，适合直接背诵。}}",
          "",
          "四、格式规范",
          "1. 标题层级只能使用：# 一级标题、## 二级标题、### 三级标题；禁止四级及以下标题。",
          "2. 颜色标记仅允许使用：{{blue:文字}}、{{red:文字}}、{{green:文字}}、{{gold:文字}}、{{brush-underline:文字}}。",
          "3. 特殊区块仅允许使用：:::brush-mist、:::brush-tag、:::mindmap、:::brush-tip。",
          "4. 概念说明整段必须用:::brush-mist包裹。",
          "5. 重要收束内容整段可用:::brush-tag包裹。",
          "6. 表格仅用于对比、分类、条件关系；列数3～5列，表头简洁，单元格内容短小。",
          "7. 每段只讲一个意思，避免长段落、重复解释、无关例子。",
          "8. 禁止出现HTML标签、脚注、解释性开场白或结尾说明。",
          "",
          "五、本章知识导图",
          "必须使用以下格式，且:::mindmap内部只能使用无序列表，不得出现表格、编号、颜色标记或解释性段落：",
          "",
          "本章知识导图：",
          ":::mindmap",
          "- 一级知识点",
          "  - 二级知识点",
          "  - 二级知识点",
          "- 一级知识点",
          "  - 二级知识点",
          ":::",
          "",
          "六、备考建议",
          "必须使用以下格式：",
          "",
          "备考建议：",
          ":::brush-tip",
          "用简洁语言说明本章复习优先级、背诵重点、易错点和做题策略。",
          ":::",
          "",
          "七、生成前自检",
          "- 是否只依据教材内容",
          "- 是否至少包含3个核心考点",
          "- 每个考点是否包含固定标签且顺序正确",
          "- 星级是否符合重要程度",
          "- 概念说明是否使用:::brush-mist",
          "- 易错提醒是否使用{{brush-underline:文字}}",
          "- 记忆结论是否整段使用{{gold:文字}}",
          "- 本章知识导图是否只包含无序列表",
          "- 是否没有HTML标签、脚注和多余说明",
          "",
          "【教材原文】",
          "<<<",
          sourceText,
          ">>>",
        ].join("\n"),
      },
    ];
  }

  async function callStudyNotesModel({ subject, topic, sourceText, mode }) {
    if (!llmApiKey) {
      throw new Error("缺少 LLM_API_KEY 或 OPENAI_API_KEY。请在 .env.local 或启动命令里配置后重启服务。");
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), llmTimeoutMs);
    const promptCacheOptions = buildPromptCacheOptions();

    try {
      const response = await fetchImpl(llmChatCompletionsUrl, {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${llmApiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: llmModel,
          messages: buildStudyNotesMessages({ subject, topic, sourceText, mode }),
          temperature: 0.25,
          max_tokens: llmMaxTokens,
          ...promptCacheOptions,
        }),
        signal: controller.signal,
      });

      const responseText = await response.text();
      let payload = {};

      try {
        payload = responseText ? JSON.parse(responseText) : {};
      } catch (_error) {
        payload = {};
      }

      if (!response.ok) {
        const message = payload && payload.error && payload.error.message
          ? payload.error.message
          : `LLM request failed with status ${response.status}.`;
        throw new Error(message);
      }

      return normalizeGeneratedMarkdown(getChatCompletionText(payload));
    } catch (error) {
      if (error && error.name === "AbortError") {
        throw new Error("大模型请求超时。请缩短原始资料，或调大 LLM_TIMEOUT_MS。");
      }

      throw error;
    } finally {
      clearTimeout(timeout);
    }
  }

  return {
    normalizeGeneratedMarkdown,
    getChatCompletionText,
    renderPromptTemplate,
    buildModeStudyNotesMessages,
    buildStudyNotesMessages,
    callStudyNotesModel,
  };
}

module.exports = {
  createStudyNotesService,
};