const fs = require("fs");
const path = require("path");
const {
  AlignmentType,
  Document,
  ExternalHyperlink,
  Math: WordMath,
  MathRun,
  MathFraction,
  MathRadical,
  MathSubScript,
  MathSuperScript,
  MathSubSuperScript,
  HeadingLevel,
  ImageRun,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
  BorderStyle,
} = require("docx");

const documentModel = require("../../app-document-model.js");

function guessImageType(src) {
  const normalized = String(src || "").toLowerCase();
  if (normalized.includes(".jpg") || normalized.includes(".jpeg")) {
    return "jpg";
  }
  if (normalized.includes(".gif")) {
    return "gif";
  }
  if (normalized.includes(".bmp")) {
    return "bmp";
  }
  return "png";
}

function tryReadImageBuffer(src) {
  const value = String(src || "").trim();
  if (!value) {
    return null;
  }

  const base64Match = value.match(/^data:image\/([a-zA-Z0-9+.-]+);base64,(.+)$/);
  if (base64Match) {
    try {
      return Buffer.from(base64Match[2], "base64");
    } catch (_error) {
      return null;
    }
  }

  if (/^https?:\/\//i.test(value)) {
    return null;
  }

  const candidate = path.isAbsolute(value)
    ? value
    : path.resolve(process.cwd(), value);

  if (!fs.existsSync(candidate)) {
    return null;
  }

  try {
    return fs.readFileSync(candidate);
  } catch (_error) {
    return null;
  }
}

const TONE_COLORS = { red: "C0392B", blue: "2471A3", green: "1E8449", gold: "B9770E" };
const STYLE_MARKS = {
  bold: { bold: true }, italic: { italics: true }, "bold-italic": { bold: true, italics: true }, underline: { underline: {} },
  strike: { strike: true }, highlight: { highlight: "yellow" },
};
const WORD_FONTS = {
  sans: "Microsoft YaHei", serif: "SimSun", kaiti: "KaiTi", rounded: "YouYuan",
  xingkai: "STXingkai", wenkai: "LXGW WenKai", pen: "KaiTi", notehand: "KaiTi",
  "source-han-sans": "Source Han Sans SC", "source-han-serif": "Source Han Serif SC",
  simhei: "SimHei", dengxian: "DengXian", pingfang: "PingFang SC", fangsong: "FangSong", lishu: "LiSu",
  xinwei: "STXinwei", shuti: "FZShuTi", yaoti: "FZYaoti", handwriting: "LXGW WenKai",
};

function getMarkStyle(mark) {
  if (Object.hasOwn(TONE_COLORS, mark)) return { bold: true, color: TONE_COLORS[mark] };
  if (Object.hasOwn(STYLE_MARKS, mark)) return STYLE_MARKS[mark];
  if (mark === "brush-underline") return STYLE_MARKS.underline;
  if (mark.startsWith("brush-")) return STYLE_MARKS.highlight;
  const settings = mark.slice("text-style ".length).split(/[;,]/).map((setting) => {
    const [key, value] = setting.split("=");
    return [key.trim().toLowerCase(), value?.trim() || ""];
  });
  return getWordTextStyle(Object.fromEntries(settings));
}

function getWordTextStyle({ color = "", font, size } = {}) {
  const style = {};
  if (/^#[0-9a-f]{6}$/i.test(color)) style.color = color.slice(1).toUpperCase();
  else if (/^#[0-9a-f]{3}$/i.test(color)) style.color = [...color.slice(1)].map((digit) => digit.repeat(2)).join("").toUpperCase();
  if (Object.hasOwn(WORD_FONTS, font)) style.font = WORD_FONTS[font];
  if (size >= 10 && size <= 64) style.size = Math.round(size * 1.5); // CSS pixels to half-points.
  return style;
}

function buildMathComponents(nodes) {
  return nodes.flatMap((node) => {
    switch (node.type) {
      case "group": return buildMathComponents(node.children);
      case "fraction": return [new MathFraction({ numerator: buildMathComponents(node.numerator), denominator: buildMathComponents(node.denominator) })];
      case "root": return [new MathRadical({ children: buildMathComponents(node.children), degree: node.degree && buildMathComponents(node.degree) })];
      case "script": {
        const children = buildMathComponents([node.base]);
        const subScript = node.sub && buildMathComponents([node.sub]);
        const superScript = node.sup && buildMathComponents([node.sup]);
        if (subScript && superScript) return [new MathSubSuperScript({ children, subScript, superScript })];
        if (subScript) return [new MathSubScript({ children, subScript })];
        return [new MathSuperScript({ children, superScript })];
      }
      default: return [new MathRun(node.text)];
    }
  });
}

function buildInlineRuns(inlines = [], style = {}) {
  return inlines.flatMap((inline) => {
    if (inline.type === "mark") return buildInlineRuns(inline.children, { ...style, ...getMarkStyle(inline.mark) });
    if (inline.type === "blank" && inline.text) return buildInlineRuns(inline.children, style);
    if (inline.type === "blank") {
      const length = Math.max(3, Math.min(20, Number.parseInt(inline.length, 10) || 7));
      return [new TextRun({ ...style, text: "_".repeat(length) })];
    }
    if (inline.type === "math") {
      const math = documentModel.parseWordMath(inline.text);
      if (math) return [new WordMath({ children: buildMathComponents(math) })];
      return inline.text.split("\n").map((text, index) => new TextRun({ ...style, text, break: index ? 1 : 0, font: "Consolas" }));
    }
    if (inline.type === "link") {
      const children = buildInlineRuns(inline.children, style);
      return /^(?:https?:\/\/|mailto:)/i.test(inline.url)
        ? [new ExternalHyperlink({ children, link: inline.url })] : children;
    }
    if (inline.type === "break") return [new TextRun({ break: 1 })];
    return [new TextRun({ ...style, ...(inline.type === "code" && !style.font ? { font: "Consolas" } : {}), text: inline.text })];
  });
}

function buildTextRuns(text, style) {
  return buildInlineRuns(documentModel.parseInlineNodes(text), style);
}

function buildStyledParagraph(content, options = {}, runStyle = {}) {
  const { align, indent, spacing } = content.style;
  const paragraph = { ...options };
  if (align) paragraph.alignment = align === "justify" ? AlignmentType.JUSTIFIED : align;
  // CSS pixels (96/in) to Word twips (1440/in).
  if (indent !== "" && indent != null) paragraph.indent = { ...options.indent, firstLine: Math.round(indent * 15) };
  if (spacing !== "" && spacing != null) paragraph.spacing = { ...options.spacing, after: Math.round(spacing * 15) };
  return new Paragraph({
    ...paragraph,
    children: buildInlineRuns(content.inlines, { ...runStyle, ...getWordTextStyle(content.style) }),
  });
}

function buildTableFromRows(rows = []) {
  return new Table({
    width: {
      size: 100,
      type: WidthType.PERCENTAGE,
    },
    rows: rows.map((row, rowIndex) => new TableRow({
      tableHeader: rowIndex === 0,
      children: row.map((cell) => new TableCell({
        borders: {
          top: { style: BorderStyle.SINGLE, size: 1, color: "D0D7DE" },
          bottom: { style: BorderStyle.SINGLE, size: 1, color: "D0D7DE" },
          left: { style: BorderStyle.SINGLE, size: 1, color: "D0D7DE" },
          right: { style: BorderStyle.SINGLE, size: 1, color: "D0D7DE" },
        },
        children: [
          new Paragraph({
            children: buildTextRuns(cell),
          }),
        ],
      })),
    })),
  });
}

function buildDocxChildren(blocks, paragraphOptions = {}) {
  return blocks.flatMap((block) => {
    if (!block || typeof block !== "object") {
      return [];
    }

    if (block.type === "heading") {
      const headingMap = {
        1: HeadingLevel.HEADING_1,
        2: HeadingLevel.HEADING_2,
        3: HeadingLevel.HEADING_3,
        4: HeadingLevel.HEADING_4,
      };
      return [buildStyledParagraph(block, {
        ...paragraphOptions,
        heading: headingMap[block.level] || HeadingLevel.HEADING_2,
      })];
    }

    if (block.type === "paragraph") {
      return [buildStyledParagraph(block, paragraphOptions)];
    }

    if (block.type === "math") {
      return [new Paragraph({ ...paragraphOptions, children: buildInlineRuns([block]) })];
    }

    if (block.type === "blockquote") {
      return buildDocxChildren(block.blocks, {
        ...paragraphOptions,
        border: {
          left: {
            color: "B8C1CC",
            space: 6,
            style: BorderStyle.SINGLE,
            size: 6,
          },
        },
        indent: { left: (paragraphOptions.indent?.left || 0) + 320 },
      });
    }

    if (block.type === "list") {
      return block.items.map((item) => buildStyledParagraph(item, {
        ...paragraphOptions,
        numbering: block.ordered ? { reference: "layout-numbered", level: 0 } : undefined,
        bullet: block.ordered ? undefined : { level: 0 },
      }));
    }

    if (block.type === "code") {
      return String(block.text || "").split("\n").map((line) => new Paragraph({
        ...paragraphOptions,
        shading: {
          fill: "F6F8FA",
        },
        children: [new TextRun({
          text: line,
          font: "Consolas",
        })],
      }));
    }

    if (block.type === "table") {
      return [buildTableFromRows(block.rows)];
    }

    if (block.type === "image") {
      const buffer = tryReadImageBuffer(block.src);
      if (!buffer) {
        return [new Paragraph({
          children: [new TextRun(`图片：${block.alt || block.src || ""}`)],
        })];
      }

      return [new Paragraph({
        children: [
          new ImageRun({
            data: buffer,
            transformation: {
              width: 480,
              height: 320,
            },
            type: guessImageType(block.src),
          }),
        ],
      })];
    }

    if (block.type === "divider") {
      return [new Paragraph({
        border: {
          bottom: {
            color: "D0D7DE",
            style: BorderStyle.SINGLE,
            size: 3,
          },
        },
        children: [new TextRun("")],
      })];
    }

    if (block.type === "answer-block" || block.type === "custom-block") {
      const title = block.title
        ? [buildStyledParagraph(block.title, { ...paragraphOptions, spacing: { after: 80 } }, { bold: true })]
        : [];
      return [...title, ...buildDocxChildren(block.blocks, paragraphOptions)];
    }

    return [new Paragraph({
      children: buildTextRuns(block.text),
    })];
  });
}

async function exportDocxFromMarkdown(markdown, options = {}) {
  const model = documentModel.createDocumentModel(markdown, options);
  const children = buildDocxChildren(model.blocks);

  const doc = new Document({
    title: model.title,
    numbering: {
      config: [
        {
          reference: "layout-numbered",
          levels: [
            {
              level: 0,
              format: "decimal",
              text: "%1.",
              alignment: "left",
            },
          ],
        },
      ],
    },
    sections: [
      {
        properties: {},
        children,
      },
    ],
  });

  return {
    title: model.title,
    model,
    buffer: await Packer.toBuffer(doc),
  };
}

module.exports = {
  exportDocxFromMarkdown,
};
