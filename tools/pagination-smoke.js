const assert = require('node:assert/strict');
const { chromium } = require('playwright-core');

async function main() {
  const browser = await chromium.launch({ channel: process.env.SMOKE_BROWSER || 'msedge' });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    await page.goto(process.env.SMOKE_BASE_URL || 'http://127.0.0.1:3217');
    await page.locator('#articleCanvas > .page-sheet').first().waitFor({ state: 'attached' });
    const result = await page.evaluate(async () => {
      await document.fonts.ready;
      const options = {
        mode: 'article', layoutPreset: 'article-cherry-ink', pageWidth: 210, pageHeight: 210,
        pageMarginTop: 14, pageMarginBottom: 14, pageHeaderEnabled: true,
      };
      const source = document.createElement('article');
      const render = (opts) => buildPaginatedPreview(source, { ...options, ...opts }, 'Pagination').element;
      const inspect = (opts, read) => {
        const preview = render(opts);
        document.body.appendChild(preview);
        try {
          return read([...preview.children]);
        } finally {
          preview.remove();
        }
      };
      const bodyEnd = (sheet) => Math.min(
        sheet.querySelector('.page-sheet-body').getBoundingClientRect().bottom,
        sheet.querySelector('.page-sheet-footer').getBoundingClientRect().top,
      );
      const available = (opts) => inspect(opts, ([sheet]) => (
        bodyEnd(sheet) - sheet.querySelector('.page-sheet-article').getBoundingClientRect().top
      ));
      const rows = [...'甲乙丙丁戊己庚辛'].map((name, i) => `**${i + 1}**：${name}`);
      // Only 24 text characters, but eight rendered rows. Leave room for the heading and some rows.
      const markdown = ['### 亮点表达', '', ...rows].join('\n');
      source.innerHTML = `<div style="height:${available({}) - 185}px">前文</div>`
        + LayoutForXhsMarkdown.renderMarkdownToHtml(markdown, options)
        + '<hr><hr><p>下一节</p><hr>';
      source.querySelector('p').style.cssText = 'font-size:20px!important;line-height:30px!important';
      const rowMarkup = source.querySelector('p').innerHTML;
      const measureRows = (opts) => inspect(opts, (sheets) => {
        const fragments = sheets.flatMap((sheet) => [...sheet.querySelectorAll('.article-paragraph-page-fragment')]);
        const merged = createMergedParagraphFromPaginatedFragments(fragments);
        const articles = sheets.map((sheet) => sheet.querySelector('.page-sheet-article'));
        return {
          pageRows: articles.map((article) => [...article.querySelectorAll('p strong')].map((term) => term.textContent)),
          headings: articles.map((article) => Boolean(article.querySelector('h3'))),
          trailingText: articles.at(-1).textContent,
          merged: merged?.innerHTML,
          startsWithBreak: fragments.some((p) => p.classList.contains('article-paragraph-continuation') && p.firstChild?.nodeName === 'BR'),
          contentFits: articles.every((article, i) => article.getBoundingClientRect().bottom <= bodyEnd(sheets[i])),
        };
      });
      const split = measureRows({ paginationStrategy: 'split-first' });
      const whole = measureRows({ paginationStrategy: 'block-first' });
      const exportedHtml = await buildExportDocumentHtml(source, { ...options, paginationStrategy: 'split-first' });
      const exportedDoc = new DOMParser().parseFromString(exportedHtml, 'text/html');
      const exportedRows = [...exportedDoc.querySelectorAll('.page-sheet-article')]
        .map((article) => [...article.querySelectorAll('p strong')].map((term) => term.textContent));
      source.replaceChildren();
      const zero = { pageMarginBottom: 0 };
      const capacity = available(zero);
      source.innerHTML = `<div style="height:${capacity - 31}px">前文</div>`
        + '<p style="margin:0!important;line-height:24px!important">页尾一行</p>';
      const zeroMargin = inspect(zero, (sheets) => ({
        pageCount: sheets.length,
        fits: sheets.every((sheet) => sheet.querySelector('.page-sheet-article').getBoundingClientRect().bottom <= bodyEnd(sheet)),
      }));
      return { split, whole, zeroMargin, rowMarkup, exportedRows };
    });
    const expectedRows = ['1', '2', '3', '4', '5', '6', '7', '8'];
    assert.deepEqual(result.zeroMargin, { pageCount: 1, fits: true }, 'Use the space above the actual footer when bottom margin is zero');
    assert.deepEqual(result.split.headings, [true, false, false]);
    assert(result.split.pageRows[0].length >= 3, 'Fill the available space with multiple whole rows');
    assert(result.split.pageRows[1].length > 0, 'Keep only the remaining rows on the next page');
    assert.deepEqual(result.split.pageRows.flat(), expectedRows);
    assert.deepEqual(result.exportedRows, result.split.pageRows, 'HTML export keeps the same page breaks');
    assert.equal(result.split.trailingText, '下一节');
    assert.equal(result.split.merged, result.rowMarkup, 'Preserve hard line breaks and inline markup when merging');
    assert.equal(result.split.startsWithBreak, false, 'A continuation should not start with an artificial blank line');
    assert.equal(result.split.contentFits, true);
    assert.deepEqual(result.whole.pageRows, [[], expectedRows, []]);
    assert.deepEqual(result.whole.headings, [false, true, false]);
    console.log('Pagination smoke passed');
  } finally {
    await browser.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
