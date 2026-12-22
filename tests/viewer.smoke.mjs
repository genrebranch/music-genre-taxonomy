// Browser smoke test for the tree viewer. Runs in chromium and webkit.
// Usage: node tests/viewer.smoke.mjs   (needs _site: npm run build:site)
import { chromium, webkit } from 'playwright';
import { serve } from './serve.mjs';
import { readFileSync } from 'node:fs';

// The genre count comes from the data file, so a data release needs no test edit.
const GENRES = JSON.parse(readFileSync(new URL('../data/taxonomy.json', import.meta.url), 'utf8')).nodes.length;
const server = await serve();
const BASE = server.url;
let failures = 0;
const fail = (m) => { failures++; console.log('  FAIL ' + m); };
const ok = (c, m) => { if (!c) fail(m); else console.log('  ok   ' + m); };

const HUES = { chalk: 'rgb(244, 242, 236)', frost: 'rgb(232, 240, 247)', slate: 'rgb(25, 25, 26)', dusk: 'rgb(16, 22, 42)',
  press: 'rgb(255, 249, 236)', acid: 'rgb(17, 19, 15)', cobalt: 'rgb(16, 42, 195)', grove: 'rgb(237, 246, 235)', orchid: 'rgb(40, 25, 46)', mono: 'rgb(255, 255, 255)' };
const INFO = ['about', 'method', 'licence', 'privacy', 'accessibility'];
const HOSTS = { Wikipedia: 'www.wikidata.org', Wikidata: 'www.wikidata.org', MusicBrainz: 'musicbrainz.org', Discogs: 'www.discogs.com', 'Beatport search': 'www.beatport.com' };

// A page that records console errors, page errors and non-local requests.
async function newPage(ctx, errs) {
  const page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  page.on('request', (r) => {
    const u = r.url();
    if (!u.startsWith(BASE + '/') && !u.startsWith('data:') && !u.startsWith('blob:') && u !== 'about:blank') errs.push('external request: ' + u);
  });
  return page;
}
const ready = (page) => page.waitForFunction(() => window.__tree && window.__tree.ready, null, { timeout: 20000 });
const cardName = (page) => page.locator('#card h2').innerText();

async function run(name, type) {
  console.log(`\n== ${name} ==`);
  const browser = await type.launch();
  const errs = [];
  try {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, colorScheme: 'light' });
    const page = await newPage(ctx, errs);
    await page.goto(BASE + '/');
    await ready(page);

    // tree renders
    await page.click('#lvl');
    const labels = await page.locator('#nodes g.node text').count();
    ok(labels > 100, `tree shows ${labels} node labels after "Open one more level"`);
    await page.click('#shut'); await page.waitForTimeout(500);   // closed genres fade out before they leave the page
    ok((await page.locator('#nodes g.node').count()) < labels, '"Close all" shrinks the tree');

    { // shell: key, first-use tip, text size, keyboard
      const p5 = await ctx.newPage();
      await p5.goto(BASE + '/'); await p5.waitForFunction(() => window.__tree && window.__tree.ready);
      ok(await p5.isVisible('#tip') && !(await p5.isVisible('#keyBody')), 'first visit: the tip shows and the key is closed');
      await p5.click('#keyBtn');
      ok(await p5.isVisible('#keyBody') && (await p5.locator('#keyBody li.only-tree:visible').count()) === 8 && (await p5.locator('#keyBody li.only-cloud:visible').count()) === 0, 'the key opens and lists the 8 tree marks');
      await p5.click('#tipOk'); await p5.reload(); await p5.waitForFunction(() => window.__tree && window.__tree.ready);
      ok(!(await p5.isVisible('#tip')) && await p5.isVisible('#keyBody'), 'the closed tip and the open key are kept after a reload');
      const fs = () => p5.evaluate(() => parseFloat(getComputedStyle(document.querySelector('#nodes g.node:not(.sel):not(.open) text')).fontSize));
      const f0 = await fs(); await p5.click('#opts'); await p5.selectOption('#fs', '17'); await p5.keyboard.press('Escape');
      ok(f0 === 13 && (await fs()) === 17, `text size option changes the names from ${f0} to 17 px`);
      ok((await p5.locator('#nodes g.node[tabindex="0"]').count()) === 1, 'the tree is one tab stop');
      await p5.locator('#nodes g.node.sel').focus();
      const lab = () => p5.evaluate(() => document.activeElement.getAttribute('aria-label'));
      const a0 = await lab(); await p5.keyboard.press('ArrowDown'); const a1 = await lab(); await p5.keyboard.press('ArrowUp');
      ok(a1 !== a0 && (await lab()) === a0, `Arrow Down and Up move the focus in the column (${a0} > ${a1})`);
      const openN = () => p5.evaluate(() => d3.selectAll('#nodes g.node:not(.out)').data().filter(d => d.depth && d.children).length);
      const o0 = await openN(); await p5.keyboard.press('ArrowLeft');
      ok((await lab()).startsWith('All genres') && (await openN()) === o0 && o0 > 0, 'Arrow Left goes to the parent and closes no level');
      { // Escape closes the deepest open level for each press, then clears the selection; depths come from the page
        await p5.goto(BASE + '/?g=acid-techno'); await p5.waitForFunction(() => window.__tree && window.__tree.ready); await p5.waitForTimeout(300);
        const st = () => p5.evaluate(() => { const o = d3.selectAll('#nodes g.node:not(.out)').data().filter(d => d.depth && d.children), s = d3.select('#nodes g.node.sel');
          return { deep: o.length ? Math.max(...o.map(d => d.depth)) : 0, sel: s.empty() ? -1 : s.datum().depth }; });
        const s0 = await st(); let good = s0.deep >= 3 && s0.sel === s0.deep + 1, n = 0, s1 = s0;
        while (s1.deep > 0 && n < 12) { await p5.locator('#svg').focus().catch(() => {}); await p5.keyboard.press('Escape'); await p5.waitForTimeout(700); const s2 = await st(); good = good && s2.deep === s1.deep - 1 && s2.sel === Math.min(s1.sel, s1.deep); s1 = s2; n++; }
        ok(good && n === s0.deep, `Escape closes one level for each press (${n} presses from level ${s0.deep}) and the selection moves up`);
        await p5.keyboard.press('Escape'); await p5.waitForTimeout(500);
        ok((await st()).sel === -1 && await p5.locator('#card').isHidden(), 'Escape with no open level clears the selection');
      }
      { // Shift+Escape closes the open genres that do not lead to the selected genre
        await p5.goto(BASE + '/?g=acid-techno'); await p5.waitForFunction(() => window.__tree && window.__tree.ready); await p5.waitForTimeout(300);
        const off = () => p5.evaluate(() => { const s = d3.select('#nodes g.node.sel').datum(), keep = new Set(s.ancestors().concat(s.descendants()));
          const o = d3.selectAll('#nodes g.node:not(.out)').data().filter(d => d.depth && d.children); return { other: o.filter(d => !keep.has(d)).length, path: o.filter(d => keep.has(d)).length }; });
        const b0 = await off(); await p5.keyboard.press('Shift+Escape'); await p5.waitForTimeout(700); const b1 = await off();
        ok(b0.other > 0 && b1.other === 0 && b1.path === b0.path && b1.path > 0, `Shift+Escape closes the other open genres (${b0.other}) and keeps the path (${b1.path})`);
      }
      { // a click on an empty area clears the selection; a click on a genre does not
        await p5.goto(BASE + '/?g=techno'); await p5.waitForFunction(() => window.__tree && window.__tree.ready); await p5.waitForTimeout(900);
        const had = await p5.locator('#nodes g.node.sel').count();
        const pt = await p5.evaluate(() => { const r = document.querySelector('#svg').getBoundingClientRect();   // a point where the tree area itself is on top
          for (let y = r.top + 20; y < r.bottom - 20; y += 24) for (let x = r.left + 12; x < r.right - 12; x += 24) if (document.elementFromPoint(x, y).id === 'svg') return [x, y];
          return null; });
        await p5.mouse.click(pt[0], pt[1]); await p5.waitForTimeout(500);
        ok(had === 1 && (await p5.locator('#nodes g.node.sel').count()) === 0 && await p5.locator('#card').isHidden(), 'a click on an empty area clears the selection');
      }
      await p5.close();
    }

    { // sort order and the open and close animation
      const p6 = await ctx.newPage();
      await p6.goto(BASE + '/?g=techno'); await p6.waitForFunction(() => window.__tree && window.__tree.ready); await p6.waitForTimeout(900);
      const kids = () => p6.evaluate(() => { const t = d3.select('#nodes g.node.sel').datum(); return (t._kids || []).map((c) => c.data.name); });   // Techno is selected, not opened
      const top = () => p6.evaluate(() => d3.select('#nodes g.node').datum().children.map((c) => c.data.name));
      const k0 = await kids(), t0 = await top();
      await p6.click('#opts'); await p6.selectOption('#sort', 'za'); await p6.waitForTimeout(700);
      const k1 = await kids(), t1 = await top();
      ok(k0.length > 3 && k1.join('|') === k0.slice().reverse().join('|'), `order Z to A reverses the ${k0.length} sub-genres of Techno`);
      ok(t1[t1.length - 1] === 'No parent and no child' && t0[t0.length - 1] === 'No parent and no child', '"No parent and no child" stays last in each order');
      await p6.selectOption('#sort', 'tag'); await p6.waitForTimeout(700);
      const tags = await p6.evaluate(() => d3.select('#nodes g.node.sel').datum()._kids.map((c) => (c.data.ref.tag ? 1 : 0)).join(''));
      ok(/^1*0*$/.test(tags) && tags.includes('1'), `order "Main genres first" puts main genres first (${tags})`);
      await p6.reload(); await p6.waitForFunction(() => window.__tree && window.__tree.ready);
      ok((await p6.inputValue('#sort')) === 'tag', 'the order is kept after a reload');
      await p6.goto(BASE + '/'); await p6.waitForFunction(() => window.__tree && window.__tree.ready); await p6.waitForTimeout(400);
      const closed = p6.locator('#nodes g.node.shut', { hasText: 'Rock' }).first();
      const n0 = await p6.locator('#nodes g.node:not(.out)').count();
      await closed.dispatchEvent('click');
      const mid = await p6.evaluate(() => Array.from(document.querySelectorAll('#nodes g.node:not(.out)')).filter((g) => g.style.opacity === '0').length);
      await p6.waitForTimeout(1200);
      const end = await p6.evaluate(() => ({ n: document.querySelectorAll('#nodes g.node:not(.out)').length, hidden: Array.from(document.querySelectorAll('#nodes g.node')).filter((g) => g.style.opacity !== '').length,
        off: Array.from(document.querySelectorAll('#nodes g.node')).filter((g) => { const d = d3.select(g).datum(); const m = g.getAttribute('transform').match(/-?[\d.]+/g).map(Number); return Math.abs(m[0] - d.y) > 0.01 || Math.abs(m[1] - d.x) > 0.01; }).length }));
      ok(mid > 3 && end.n === n0 + mid, `open: ${mid} new sub-genres start hidden while the space opens`);
      ok(end.hidden === 0 && end.off === 0, 'open: at the end every genre is shown and is at its layout place');
      const fan = await p6.evaluate(() => { const d = d3.select('#nodes g.node.sel').datum(), ids = new Set(d.children.map((c) => c.data.id));
        const st = d3.selectAll('#links path:not(.out)').filter((l) => ids.has(l.target.data.id)).nodes().map((n) => n.getAttribute('d').match(/^M(-?[\d.]+),(-?[\d.]+)/).slice(1).map(Number));
        return { n: ids.size, xs: new Set(st.map((a) => a[0])).size, ys: new Set(st.map((a) => a[1])).size, spine: (document.querySelector('#nodes g.node.sel path.spine').getAttribute('d') || '').length }; });
      ok(fan.xs === 1 && fan.ys === fan.n && fan.spine > 10, `lines: ${fan.n} sub-genres leave one spine at ${fan.ys} different heights, so no two lines overlap`);
      await p6.locator('#nodes g.node.sel').dispatchEvent('click'); await p6.waitForTimeout(1200);
      ok((await p6.locator('#nodes g.node').count()) === n0, 'close: the sub-genres leave the page');
      await p6.close();
    }

    // search, then CLICK a result
    for (const [typed, want] of [['K Pop', 'K-pop'], ['kpop', 'K-pop'], ['drum & bass', 'Drum n Bass'], ['Drum and Bass', 'Drum n Bass'], ['ye ye', 'Yé-Yé'], ['r&b', 'R&b']]) {
      await page.fill('#q', typed);
      ok((await page.locator('#hits button span').first().textContent()) === want, `search "${typed}" lists ${want} first`);
    }
    await page.fill('#q', 'techno');
    const hit = page.locator('#hits button').filter({ hasText: /^Techno/ }).first();
    await hit.waitFor();
    await hit.click();
    { // the search journey: one step for each level, SEARCH_STEP_MS apart; the path comes from the page
      const t0 = Date.now();
      const j = await page.evaluate(() => ({ step: window.SEARCH_STEP_MS, on: window.travelling, sel: (d3.select('#nodes g.node.sel').datum() || {data:{}}).data.name }));
      const zk = () => page.evaluate(() => d3.zoomTransform(document.querySelector('#svg')).k);
      await page.waitForTimeout(j.step); const kFar = await zk();
      await page.waitForFunction(() => !window.travelling, null, { timeout: 60000 });
      const levels = await page.evaluate(() => d3.select('#nodes g.node.sel').datum().depth);
      const took = Date.now() - t0;
      ok(j.on && j.sel !== 'Techno', `the search journey starts on a parent level (${j.sel})`);
      await page.waitForTimeout(200); const kNear = await zk();
      ok(kFar < kNear * 0.8, `the journey zooms out first, then in (${kFar.toFixed(2)}x, then ${kNear.toFixed(2)}x)`);
      const tr = await page.evaluate(() => {
        const ink = getComputedStyle(document.documentElement).getPropertyValue('--ink').trim();
        const probe = document.createElement('i'); probe.style.color = ink; document.body.append(probe); const rgb = getComputedStyle(probe).color; probe.remove();
        const links = [...document.querySelectorAll('#links path.trail:not(.out)')];
        return { links: links.length, same: links.every(e => getComputedStyle(e).stroke === rgb),
                 traces: [...document.querySelectorAll('#nodes g.node:not(.out) path.trace')].filter(e => e.getAttribute('d')).length };
      });
      ok(tr.links === levels && tr.traces === levels && tr.same, `the path from the root to the selected genre has the highlight colour (${tr.links} links, ${tr.traces} traces, ${levels} levels)`);
      ok(levels > 1 && Math.abs(took - levels * j.step) < 900, `the journey takes ${j.step} ms for each of ${levels} levels (${took} ms)`);
    }
    await page.locator('#card:not([hidden])').waitFor();
    ok((await cardName(page)) === 'Techno', 'clicking a search result shows the Techno card');
    { // a search result opens the found genre SEARCH_OPEN levels down; the count comes from the page
      const r = await page.evaluate(() => {
        const s = d3.select('#nodes g.node.sel').datum(), n = window.SEARCH_OPEN;
        const want = s.descendants().filter(d => d._kids && d.depth < s.depth + n);
        return { n, want: want.length, open: want.filter(d => d.children).length };
      });
      ok(r.n >= 3 && r.want > 1 && r.open === r.want, `a search result opens ${r.n} levels below the found genre (${r.open} of ${r.want} open)`);
    }
    const par = await page.locator('#card dl').innerText();
    ok(/Parents/.test(par) && /Electronic/.test(par), 'card lists its parents (Electronic)');
    ok(page.url().endsWith('?g=techno'), 'URL updated to ?g=techno');
    {
      const parts = await page.locator('#crumbs button, #crumbs b').allTextContents();
      ok(parts[0] === 'All genres' && parts.length >= 3 && parts[parts.length - 1] === 'Techno', `breadcrumb ends at Techno (${parts.join(' > ')})`);
      await page.locator('#crumbs button').nth(1).click();
      ok((await cardName(page)) === parts[1], `breadcrumb click selects ${parts[1]}`);
      await page.fill('#q', 'techno'); await page.locator('#hits button').first().click();
      await page.waitForFunction(() => !window.travelling, null, { timeout: 60000 });   // the search journey ends
    }
    ok(await page.locator('#nodes g.node.sel').count() === 1, 'the selected node is drawn');
    ok(await page.locator('#card a.page').getAttribute('href') === 'genre/techno.html', 'card links to the genre page');
    {
      const sug1 = await page.locator('#card a.sug').getAttribute('href');
      ok(/template=suggest-link\.yml/.test(sug1) && /child=techno(&|$)/.test(sug1), 'card has a suggest link for techno');
      await page.fill('#q', 'house');
      const h2 = page.locator('#hits button').filter({ hasText: /^House/ }).first();
      await h2.waitFor();
      await h2.click();
      await page.waitForFunction((old) => { const a = document.querySelector('#card a.sug'); return a && a.getAttribute('href') !== old; }, sug1);
      const sug2 = await page.locator('#card a.sug').getAttribute('href');
      ok(/template=suggest-link\.yml/.test(sug2) && !/child=techno(&|$)/.test(sug2), 'suggest link follows the selected genre');
    }

    // card links
    const links = await page.locator('#card .links a').evaluateAll((as) => as.map((a) => ({ t: a.textContent.replace(' ↗', ''), h: a.href, target: a.target, rel: a.rel })));
    ok(links.length >= 4, `card has ${links.length} external links`);
    for (const l of links) {
      const u = new URL(l.h);
      ok(l.target === '_blank' && /noopener/.test(l.rel) && u.protocol === 'https:' && u.host === HOSTS[l.t], `link ${l.t} -> ${u.host}`);
    }

    // keyboard: results reachable
    await page.fill('#q', 'ambient');
    await page.focus('#q');
    await page.keyboard.press('ArrowDown');
    ok(await page.evaluate(() => document.activeElement.closest('#hits') !== null), 'ArrowDown moves focus into the results');
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => !window.travelling, null, { timeout: 60000 });   // the search journey ends
    ok((await cardName(page)).toLowerCase().startsWith('ambient'), 'Enter on a result opens its card');

    { // tree start view: root at one third of the width; then the point cloud view
      const p2 = await ctx.newPage();
      await p2.goto(BASE + '/'); await p2.waitForFunction(() => window.__tree && window.__tree.ready); await p2.waitForTimeout(300);
      const rx = await p2.evaluate(() => { const r = document.querySelector('#nodes g.node[aria-label^="All genres"] circle').getBoundingClientRect(); return (r.left + r.right) / 2 / window.innerWidth; });
      ok(Math.abs(rx - 1 / 3) < 0.01, `tree root is at one third of the width (${rx.toFixed(3)})`);
      ok((await cardName(p2)) === 'Pop', 'default genre is Pop');
      await p2.click('#modeCloud'); await p2.waitForTimeout(900);
      const c = await p2.evaluate(() => { const b = document.querySelector('#cloud').getBoundingClientRect(), s = document.querySelector('#svg').getBoundingClientRect();
        return { n: document.querySelectorAll('#cloud circle.dot').length, dx: (b.left + b.right) / 2 - (s.left + s.right) / 2, dy: (b.top + b.bottom) / 2 - (s.top + s.bottom) / 2,
          treeHidden: getComputedStyle(document.querySelector('#nodes')).display === 'none', sel: document.querySelectorAll('#cloud circle.dot.sel').length }; });
      ok(c.n === GENRES && c.treeHidden, `point cloud shows one dot per genre and hides the tree (${c.n} of ${GENRES})`);
      ok(Math.abs(c.dx) < 3 && Math.abs(c.dy) < 3, `point cloud centre is at the page centre (${c.dx.toFixed(1)}, ${c.dy.toFixed(1)})`);
      ok(c.sel === 1, 'point cloud marks the selected genre');
      const vis = () => p2.evaluate(() => Array.from(document.querySelectorAll('#cloud circle.dot.root')).filter((e) => getComputedStyle(e).display !== 'none').length);
      ok((await vis()) === 1, 'root genres are hidden at the start; the selected root (Pop) still shows');
      await p2.click('#opts'); await p2.check('#roots'); await p2.waitForTimeout(500);
      { const v = await vis(); ok(v > 20 && v < 100, `the "Show root genres" box shows the root genres that have sub-genres (${v})`); }
      await p2.uncheck('#roots'); await p2.click('#opts'); await p2.waitForTimeout(500);
      await p2.fill('#q', 'K Pop'); await p2.locator('#hits button').first().click(); await p2.waitForTimeout(800);
      ok((await cardName(p2)) === 'K-pop' && (await p2.locator('#cloud text.lab.sel').textContent()) === 'K-pop', 'search works in the point cloud');
      await p2.locator('#cloud circle.dot.tag:not(.root):not(.sel)').first().dispatchEvent('click');
      ok((await cardName(p2)) !== 'K-pop', 'a click on a dot opens its card');
      ok(p2.url().includes('view=cloud'), 'the address keeps view=cloud');
      await p2.goto(BASE + '/?g=techno&view=cloud'); await p2.waitForFunction(() => window.__tree && window.__tree.ready); await p2.waitForTimeout(700);
      ok((await p2.getAttribute('#modeCloud', 'aria-pressed')) === 'true' && (await cardName(p2)) === 'Techno', '?g=techno&view=cloud opens the cloud on Techno');
      await p2.click('#modeTree');
      ok(await p2.evaluate(() => getComputedStyle(document.querySelector('#nodes')).display !== 'none' && getComputedStyle(document.querySelector('#cloud')).display === 'none'), 'tree view comes back');
      await p2.close();
    }
    { // follow selection and the zoom slider
      const p3 = await ctx.newPage();
      await p3.goto(BASE + '/'); await p3.waitForFunction(() => window.__tree && window.__tree.ready);
      const K = () => p3.evaluate(() => d3.zoomTransform(document.querySelector('#svg')).k);
      const X = () => p3.evaluate(() => { const t = d3.zoomTransform(document.querySelector('#svg')); return Math.round(t.x) + ',' + Math.round(t.y); });
      await p3.click('#opts');   // the options panel holds Follow and Zoom
      ok((await p3.isChecked('#follow')) && (await p3.isVisible('#zoomLvl')), 'Follow selection is on at the start and the zoom slider shows');
      await p3.fill('#q', 'techno'); await p3.locator('#hits button').first().click();
      await p3.waitForFunction(() => !window.travelling); await p3.waitForTimeout((await p3.evaluate(() => window.SEARCH_STEP_MS)) + 300);   // the journey ends, then the last pan
      let k = await K(); ok(Math.abs(k - 1.29) < 0.05, `follow zooms to the slider default (${k.toFixed(2)}x)`);
      await p3.evaluate(() => { const e = document.getElementById('zoomLvl'); e.value = 100; e.dispatchEvent(new Event('input', { bubbles: true })); }); await p3.waitForTimeout(600);
      k = await K(); ok(Math.abs(k - 3) < 0.05, `slider at the top end gives 3x (${k.toFixed(2)}x)`);
      const before = await X();
      await p3.locator('#nodes g.node', { hasText: 'Moombahton' }).first().dispatchEvent('click'); await p3.waitForTimeout(600);
      ok((await cardName(p3)) === 'Moombahton' && (await X()) !== before, 'a click on a genre moves the view to it');
      await p3.click('#opts'); await p3.uncheck('#follow');
      ok(!(await p3.isVisible('#zoomLvl')), 'Follow off hides the slider');
      const still = await X();
      await p3.locator('#nodes g.node', { hasText: 'Nortec' }).first().dispatchEvent('click'); await p3.waitForTimeout(600);
      ok((await cardName(p3)) === 'Nortec' && (await X()) === still, 'Follow off: a click selects but does not move the view');
      await p3.close();
    }
    // hues (start in dark so Auto = Slate and every pick differs from the last)
    await page.emulateMedia({ colorScheme: 'dark' });
    let last = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    await page.click('#opts');   // the theme menu is in the options panel
    for (const [h, bg] of Object.entries(HUES)) {
      await page.selectOption('#hue', h);
      const now = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
      ok(now === bg && now !== last, `hue ${h}: background ${now}`);
      last = now;
    }
    await page.selectOption('#hue', '');
    await page.keyboard.press('Escape');
    await page.emulateMedia({ colorScheme: 'light' });
    ok((await page.evaluate(() => getComputedStyle(document.body).backgroundColor)) === HUES.chalk, 'Auto in light = Chalk');
    await page.emulateMedia({ colorScheme: 'dark' });
    ok((await page.evaluate(() => getComputedStyle(document.body).backgroundColor)) === HUES.slate, 'Auto in dark = Slate');
    await page.emulateMedia({ colorScheme: 'light' });
    await page.evaluate(() => localStorage.clear());

    // deep links
    await page.goto(BASE + '/?g=acid-house');
    await ready(page);
    await page.locator('#card:not([hidden])').waitFor();
    ok((await cardName(page)) === 'Acid House', 'deep link ?g=acid-house shows Acid House');
    await page.goto(BASE + '/?g=' + encodeURIComponent('yé-yé'));
    await ready(page);
    await page.locator('#card:not([hidden])').waitFor();
    ok((await page.locator('#card code').innerText()) === 'yé-yé', 'non-ASCII deep link yé-yé works');
    await page.goto(BASE + '/?g=no-such-genre');
    await ready(page);
    ok(await page.locator('#card').isHidden(), 'unknown ?g= leaves the card closed');

    // wheel zoom
    await page.goto(BASE + '/');
    await ready(page);
    const t0 = await page.locator('#view').getAttribute('transform');
    await page.mouse.move(640, 400);
    await page.mouse.wheel(0, -400);
    await page.waitForTimeout(300);
    const t1 = await page.locator('#view').getAttribute('transform');
    ok(t0 !== t1, 'wheel changes the zoom transform');
    await page.mouse.move(560, 300);   // clear of the key (bottom left) and the card (top right)
    await page.mouse.down();
    await page.mouse.move(640, 340, { steps: 5 });
    await page.mouse.up();
    ok((await page.locator('#view').getAttribute('transform')) !== t1, 'mouse drag pans the tree');

    // genre page
    const r = await page.goto(BASE + '/genre/techno.html');
    ok(r.status() === 200, 'genre page loads');
    const ld = await page.locator('script[type="application/ld+json"]').evaluateAll((s) => s.map((x) => JSON.parse(x.textContent)));
    ok(ld.some((j) => j['@type'] === 'DefinedTerm' && j.name === 'Techno') && ld.some((j) => j['@type'] === 'BreadcrumbList'), 'JSON-LD parses (DefinedTerm, BreadcrumbList)');
    ok((await page.locator('h1').innerText()) === 'Techno', 'genre page h1');
    { // one row per genre on a genre page; every source stays, under its genre
      const D = JSON.parse(readFileSync(new URL('../data/taxonomy.json', import.meta.url), 'utf8'));
      const up = D.links.filter((l) => l.child === 'psytrance'), down = new Set(D.links.filter((l) => l.parent === 'psytrance').map((l) => l.child));
      await page.goto(BASE + '/genre/psytrance.html');
      const pg = await page.evaluate(() => ({ parents: document.querySelectorAll('ul.parents > li').length, ev: document.querySelectorAll('ul.parents ul.ev > li').length,
        subs: Array.from(document.querySelectorAll('ul.cols a')).map((a) => a.getAttribute('href')) }));
      ok(pg.parents === new Set(up.map((l) => l.parent)).size && pg.ev === up.length, `genre page: ${pg.parents} parent genres, with all ${pg.ev} sources under them`);
      ok(pg.subs.length === down.size && new Set(pg.subs).size === down.size, `genre page: ${pg.subs.length} sub-genres, each listed once`);
      await page.goto(BASE + '/'); await ready(page);
      const lone = await page.evaluate(() => d3.select('#nodes g.node').datum()._kids.find((c) => c.data.id === '*lone')._kids.map((c) => c.data.id));
      const linked = new Set(D.links.flatMap((l) => [l.child, l.parent])), iso = D.nodes.filter((n) => !linked.has(n.key)).map((n) => n.key);
      ok(lone.length === iso.length && lone.every((k) => iso.includes(k)), `viewer: "No parent and no child" holds the ${iso.length} isolated genres of the data (${lone.length})`);
      await page.goto(BASE + '/genre/techno.html');
    }
    {
      const sh = await page.locator('main a', { hasText: 'Suggest a parent for this genre' }).getAttribute('href');
      ok(/template=suggest-link\.yml/.test(sh) && /child=techno(&|$)/.test(sh) && /change=Add\+a\+parent/.test(sh), 'genre page has the prefilled suggest link');
      const sa = await page.goto(BASE + '/genre/acid-house.html');
      ok(sa.status() === 200 && /child=acid-house(&|$)/.test(await page.locator('main a', { hasText: 'Suggest a parent' }).getAttribute('href')), 'acid-house page suggest link uses child=acid-house');
      await page.goto(BASE + '/genre/techno.html');
    }
    await page.click('text=Open in the tree viewer');
    await ready(page);
    await page.locator('#card:not([hidden])').waitFor();
    ok(page.url().endsWith('/?g=techno') && (await cardName(page)) === 'Techno', '"Open in the tree viewer" opens Techno');
    const r2 = await page.goto(BASE + '/genre/' + encodeURIComponent('yé-yé') + '.html');
    ok(r2.status() === 200, 'non-ASCII genre page loads');
    const r3 = await page.goto(BASE + '/genre/');
    ok(r3.status() === 200 && (await page.locator('main li a').count()) > 2000, 'genre index lists all genres');

    // sitemap
    const sm = await (await fetch(BASE + '/sitemap.xml')).text();
    const n = (sm.match(/<loc>/g) || []).length;
    ok(n === GENRES + 2 + INFO.length, `sitemap.xml holds ${n} URLs: one per genre, the home page, the A to Z page and ${INFO.length} information pages`);
    ok(INFO.every((i) => sm.includes(`<loc>https://genrebranch.com/${i}.html</loc>`)), 'sitemap.xml lists each information page');

    { // information pages: one h1, shared nav, no external request, stored theme
      const bg = (pg) => pg.evaluate(() => getComputedStyle(document.body).backgroundColor);
      for (const i of INFO.concat(['404'])) {
        const r = await page.goto(BASE + `/${i}.html`);
        const info = await page.evaluate(() => ({ h1: document.querySelectorAll('h1').length,
          cur: document.querySelectorAll('nav[aria-label="Main"] a[aria-current="page"]').length, links: document.querySelectorAll('nav[aria-label="Main"] a').length,
          skip: !!document.querySelector('a.skip[href="#main"]') && !!document.querySelector('main#main'), brand: document.querySelector('.site').innerText.startsWith('Genre Branch'),
          noindex: !!document.querySelector('meta[name="robots"][content="noindex"]') }));
        ok(r.status() === 200 && info.h1 === 1 && info.links === 7 && info.skip && info.brand, `${i}.html: 200, one h1, 7 nav links, skip link, brand`);
        ok(i === '404' ? info.cur === 0 && info.noindex : info.cur === 1 && !info.noindex, `${i}.html: aria-current ${i === '404' ? 'absent, noindex' : 'on the current page'}`);
      }
      await page.goto(BASE + '/licence.html');
      ok((await page.locator('main').innerText()).includes('© 2026 Genre Branch contributors'), 'licence page holds the copyright line');
      // the Theme menu holds the ten themes; the same stored choice gives the same background on every page type
      await page.goto(BASE + '/'); await ready(page);
      const vals = await page.$$eval('#hue option', (o) => o.map((x) => x.value).filter(Boolean));
      ok(JSON.stringify(vals) === JSON.stringify(Object.keys(HUES)), `Theme menu lists ${vals.length} themes: ${vals.join(' ')}`);
      for (const h of ['dusk', 'cobalt']) {
        await page.evaluate((v) => localStorage.setItem('hue', v), h);
        await page.goto(BASE + '/'); await ready(page);
        const vb = await bg(page);
        const seen = [];
        for (const u of ['/genre/techno.html', '/genre/', '/about.html']) { await page.goto(BASE + u); seen.push(await bg(page)); }
        ok(vb === HUES[h] && seen.every((x) => x === vb), `stored theme ${h}: viewer and generated pages share ${vb}`);
      }
      await page.evaluate(() => localStorage.setItem('fs', '17'));
      await page.goto(BASE + '/about.html');
      ok((await page.evaluate(() => parseFloat(getComputedStyle(document.body).fontSize))) > 20, 'stored text size Largest enlarges a generated page');
      await page.evaluate(() => { localStorage.removeItem('hue'); localStorage.removeItem('fs'); });
    }

    // data failure message (its own errors are expected)
    const bad = await ctx.newPage();
    await bad.route('**/data/taxonomy.json', (rt) => rt.abort());
    await bad.goto(BASE + '/');
    await bad.locator('#msg.on').waitFor();
    ok(/could not be loaded/.test(await bad.locator('#msg').innerText()), 'failed fetch shows a clear message');
    await bad.close();
    await ctx.close();

    // mobile
    const mctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
    const m = await newPage(mctx, errs);
    await m.goto(BASE + '/');
    await ready(m);
    const noOverflow = () => m.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth && document.body.scrollWidth <= window.innerWidth);
    ok(await noOverflow(), 'mobile: no horizontal overflow');
    await m.tap('#opts');   // the theme menu is in the options panel
    for (const sel of ['#q', '#hue', '#opts', '#modeTree', '#modeCloud', '#fit', '#lvl', '#shut', '#zin', '#zout']) {
      const b = await m.locator(sel).boundingBox();
      ok(b && b.height >= 43.5 && b.x >= 0 && b.x + b.width <= 390.5, `mobile: ${sel} is ${Math.round(b.height)} px high and inside the screen`);
    }
    await m.fill('#q', 'techno');
    const mh = m.locator('#hits button').filter({ hasText: /^Techno/ }).first();
    await mh.waitFor();
    await mh.tap();
    await m.waitForFunction(() => !window.travelling, null, { timeout: 60000 });   // the search journey ends
    await m.locator('#card:not([hidden])').waitFor();
    const cb = await m.locator('#card').boundingBox();
    ok(cb.x >= 0 && cb.x + cb.width <= 390.5 && cb.y + cb.height <= 844.5 && cb.y > 150, `mobile: card is a bottom sheet (${Math.round(cb.width)}x${Math.round(cb.height)})`);
    ok((await cardName(m)) === 'Techno', 'mobile: card shows Techno after a tap');
    const lb = await m.locator('#card .links a').evaluateAll((as) => as.map((a) => a.getBoundingClientRect().height));
    ok(lb.every((h) => h >= 43.5), 'mobile: card links are at least 44 px high');
    const xb = await m.locator('#card .x').boundingBox();
    ok(xb.height >= 43.5 && xb.width >= 43.5, 'mobile: close button is 44 px');
    ok(await noOverflow(), 'mobile: no horizontal overflow with the card open');
    await mctx.close();

    { // search from a deep genre to a far branch: the journey shows the root, then goes down; depths come from the page
      const jp = await browser.newPage({ viewport: { width: 1280, height: 800 } });
      await jp.goto(BASE + '/?g=acid-techno'); await jp.waitForFunction(() => window.__tree && window.__tree.ready);
      const from = await jp.evaluate(() => d3.select('#nodes g.node.sel').datum().depth);
      await jp.fill('#q', 'k-pop'); const t0 = Date.now(); await jp.locator('#hits button').first().click();
      const st = await jp.evaluate(() => ({ on: window.travelling, sel: document.querySelectorAll('#nodes g.node.sel').length, step: window.SEARCH_STEP_MS, max: window.SEARCH_UP_MAX }));
      await jp.waitForFunction(() => !window.travelling, null, { timeout: 60000 });
      const took = Date.now() - t0, to = await jp.evaluate(() => d3.select('#nodes g.node.sel').datum().depth);
      ok(from > st.max + 1 && st.on && st.sel === 0, `a search far up the tree starts at the root (from level ${from}, no genre selected at the start)`);
      ok(Math.abs(took - (to + 1) * st.step) < 900, `the journey from the root takes one step for the root and one for each of ${to} levels (${took} ms)`);
      await jp.close();
    }
    { // the tagline under the name is as wide as the name, in the viewer and in a generated page
      const tp = await browser.newPage({ viewport: { width: 1280, height: 800 } });
      for (const path of ['/', '/about.html']) {
        await tp.goto(BASE + path); await tp.waitForTimeout(200);
        const w = await tp.evaluate(() => ({ n: document.querySelector('.nm').getBoundingClientRect().width, t: document.querySelector('.tag').getBoundingClientRect().width }));
        ok(w.n > 20 && Math.abs(w.n - w.t) < 1.5, `${path}: the tagline is as wide as the name (${w.n.toFixed(1)} and ${w.t.toFixed(1)} px)`);
      }
      await tp.close();
    }
    { // the icon files: each link in the viewer and in a genre page gives a file
      const ip = await browser.newPage();
      for (const path of ['/', '/genre/techno.html']) {
        await ip.goto(BASE + path);
        const hrefs = await ip.evaluate(() => [...document.querySelectorAll('link[rel~="icon"], link[rel="apple-touch-icon"]')].map(l => l.href));
        const bad = [];
        for (const h of hrefs) { const r = await ip.request.get(h); if (r.status() !== 200) bad.push(h); }
        ok(hrefs.length === 4 && bad.length === 0, `${path} has 4 icon links and each gives a file${bad.length ? ': ' + bad.join(' ') : ''}`);
      }
      await ip.close();
    }
    { // meta data: one page of each type has its own title and description, the live canonical, JSON-LD that parses
      const LIVE = 'https://genrebranch.com';
      const DATA = JSON.parse(readFileSync(new URL('../data/taxonomy.json', import.meta.url), 'utf8'));
      const types = { viewer: '/', genre: '/genre/techno.html', 'a-z': '/genre/', about: '/about.html', method: '/method.html', licence: '/licence.html', privacy: '/privacy.html', accessibility: '/accessibility.html' };
      const mp = await browser.newPage();
      const seen = { title: new Map(), description: new Map() };
      for (const [type, path] of Object.entries(types)) {
        await mp.goto(BASE + path);
        const m = await mp.evaluate(() => {
          const c = (q) => document.querySelector(q)?.getAttribute('content') ?? null;
          return { title: document.title, description: c('meta[name=description]'), canon: document.querySelector('link[rel=canonical]')?.href, lang: document.documentElement.lang,
            h1: document.querySelectorAll('h1').length, ogUrl: c('meta[property="og:url"]'), ogTitle: c('meta[property="og:title"]'), ogDesc: c('meta[property="og:description"]'),
            ogImage: c('meta[property="og:image"]'), ogAlt: c('meta[property="og:image:alt"]'), ogLocale: c('meta[property="og:locale"]'), card: c('meta[name="twitter:card"]'),
            alt: [...document.querySelectorAll('link[rel=alternate][type="application/json"]')].map((l) => l.href),
            imgNoAlt: [...document.querySelectorAll('img')].filter((i) => !i.alt).length,
            svgOpen: [...document.querySelectorAll('svg')].filter((v) => v.getAttribute('aria-hidden') !== 'true' && !v.getAttribute('role')).length,
            ld: [...document.querySelectorAll('script[type="application/ld+json"]')].map((x) => x.textContent) };
        });
        ok(m.title && m.title.length <= 60 && m.description && m.description.length >= 110 && m.description.length <= 160, `${type}: title (${m.title?.length}) and description (${m.description?.length}) have a sane length`);
        for (const k of ['title', 'description']) { const prev = seen[k].get(m[k]); ok(!prev, `${type}: ${k} differs from ${prev || 'the other types'}`); seen[k].set(m[k], type); }
        ok(m.canon === LIVE + path, `${type}: canonical is ${LIVE + path} (got ${m.canon})`);
        ok(m.ogUrl === LIVE + path && m.ogTitle && m.ogDesc && (type === 'viewer' || (m.ogTitle === m.title && m.ogDesc === m.description)) && m.ogImage === LIVE + '/og.png' && m.ogAlt && m.ogLocale && m.card && m.lang === 'en' && m.h1 === 1, `${type}: lang, one h1, Open Graph and Twitter tags are complete`);
        ok(m.alt.includes(LIVE + '/data/taxonomy.json'), `${type}: head links the JSON data file`);
        ok(m.imgNoAlt === 0 && m.svgOpen === 0, `${type}: images have alt text, decorative SVG is aria-hidden`);
        let parsed = [];
        try { parsed = m.ld.map((t) => JSON.parse(t)); } catch (e) { fail(`${type}: JSON-LD does not parse: ${e.message}`); }
        ok(parsed.length >= 1 && parsed.every((j) => j['@context'] === 'https://schema.org' && j['@type']), `${type}: ${parsed.length} JSON-LD block(s) parse (${parsed.map((j) => j['@type']).join(', ')})`);
        if (type === 'viewer') {
          const ds = parsed.find((j) => j['@type'] === 'Dataset');
          ok(parsed.some((j) => j['@type'] === 'WebSite' && j.name === 'Genre Branch'), 'viewer: JSON-LD has a WebSite block');
          ok(ds && ds.version === DATA.version && ds.license === 'https://creativecommons.org/licenses/by/4.0/' && ds.creator.name === 'Genre Branch contributors' && ds.sameAs.length >= 1, 'viewer: Dataset version equals the data file version, with licence, creator and repository');
          ok(ds && ds.description.includes(DATA.nodes.length.toLocaleString('en-US')) && ds.distribution.some((d) => d.encodingFormat === 'application/json') && ds.distribution.filter((d) => d.encodingFormat === 'text/csv').length >= 3, 'viewer: Dataset names the genre count and has JSON and CSV downloads');
          for (const d of ds.distribution) ok((await mp.request.get(d.contentUrl.replace(LIVE, BASE))).status() === 200, `viewer: Dataset download ${d.contentUrl} gives a file`);
        }
        if (type === 'genre') ok(parsed.some((j) => j['@type'] === 'DefinedTerm' && j.inDefinedTermSet && j.sameAs?.length) && parsed.some((j) => j['@type'] === 'BreadcrumbList'), 'genre: DefinedTerm with a term set and sameAs, and BreadcrumbList');
        if (INFO.includes(type)) ok(parsed[0].isPartOf && parsed[0].isPartOf['@id'].startsWith(LIVE), `${type}: JSON-LD page is part of the WebSite`);
      }
      for (const f of ['/llms.txt', '/llms-full.txt', '/sitemap.xml', '/robots.txt', '/schema/taxonomy.schema.json']) ok((await mp.request.get(BASE + f)).status() === 200, `${f} returns 200`);
      const robots = await (await mp.request.get(BASE + '/robots.txt')).text();
      ok(robots.includes('Sitemap: ' + LIVE + '/sitemap.xml'), 'robots.txt names the sitemap');
      const sm = await (await mp.request.get(BASE + '/sitemap.xml')).text();
      const locs = [...sm.matchAll(/<loc>(.*?)<\/loc>/g)].map((x) => x[1]);
      ok(locs.length === DATA.nodes.length + 2 + INFO.length && new Set(locs).size === locs.length && locs.every((u) => u.startsWith(LIVE + '/')) && !locs.some((u) => u.includes('404')), `sitemap: ${locs.length} unique absolute addresses (genres from the data, home, A to Z, information pages), no 404`);
      const lms = [...sm.matchAll(/<lastmod>(.*?)<\/lastmod>/g)].map((x) => x[1]);
      ok(lms.every((d) => /^\d{4}-\d\d-\d\d$/.test(d)) && lms.length === DATA.nodes.length + 1, `sitemap: ${lms.length} lastmod values, each a date, on the genre pages and the A to Z page`);
      await mp.close();
    }
    ok(errs.length === 0, `no console errors, page errors or external requests${errs.length ? ': ' + errs.join(' | ') : ''}`);
  } catch (e) {
    fail(`${name}: ${e.message}`);
    if (errs.length) console.log('  collected: ' + errs.join(' | '));
  } finally {
    await browser.close();
  }
}

try {
  await run('chromium', chromium);
  await run('webkit', webkit);
} finally {
  server.stop();
}
console.log(failures ? `\n${failures} FAILED` : '\nALL PASSED');
process.exit(failures ? 1 : 0);
