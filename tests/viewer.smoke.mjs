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
  press: 'rgb(255, 249, 236)', acid: 'rgb(17, 19, 15)', cobalt: 'rgb(16, 42, 195)', grove: 'rgb(237, 246, 235)', orchid: 'rgb(40, 25, 46)', mono: 'rgb(255, 255, 255)',
  hcl: 'rgb(252, 252, 252)', hcd: 'rgb(0, 0, 0)', safe: 'rgb(255, 253, 248)' };
// WCAG contrast from two #rrggbb strings.
const lum = (h) => { const c = h.trim().slice(1).match(/../g).map((x) => parseInt(x, 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const INFO = ['about', 'method', 'faq', 'licence', 'privacy', 'accessibility', 'disclaimer'];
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
// Pick an order from the bar menu by its visible name.
const pickOrder = async (page, name) => { await page.click('#qOrder'); await page.click('#ordMenu li:text-is("' + name + '")'); };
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
      const f0 = await fs(); await p5.click('#qLarger'); await p5.click('#qLarger');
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
        { // at the top level Escape zooms to show all: the same view as the Fit button
          const view = () => p5.evaluate(() => { const t = d3.zoomTransform(document.querySelector('#svg')); return [t.k, t.x, t.y]; });
          await p5.waitForTimeout(700); const v0 = await view();
          await p5.click('#fit'); await p5.waitForTimeout(700); const v1 = await view();
          ok(v0.every((n, i) => Math.abs(n - v1[i]) < 1), `Escape at the top level zooms to show all (${v0[0].toFixed(2)}x)`);
        }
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
      await pickOrder(p6, 'Z to A'); await p6.waitForTimeout(700);
      const k1 = await kids(), t1 = await top();
      ok(k0.length > 3 && k1.join('|') === k0.slice().reverse().join('|'), `order Z to A reverses the ${k0.length} sub-genres of Techno`);
      ok(t1[t1.length - 1] === 'No parent and no child' && t0[t0.length - 1] === 'No parent and no child', '"No parent and no child" stays last in each order');
      await pickOrder(p6, 'Main genres first'); await p6.waitForTimeout(700);
      const tags = await p6.evaluate(() => d3.select('#nodes g.node.sel').datum()._kids.map((c) => (c.data.ref.tag ? 1 : 0)).join(''));
      ok(/^1*0*$/.test(tags) && tags.includes('1'), `order "Main genres first" puts main genres first (${tags})`);
      await p6.reload(); await p6.waitForFunction(() => window.__tree && window.__tree.ready);
      ok((await p6.inputValue('#sort')) === 'tag', 'the order is kept after a reload');
      await p6.goto(BASE + '/'); await p6.waitForFunction(() => window.__tree && window.__tree.ready); await p6.waitForTimeout(400);
      const closed = p6.locator('#nodes g.node.shut', { hasText: 'Rock' }).first();
      const n0 = await p6.locator('#nodes g.node:not(.out)').count();
      const sel0 = await p6.evaluate(() => d3.select('#nodes g.node.sel').datum().data.name);
      await closed.locator('circle.tog').dispatchEvent('click');   // the mark opens the level
      const mid = await p6.evaluate(() => Array.from(document.querySelectorAll('#nodes g.node:not(.out)')).filter((g) => g.style.opacity === '0').length);
      await p6.waitForTimeout(1200);
      const end = await p6.evaluate(() => ({ n: document.querySelectorAll('#nodes g.node:not(.out)').length, hidden: Array.from(document.querySelectorAll('#nodes g.node')).filter((g) => g.style.opacity !== '').length,
        off: Array.from(document.querySelectorAll('#nodes g.node')).filter((g) => { const d = d3.select(g).datum(); const m = g.getAttribute('transform').match(/-?[\d.]+/g).map(Number); return Math.abs(m[0] - d.y) > 0.01 || Math.abs(m[1] - d.x) > 0.01; }).length }));
      ok(mid > 3 && end.n === n0 + mid, `open: ${mid} new sub-genres start hidden while the space opens`);
      ok(end.hidden === 0 && end.off === 0, 'open: at the end every genre is shown and is at its layout place');
      ok((await p6.evaluate(() => d3.select('#nodes g.node.sel').datum().data.name)) === sel0 && sel0 !== 'Rock', `click split: the mark opens Rock and the selection stays on ${sel0}`);
      const rock = p6.locator('#nodes g.node.open[aria-label^="Rock"]').first();
      await rock.evaluate((g) => g.setAttribute('data-t', 'rock'));
      const fan = await p6.evaluate(() => { const d = d3.select('#nodes g.node[data-t=rock]').datum(), ids = new Set(d.children.map((c) => c.data.id));
        const st = d3.selectAll('#links path:not(.out)').filter((l) => ids.has(l.target.data.id)).nodes().map((n) => n.getAttribute('d').match(/^M(-?[\d.]+),(-?[\d.]+)/).slice(1).map(Number));
        return { n: ids.size, xs: new Set(st.map((a) => a[0])).size, ys: new Set(st.map((a) => a[1])).size, spine: (document.querySelector('#nodes g.node[data-t=rock] path.spine').getAttribute('d') || '').length }; });
      ok(fan.xs === 1 && fan.ys === fan.n && fan.spine > 10, `lines: ${fan.n} sub-genres leave one spine at ${fan.ys} different heights, so no two lines overlap`);
      await rock.locator('circle.tog').dispatchEvent('click'); await p6.waitForTimeout(1200);
      ok((await p6.locator('#nodes g.node').count()) === n0, 'close: the sub-genres leave the page');
      { // click split: the name selects and does not open; Enter selects and does not open; a closing branch takes the selection up
        const st = () => p6.evaluate(() => { const s = d3.select('#nodes g.node.sel').datum(); return { sel: s.data.name, open: !!s.children, n: document.querySelectorAll('#nodes g.node:not(.out)').length }; });
        const rk = p6.locator('#nodes g.node.shut[aria-label^="Rock"]').first();
        await rk.locator('text').dispatchEvent('click'); await p6.waitForTimeout(900);
        let s = await st();
        ok(s.sel === 'Rock' && !s.open && s.n === n0 && (await cardName(p6)) === 'Rock', `click split: a click on the name selects Rock and does not open it (${s.n} genres shown)`);
        await p6.locator('#nodes g.node.sel').focus(); await p6.keyboard.press('ArrowUp'); await p6.keyboard.press('Enter'); await p6.waitForTimeout(900);
        s = await st();
        ok(s.sel !== 'Rock' && !s.open && s.n === n0, `click split: Enter selects ${s.sel} and does not open it`);
        await p6.keyboard.press('ArrowRight'); await p6.waitForTimeout(1200);
        s = await st();
        ok(s.open && s.n > n0, 'click split: Arrow Right opens the selected genre');
        const par = s.sel;
        await p6.keyboard.press('ArrowRight'); await p6.keyboard.press('Enter'); await p6.waitForTimeout(900);   // select its first sub-genre
        const child = (await st()).sel;
        await p6.locator('#nodes g.node.open[aria-label^="' + par + '"] circle.tog').first().dispatchEvent('click'); await p6.waitForTimeout(1200);
        s = await st();
        ok(child !== par && s.sel === par && !s.open && s.n === n0 && (await cardName(p6)) === par, `click split: closing ${par} moves the selection from ${child} up to ${par}`);
        const tg = await p6.evaluate(() => { const k = document.querySelector('#nodes g.node.kids circle.tog'), l = document.querySelector('#nodes g.node:not(.kids) circle.tog'); return { r: +k.getAttribute('r'), kid: getComputedStyle(k).display, leaf: l ? getComputedStyle(l).display : 'none' }; });
        ok(tg.r >= 10 && tg.kid !== 'none' && tg.leaf === 'none', `click split: the mark has a click area of radius ${tg.r} and a genre with no sub-genres has none`);
      }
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
    { // More info: closed at the start, links and actions stay visible, rows toggle, state persists
      const vis = (sel) => page.locator(sel).first().isVisible();
      ok(await page.evaluate(() => !document.querySelector('#card details.more').open && localStorage.getItem('more') === null), 'More info drop-down is closed at the start');
      ok(await vis('#card .links a') && await vis('#card a.page') && await vis('#card a.sug') && await vis('#card .note'), 'links and both actions are visible while More info is closed');
      ok(!(await vis('#card dl')) && !(await vis('#card .jump')), 'card rows are hidden while More info is closed');
      await page.click('#card summary');
      await page.waitForFunction(() => localStorage.getItem('more') === '1', null, { timeout: 3000 }).catch(() => {});   // the toggle event stores it a moment later
      ok(await vis('#card dl') && await vis('#card .jump') && await page.evaluate(() => localStorage.getItem('more') === '1'), 'card rows show when More info is open, and the state is stored');
      await page.fill('#q', 'house');
      const hh = page.locator('#hits button').filter({ hasText: /^House/ }).first();
      await hh.waitFor(); await hh.click();
      await page.waitForFunction(() => !window.travelling, null, { timeout: 60000 });
      ok(await page.evaluate(() => document.querySelector('#card details.more').open), 'More info stays open when another genre is selected');
      await page.reload(); await ready(page);
      await page.fill('#q', 'techno'); await page.locator('#hits button').filter({ hasText: /^Techno/ }).first().click();
      await page.waitForFunction(() => !window.travelling, null, { timeout: 60000 });
      ok(await page.evaluate(() => document.querySelector('#card details.more').open), 'More info stays open after a reload');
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
    { // footer: counts line, grouped navigation, shared brand type, hover, contrast; path-row steps share the type
      const f = await page.evaluate(() => {
        const q = (s) => document.querySelector(s), foot = q('footer.foot'), meta = q('#meta'), nav = q('footer.foot nav');
        const cs = (e) => { const c = getComputedStyle(e); return [c.fontFamily, c.fontWeight, (parseFloat(c.letterSpacing) / parseFloat(c.fontSize)).toFixed(2) + 'em'].join('|'); };   // spacing in em: the size differs
        return { inFoot: foot.contains(meta), inHead: !!q('header.bar #meta'), above: meta.getBoundingClientRect().bottom <= nav.getBoundingClientRect().top + 1,
          text: meta.textContent, hrefs: [...nav.querySelectorAll('a')].map((a) => a.getAttribute('href')), labels: [...nav.querySelectorAll('.gl')].map((e) => e.textContent),
          navLabel: nav.getAttribute('aria-label'), nm: cs(q('.nm')), link: cs(nav.querySelector('a')), step: cs(q('#crumbs button')),
          lineH: parseFloat(getComputedStyle(foot).lineHeight) || 0, fh: foot.getBoundingClientRect().height, padV: parseFloat(getComputedStyle(foot).paddingTop) + parseFloat(getComputedStyle(foot).paddingBottom),
          rows: [meta, nav].map((e) => e.getBoundingClientRect().height), note: !!q('.foot-top .note') && q('.foot-top .note').textContent.startsWith('Not affiliated'),
          pageW: document.documentElement.scrollWidth <= window.innerWidth };
      });
      ok(f.inFoot && !f.inHead && f.above, 'footer: the counts line is in the footer, above the links, and the header has none');
      ok(f.text.startsWith(GENRES.toLocaleString('en-US') + ' genres'), `footer: the counts line starts with the genre count from the data (${f.text.slice(0, 40)})`);
      ok(f.hrefs.length === 12 && ['genre/', 'data/taxonomy.json', 'about.html', 'method.html', 'faq.html', 'about.html#contribute', 'licence.html', 'privacy.html', 'accessibility.html', 'disclaimer.html'].every((h) => f.hrefs.includes(h))
        && f.hrefs.filter((h) => h.startsWith('https://github.com/genrebranch/music-genre-taxonomy')).length === 2, `footer: all 12 links are present (${f.hrefs.length})`);
      ok(f.navLabel === 'Site' && f.labels.join(',') === 'Explore,Project,Legal,GitHub', `footer: the nav has four group labels (${f.labels.join(',')})`);
      ok(f.note, 'footer: the not-affiliated note is on the counts line');
      ok(f.link === f.nm && f.step === f.nm, `footer links and path steps share the site name type (${f.nm})`);
      ok(f.fh <= f.padV + 2 * Math.max(f.rows[1], f.lineH) + 8 && f.rows[1] < 2 * Math.max(f.lineH, 20), `footer: two lines at 1280 px (${Math.round(f.fh)} px high; counts line ${Math.round(f.rows[0])}, links ${Math.round(f.rows[1])})`);
      const sty = (sel) => page.evaluate((s) => { const c = getComputedStyle(document.querySelector(s)); return [c.color, c.backgroundColor, c.boxShadow, c.textDecorationLine].join('|'); }, sel);
      for (const [label, sel] of [['footer link', 'footer.foot nav a'], ['path step', '#crumbs button']]) {
        await page.mouse.move(0, 400); const a0 = await sty(sel);
        const bb = await page.locator(sel).first().boundingBox(); await page.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2); await page.waitForTimeout(150);
        const a1 = await sty(sel);
        ok(a0 !== a1, `${label}: hover changes colour, background or outline (${a0} -> ${a1})`);
        await page.mouse.move(0, 400);
      }
      const hc = await page.evaluate(() => { const r = document.documentElement, old = r.getAttribute('data-hue'), out = {};
        for (const h of ['hcl', 'hcd']) { r.setAttribute('data-hue', h); const bg = getComputedStyle(document.querySelector('footer.foot')).backgroundColor, c = getComputedStyle(document.querySelector('footer.foot nav a')).color; out[h] = [c, bg]; }
        old === null ? r.removeAttribute('data-hue') : r.setAttribute('data-hue', old); return out; });
      const rgb = (s) => s.match(/\d+/g).slice(0, 3).map(Number);
      const L = (c) => { const [r, g, b] = c.map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
      const cr = (p) => { const x = L(rgb(p[0])), y = L(rgb(p[1])); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
      ok(cr(hc.hcl) >= 7 && cr(hc.hcd) >= 7, `footer links keep 7:1 in both high contrast themes (${cr(hc.hcl).toFixed(1)}, ${cr(hc.hcd).toFixed(1)})`);
      ok(await page.evaluate(() => document.documentElement.getAttribute('data-hue') !== 'hcd'), 'footer contrast probe restores the theme');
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
        return { n: document.querySelectorAll('#cloud circle.dot').length, w: b.width, dx: (b.left + b.right) / 2 - (s.left + s.right) / 2, dy: (b.top + b.bottom) / 2 - (s.top + s.bottom) / 2,
          treeHidden: getComputedStyle(document.querySelector('#nodes')).display === 'none', sel: document.querySelectorAll('#cloud circle.dot.sel').length }; });
      ok(c.n === GENRES && c.treeHidden, `point cloud shows one dot per genre and hides the tree (${c.n} of ${GENRES})`);
      // The view centres the enclosing circle of the packing. What the circle holds can sit a little off its centre, and that offset changes with the data.
      const lim = 0.015 * c.w;
      ok(Math.abs(c.dx) < lim && Math.abs(c.dy) < lim, `point cloud centre is at the page centre, within 1.5% of its width (${c.dx.toFixed(1)}, ${c.dy.toFixed(1)}; limit ${lim.toFixed(1)})`);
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
      await p3.click('#qFollow'); await p3.click('#opts');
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
      { // each address in the evidence text of a link is a link on the genre page
        const strip = (u) => { while (/[.,;:!?]$/.test(u) || (u.endsWith(')') && u.split(')').length > u.split('(').length)) u = u.slice(0, -1); return u; };
        const withUrl = JSON.parse(readFileSync(new URL('../data/taxonomy.json', import.meta.url), 'utf8')).links.filter((l) => /https?:\/\//.test(l.evidence || ''));
        const child = (withUrl.find((l) => /[;,.)]$/.test(l.evidence.match(/https?:\/\/\S+/)[0])) || withUrl[0]).child;
        const want = withUrl.filter((l) => l.child === child).flatMap((l) => l.evidence.match(/https?:\/\/[^\s<>]+/g)).map(strip);
        await page.goto(BASE + '/genre/' + encodeURIComponent(child) + '.html');
        const got = await page.locator('ul.ev a').evaluateAll((as) => as.map((x) => ({ h: x.getAttribute('href'), t: x.textContent, rel: x.rel, tg: x.target })));
        ok(want.length >= 1 && want.every((u) => got.some((g) => g.h === u && g.t === u)) && got.length === want.length && got.every((g) => g.rel === 'noopener noreferrer' && g.tg === '_blank'),
          `genre page ${child}: ${want.length} evidence address(es) are links, end punctuation outside the link`);
        ok(!/https?:\/\//.test(await page.locator('ul.ev').evaluateAll((us) => us.map((u) => { const c = u.cloneNode(true); c.querySelectorAll('a').forEach((x) => x.remove()); return c.textContent; }).join(' '))),
          `genre page ${child}: no address is left as plain text`);
      }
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
        ok(r.status() === 200 && info.h1 === 1 && info.links === INFO.length + 2 && info.skip && info.brand, `${i}.html: 200, one h1, ${INFO.length + 2} nav links (Tree, A to Z and one per information page), skip link, brand`);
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

    { // navigation of the generated pages: FAQ, breadcrumbs, pager, footer, link type, overflow, contrast
      const crumbPages = INFO.map((i) => `/${i}.html`).concat(['/genre/']);
      const r = await page.goto(BASE + '/faq.html');
      const fq = await page.evaluate(() => ({ h1: document.querySelectorAll('h1').length, h2: [...document.querySelectorAll('main h2')].map((e) => e.textContent),
        ld: [...document.querySelectorAll('script[type="application/ld+json"]')].map((x) => JSON.parse(x.textContent)) }));
      const fl = fq.ld.find((j) => j['@type'] === 'FAQPage');
      ok(r.status() === 200 && fq.h1 === 1 && fq.h2.length >= 12, `faq.html: 200, one h1, ${fq.h2.length} questions as h2 (12 needed)`);
      ok(fl && fl.mainEntity.length === fq.h2.length && fl.mainEntity[0].name === fq.h2[0] && fl.mainEntity.every((q, k) => q.name === fq.h2[k] && q.acceptedAnswer.text.length > 20),
        `faq.html: FAQPage JSON-LD holds the same ${fl ? fl.mainEntity.length : 0} questions as the h2 headings, in order, each with an answer`);
      const r404 = await page.goto(BASE + '/404.html');
      ok(r404.status() === 200 && (await page.locator('nav[aria-label="Breadcrumb"]').count()) === 0, '404.html has no breadcrumb row');
      for (const u of crumbPages) {
        await page.goto(BASE + u);
        const c = await page.evaluate(() => { const n = document.querySelectorAll('nav[aria-label="Breadcrumb"]'), li = n[0] ? [...n[0].querySelectorAll('ol > li')] : [], last = li[li.length - 1];
          return { n: n.length, items: li.length, ordered: !!n[0] && !!n[0].querySelector('ol'), cur: last && last.getAttribute('aria-current'), lastLink: last ? last.querySelectorAll('a').length : -1,
            others: li.slice(0, -1).every((x) => x.querySelectorAll('a').length === 1 && !x.hasAttribute('aria-current')), after: n[0] ? !!(document.querySelector('header').compareDocumentPosition(n[0]) & Node.DOCUMENT_POSITION_FOLLOWING) : false }; });
        ok(c.n === 1 && c.ordered && c.items === 2 && c.cur === 'page' && c.lastLink === 0 && c.others && c.after, `${u}: one breadcrumb row after the header, Home then the page, last item is the current page with no link`);
      }
      await page.goto(BASE + '/genre/techno.html');
      const sep = await page.evaluate(() => getComputedStyle(document.querySelector('nav[aria-label="Breadcrumb"] li + li'), '::before').content);
      ok(sep === '"\u203a"', `breadcrumb: the separator between two steps is one angle mark (${sep})`);
      const gc = await page.evaluate(() => ({ items: [...document.querySelectorAll('nav[aria-label="Breadcrumb"] li')].map((x) => x.textContent.trim()), h1: document.querySelector('h1').textContent,
        last: document.querySelector('nav[aria-label="Breadcrumb"] li:last-child').getAttribute('aria-current') }));
      ok(gc.items.length >= 3 && gc.items[0] === 'Home' && gc.items[1] === 'All genres A to Z' && gc.items[gc.items.length - 1] === gc.h1 && gc.last === 'page', `genre page breadcrumb: ${gc.items.join(' > ')}`);

      // pager of the information pages: menu order, first = Tree, last = A to Z; each target answers 200
      for (const [ix, i] of INFO.entries()) {
        await page.goto(BASE + `/${i}.html`);
        const pg = await page.evaluate(() => { const n = document.querySelectorAll('main nav.pager'), a = (r) => n[0] && n[0].querySelector(`a[rel="${r}"]`);
          return { n: n.length, prev: a('prev') && a('prev').getAttribute('href'), next: a('next') && a('next').getAttribute('href'), pt: a('prev') && a('prev').textContent, nt: a('next') && a('next').textContent,
            end: !!n[0] && n[0].nextElementSibling === null }; });
        const wp = ix === 0 ? './' : `${INFO[ix - 1]}.html`, wn = ix === INFO.length - 1 ? 'genre/' : `${INFO[ix + 1]}.html`;
        ok(pg.n === 1 && pg.prev === wp && pg.next === wn && pg.end, `${i}.html: pager goes to ${wp} and ${wn}, at the end of the main content`);
        ok(pg.pt.startsWith('← Previous: ') && pg.nt.startsWith('Next: ') && pg.nt.endsWith(' →'), `${i}.html: pager text is "${pg.pt}" and "${pg.nt}"`);
        const codes = [];
        for (const h of [pg.prev, pg.next]) codes.push((await page.request.get(new URL(h, BASE + `/${i}.html`).href)).status());
        ok(codes.every((c) => c === 200), `${i}.html: the pager targets answer ${codes.join(', ')}`);
      }
      // pager of a genre page: neighbours in A to Z order, read from the A to Z page; back link at the letter
      await page.goto(BASE + '/genre/');
      const az = await page.evaluate(() => [...document.querySelectorAll('main ul.cols')].flatMap((ul) => [...ul.querySelectorAll('li > a')].map((a) => ({ href: a.getAttribute('href'), name: a.textContent, letter: ul.previousElementSibling.id }))));
      for (const ix of [0, 1, Math.floor(az.length / 2), az.length - 2, az.length - 1]) {
        await page.goto(BASE + '/genre/' + az[ix].href);
        const g = await page.evaluate(() => { const n = document.querySelector('main nav.pager'), at = (s) => n.querySelector(s) && n.querySelector(s).getAttribute('href');
          return { prev: at('a[rel="prev"]'), next: at('a[rel="next"]'), back: [...n.querySelectorAll('a:not([rel])')].map((a) => a.getAttribute('href')), pt: n.querySelector('a[rel="prev"]') && n.querySelector('a[rel="prev"]').textContent }; });
        ok(g.prev === (ix ? az[ix - 1].href : null) && g.next === (ix < az.length - 1 ? az[ix + 1].href : null) && g.back.length === 1 && g.back[0] === './#' + az[ix].letter,
          `genre page ${az[ix].href}: pager links to its A to Z neighbours and back to letter ${az[ix].letter}`);
        if (g.prev) ok(g.pt === '← Previous: ' + az[ix - 1].name, `genre page ${az[ix].href}: previous button names ${az[ix - 1].name}`);
      }

      // footer: the page footer and the viewer footer hold the same links and labels
      const ft = () => page.evaluate(() => ({ hrefs: [...document.querySelectorAll('footer nav[aria-label="Site"] a')].map((a) => a.href), labels: [...document.querySelectorAll('footer nav .gl')].map((e) => e.textContent),
        note: document.querySelector('footer').textContent.includes('Not affiliated with') }));
      await page.goto(BASE + '/'); const vf = await ft();
      for (const u of ['/about.html', '/faq.html', '/genre/techno.html', '/genre/', '/404.html']) {
        await page.goto(BASE + u); const pf = await ft();
        ok(JSON.stringify(pf.hrefs) === JSON.stringify(vf.hrefs) && pf.labels.join() === vf.labels.join() && pf.labels.join() === 'Explore,Project,Legal,GitHub' && pf.note, `${u}: page footer holds the same ${pf.hrefs.length} links in the same four groups as the viewer footer, and the note`);
      }

      // one link type: menu, breadcrumb, pager, footer match the brand name; hover changes a menu link
      await page.goto(BASE + '/faq.html');
      const ty = await page.evaluate(() => { const cs = (e) => { const c = getComputedStyle(e); return c.fontWeight + '|' + (parseFloat(c.letterSpacing) / parseFloat(c.fontSize)).toFixed(2) + 'em'; };
        const q = (s) => document.querySelector(s); return { nm: cs(q('.nm')), menu: cs(q('nav.main a')), crumb: cs(q('nav.crumbs a')), pager: cs(q('.pager a')), foot: cs(q('footer nav a')) }; });
      ok(ty.menu === ty.nm && ty.crumb === ty.nm && ty.pager === ty.nm && ty.foot === ty.nm, `menu, breadcrumb, pager and footer links share the name type (${ty.nm})`);
      const one = await page.evaluate(() => { const t = [...document.querySelectorAll('nav.main li a')].map((a) => Math.round(a.getBoundingClientRect().top)); return { n: t.length, rows: new Set(t).size }; });
      ok(one.n === 2 + INFO.length && one.rows === 1, `menu: ${one.n} items in one row at 1280 px`);
      const sty = () => page.evaluate(() => { const c = getComputedStyle(document.querySelector('nav.main li a')); return [c.color, c.backgroundColor, c.boxShadow].join('|'); });
      await page.mouse.move(0, 600); const h0 = await sty();
      const bb = await page.locator('nav.main li a').first().boundingBox(); await page.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2); await page.waitForTimeout(150);
      const h1 = await sty(); await page.mouse.move(0, 600);
      ok(h0 !== h1, `menu link: hover changes colour, background or outline (${h0} -> ${h1})`);

      // 390 px: no horizontal overflow; menu inside the screen; pager buttons 44 px high
      await page.setViewportSize({ width: 390, height: 800 });
      for (const u of ['/faq.html', '/about.html', '/genre/techno.html', '/genre/']) {
        await page.goto(BASE + u);
        const o = await page.evaluate(() => ({ w: document.documentElement.scrollWidth, iw: window.innerWidth, menu: Math.max(...[...document.querySelectorAll('nav.main a')].map((a) => a.getBoundingClientRect().right)),
          pager: Math.min(...[...document.querySelectorAll('.pager a')].map((a) => a.getBoundingClientRect().height).concat([99])) }));
        ok(o.w <= o.iw && o.menu <= o.iw && o.pager >= 44, `${u} at 390 px: no horizontal overflow (${o.w} of ${o.iw}), menu inside, pager buttons ${Math.round(o.pager)} px high`);
      }
      await page.setViewportSize({ width: 1280, height: 800 });

      // high contrast dark: breadcrumb and pager link text keep 7:1 against the page background
      await page.goto(BASE + '/faq.html'); await page.evaluate(() => localStorage.setItem('hue', 'hcd'));
      const hx = (c) => '#' + c.match(/\d+/g).slice(0, 3).map((v) => (+v).toString(16).padStart(2, '0')).join('');
      for (const u of ['/faq.html', '/genre/techno.html']) {
        await page.goto(BASE + u);
        const k = await page.evaluate(() => ({ bg: getComputedStyle(document.body).backgroundColor, crumb: getComputedStyle(document.querySelector('nav.crumbs a')).color, pager: getComputedStyle(document.querySelector('.pager a')).color }));
        ok(k.bg === HUES.hcd && ratio(hx(k.crumb), hx(k.bg)) >= 7 && ratio(hx(k.pager), hx(k.bg)) >= 7, `${u} in high contrast dark: breadcrumb ${ratio(hx(k.crumb), hx(k.bg)).toFixed(1)}:1 and pager ${ratio(hx(k.pager), hx(k.bg)).toFixed(1)}:1 (7 needed)`);
      }
      await page.evaluate(() => localStorage.removeItem('hue'));
    }

    // data failure message (its own errors are expected)
    const bad = await ctx.newPage();
    await bad.route('**/data/taxonomy.json', (rt) => rt.abort());
    await bad.goto(BASE + '/');
    await bad.locator('#msg.on').waitFor();
    ok(/could not be loaded/.test(await bad.locator('#msg').innerText()), 'failed fetch shows a clear message');
    await bad.close();
    await ctx.close();


    { // look options: themes, font, spacing, motion, focus mode, calm mode, reset
      const look = async (rm, w = 1280) => {   // a fresh visitor; every request is kept
        const c = await browser.newContext({ viewport: { width: w, height: 800 }, colorScheme: 'light', reducedMotion: rm || 'no-preference' });
        const pg = await newPage(c, errs); const reqs = []; pg.on('request', (r) => reqs.push(r.url()));
        await pg.goto(BASE + '/'); await ready(pg); await pg.waitForTimeout(300);
        return { c, pg, reqs };
      };
      const attrs = (pg) => pg.evaluate(() => ['data-hue', 'data-font', 'data-space', 'data-motion', 'data-calm'].map((k) => document.documentElement.getAttribute(k)));
      const vars = (pg) => pg.evaluate(() => { const s = getComputedStyle(document.documentElement); return Object.fromEntries(['--bg', '--panel', '--line', '--text', '--muted', '--accent', '--ink'].map((k) => [k, s.getPropertyValue(k)])); });
      { // contrast, computed from the variables
        const { c, pg } = await look();
        await pg.click('#lvl'); await pg.waitForTimeout(500); await pg.click('#opts');
        const out = {};
        for (const h of ['hcl', 'hcd', 'safe']) {
          await pg.selectOption('#hue', h); const v = await vars(pg);
          const min = Math.min(...['--text', '--muted', '--ink'].concat(h === 'safe' ? ['--accent'] : []).flatMap((k) => [ratio(v[k], v['--bg']), ratio(v[k], v['--panel'])]));
          out[h] = [min, ratio(v['--line'], v['--bg']), v];
        }
        ok(out.hcl[0] >= 7 && out.hcd[0] >= 7, `high contrast themes: lowest text pair ${out.hcl[0].toFixed(1)} and ${out.hcd[0].toFixed(1)} (7 needed)`);
        ok(out.hcl[1] >= 3 && out.hcd[1] >= 3, `high contrast themes: line on background ${out.hcl[1].toFixed(1)} and ${out.hcd[1].toFixed(1)} (3 needed)`);
        ok(out.safe[0] >= 4.5 && out.safe[1] >= 3 && out.safe[2]['--accent'] !== out.safe[2]['--ink'], `colour-safe theme: lowest pair ${out.safe[0].toFixed(1)} (4.5 needed), line ${out.safe[1].toFixed(1)}`);
        const hexRgb = (h) => h.trim().slice(1).match(/../g).map((x) => parseInt(x, 16));
        const [ar, ag, ab] = hexRgb(out.safe[2]['--accent']), [ir, ig, ib] = hexRgb(out.safe[2]['--ink']);
        ok(ab < ib && ar > ir, 'colour-safe theme: accent is orange (more red than blue) and ink is blue');
        await pg.selectOption('#hue', 'hcd');
        ok((await pg.evaluate(() => parseFloat(getComputedStyle(document.querySelector('#links path')).strokeWidth))) >= 1.5, 'high contrast: tree lines are thicker');
        await c.close();
      }
      { // font: no request before the pick; then the file loads; Wide spacing; every choice survives a reload and reaches the pages
        const { c, pg, reqs } = await look();
        const fontReq = () => reqs.filter((u) => /Atkinson/i.test(u));
        ok(fontReq().length === 0 && !(await pg.evaluate(() => [...document.fonts].some((f) => f.status === 'loaded' && /Atkinson/.test(f.family)))), 'font: no font file is requested before the visitor picks it');
        await pg.click('#opts'); await pg.selectOption('#font', 'atkinson');
        await pg.waitForFunction(() => [...document.fonts].some((f) => f.status === 'loaded' && /Atkinson/.test(f.family)), null, { timeout: 10000 });
        ok(fontReq().length >= 1 && await pg.evaluate(() => document.fonts.check('13px "Atkinson Hyperlegible"') && /Atkinson/.test(getComputedStyle(document.body).fontFamily)), `font: after the pick ${fontReq().length} font file(s) load and the page uses the font`);
        await pg.click('#lvl'); await pg.waitForTimeout(500);
        const rowsOf = () => pg.evaluate(() => { const ds = d3.selectAll('#nodes g.node:not(.out)').data(), by = {}; ds.forEach((d) => (by[d.depth] = by[d.depth] || []).push(d.x));
          return Math.min(...Object.values(by).map((a) => a.sort((x, y) => x - y)).filter((a) => a.length > 1).map((a) => Math.min(...a.slice(1).map((x, i) => x - a[i])))); });
        const overlaps = () => pg.evaluate(() => { const r = [...document.querySelectorAll('#nodes g.node:not(.out) text')].map((t) => t.getBoundingClientRect()); let n = 0;
          for (let i = 0; i < r.length; i++) for (let j = i + 1; j < r.length; j++) if (Math.min(r[i].right, r[j].right) - Math.max(r[i].left, r[j].left) > 1 && Math.min(r[i].bottom, r[j].bottom) - Math.max(r[i].top, r[j].top) > 1) n++; return n; });
        const r0 = await rowsOf();
        await pg.click('#qLarger'); await pg.click('#qLarger'); await pg.click('#opts'); await pg.selectOption('#space', 'wide'); await pg.waitForTimeout(400);
        const r1 = await rowsOf(), lh = await pg.evaluate(() => getComputedStyle(document.body).lineHeight);
        ok(r1 > r0 * 1.2 && (await overlaps()) === 0, `spacing: Wide rows ${r0} to ${r1} px, no two tree labels overlap (largest text)`);
        ok(parseFloat(lh) > 15 * 1.6, `spacing: Wide line height is ${lh}`);
        await pg.selectOption('#motion', 'reduced'); await pg.selectOption('#hue', 'hcd');
        await pg.reload(); await ready(pg);
        const back = await pg.evaluate(() => ['hue', 'font', 'space', 'motion'].map((k) => document.getElementById(k).value));
        ok(JSON.stringify(back) === JSON.stringify(['hcd', 'atkinson', 'wide', 'reduced']), `options survive a reload: ${back.join(' ')}`);
        for (const u of ['/about.html', '/genre/techno.html']) {
          await pg.goto(BASE + u);
          const a = await attrs(pg);
          ok(JSON.stringify(a) === JSON.stringify(['hcd', 'atkinson', 'wide', 'reduced', null]) && (await pg.evaluate(() => getComputedStyle(document.body).backgroundColor)) === HUES.hcd && /Atkinson/.test(await pg.evaluate(() => getComputedStyle(document.body).fontFamily)), `${u}: theme, font, spacing and motion apply from the stored choice`);
        }
        await pg.goto(BASE + '/'); await ready(pg);
        await pg.evaluate(() => localStorage.setItem('more', '1'));
        await pg.click('#opts'); await pg.click('#resetOpts'); await pg.waitForTimeout(300);
        const keys = await pg.evaluate(() => ['hue', 'fs', 'sort', 'font', 'space', 'motion', 'focus', 'calm', 'more'].map((k) => localStorage.getItem(k)));
        const a2 = await attrs(pg);
        ok(keys.every((k) => k === null) && a2.every((x) => x === null) && (await pg.inputValue('#fs')) === '13' && (await pg.inputValue('#font')) === 'std', 'Reset options clears every stored look choice and the page returns to the default');
        await c.close();
      }
      { // motion: Reduced = one move, never travelling, whatever the device says; Full animates under a reduced-motion device
        const journey = async (rm, motion) => {
          const { c, pg } = await look(rm);
          await pg.click('#opts'); if (motion) await pg.selectOption('#motion', motion); await pg.keyboard.press('Escape');
          await pg.evaluate(() => { window.__ever = false; setInterval(() => { if (window.travelling) window.__ever = true; }, 40); });
          await pg.fill('#q', 'acid techno'); await pg.locator('#hits button').first().click();
          await pg.waitForTimeout(1800);
          const r = await pg.evaluate(() => ({ ever: window.__ever, reduce: window.reduce, sel: (d3.select('#nodes g.node.sel').datum() || { data: {} }).data.name }));
          await pg.waitForFunction(() => !window.travelling, null, { timeout: 60000 }); await c.close(); return r;
        };
        const rr = await journey('no-preference', 'reduced');
        ok(!rr.ever && rr.reduce && rr.sel, `motion Reduced: the search arrives in one move (${rr.sel}), travelling never true`);
        const rd = await journey('reduce', '');
        ok(!rd.ever && rd.reduce, 'motion Match my device: a reduced-motion device gives one move');
        const rf = await journey('reduce', 'full');
        ok(rf.ever && !rf.reduce, 'motion Full: the journey animates although the device asks for less');
      }
      { // focus mode
        const { c, pg } = await look();
        await pg.goto(BASE + '/?g=techno'); await ready(pg); await pg.waitForTimeout(900);
        const shown = () => pg.evaluate(() => { const s = d3.select('#nodes g.node.sel').datum(), ds = d3.selectAll('#nodes g.node:not(.out)').data(), ok = new Set(s.ancestors().concat(s.descendants()));
          return { n: ds.length, outside: ds.filter((d) => !ok.has(d)).length, tab: document.querySelectorAll('#nodes g.node[tabindex="0"]').length }; });
        const before = await shown();
        await pg.keyboard.press('Tab'); await pg.focus('#nodes g.node.sel'); await pg.keyboard.press('ArrowDown');   // the keyboard focus moves to a sibling
        await pg.click('#qFocus'); await pg.waitForTimeout(800);
        const on = await shown();
        ok(before.outside > 0 && on.outside === 0 && on.n < before.n, `focus mode: ${before.n} genres shown become ${on.n}, none outside the focus set`);
        ok(on.tab === 1, 'focus mode: the keyboard focus does not stay on a hidden genre (one tab stop)');
        await pg.focus('#nodes g.node.sel'); await pg.keyboard.press('ArrowLeft'); await pg.waitForTimeout(200);
        ok(await pg.evaluate(() => !!document.activeElement.closest('#nodes g.node')), 'focus mode: arrow keys still move to a shown genre');
        await pg.reload(); await ready(pg); await pg.waitForTimeout(900);
        ok((await shown()).outside === 0 && await pg.evaluate(() => document.getElementById('focusMode').checked), 'focus mode survives a reload');
        await pg.click('#qFocus'); await pg.waitForTimeout(800);
        const off = await shown(); ok(off.n >= before.n, `focus mode off: the other genres show again (${off.n} of ${before.n})`);
        await c.close();
      }
      { // calm mode: no badges, no count line, no tip, no hover effects; the card keeps its numbers
        const { c, pg } = await look();
        const bad = () => pg.evaluate(() => document.querySelectorAll('#nodes g.node:not(.out) text .cnt').length);
        const b0 = await bad(), t0 = await pg.isVisible('#tip'), m0 = await pg.evaluate(() => getComputedStyle(document.getElementById('meta')).display);
        await pg.click('#qCalm'); await pg.waitForTimeout(300);
        ok(b0 > 0 && t0 && (await bad()) === 0 && !(await pg.isVisible('#tip')) && (await pg.evaluate(() => getComputedStyle(document.getElementById('meta')).display)) === 'none', `calm mode: ${b0} badges, the tip and the count line are hidden (count line was ${m0})`);
        ok(await pg.evaluate(() => window.reduce === true && document.getElementById('motion').disabled && document.getElementById('motion').value === 'reduced'), 'calm mode: motion is forced to Reduced');
        await pg.keyboard.press('Escape');
        const node = pg.locator('#nodes g.node.shut text').nth(3); const fill0 = await node.evaluate((e) => getComputedStyle(e).fill);
        await node.hover({ force: true }); ok((await node.evaluate((e) => getComputedStyle(e).fill)) === fill0, 'calm mode: hover does not change the genre colour');
        await pg.reload(); await ready(pg);
        ok(await pg.evaluate(() => document.getElementById('calm').checked && document.documentElement.hasAttribute('data-calm')), 'calm mode survives a reload');
        await pg.goto(BASE + '/privacy.html');
        ok((await attrs(pg))[4] === '1' && (await attrs(pg))[3] === 'reduced', 'calm mode reaches the generated pages');
        const mp = await newPage(c, errs); await mp.goto(BASE + '/?g=techno'); await ready(mp); await mp.waitForTimeout(600); await mp.click('#card summary');
        ok(/\d/.test(await mp.locator('#card').innerText()), 'calm mode: the detail card keeps its numbers');
        await c.close();
      }
      { // phone: the panel fits, targets are 44 px, the tab order is sensible
        const { c, pg } = await look('no-preference', 390);
        await pg.click('#opts');
        const g = await pg.evaluate(() => { const p = document.getElementById('panel').getBoundingClientRect(), hs = [...document.querySelectorAll('#panel select, #panel button, #panel .chk, #panel input[type=range]')].filter((e) => e.offsetParent).map((e) => [e.id || e.className, e.getBoundingClientRect().height]);
          return { x: p.x, r: p.right, b: p.bottom, hs, flow: document.documentElement.scrollWidth <= window.innerWidth }; });
        ok(g.x >= 0 && g.r <= 390.5 && g.b <= 800.5 && g.flow && g.hs.every(([, h]) => h >= 43.5), `phone: the options panel fits (${Math.round(g.r)} px wide) and its controls are 44 px high${g.hs.filter(([, h]) => h < 43.5).map(String).join(' ')}`);
        await pg.focus('#hue'); const order = [];
        for (let i = 0; i < 12; i++) { await pg.keyboard.press('Tab'); order.push(await pg.evaluate(() => document.activeElement.id)); }
        const want = ['fs', 'sort', 'font', 'space', 'motion', 'focusMode', 'calm', 'follow'], at = want.map((x) => order.indexOf(x));
        ok(at.every((x, i) => x >= 0 && (i === 0 || x > at[i - 1])), `keyboard: the new controls come in a sensible order (${order.join(' ')})`);
        await c.close();
      }
    }

      const look = async (w = 1280) => {   // a fresh visitor at a width
        const c = await browser.newContext({ viewport: { width: w, height: 800 }, colorScheme: 'light' });
        const pg = await newPage(c, errs); await pg.goto(BASE + '/'); await ready(pg); await pg.waitForTimeout(300);
        return { c, pg };
      };
      { // quick bar: the five view options
        const { c, pg } = await look();
        const pos = await pg.evaluate(() => { const bar = document.querySelector('.bar'), k = [...bar.children], q = document.querySelector('.quick'); const r = (e) => e.getBoundingClientRect();
          return { dom: k.indexOf(document.querySelector('.seg')) + 1 === k.indexOf(q) && k.indexOf(q) + 1 === k.indexOf(document.getElementById('opts')), scr: r(document.querySelector('.seg')).right <= r(q).left + 1 && r(q).right <= r(document.getElementById('opts')).left + 1, role: q.getAttribute('role'), lab: q.getAttribute('aria-label') }; });
        ok(pos.dom && pos.scr && pos.role === 'toolbar' && pos.lab === 'View options', 'quick bar: the toolbar sits between the view switch and Options, in the page and on screen');
        const names = ['Main genres first', 'A to Z', 'Z to A', 'Largest first', 'Smallest first', 'Standard'];
        await pg.click('#qOrder');
        const items = await pg.locator('#ordMenu li').allInnerTexts();
        ok(JSON.stringify(items) === JSON.stringify(names) && (await pg.getAttribute('#ordMenu', 'role')) === 'menu' && (await pg.getAttribute('#ordMenu li', 'role')) === 'menuitemradio', 'order menu: six choices in the set order, as a menu of radio items');
        ok((await pg.locator('#ordMenu li[aria-checked="true"]').innerText()) === 'Standard', 'order menu: Standard is the default and is marked');
        await pg.keyboard.press('Escape');
        const level = () => pg.evaluate(() => d3.select('#nodes g.node').datum().children.map((d) => d.data.name).filter((n) => n !== 'No parent and no child'));
        const sizes = () => pg.evaluate(() => d3.select('#nodes g.node').datum().children.filter((d) => d.data.id !== '*lone').map((d) => d.size));
        const seen = {};
        for (const n of names) { await pickOrder(pg, n); await pg.waitForTimeout(500); seen[n] = { names: await level(), sizes: await sizes(), v: await pg.inputValue('#sort'), t: await pg.locator('#qOrder').getAttribute('aria-label') }; }
        const A = seen['A to Z'].names;
        ok(A.length > 3 && JSON.stringify(A) === JSON.stringify(A.slice().sort((x, y) => x.localeCompare(y))), 'order: A to Z sorts the first level');
        ok(JSON.stringify(seen['Z to A'].names) === JSON.stringify(A.slice().reverse()), 'order: Z to A reverses the first level');
        const asc = seen['Smallest first'].sizes, desc = seen['Largest first'].sizes;
        ok(asc.length > 3 && asc.every((x, i) => !i || asc[i - 1] <= x) && desc.every((x, i) => !i || desc[i - 1] >= x) && asc[0] < asc[asc.length - 1] && JSON.stringify(asc) === JSON.stringify(desc.slice().reverse()), 'order: Smallest first ascends and Largest first descends by size');
        ok(JSON.stringify(seen['Standard'].sizes) === JSON.stringify(desc), 'order: Standard puts the largest family first at the top level');
        ok(seen['Main genres first'].v === 'tag' && Object.values(seen).every((x) => /^Order: /.test(x.t)), 'order: the menu sets the stored option and the button name says the order');
        // keyboard: open, arrows, Enter; Escape returns focus and closes no tree level
        await pg.focus('#qOrder'); await pg.keyboard.press('Enter');
        ok(await pg.evaluate(() => document.activeElement.getAttribute('role') === 'menuitemradio' && document.activeElement.textContent === 'Standard'), 'order menu: Enter opens it and focus lands on the current choice');
        await pg.keyboard.press('ArrowUp'); await pg.keyboard.press('ArrowUp'); await pg.keyboard.press('Enter'); await pg.waitForTimeout(400);
        ok((await pg.inputValue('#sort')) === 'size' && !(await pg.isVisible('#ordMenu')) && (await pg.evaluate(() => document.activeElement.id)) === 'qOrder', 'order menu: arrow keys move, Enter picks and returns the focus to the button');
        await pg.click('#lvl'); await pg.waitForTimeout(500);
        const cnt = () => pg.locator('#nodes g.node:not(.out)').count();
        const n0 = await cnt();
        await pg.focus('#qOrder'); await pg.keyboard.press('Space');
        ok(await pg.isVisible('#ordMenu'), 'order menu: Space opens it');
        await pg.keyboard.press('Escape'); await pg.waitForTimeout(500);
        ok(!(await pg.isVisible('#ordMenu')) && (await pg.evaluate(() => document.activeElement.id)) === 'qOrder' && (await cnt()) === n0, 'order menu: Escape closes it, returns focus and keeps every tree level');
        await pg.click('#qOrder'); await pg.mouse.click(640, 500);
        ok(!(await pg.isVisible('#ordMenu')), 'order menu: a click outside closes it');
        // text size
        const nm = () => pg.locator('#qLarger').getAttribute('aria-label');
        const fsz = () => pg.evaluate(() => parseFloat(getComputedStyle(document.querySelector('#nodes g.node:not(.sel):not(.open) text')).fontSize));
        const steps = [];
        await pg.click('#qSmaller');
        steps.push([await fsz(), await nm(), await pg.isDisabled('#qSmaller')]);
        for (let i = 0; i < 3; i++) { await pg.click('#qLarger'); steps.push([await fsz(), await nm(), await pg.isDisabled('#qLarger')]); }
        ok(JSON.stringify(steps.map((x) => x[0])) === '[12,13,15,17]', `text size: the buttons step through four sizes (${steps.map((x) => x[0]).join(' ')} px)`);
        ok(steps[0][2] === true && steps[3][2] === true && steps[1][2] === false, 'text size: each button is disabled at its end of the range');
        ok(!!(await pg.getAttribute('#qSmaller', 'title')) && !!(await pg.getAttribute('#qLarger', 'title')), 'text size: both buttons have a title');
        ok(/Extra large/.test(steps[3][1]), 'text size: the accessible name says the current size');
        await pg.click('#qSmaller'); ok(/Text size: Large/.test(await pg.locator('#live').innerText()), 'text size: the change is announced in the status region');
        ok((await pg.inputValue('#fs')) === '15', 'text size: the stored option follows the bar');
        // toggles
        for (const [b, o] of [['#qFocus', '#focusMode'], ['#qFollow', '#follow'], ['#qCalm', '#calm']]) {
          const a0 = await pg.getAttribute(b, 'aria-pressed'), c0 = await pg.isChecked(o);
          await pg.click(b); await pg.waitForTimeout(300);
          const a1 = await pg.getAttribute(b, 'aria-pressed'), c1 = await pg.isChecked(o);
          ok(a0 !== a1 && c0 !== c1 && (a1 === 'true') === c1 && !!(await pg.getAttribute(b, 'title')), `toggle ${b}: aria-pressed flips and the option follows (${a0} to ${a1})`);
        }
        const fx = await pg.evaluate(() => ({ calm: document.documentElement.hasAttribute('data-calm'), zoom: document.getElementById('zoomBox').hidden, focus: document.getElementById('focusMode').checked }));
        ok(fx.calm && fx.zoom && fx.focus, 'toggles: Calm sets data-calm, Follow off hides the zoom slider, Focus is on');
        // reload keeps sort, size, focus and calm; Follow is not stored today
        await pg.reload(); await ready(pg); await pg.waitForTimeout(600);
        const st = await pg.evaluate(() => ({ s: document.getElementById('sort').value, f: document.getElementById('fs').value, p: ['qFocus', 'qCalm'].map((i) => document.getElementById(i).getAttribute('aria-pressed')), o: document.getElementById('qOrder').getAttribute('aria-label') }));
        ok(st.s === 'size' && st.f === '15' && st.p.join() === 'true,true' && /Largest first/.test(st.o), `state survives a reload and the bar matches it (${JSON.stringify(st)})`);
        // Reset options resets all five
        await pg.click('#opts'); await pg.click('#resetOpts'); await pg.waitForTimeout(500);
        const rs = await pg.evaluate(() => ({ s: document.getElementById('sort').value, f: document.getElementById('fs').value, p: ['qFocus', 'qFollow', 'qCalm'].map((i) => document.getElementById(i).getAttribute('aria-pressed')), o: document.getElementById('qOrderT').textContent }));
        ok(rs.s === 'def' && rs.f === '13' && rs.p.join() === 'false,true,false' && rs.o === 'Standard', `Reset options resets all five and the bar follows (${JSON.stringify(rs)})`);
        // panel on a wide screen: the five are gone, the rest stays
        if (await pg.isHidden('#panel')) await pg.click('#opts');
        const vis = await pg.evaluate(() => Object.fromEntries(['fs', 'sort', 'focusMode', 'calm', 'follow', 'hue', 'font', 'space', 'motion', 'zoomLvl', 'resetOpts'].map((i) => [i, !!document.getElementById(i).offsetParent])));
        ok(['fs', 'sort', 'focusMode', 'calm', 'follow'].every((i) => !vis[i]) && ['hue', 'font', 'space', 'motion', 'zoomLvl', 'resetOpts'].every((i) => vis[i]), `panel at 1280 px: the five options are gone, the others stay (${JSON.stringify(vis)})`);
        await pg.focus('#hue'); const tabs = []; for (let i = 0; i < 8; i++) { await pg.keyboard.press('Tab'); tabs.push(await pg.evaluate(() => document.activeElement.id)); }
        ok(!tabs.some((i) => ['fs', 'sort', 'focusMode', 'calm', 'follow'].includes(i)), `panel at 1280 px: the five options are not focusable (${tabs.join(' ')})`);
        await c.close();
      }
      { // bar fit at five widths, and the phone layout
        const { c, pg } = await look();
        for (const w of [1280, 1024, 900, 700]) {
          await pg.setViewportSize({ width: w, height: 800 }); await pg.waitForTimeout(250);
          const m = await pg.evaluate(() => { const bar = document.querySelector('.bar'), kids = [...bar.children].filter((e) => e.offsetParent && !e.matches('#panel')); const tops = kids.map((e) => Math.round(e.getBoundingClientRect().top));
            return { flow: document.documentElement.scrollWidth <= window.innerWidth && bar.scrollWidth <= bar.clientWidth, one: Math.max(...tops) - Math.min(...tops) < 14, h: bar.getBoundingClientRect().height, q: document.querySelector('#q').getBoundingClientRect().width }; });
          ok(m.flow && m.one && m.h < 70 && m.q >= 180, `bar at ${w} px: no overflow, one row (${Math.round(m.h)} px high), search ${Math.round(m.q)} px wide`);
        }
        await pg.setViewportSize({ width: 390, height: 800 }); await pg.waitForTimeout(250);
        ok(!(await pg.isVisible('.quick')) && (await pg.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)), 'bar at 390 px: the toolbar is hidden and nothing overflows');
        await pg.click('#opts');
        const ph = await pg.evaluate(() => Object.fromEntries(['fs', 'sort', 'focusMode', 'calm', 'follow'].map((i) => [i, !!document.getElementById(i).offsetParent])));
        const opt = await pg.evaluate(() => ({ f: [...document.querySelectorAll('#fs option')].map((o) => o.textContent), s: [...document.querySelectorAll('#sort option')].map((o) => o.textContent) }));
        ok(Object.values(ph).every(Boolean) && opt.f.length === 4 && opt.s.length === 6 && opt.s.includes('Smallest first'), `panel at 390 px: all five options show, ${opt.f.length} sizes and ${opt.s.length} orders`);
        await pg.selectOption('#sort', 'small'); await pg.waitForTimeout(400);
        await pg.setViewportSize({ width: 1280, height: 800 }); await pg.waitForTimeout(300);
        ok(/Smallest/.test(await pg.locator('#qOrderT').innerText()), 'the panel and the bar show the same order after a resize');
        await c.close();
      }
      { // touch: bar buttons are 44 px high
        const c = await browser.newContext({ viewport: { width: 1024, height: 800 }, hasTouch: true });
        const pg = await newPage(c, errs); await pg.goto(BASE + '/'); await ready(pg);
        const hs = await pg.evaluate(() => matchMedia('(pointer:coarse)').matches ? [...document.querySelectorAll('.quick button')].map((b) => b.getBoundingClientRect().height) : null);
        ok(hs === null || hs.every((h) => h >= 43.5), 'touch: the bar buttons are at least 44 px high');
        await c.close();
      }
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
    { // closed sheet is shorter than the open sheet; the summary is a 44 px target
      const sb = await m.locator('#card summary').boundingBox(), h0 = (await m.locator('#card').boundingBox()).height;
      const fits = await m.evaluate(() => { const k = document.getElementById('card'); return k.scrollHeight <= k.clientHeight + 1; });   // closed: no scrolling needed
      await m.tap('#card summary');
      const h1 = (await m.locator('#card').boundingBox()).height;
      ok(sb.height >= 43.5 && h0 < h1 && fits, `mobile: More info summary is ${Math.round(sb.height)} px high; closed sheet ${Math.round(h0)} px, open sheet ${Math.round(h1)} px`);
      const ab = await m.locator('#card a.page, #card a.sug').evaluateAll((as) => as.map((a) => a.getBoundingClientRect().height));
      ok(ab.length === 2 && ab.every((h) => h >= 43.5), 'mobile: the two card actions are at least 44 px high');
    }
    const lb = await m.locator('#card .links a').evaluateAll((as) => as.map((a) => a.getBoundingClientRect().height));
    ok(lb.every((h) => h >= 43.5), 'mobile: card links are at least 44 px high');
    const xb = await m.locator('#card .x').boundingBox();
    ok(xb.height >= 43.5 && xb.width >= 43.5, 'mobile: close button is 44 px');
    ok(await noOverflow(), 'mobile: no horizontal overflow with the card open');
    const fz = await m.evaluate(() => ['q', 'hue', 'fs', 'sort', 'font', 'space', 'motion'].map((id) => [id, parseFloat(getComputedStyle(document.getElementById(id)).fontSize)]));
    ok(fz.every(([, v]) => v >= 16), `mobile: fields are 16 px or larger, so iOS Safari does not zoom on focus${fz.filter(([, v]) => v < 16).map(String).join(' ')}`);
    const jl = await m.locator('#card .jump').evaluateAll((bs) => bs.map((b) => { const r = document.createRange(); r.selectNodeContents(b.firstChild); return getComputedStyle(b).display === 'flex' ? 9 : r.getClientRects().length; }));   // a flex box breaks a name in the middle of a word in Safari
    ok(jl.length > 0 && jl.every((n) => n === 1), `mobile: each genre name in a card link is on one line (${jl.join(',')})`);
    const fh = await m.locator('.foot a').evaluateAll((as) => as.map((a) => a.getBoundingClientRect().height));
    ok(fh.length > 0 && fh.every((h) => h >= 24), `mobile: footer links are at least 24 px high (${Math.round(Math.min(...fh))})`);
    ok(await m.evaluate(() => { const f = document.querySelector('footer.foot'), n = f.querySelector('nav'), t = f.querySelector('.foot-top'); return f.scrollWidth > f.clientWidth && f.getBoundingClientRect().height < 56 && Math.abs(n.getBoundingClientRect().top - t.getBoundingClientRect().top) < 20 && n.getBoundingClientRect().left < t.getBoundingClientRect().left; }), 'mobile: the footer is one row that scrolls sideways, links first, then the counts');
    await m.setViewportSize({ width: 390, height: 664 });   // a phone with the browser bars shown
    await m.evaluate(() => { const d = document.querySelector('#card details'); if (d) d.open = false; });
    await m.waitForFunction(() => !document.getElementById('card').classList.contains('wide'));
    ok(await m.evaluate(() => { const c = document.getElementById('card'); return !c.hidden && c.scrollHeight <= c.clientHeight + 1; }), 'mobile: at 664 px high the closed card shows all of its links and actions with no scrolling');
    await m.evaluate(() => { document.querySelector('#card details').open = true; });
    await m.waitForFunction(() => document.getElementById('card').classList.contains('wide'));
    ok(await m.evaluate(() => { const c = document.getElementById('card'), cv = document.querySelector('.canvas'); return c.getBoundingClientRect().height <= cv.clientHeight * 0.62 + 1; }), 'mobile: the open card takes at most 62% of the canvas, so the tree stays in view');
    await m.evaluate(() => { document.querySelector('#card details').open = false; });
    await m.setViewportSize({ width: 390, height: 844 });
    ok(await m.evaluate(() => { const t = document.getElementById('meta').textContent; return t.length > 0 && getComputedStyle(document.getElementById('meta')).display !== 'none'; }), 'mobile: the counts line shows in the footer');
    await mctx.close();
    { // phone on its side: the open key stays inside the canvas and its button stays in reach
      const sctx = await browser.newContext({ viewport: { width: 750, height: 342 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
      const sp = await newPage(sctx, errs);
      await sp.goto(BASE + '/'); await ready(sp);
      await sp.tap('#keyBtn');
      const kg = await sp.evaluate(() => { const c = document.querySelector('.canvas').getBoundingClientRect(), l = document.getElementById('legend').getBoundingClientRect(), k = document.getElementById('keyBtn').getBoundingClientRect(); return { in: l.top >= c.top - 0.5 && l.bottom <= c.bottom + 0.5, btn: k.top >= c.top - 0.5 && k.bottom <= c.bottom + 0.5, open: !document.getElementById('keyBody').hidden }; });
      ok(kg.open && kg.in && kg.btn, `short window: the open key and its button are inside the canvas ${JSON.stringify(kg)}`);
      await sp.tap('#keyBtn', { timeout: 5000 });
      ok(await sp.evaluate(() => document.getElementById('keyBody').hidden), 'short window: a second tap closes the key');
      await sctx.close();
    }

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
    { // point cloud: family names run along the top arc of their circle, fit on it, and show only at a readable size; thin lines
      const cp = await browser.newPage({ viewport: { width: 1280, height: 800 } });
      await cp.goto(BASE + '/?view=cloud'); await cp.waitForFunction(() => window.__tree && window.__tree.ready); await cp.waitForTimeout(900);
      const fam = () => cp.evaluate(() => {
        const k = d3.zoomTransform(document.querySelector('#svg')).k, all = [...document.querySelectorAll('#cloud text.fam')];
        const shown = all.filter(t => getComputedStyle(t).display !== 'none');
        return { k, n: all.length, shown: shown.length,
          onArc: all.every(t => { const tp = t.querySelector('textPath'); return tp && document.querySelector(tp.getAttribute('href')); }),
          fits: shown.every(t => t.getComputedTextLength() <= document.querySelector(t.querySelector('textPath').getAttribute('href')).getTotalLength()),
          minPx: shown.length ? Math.min(...shown.map(t => parseFloat(t.getAttribute('font-size')) * k)) : 0,
          line: getComputedStyle(document.querySelector('#cloud circle.grp.d1')).strokeWidth, tree: getComputedStyle(document.querySelector('#links path.link') || document.body).strokeWidth };
      });
      const f0 = await fam();
      ok(f0.n > 10 && f0.onArc && f0.fits, `cloud: each of ${f0.n} family names is on the arc of its circle and fits on it`);
      ok(f0.shown > 0 && f0.shown < f0.n && f0.minPx >= 9, `cloud: at ${f0.k.toFixed(2)}x only readable family names show (${f0.shown} of ${f0.n}, smallest ${f0.minPx.toFixed(1)} px)`);
      ok(f0.line === '0.8px', `cloud: circle lines are thin (${f0.line})`);
      for (let i = 0; i < 4; i++) await cp.click('#zin'); await cp.waitForTimeout(600);
      const f1 = await fam();
      ok(f1.shown > f0.shown && f1.minPx >= 9, `cloud: more family names show after a zoom in (${f1.shown} at ${f1.k.toFixed(2)}x)`);
      await cp.close();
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
      const types = { viewer: '/', genre: '/genre/techno.html', 'a-z': '/genre/', about: '/about.html', method: '/method.html', faq: '/faq.html', licence: '/licence.html', privacy: '/privacy.html', accessibility: '/accessibility.html', disclaimer: '/disclaimer.html' };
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
          const ws = parsed.find((j) => j['@type'] === 'WebSite');
          ok(ds && !('isPartOf' in ds) && ws && ws.hasPart && ws.hasPart['@id'] === ds['@id'], 'viewer: the WebSite names the Dataset with hasPart; the Dataset has no isPartOf');
          ok(ds && ds.isBasedOn.length === 3 && ds.isBasedOn.every((b) => b['@type'] === 'CreativeWork' && b.name && b.url), 'viewer: Dataset sources are CreativeWork, not nested Datasets');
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
