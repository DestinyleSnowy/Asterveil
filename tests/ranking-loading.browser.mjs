import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { chromium } from 'playwright';

const origin = 'https://jx.7fa4.cn:8888';
const contest = '/contest/1';
const boardUrl = '/progress/quiz?tables=%5B1%5D';
const shell = `<!doctype html><html lang="zh"><meta charset="utf-8"><style>
  body{margin:0;padding-top:60px;font:14px system-ui}.ui.main.container{max-width:1100px;margin:auto}
  .ui.button{display:inline-block}.padding{padding-inline:14px}
</style><main class="ui main container">
  <div class="ui toggle checkbox" id="auto_update"><input type="checkbox">自动更新</div>
  <div class="padding"><form class="ui form" id="progress-board-filters">
    <div class="fields"><div class="field"><label for="board-school">联盟校</label>
    <select id="board-school"><option>全部联盟校</option></select></div></div></form></div>
  <div class="padding" id="table-0"> </div><div style="height:200px"></div><footer>7FA4</footer>
</main><script>
  fetch('/progress/contest_table/html').then(r=>r.text()).then(html=>document.querySelector('#table-0').innerHTML=html);
</script></html>`;
const board = `<div class="padding"><div class="ui button dropdown">选项</div><h1>模测榜单</h1>
  <table class="ui table"><tbody id="tbody-0"><tr id="title-0"><td>排序</td><td>昵称</td>
  <td><a href="?sort=school_oifc">学校</a></td><td>时年</td><td>总分</td><td>A</td><td>B</td><td>C</td></tr>
  <tr id="line-0-1"><td>1</td><td>用户</td><td>甲校</td><td>高一</td><td>300</td><td>100</td><td>100</td><td>100</td></tr></tbody></table></div>`;

for (const product of ['Asterveil', 'Asterveil Pro']) {
  const context = await chromium.launchPersistentContext('', {
    executablePath: process.env.CHROME_PATH || chromium.executablePath(),
    headless: true,
    args: ['--enable-unsafe-extension-debugging'],
    ignoreDefaultArgs: ['--disable-extensions'],
    reducedMotion: 'reduce',
  });
  try {
    const cdp = await context.browser().newBrowserCDPSession();
    await cdp.send('Extensions.loadUnpacked', { path: resolve('.output', product) });
    const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));
    let revision = 0;
    const settings = (mode, enabled = true) =>
      worker.evaluate(
        ({ mode, enabled, revision }) =>
          chrome.storage.local.set({
            'asterveil:settings': {
              schemaVersion: 1,
              revision,
              enabled,
              rankingFilterMode: mode,
              colorMode: 'light',
              modules: {
                'ui-polish': true,
                'navigation-progress': false,
                'user-names': false,
                'local-avatars': false,
                homework: false,
              },
            },
          }),
        { mode, enabled, revision: ++revision },
      );

    const page = await context.newPage();
    page.setDefaultTimeout(6000);
    let response;
    await context.route(`${origin}/**`, async (route) => {
      const path = new URL(route.request().url()).pathname;
      const body =
        path === contest
          ? `<a href="${boardUrl}">查看进度</a>`
          : path === '/progress/quiz'
            ? shell
            : path === '/progress/contest_table/html'
              ? await response.promise
              : '';
      if (body === null) return route.abort('failed');
      await route.fulfill({ contentType: 'text/html; charset=utf-8', body });
    });
    const loading = page.getByRole('status').filter({ hasText: '正在加载榜单' });
    const native = page.locator('#progress-board-filters');
    const autoUpdate = page.locator('#auto_update');
    const open = async () => {
      response = Promise.withResolvers();
      await page.goto(`${origin}${contest}`);
      await page.getByRole('link', { name: '查看进度' }).click();
      await loading.waitFor();
      assert.equal(await native.isVisible(), false);
      assert.equal(await autoUpdate.isVisible(), false);
      assert.equal(
        await page.evaluate(
          () => document.querySelector('footer').getBoundingClientRect().top >= innerHeight,
        ),
        true,
      );
    };
    for (const mode of ['classic', 'native']) {
      await settings(mode);
      await open();
      if (mode === 'classic') {
        const retry = page.getByRole('button', { name: '重新加载' });
        assert.equal(await retry.isVisible(), false);
        response.resolve(null);
        await retry.waitFor({ timeout: 14000 });
        response = Promise.withResolvers();
        await Promise.all([page.waitForEvent('domcontentloaded'), retry.click()]);
        await loading.waitFor();
      }
      response.resolve(board);
      const panel = mode === 'native' ? '#progress-board-filters' : '.asterveil-ranking-filters';
      await page.locator(`h1 + ${panel} + table`).waitFor();
      assert.equal(await loading.count(), 0);
      assert.equal(await autoUpdate.isVisible(), true);
      assert.equal(await native.isVisible(), mode === 'native');
    }
    await open();
    response.resolve('<p role="alert">无法读取榜单</p>');
    await page.getByRole('alert').waitFor();
    await native.waitFor();
    assert.equal(await loading.count(), 0);

    await open();
    await settings('native', false);
    await native.waitFor();
    assert.equal(await loading.count(), 0);
    response.resolve(board);
    await page.locator('#title-0').waitFor();

    console.log(
      `${product} passed delayed navigation, native/classic filters, retry, error and disable checks`,
    );
  } finally {
    await context.close();
  }
}
