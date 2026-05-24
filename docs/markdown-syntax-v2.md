# Markdown 语法规范 v2

本文档定义当前项目推荐使用的 Markdown 方言边界，目标是让语法能力稳定、可测试、易维护。

## 1. 标准 Markdown

推荐长期稳定支持：

- 标题：`#` ~ `####`
- 段落
- 引用：`>`
- 无序/有序列表
- 代码块：<code>```</code>
- 表格
- 图片：`![alt](src)`
- 分隔线：`---`

## 2. 内联扩展语法

### 2.1 色彩重点

```md
{{red:重点}}
{{blue:术语}}
{{green:提示}}
{{gold:结论}}
```

### 2.2 笔刷重点

```md
{{brush-glow:重点句}}
{{brush-mist:提示}}
{{brush-underline:易错点}}
{{brush-tag:结论}}
```

### 2.3 挖空

```md
{{blank:答案|8}}
```

### 2.4 化学公式

```md
{{chem:CO2 + C -> 2CO}}
```

## 3. 数学公式

支持以下写法：

- `$...$`
- `$$...$$`
- `\(...\)`
- `\[...\]`

## 4. 块级扩展语法

### 4.1 思维导图

```md
:::mindmap 主题
- 分支 A
  - 子节点
:::
```

### 4.2 答案解析块

```md
:::answer-block 第 1 题
答案：A

解析：...
:::
```

### 4.3 段落笔刷

```md
:::brush-tag
整段高亮内容
:::
```

## 5. 语法边界原则

1. Markdown 负责表达**内容结构和语义强调**。
2. 卡片宽高、边注位置、分页策略、页面尺寸等属于**预览状态**，不建议继续写入 Markdown。
3. 新语法优先按“少而稳”的原则收敛，避免不断新增同义能力。

## 6. 当前推荐入口

前端和 Node 侧都应优先通过 `app-markdown.js` 暴露的稳定入口调用：

- `renderMarkdownToHtml(markdown, options)`
- `extractMarkdownTitle(markdown, fallback)`
- `applyPreviewSourcePatches(markdown, blocks)`