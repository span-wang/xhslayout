const fs = require("fs");
const path = require("path");

function createModeRegistryService(deps) {
  const {
    modeRegistryDir,
    modeTemplateDir,
    modeSyntaxTemplatePath,
    modeSyntaxVersion,
    sanitizeModeId,
    sanitizeRenderMode,
    sanitizeTemplateFileName,
    normalizeTextField,
    normalizeStringList,
    normalizePlaceholders,
    getRequestOrigin,
  } = deps;

  function readJsonFile(filePath) {
    return JSON.parse(fs.readFileSync(filePath, "utf8"));
  }

  function stripMarkdownExampleFences(value) {
    return String(value || "")
      .replace(/\r\n?/g, "\n")
      .split("\n")
      .filter((line) => !/^\s*(?:`{3,}|~{3,})\s*[a-z0-9_-]*\s*$/i.test(line))
      .join("\n")
      .trimEnd();
  }

  function normalizeModeRegistryEntry(rawEntry, filePath) {
    if (!rawEntry || typeof rawEntry !== "object" || Array.isArray(rawEntry)) {
      throw new Error(`Invalid mode registry entry at ${filePath}.`);
    }

    const id = sanitizeModeId(rawEntry.id);

    if (!id) {
      throw new Error(`Invalid mode id at ${filePath}.`);
    }

    const title = normalizeTextField(rawEntry.title, 80, id);
    const name = normalizeTextField(rawEntry.name, 40, title.replace(/模式$/, "") || id);
    const sort = Number.isFinite(Number(rawEntry.sort)) ? Number(rawEntry.sort) : 1000;

    return {
      id,
      name,
      title,
      summary: normalizeTextField(rawEntry.summary, 240),
      highlights: normalizeStringList(rawEntry.highlights),
      sort,
      enabled: rawEntry.enabled !== false,
      renderMode: sanitizeRenderMode(rawEntry.renderMode || id),
      templateFile: sanitizeTemplateFileName(rawEntry.templateFile, id),
      templateVersion: normalizeTextField(rawEntry.templateVersion, 80, "1"),
      updatedAt: normalizeTextField(rawEntry.updatedAt, 40, "2026-05-04T00:00:00.000Z"),
      placeholders: normalizePlaceholders(rawEntry.placeholders),
    };
  }

  function listModeRegistryEntries() {
    if (!fs.existsSync(modeRegistryDir)) {
      return [];
    }

    return fs.readdirSync(modeRegistryDir, { withFileTypes: true })
      .filter((entry) => entry.isFile() && entry.name.toLowerCase().endsWith(".json"))
      .map((entry) => normalizeModeRegistryEntry(
        readJsonFile(path.join(modeRegistryDir, entry.name)),
        path.join(modeRegistryDir, entry.name),
      ))
      .sort((left, right) => left.sort - right.sort || left.id.localeCompare(right.id));
  }

  function listEnabledModes() {
    return listModeRegistryEntries().filter((mode) => mode.enabled);
  }

  function findModeRegistryEntry(modeId, options = {}) {
    const id = sanitizeModeId(modeId);
    const modes = options.includeDisabled ? listModeRegistryEntries() : listEnabledModes();
    return modes.find((mode) => mode.id === id) || null;
  }

  function publicModeSummary(mode, request) {
    return {
      id: mode.id,
      name: mode.name,
      title: mode.title,
      summary: mode.summary,
      highlights: mode.highlights,
      sort: mode.sort,
      enabled: mode.enabled,
      renderMode: mode.renderMode,
      templateVersion: mode.templateVersion,
      updatedAt: mode.updatedAt,
      templateUrl: `/api/v1/modes/${encodeURIComponent(mode.id)}/markdown-template`,
      ...(request ? {
        templateAbsoluteUrl: new URL(
          `/api/v1/modes/${encodeURIComponent(mode.id)}/markdown-template`,
          getRequestOrigin(request),
        ).toString(),
      } : {}),
    };
  }

  function readModeTemplate(mode) {
    const templatePath = path.join(modeTemplateDir, mode.templateFile);
    const resolvedTemplateDir = path.resolve(modeTemplateDir) + path.sep;
    const resolvedTemplatePath = path.resolve(templatePath);

    if (!resolvedTemplatePath.startsWith(resolvedTemplateDir)) {
      throw new Error(`Invalid template path for mode ${mode.id}.`);
    }

    if (!fs.existsSync(resolvedTemplatePath)) {
      throw new Error(`Missing markdown template for mode ${mode.id}.`);
    }

    return stripMarkdownExampleFences(fs.readFileSync(resolvedTemplatePath, "utf8"));
  }

  function readModeSyntaxTemplate() {
    if (!fs.existsSync(modeSyntaxTemplatePath)) {
      throw new Error("Missing markdown syntax template.");
    }

    return stripMarkdownExampleFences(fs.readFileSync(modeSyntaxTemplatePath, "utf8"));
  }

  function buildModeTemplatePayload(mode) {
    const syntax = readModeSyntaxTemplate();
    const modeTemplate = readModeTemplate(mode);

    return {
      modeId: mode.id,
      modeName: mode.name,
      modeTitle: mode.title,
      renderMode: mode.renderMode,
      templateVersion: mode.templateVersion,
      syntaxVersion: modeSyntaxVersion,
      updatedAt: mode.updatedAt,
      syntax,
      modeTemplate,
      template: `${syntax}\n\n${mode.title}生成模板\n\n${modeTemplate}`,
      placeholders: mode.placeholders,
    };
  }

  return {
    listModeRegistryEntries,
    listEnabledModes,
    findModeRegistryEntry,
    publicModeSummary,
    readModeTemplate,
    readModeSyntaxTemplate,
    buildModeTemplatePayload,
  };
}

module.exports = {
  createModeRegistryService,
};
