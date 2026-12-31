import test from 'node:test';
import assert from 'node:assert/strict';

function installDom() {
  const scripts = [];
  const head = { appendChild(node) { scripts.push(node); node.parentNode = head; return node; } };
  const document = {
    head,
    scripts,
    createElement(tag) {
      return { tagName: tag.toUpperCase(), attrs: {}, setAttribute(k, v) { this.attrs[k] = v; if (k === 'src') this.src = v; }, getAttribute(k) { return this.attrs[k] ?? null; } };
    },
  };
  globalThis.window = { __movieTownAdScripts: new Map() };
  globalThis.document = document;
  return { scripts, document };
}

test('ads runtime gate blocks injection until explicitly enabled', async () => {
  const { scripts } = installDom();
  const ads = await import('./ads.js?case=1');
  ads.setAdsRuntimeEnabled(false);
  const placement = { id: 'p1', src: 'https://example.com/ad.js', attributes: { async: true, 'data-cfasync': 'false' } };
  assert.equal(ads.ensureAdScript(placement), null);
  assert.equal(scripts.length, 0);

  ads.setAdsRuntimeEnabled(true);
  const el = ads.ensureAdScript(placement);
  assert.ok(el);
  assert.equal(scripts.length, 1);
  assert.equal(scripts[0].src, 'https://example.com/ad.js');
});

test('ensureAdScript does not inject when bypass/admin disables ads (default false)', async () => {
  const { scripts } = installDom();
  const ads = await import('./ads.js?case=2');
  // default is false (auth not resolved / bypass)
  const placement = { id: 'p2', src: 'https://example.com/ad2.js', attributes: {} };
  assert.equal(ads.ensureAdScript(placement), null);
  assert.equal(scripts.length, 0);
  assert.equal(ads.hasInjectedAdScripts(), false);
});

test('hasInjectedAdScripts detects injected known scripts', async () => {
  const { document } = installDom();
  const ads = await import('./ads.js?case=3');
  ads.setAdsRuntimeEnabled(true);
  const placement = { id: 'native-banner', src: 'https://bancadeltempoidea.org/21/f85c841a457206510d783daf879873ce', attributes: {} };
  ads.ensureAdScript(placement);
  assert.equal(ads.hasInjectedAdScripts(), true);
  // simulate existing script tag detection
  const dom2 = installDom();
  dom2.document.scripts.push({ getAttribute: (k) => k === 'src' ? placement.src : null, src: placement.src });
  // registry empty but script exists in DOM
  globalThis.window.__movieTownAdScripts = new Map();
  const ads2 = await import('./ads.js?case=4');
  ads2.setAdsRuntimeEnabled(false);
  assert.equal(ads2.hasInjectedAdScripts(), true);
});

test('no ad script injection on simulated server switch/play interactions when disabled', async () => {
  const { scripts } = installDom();
  const ads = await import('./ads.js?case=5');
  ads.setAdsRuntimeEnabled(false); // bypass/admin
  const popunder = { id: 'popunder', src: 'https://aarems.org/1/480aa952003c1cf72c44cb3e37eb7597', attributes: { 'data-cfasync': 'false' } };
  const social = { id: 'social-bar', src: 'https://bancadeltempoidea.org/14/62569f2afab7dbd804a6635b96d20a4b', attributes: { 'data-cfasync': 'false' } };
  const native = { id: 'native-banner', src: 'https://bancadeltempoidea.org/21/f85c841a457206510d783daf879873ce', attributes: { async: true } };

  // Simulate user interactions that should never trigger ad injection
  const interactions = ['server-switch', 'episode-select', 'play', 'reload-player'];
  for (const _ of interactions) {
    assert.equal(ads.ensureAdScript(popunder), null);
    assert.equal(ads.ensureAdScript(social), null);
    assert.equal(ads.ensureAdScript(native), null);
  }
  assert.equal(scripts.length, 0);
});

test('same interactions allow injection only when explicitly enabled (bypass OFF)', async () => {
  const { scripts } = installDom();
  const ads = await import('./ads.js?case=6');
  ads.setAdsRuntimeEnabled(true); // eligible user, bypass off
  const popunder = { id: 'popunder', src: 'https://aarems.org/1/480aa952003c1cf72c44cb3e37eb7597', attributes: { 'data-cfasync': 'false' } };
  const social = { id: 'social-bar', src: 'https://bancadeltempoidea.org/14/62569f2afab7dbd804a6635b96d20a4b', attributes: { 'data-cfasync': 'false' } };

  // Simulate interactions; injection is allowed only because ads are explicitly enabled.
  for (const _ of ['server-switch', 'play']) {
    ads.ensureAdScript(popunder);
    ads.ensureAdScript(social);
  }
  // Deduped: one script per placement.
  assert.equal(scripts.length, 2);
});
