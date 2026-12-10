# 预览渲染管线说明

当前项目的推荐渲染分层如下：

## 1. Markdown 输入层

来源包括：

- 左侧编辑器输入
- 本地 Markdown 导入
- PDF 转 Markdown
- AI 生成 Markdown

## 2. Markdown 管线适配层

统一入口位于 `app-markdown.js`：

- `renderMarkdownToHtml()`
- `extractMarkdownTitle()`
- `applyPreviewSourcePatches()`

这一层的职责是：

1. 对页面层暴露稳定 API。
2. 隔离 `app.js` 对 `app-core.js` 内部函数名的直接依赖。
3. 为后续替换 Markdown 内核或拆分 parser 提供过渡边界。

## 3. 核心解析/渲染层

仍由 `app-core.js` 提供现有能力：

- `renderMarkdown()`
- `parseInlines()`
- `renderBlocks()`
- `renderCustomBlock()`
- 预览回写 patch

行内格式由 `app-markdown-inline.js` 统一解析：本地固定版本的
`markdown-it` 负责标准 Markdown，自定义规则识别颜色、笔刷、填空与公式。预览和
Word 导出使用同一组行内节点；HTML 转义在输出时进行，不再对生成的标签或属性做格式替换。

手写的 `**粗体**`、`*斜体*`、`++下划线++`、`~~删除线~~`、`==高亮==`
继续支持。工具栏和预览回写用 `{{bold:…}}`、`{{italic:…}}`、`{{underline:…}}`、
`{{strike:…}}`、`{{highlight:…}}`、`{{code:…}}` 避免相邻和嵌套格式的分隔符互相干扰。

## 4. 预览增强层

由 `app.js` 驱动，主要包含：

- `enhanceRenderedArticle()` 模式增强
- 卡片布局与顺序
- 表格布局
- 边注布局
- 分页与导出预处理
- 预览工作台检查

## 5. 预览回写层

当用户直接在预览区编辑内容时：

1. 页面收集变更块
2. 调用 `applyPreviewSourcePatches()`
3. 把结果同步回 textarea 和本地状态

## 6. 本轮重构目标

初期重构先完成了三件事：

1. 建立独立 Markdown 管线模块
2. 让 `app.js` 通过稳定入口调用 Markdown 能力
3. 增加最小 smoke 校验和规范文档

## 7. 后续建议

下一阶段可以继续推进：

1. 将 `app-core.js` 中 Markdown 相关逻辑拆到独立目录
2. 为扩展语法补更系统的回归样例
3. 逐步把预览回写从 DOM 字符串拼接过渡到节点级序列化