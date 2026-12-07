const fs = require("fs");
const path = require("path");
const {
  Document,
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

function buildInlineRuns(inlines = []) {
  return (Array.isArray(inlines) ? inlines : []).flatMap((inline) => {
    if (!inline || typeof inline !== "object") {
      return [];
    }

    if (inline.type === "mark") {
      const base = {
        text: String(inline.text || ""),
      };

      if (inline.mark === "red") {
        return [new TextRun({ ...base, color: "C0392B", bold: true })];
      }
      if (inline.mark === "blue") {
        return [new TextRun({ ...base, color: "2471A3", bold: true })];
      }
      if (inline.mark === "green") {
        return [new TextRun({ ...base, color: "1E8449", bold: true })];
      }
      if (inline.mark === "gold") {
        return [new TextRun({ ...base, color: "B9770E", bold: true })];
      }
      if (inline.mark === "brush-underline") {
        return [new TextRun({ ...base, underline: {} })];
      }
      return [new TextRun({ ...base, highlight: "yellow" })];
    }

    if (inline.type === "blank") {
      const answer = String(inline.text || "");
      const length = String(inline.length || "").trim();
      const placeholder = length ? "_".repeat(Math.max(3, Math.min(20, Number.parseInt(length, 10) || 8))) : "_______";
      return [new TextRun(`${answer || placeholder}`)];
    }

    return [new TextRun(String(inline.text || ""))];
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
            children: [new TextRun(String(cell || ""))],
          }),
        ],
      })),
    })),
  });
}

function buildDocxChildren(model) {
  return model.blocks.flatMap((block) => {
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
      return [new Paragraph({
        heading: headingMap[block.level] || HeadingLevel.HEADING_2,
        children: [new TextRun(String(block.text || ""))],
      })];
    }

    if (block.type === "paragraph") {
      return [new Paragraph({
        children: buildInlineRuns(block.inlines),
      })];
    }

    if (block.type === "blockquote") {
      return [new Paragraph({
        border: {
          left: {
            color: "B8C1CC",
            space: 6,
            style: BorderStyle.SINGLE,
            size: 6,
          },
        },
        indent: { left: 320 },
        children: [new TextRun(String(block.text || ""))],
      })];
    }

    if (block.type === "list") {
      return block.items.map((item, index) => new Paragraph({
        text: String(item || ""),
        numbering: block.ordered ? { reference: "layout-numbered", level: 0 } : undefined,
        bullet: block.ordered ? undefined : { level: 0 },
      }));
    }

    if (block.type === "code") {
      return String(block.text || "").split("\n").map((line) => new Paragraph({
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
      const lines = [];
      if (block.title) {
        lines.push(new Paragraph({
          spacing: { after: 80 },
          children: [new TextRun({ text: String(block.title), bold: true })],
        }));
      }

      String(block.text || "").split(/\n{2,}/).forEach((part) => {
        lines.push(new Paragraph({
          children: [new TextRun(part)],
        }));
      });
      return lines;
    }

    return [new Paragraph({
      children: [new TextRun(String(block.text || ""))],
    })];
  });
}

async function exportDocxFromMarkdown(markdown, options = {}) {
  const model = documentModel.createDocumentModel(markdown, options);
  const children = buildDocxChildren(model);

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
