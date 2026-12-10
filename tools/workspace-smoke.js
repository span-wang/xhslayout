const assert = require('node:assert/strict');
const { chromium } = require('playwright-core');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const JSZip = require('jszip');
const url = process.env.SMOKE_BASE_URL || 'http://127.0.0.1:3217';
const browserOptions = { channel: process.env.SMOKE_BROWSER || 'msedge', headless: true };

async function run() {
  const dest = process.env.SMOKE_EXPORT_DIR || await fs.mkdtemp(path.join(os.tmpdir(), 'xhs-workspace-'));
  await fs.mkdir(dest, { recursive: true });
  const browser = await chromium.launch(browserOptions);
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    page.setDefaultTimeout(12000);
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    let history = [];
    await page.route('**/api/layout-history', async (route) => {
      if (route.request().method() === 'POST') {
        const { entry } = route.request().postDataJSON();
        history = [entry];
        await route.fulfill({ json: { entry } });
      } else await route.fulfill({ json: { entries: history } });
    });
    let releaseAi;
    await page.route('**/api/generate-study-notes', async (route) => {
      await new Promise((resolve) => { releaseAi = resolve; });
      await route.fulfill({ json: { markdown: '# Generated fixture' } });
    });
    const input = page.locator('#markdownInput');
    const open = async () => {
      await page.goto(url);
      await page.locator('#articleCanvas > .page-sheet').first().waitFor({ state: 'attached' });
    };
    const set = async (markdown) => {
      await input.fill(markdown);
      await page.waitForFunction((draft) => localStorage.getItem('layout-for-xhs-markdown') === draft, markdown);
      await page.waitForFunction(() => document.querySelector('#statusText').textContent.includes(`${document.getElementById('markdownInput').value.trim().length} 字`)
        || !document.getElementById('markdownInput').value);
    };
    const sourceIs = (value) => page.waitForFunction((draft) => document.getElementById('markdownInput').value === draft, value);
    const control = (id) => page.locator(`#${id}`);
    const withDialog = (accept, expected, action) => {
      const handled = page.waitForEvent('dialog').then(async (dialog) => {
        const message = dialog.message();
        if (accept) await dialog.accept(typeof accept === 'string' ? accept : undefined);
        else await dialog.dismiss();
        assert.match(message, expected);
      });
      return Promise.all([handled, action()]);
    };
    const exportClick = async (id) => {
      await control('toolbarExportToggle').click();
      await control(id).click();
    };
    const download = async (id, name, prompt) => {
      const [, result] = await Promise.all([
        prompt ? withDialog(name.replace(/\.pdf$/, ''), /PDF/, () => exportClick(id)) : exportClick(id),
        page.waitForEvent('download', { timeout: 90000 }),
      ]);
      assert.match(result.suggestedFilename(), new RegExp(`\\.${name.split('.').at(-1)}$`, 'i'));
      await result.saveAs(path.join(dest, name));
      await page.waitForFunction(() => !document.querySelector('.export-progress:not([hidden])'), null, { timeout: 12000 });
      return result.suggestedFilename();
    };
    const verifyPages = async (count) => {
      const pages = await page.locator('#articleCanvas > .page-sheet').evaluateAll((nodes) => nodes.map((page) => [Number(page.dataset.pageNumber), page.querySelector('.page-sheet-article')?.childElementCount || 0]));
      if (count !== undefined) assert.equal(pages.length, count);
      assert(pages.length);
      pages.forEach(([number, blocks], index) => { assert.equal(number, index + 1); assert(blocks > 0); });
    };

    await verifyInspectorLayout(browser);
    await open();
    assert.equal(await control('exportProgress').isVisible(), false);
    for (const width of [1280, 1440, 1180, 390, 320]) {
      await page.setViewportSize({ width, height: 720 });
      for (const id of ['saveLayoutBtn', 'toolbarExportToggle', 'layoutHistoryBtn', 'importMarkdownBtn', 'pdfImportLabel']) {
        assert(await control(id).evaluate((button) => {
          const r = button.getBoundingClientRect();
          return r.width > 0 && button.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
        }), `${id} is covered at width ${width}`);
      }
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
    }
    await page.setViewportSize({ width: 390, height: 720 });
    for (const view of ['preview', 'inspector', 'editor']) {
      const tab = page.locator(`.workspace-tab[data-workspace-view=${view}]`);
      await tab.click();
      assert.equal(await tab.getAttribute('aria-pressed'), 'true');
      await control('toolbarExportToggle').click();
      await control('downloadWordBtn').focus();
      await page.keyboard.press('Escape');
      assert.equal(await control('toolbarExportMenu').isVisible(), false);
      assert(await control('toolbarExportToggle').evaluate((el) => el === document.activeElement));
    }
    await page.locator('.workspace-tab[data-workspace-view=inspector]').click();
    await control('ribbonTabReview').click();
    assert(await control('previewWorkbenchRunCheck').isVisible());
    await page.locator('#previewWorkbenchContent [data-target-block-id]').first().click();
    assert.equal(await page.locator('.app-shell').getAttribute('data-workspace-view'), 'preview');
    await page.locator('.workspace-tab[data-workspace-view=editor]').click();
    await page.setViewportSize({ width: 1280, height: 720 });
    await control('ribbonTabHome').click();
    await verifyPages();
    const modeTrigger = page.locator('[data-settings-section-trigger=mode]');
    assert.equal(await modeTrigger.getAttribute('aria-expanded'), 'true');
    await modeTrigger.click();
    assert.equal(await control('modeBody').isVisible(), false);
    await modeTrigger.click();
    const sample = await input.inputValue();
    await control('ribbonTabLayout').click();
    await page.evaluate(() => document.getElementById('articleCanvas').firstElementChild.dataset.smokeBeforeStrategy = 'true');
    await control('paginationStrategySelect').selectOption('block-first');
    await page.waitForFunction(() => !document.querySelector('#articleCanvas > [data-smoke-before-strategy]'));
    await verifyPages();
    await control('paginationStrategySelect').selectOption('split-first');
    await verifyPaginatedListColor(page, { open, set, sourceIs });
    await verifyInlineFormatting(page, { open, set });
    await set('# First page\n\nOne\n\n---\n\n---\n\n## Second page\n\nTwo\n\n---');
    await verifyPages(2);
    await control('ribbonTabReview').click();
    await page.evaluate(() => {
      const canvas = document.getElementById('articleCanvas');
      const blank = canvas.lastElementChild.cloneNode(true);
      blank.dataset.pageNumber = '3';
      blank.querySelector('.page-sheet-article').replaceChildren();
      canvas.append(blank);
    });
    await control('previewWorkbenchRunCheck').click();
    const emptyPageIssue = page.locator('[data-target-block-id="page:3"]');
    assert.match(await emptyPageIssue.textContent(), /第 3 页没有正文/);
    await emptyPageIssue.click();
    assert.match(await control('statusText').textContent(), /已定位到第 3 页/);
    await control('ribbonTabHome').click();
    await page.locator('[data-mode-option=exam]').click();
    await set('# Exam fixture\n\n1. Question?\n2. More text.');
    await verifyPages();
    await page.locator('[data-mode-option=article]').click();
    const draft = '# 中英标题 Saved draft\n\n中英正文 Original text';
    await set(draft);
    const fontTrigger = page.locator('[data-settings-section-trigger=type]');
    if (await fontTrigger.getAttribute('aria-expanded') !== 'true') await fontTrigger.click();
    assert.equal(await control('globalEnglishFontFamilySelect').inputValue(), 'auto');
    await control('globalFontFamilySelect').selectOption('fangsong');
    await control('globalEnglishFontFamilySelect').selectOption('consolas');
    assert.equal(await control('headingFontFamilySelect').inputValue(), 'fangsong');
    assert.equal(await control('headingEnglishFontFamilySelect').inputValue(), 'consolas');
    await control('headingEnglishFontFamilySelect').selectOption('georgia');
    assert.equal(await control('globalEnglishFontFamilySelect').inputValue(), '');
    assert.equal(await control('globalFontFamilySelect').inputValue(), 'fangsong');
    await page.waitForFunction(() => {
      const article = document.querySelector('#articleCanvas .article-canvas');
      const body = article?.querySelector('p');
      const heading = article?.querySelector('h1');
      return body && heading
        && /LayoutForXhsLatin-consolas.*FangSong/.test(getComputedStyle(body).fontFamily)
        && /LayoutForXhsLatin-georgia.*FangSong/.test(getComputedStyle(heading).fontFamily);
    });
    await control('saveLayoutBtn').click();
    await control('saveLayoutDialogInput').fill('Draft regression');
    await page.locator('[data-save-layout-confirm]').click();
    await control('saveLayoutDialog').waitFor({ state: 'hidden' });
    assert.equal(history[0]?.markdown, draft);
    assert.equal(history[0]?.snapshot.bodyEnglishFontFamily, 'consolas');
    assert.equal(history[0]?.snapshot.headingEnglishFontFamily, 'georgia');
    await withDialog(false, /替换当前草稿/, () => control('loadSampleBtn').click());
    await sourceIs(draft);
    assert.equal(await page.locator('[data-mode-option=article]').getAttribute('aria-pressed'), 'true');
    await withDialog(true, /替换当前草稿/, () => control('loadSampleBtn').click());
    await sourceIs(sample);
    await open();
    assert.equal(await control('headingEnglishFontFamilySelect').inputValue(), 'georgia');
    if (await fontTrigger.getAttribute('aria-expanded') !== 'true') await fontTrigger.click();
    await control('globalEnglishFontFamilySelect').selectOption('auto');
    await withDialog(true, /恢复上一份草稿/, () => control('recoverDraftBtn').click());
    await sourceIs(draft);
    assert.equal(await page.locator('[data-mode-option=article]').getAttribute('aria-pressed'), 'true');
    assert.equal(await control('bodyEnglishFontFamilySelect').inputValue(), 'consolas');
    assert.equal(await control('headingEnglishFontFamilySelect').inputValue(), 'georgia');

    const importedMd = '# Markdown fixture\n\nImported text';
    const setFile = (id, name, mimeType, buffer) => control(id).setInputFiles({ name, mimeType, buffer });
    const importMd = () => setFile('fileInput', 'fixture.md', 'text/markdown', Buffer.from(importedMd));
    await withDialog(false, /导入 Markdown/, importMd);
    await sourceIs(draft);
    await withDialog(true, /导入 Markdown/, importMd);
    await sourceIs(importedMd);
    await control('layoutHistoryBtn').click();
    const restore = page.locator('[data-layout-history-apply]').first();
    await withDialog(false, /恢复这条排版历史/, () => restore.click());
    await sourceIs(importedMd);
    assert(await restore.isVisible());
    await withDialog(true, /恢复这条排版历史/, () => restore.click());
    await sourceIs(draft);

    await control('generateStudyNotesBtn').evaluate((button) => button.click());
    await waitFor(() => releaseAi);
    await set('# Draft updated during AI');
    await withDialog(false, /生成的学习笔记/, async () => releaseAi());
    await sourceIs('# Draft updated during AI');
    releaseAi = undefined;
    await control('generateStudyNotesBtn').evaluate((button) => button.click());
    await waitFor(() => releaseAi);
    await withDialog(true, /生成的学习笔记/, async () => releaseAi());
    await sourceIs('# Generated fixture');
    await withDialog(true, /恢复上一份草稿/, () => control('recoverDraftBtn').click());
    await sourceIs('# Draft updated during AI');
    await set('');
    await open();
    await sourceIs('');
    assert.equal(await page.locator('#articleCanvas > .page-sheet').count(), 1);

    const fixture = '# {{block-style align=center}}Export **fixture**\n\nSecond level and $x^2$.\n\n## *Heading*\n\n> ++Underlined++ {{red:~~marked~~}}\n\n- `inline_code`\n\n| **Header** | Other |\n|---|---|\n| _Italics_ | $a_1$ |\n\n$$\n\\frac{1}{2}+\\sqrt{y}\n$$';
    const mixedWord = '\n\n{{bold:{{italic:{{text-style color=#3155aa;size=22:中文叠加}}}}}}{{code:$& `中文`}}';
    const styledWord = '\n\n{{block id=letter}}\n{{block-style indent=32;spacing=12}}I am sorry to hear that.'
      + '\nContinued on the next line.\n\n{{#closing}}{{block-style align=right}}Yours sincerely,\n{{block-style align=right}}Li Ming'
      + '\n\n> {{block-style indent=16}}Styled quote\n\n1. {{block-style align=justify}}Styled item'
      + '\n\n:::answer-block {{block-style align=center}}Styled title\n{{block-style font=serif;size=22;color=#abc}}Styled answer\n:::'
      + '\n\n`{{block-style align=left}}`\n\n```text\n{{block-style indent=24}}\n```';
    await set(fixture + mixedWord + styledWord);
    assert.equal(await download('downloadWordBtn', 'layout.docx'), 'Export-fixture.docx');
    await sourceIs(fixture + mixedWord + styledWord);
    const word = await JSZip.loadAsync(await fs.readFile(path.join(dest, 'layout.docx')));
    const docXml = await word.file('word/document.xml').async('string');
    for (const tag of ['w:b', 'w:i', 'w:u', 'w:strike', 'w:tbl', 'm:sSup', 'm:sSub', 'm:f', 'm:rad']) {
      assert.match(docXml, new RegExp(`<${tag}(?=[ /\\>])`));
    }
    assert.match(docXml, /w:val="C0392B"/);
    const combinedRun = [...docXml.matchAll(/<w:r>[\s\S]*?<\/w:r>/g)].find(([run]) => run.includes('中文叠加'))?.[0];
    assert(combinedRun);
    for (const pattern of [/<w:b[ />]/, /<w:i[ />]/, /w:val="3155AA"/, /w:val="33"/]) assert.match(combinedRun, pattern);
    assert.match(docXml, /\$&amp; `中文`/);
    assert.doesNotMatch(docXml, /\*\*fixture\*\*|\$x\^2\$/);
    const wordParagraphs = [...docXml.matchAll(/<w:p>[\s\S]*?<\/w:p>/g)].map(([paragraph]) => paragraph);
    const wordParagraph = (text) => {
      const paragraph = wordParagraphs.find((part) => part.includes(`>${text}</w:t>`));
      assert(paragraph, `Word paragraph not found: ${text}`);
      return paragraph;
    };
    assert.match(wordParagraph('fixture'), /<w:jc w:val="center"\/>/);
    const indented = wordParagraph('I am sorry to hear that.');
    assert.match(indented, /w:firstLine="480"/);
    assert.match(indented, /<w:spacing w:after="180"\/>/);
    assert.match(indented, /Continued on the next line\./);
    for (const closing of ['Yours sincerely,', 'Li Ming']) {
      assert.match(wordParagraph(closing), /<w:jc w:val="right"\/>/);
    }
    assert.match(wordParagraph('Styled quote'), /w:firstLine="240"/);
    assert.match(wordParagraph('Styled item'), /<w:jc w:val="both"\/>/);
    assert.match(wordParagraph('Styled title'), /<w:jc w:val="center"\/>/);
    for (const pattern of [/w:val="AABBCC"/, /w:val="33"/, /w:ascii="SimSun"/]) {
      assert.match(wordParagraph('Styled answer'), pattern);
    }
    assert.deepEqual(docXml.match(/\{\{(?:block(?:-style)?\s|#)[^}]*\}\}/g), ['{{block-style align=left}}', '{{block-style indent=24}}']);
    const coreXml = await word.file('docProps/core.xml').async('string');
    assert.match(coreXml, /<dc:title>Export fixture<\/dc:title>/);
    await set(fixture + '\n\n$\\begin{matrix}1\\end{matrix}$');
    await withDialog(false, /无法转换为 Word 公式/, () => exportClick('downloadWordBtn'));
    await set('# Export fixture\n\nXHS smoke fixture for PDF import.');
    // Keep the editor view active: document exports must not depend on a visible preview.
    await page.setViewportSize({ width: 390, height: 720 });
    await download('downloadHtmlBtn', 'layout.html');
    const htmlExport = await fs.readFile(path.join(dest, 'layout.html'), 'utf8');
    assert.match(htmlExport, /XHS smoke fixture for PDF import/);
    for (const family of ['consolas', 'georgia']) {
      assert.match(htmlExport, new RegExp(`@font-face\\{font-family:"LayoutForXhsLatin-${family}";[^}]*unicode-range:`));
    }
    await download('printBtn', 'layout.pdf', true);
    await download('downloadPngBtn', 'layout.zip');
    const pngZip = await JSZip.loadAsync(await fs.readFile(path.join(dest, 'layout.zip')));
    const entries = Object.values(pngZip.files);
    assert.equal(entries.length, 1);
    const png = await entries[0].async('nodebuffer');
    assert.equal(png.toString('hex', 0, 8), '89504e470d0a1a0a');
    assert(png.readUInt32BE(16) > 300 && png.readUInt32BE(20) > 300);
    await withDialog(false, /导入 PDF/, () => fs.readFile(path.join(dest, 'layout.pdf')).then((bytes) => setFile('pdfInput', 'layout.pdf', 'application/pdf', bytes)));
    await sourceIs('# Export fixture\n\nXHS smoke fixture for PDF import.');
    await page.waitForFunction(() => !document.getElementById("pdfInput").disabled);
    await withDialog(true, /导入 PDF/, () => fs.readFile(path.join(dest, 'layout.pdf')).then((bytes) => setFile('pdfInput', 'layout.pdf', 'application/pdf', bytes)));
    assert.match(await input.inputValue(), /XHS smoke fixture for PDF import/);
    assert.deepEqual(errors, []);
    console.log(`[smoke] workspace + downloads ok: ${dest}`);
  } finally { await browser.close(); }
}

async function verifyInlineFormatting(page, { open, set }) {
  const text = '混合中文';
  const sample = '# 格式验证\n\n前缀 **粗体 *混合中文* 尾部**，{{text-style color=#3155aa;font=serif;size=22:***彩色字体***}}。'
    + '\n\n{{text-style color=#3155aa:{{code:前`中文字`末}}}}';
  await set(sample);
  const canvas = page.locator('#articleCanvas');
  const paragraph = canvas.locator('p[data-md-block=paragraph]').filter({ hasText: text });
  const mixed = paragraph.locator('strong > em', { hasText: text });
  const colored = paragraph.locator('[data-md-text-color="#3155aa"] strong');
  assert.deepEqual(await colored.evaluate((el) => {
    const style = getComputedStyle(el);
    return [style.color, style.fontSize, style.fontStyle, Number(style.fontWeight) >= 700];
  }), ['rgb(49, 85, 170)', '22px', 'italic', true]);
  const select = (target, start, end) => target.evaluate((el, [start, end]) => {
    const range = document.createRange();
    range.setStart(el.firstChild, start);
    range.setEnd(el.firstChild, end);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    document.dispatchEvent(new Event('selectionchange'));
  }, [start, end]);
  const button = (style) => page.locator(`#previewEditorTools [data-inline-style=${style}]`);
  const toggle = page.locator('#previewToolsToggle');
  if (await toggle.getAttribute('aria-expanded') === 'false') await toggle.click();
  await select(mixed, 0, text.length);
  await button('underline').click();
  const underlined = paragraph.locator('strong > em > u');
  assert.equal(await underlined.textContent(), text);
  await button('strikethrough').click();
  assert.equal(await underlined.locator('del').textContent(), text);
  const code = canvas.locator('code').filter({ hasText: '前`中文字`末' });
  await select(code, 2, 5);
  await page.locator('#clearTextStyleBtn').click();
  const codeBlock = canvas.locator('p[data-md-block=paragraph]').filter({ hasText: '前`中文字`末' });
  const codeText = async () => (await codeBlock.locator('code').allTextContents()).join('');
  assert.equal(await codeText(), '前`中文字`末');
  await open();
  assert.equal(await underlined.locator('del').textContent(), text);
  assert.equal(await codeText(), '前`中文字`末');
}

async function verifyPaginatedListColor(page, { open, set, sourceIs }) {
  const label = 'Personal growth:';
  const sibling = 'Unselected text stays unchanged.';
  const labelHost = page.locator('#articleCanvas .list-item-text', { hasText: label });
  const swatch = page.locator('#previewEditorTools [data-text-color="#9f3f36"]');
  const selectLabel = async () => {
    await labelHost.scrollIntoViewIfNeeded();
    const { left, right, y } = await labelHost.evaluate((element, length) => {
      const range = document.createRange();
      range.setStart(element.firstChild, 0);
      range.setEnd(element.firstChild, length);
      const rect = range.getBoundingClientRect();
      return { left: rect.left + 1, right: rect.right - 1, y: (rect.top + rect.bottom) / 2 };
    }, label.length);
    await page.mouse.move(left, y);
    await page.mouse.down();
    await page.mouse.move(right, y, { steps: 10 });
    await page.mouse.up();
    assert.equal(await page.evaluate(() => getSelection().toString()), label);
  };
  const lines = Array.from({ length: 35 }, (_, index) =>
    `${index + 5}. ${index === 22 ? label : `Item ${index}:`} ${sibling} Each list item contains enough text to take up space in the preview.`);
  const draft = ['# List formatting', '', '## Second section', '', ...lines].join('\n');
  await set(draft);
  assert(await labelHost.evaluate((node) => node.closest('.article-list-continuation')));
  await selectLabel();
  await swatch.click();
  const coloredDraft = draft.replace(label, `{{text-style color=#9f3f36:${label}}}`);
  await sourceIs(coloredDraft);
  await open();
  const selectedColor = labelHost.locator('[data-md-text-color="#9f3f36"]');
  assert.equal(await selectedColor.textContent(), label);
  assert.equal(await selectedColor.evaluate((node) => getComputedStyle(node).color), 'rgb(159, 63, 54)');
  assert.equal(await labelHost.locator('.inline-text-style').count(), 1);
  assert.deepEqual(await page.locator('#articleCanvas .inline-list-marker-ordered').allTextContents(),
    lines.map((line) => line.split(' ')[0]));

  const longText = 'This long list item must retain its color even when the text is split across different pages. '.repeat(34).trim();
  const longDraft = `# Split list item\n\n5. {{text-style color=#355d4d:${longText}}}\n6. ${label} ${sibling}`;
  await set(longDraft);
  const pieces = page.locator('#articleCanvas .article-list-page-fragment[data-list-item-text-offset] .list-item-text');
  assert(await pieces.count() > 1);
  assert.equal((await pieces.locator('[data-md-text-color="#355d4d"]').allTextContents()).join(''), longText);
  await selectLabel();
  await page.locator('#previewTextColorInput').fill('#3155aa');
  assert.equal(await labelHost.locator('[data-md-text-color="#3155aa"]').textContent(), label);
  const firstPage = page.locator('#articleCanvas > .page-sheet').first();
  await firstPage.evaluate((node) => { node.dataset.beforeListReflow = 'true'; });
  await page.locator('#previewFontSizeSelect').selectOption('22');
  await page.waitForFunction(() => !document.querySelector('#articleCanvas > [data-before-list-reflow]'));
  assert.equal(await labelHost.locator('[data-md-text-size="22"]').textContent(), label);
  await page.locator('#clearTextStyleBtn').click();
  assert.equal(await labelHost.locator('.inline-text-style').count(), 0);
  const unstyled = (source) => source.replace(/\{\{text-style color=#[0-9a-f]{6}:(.*?)\}\}/g, '$1');
  assert.equal(unstyled(await page.locator('#markdownInput').inputValue()), unstyled(longDraft));
  await open();
  assert.equal(await labelHost.locator('.inline-text-style').count(), 0);
  assert.equal((await pieces.locator('[data-md-text-color="#355d4d"]').allTextContents()).join(''), longText);
}

async function verifyInspectorLayout(browser) {
  // A separate context lets us change themes, files and paper sizes without
  // leaking settings into the document/export checks below.
  const page = await browser.newPage();
  try {
    await page.goto(url);
    const section = async (tab, id) => {
      await page.locator(`#ribbonTab${tab}`).click();
      const trigger = page.locator(`[data-settings-section-trigger=${id}]`);
      if (await trigger.getAttribute('aria-expanded') === 'false') await trigger.click();
      return page.locator(`#${id}Body`);
    };
    const preview = page.locator('#articleCanvas');
    const heading = preview.locator('h1').first();
    const elementTrigger = page.locator('[data-settings-section-trigger=element]');
    await heading.dblclick();
    assert.equal(await elementTrigger.getAttribute('aria-expanded'), 'true');
    const rhythm = await section('Home', 'type');
    const slider = rhythm.locator('#lineHeightRange');
    const oldValue = await slider.inputValue();
    const oldPage = await preview.locator('.page-sheet').first().elementHandle();
    const box = await slider.boundingBox();
    await slider.click({ position: { x: box.width * 0.85, y: box.height / 2 } });
    assert.notEqual(await slider.inputValue(), oldValue);
    await page.waitForFunction((sheet) => !sheet.isConnected, oldPage);
    // Firefox reports the caret moving to the canvas root when the page is replaced.
    // Replay that notification so the check also catches regressions in Chromium.
    await preview.evaluate((canvas) => {
      window.getSelection().collapse(canvas, 0);
      document.dispatchEvent(new Event('selectionchange'));
    });
    assert(await rhythm.isVisible(), 'Preview reflow collapsed the reading rhythm section');
    const numberInput = rhythm.locator('#heading4LineHeightValue input');
    await numberInput.fill('1.8');
    await numberInput.press('Enter');
    assert.equal(await rhythm.locator('#heading4LineHeightRange').inputValue(), '1.8');
    assert(await rhythm.isVisible());
    await heading.click();
    assert.equal(await elementTrigger.getAttribute('aria-expanded'), 'true');

    const fits = async (body, width) => {
      const issues = await body.evaluate((root) => {
        const box = root.getBoundingClientRect();
        const errors = [];
        for (const el of root.querySelectorAll('.range-grid, .range-field, .range-title, .range-combo-input, .range-combo-unit, .cluster-note, .page-inline-tools, .page-inline-item, .page-inline-file-name, [role=group], button, .background-preset-label, .element-style-field')) {
          const r = el.getBoundingClientRect();
          if (!r.height) continue;
          if (r.width < 1 || r.left < box.left - 1 || r.right > box.right + 1 || el.scrollWidth > el.clientWidth + 1) {
            errors.push(el.id || el.className);
          }
        }
        return errors;
      });
      assert.deepEqual(issues, [], `${await body.getAttribute('id')} overflows at ${width}px: ${issues}`);
    };
    for (const width of [1440, 1180, 390, 320]) {
      await page.setViewportSize({ width, height: 800 });
      if (width < 1180) await page.locator('.workspace-tab[data-workspace-view=inspector]').click();
      const layout = await section('Layout', 'page');
      await fits(layout, width);
      const paper = layout.locator('.range-grid-page .range-field');
      assert.equal(await paper.count(), 6);
      for (const field of await paper.all()) {
        assert(await field.evaluate((el) => {
          const label = el.querySelector('.range-title');
          const rect = label.getBoundingClientRect();
          const number = el.querySelector('.range-value').getBoundingClientRect();
          return rect.height <= parseFloat(getComputedStyle(label).lineHeight) + 1 && rect.right <= number.left + 1;
        }), `Paper label wrapped or overlapped its value at ${width}px`);
      }
      const last = layout.locator('[data-background-preset]').last();
      await last.click();
      assert.equal(await last.getAttribute('aria-pressed'), 'true');
      const theme = await section('Design', 'theme');
      await fits(theme, width);
      const options = theme.locator('[data-theme-option]');
      assert.equal(await options.count(), 4);
      for (const option of await options.all()) {
        await option.click();
        assert.equal(await option.getAttribute('aria-pressed'), 'true');
      }
      for (const [tab, id] of [['Design', 'brush'], ['Design', 'advanced'], ['Home', 'type'], ['Home', 'spacing']]) {
        await fits(await section(tab, id), width);
      }
      if (width < 1180) await page.locator('.workspace-tab[data-workspace-view=preview]').click();
      if (await page.locator('#elementStylePanel').isHidden() || width < 1180) await page.locator('#inspectorToggle').click();
      else await page.locator('[data-settings-section-trigger=element]').click();
      await fits(page.locator('#elementBody'), width);
    }
    const layout = await section('Layout', 'page');
    const number = layout.locator('#pageWidthValue input');
    await number.fill('315');
    await number.press('Enter');
    assert.equal(await layout.locator('#pageWidthRange').inputValue(), '315');
    const name = 'a-long-name-for-an-uploaded-background-'.repeat(4) + '.png';
    const chooser = page.waitForEvent('filechooser');
    await layout.locator('#exportBackgroundInput').focus();
    await page.keyboard.press('Enter');
    await (await chooser).setFiles({ name, mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j1iUAAAAASUVORK5CYII=', 'base64') });
    await page.waitForFunction((name) => document.querySelector('#exportBackgroundName').textContent === name, name);
    await fits(layout, 320);
    await layout.locator('#clearExportBackgroundBtn').click();
  } finally { await page.close(); }
}

async function waitFor(predicate) {
  for (let i = 0; i < 100; i++) {
    if (predicate()) return;
    await new Promise((resolve) => setTimeout(resolve, 40));
  }
  throw new Error('Timed out waiting for test fixture');
}

run().catch((error) => { console.error(error); process.exitCode = 1; });
