import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { chromium } from 'playwright';
import { PNG } from 'playwright-core/lib/utilsBundle';

const origin = 'https://jx.7fa4.cn:8888';
const boardPath = '/progress/quiz';
const fill = (color) => `<div style="position:fixed;inset:50% 0 0;background:${color}"></div>`;
const contest = `<!doctype html><meta charset="utf-8"><a href="${boardPath}">查看进度</a>${fill('#102030')}`;
const shell = `<!doctype html><meta charset="utf-8"><main class="ui main container">
  <a href="/leave_seat">离座</a><div class="padding" id="table-0"></div></main>${fill('#c0d0e0')}
  <script>fetch('/progress/contest_table/html' + location.search).then(async r => {
    if (r.ok) document.querySelector('#table-0').innerHTML = await r.text();
  })</script>`;
const table =
  '<table class="ui table"><tbody id="tbody-0"><tr id="title-0"><td>排序</td></tr></tbody></table>';

for (const product of ['Asterveil', 'Asterveil Pro']) {
  const context = await chromium.launchPersistentContext('', {
    executablePath: process.env.CHROME_PATH || chromium.executablePath(),
    headless: true,
    args: ['--enable-unsafe-extension-debugging'],
    ignoreDefaultArgs: ['--disable-extensions', '--disable-back-forward-cache'],
    reducedMotion: product === 'Asterveil' ? 'reduce' : 'no-preference',
  });
  try {
    const cdp = await context.browser().newBrowserCDPSession();
    await cdp.send('Extensions.loadUnpacked', { path: resolve('.output', product) });
    const documentResponse = Promise.withResolvers();
    const boardResponse = Promise.withResolvers();
    const imageResponse = Promise.withResolvers();
    let documents = 0;
    let boards = 0;
    await context.route(`${origin}/**`, async (route) => {
      const path = new URL(route.request().url()).pathname;
      let body = '';
      if (path === '/contest/1') body = contest;
      if (path === '/leave_seat')
        body = `<!doctype html><meta charset="utf-8"><img src="/late-image" alt="">${fill('#404040')}`;
      if (path === '/late-image') {
        await imageResponse.promise;
        return route.fulfill({
          contentType: 'image/svg+xml',
          body: '<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>',
        });
      }
      if (path === boardPath) {
        documents++;
        await documentResponse.promise;
        body = shell;
      }
      if (path === '/progress/contest_table/html') {
        if (new URL(route.request().url()).searchParams.has('failure'))
          return route.fulfill({ status: 503, body: '' });
        boards++;
        await boardResponse.promise;
        body = table;
      }
      await route.fulfill({ contentType: 'text/html; charset=utf-8', body });
    });
    const page = await context.newPage();
    page.setDefaultTimeout(5000);
    const tab = await context.newCDPSession(page);
    async function frame() {
      const { data } = await tab.send('Page.captureScreenshot');
      const { width, height, data: pixels } = PNG.sync.read(Buffer.from(data, 'base64'));
      const at = (x, y) =>
        pixels.subarray(4 * (y * width + x), 4 * (y * width + x) + 3).toString('hex');
      return { main: at(20, height - 30), top: at(4, 0) };
    }
    await page.goto(`${origin}/contest/1`);
    const open = page.getByRole('button', { name: `打开 ${product} 设置` });
    await open.click();
    const setting = page.getByRole('switch', { name: '加载进度条' });
    await page.locator('#controls:enabled').waitFor({ state: 'attached' });
    assert.equal(await setting.isChecked(), true);
    await page
      .locator(
        '[data-module-id="ui-polish"] + [data-module-id="navigation-progress"] + #ranking-filter-mode',
      )
      .waitFor();
    await page.keyboard.press('Escape');
    await page.getByRole('dialog').waitFor({ state: 'hidden' });
    const before = await frame();
    assert.equal(before.main, '102030');
    const request = page.waitForRequest((r) => new URL(r.url()).pathname === boardPath);
    await page.getByRole('link', { name: '查看进度' }).click({ noWaitAfter: true });
    await request;
    const release = setTimeout(documentResponse.resolve, 1500);
    const leaving = await frame();
    assert.equal(leaving.main, before.main);
    assert.notEqual(leaving.top, before.top);
    documentResponse.resolve();
    clearTimeout(release);
    await page.waitForURL(`**${boardPath}`);
    await page.locator('.asterveil-ranking-loading').waitFor({ state: 'attached' });
    await page.waitForFunction(() =>
      document.documentElement.hasAttribute('data-asterveil-arriving'),
    );
    await page.evaluate(() => document.activeViewTransition?.ready);
    if (product === 'Asterveil')
      await page.waitForFunction(
        () => document.querySelector('.asterveil-ranking-loading button')?.hidden === false,
        undefined,
        { timeout: 14000 },
      );
    const waiting = await frame();
    assert.equal(waiting.main, before.main, 'old contest remains visible while board data loads');
    assert.equal(waiting.top, leaving.top, 'progress line remains above the outgoing snapshot');
    boardResponse.resolve();
    await page.getByRole('progressbar').waitFor({ state: 'detached' });
    await page.waitForFunction(() => !document.activeViewTransition);
    assert.equal((await frame()).main, 'c0d0e0');
    assert.deepEqual([documents, boards], [1, 1]);
    await page.getByRole('link', { name: '离座' }).click({ noWaitAfter: true });
    await page.waitForURL('**/leave_seat', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(
      () =>
        !!document.activeViewTransition &&
        document.documentElement.hasAttribute('data-asterveil-arriving'),
    );
    await page.evaluate(() => document.activeViewTransition.ready);
    assert.equal((await frame()).main, 'c0d0e0', 'ordinary navigation waits for page load');
    imageResponse.resolve();
    await page.waitForFunction(() => !document.activeViewTransition);
    assert.equal((await frame()).main, '404040');
    await page.goBack({ waitUntil: 'commit' });
    await page.waitForSelector('#title-0');
    await page.goBack({ waitUntil: 'commit' });
    await open.waitFor();
    assert.equal(await page.getByRole('progressbar').count(), 0);
    await open.click();
    assert.equal(await setting.isChecked(), true);
    await setting.uncheck();
    await page.keyboard.press('Escape');
    await page.getByRole('link', { name: '查看进度' }).click();
    await page.locator('#title-0').waitFor();
    assert.equal(await page.getByRole('progressbar').count(), 0);
    await open.click();
    await page.locator('#controls:enabled').waitFor({ state: 'attached' });
    assert.equal(await setting.isChecked(), false);
    await setting.check();
    await page.keyboard.press('Escape');
    await page.getByRole('dialog').waitFor({ state: 'hidden' });
    await page.evaluate(() => location.assign('/progress/quiz?failure'));
    await page.waitForURL('**/quiz?failure');
    await page.locator('.asterveil-ranking-loading').waitFor();
    await page.waitForFunction(
      () =>
        !document.activeViewTransition && !document.querySelector('#asterveil-navigation-progress'),
    );
    console.log(`${product} passed navigation, pixels, settings, history and request count checks`);
  } finally {
    await context.close();
  }
}
