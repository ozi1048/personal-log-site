import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { setTimeout as delay } from 'node:timers/promises';

// Exercise Cloudflare's actual local Static Assets router, not a reimplementation
// of _headers or _redirects. Builds must already exist; this never deploys.
const inventory = JSON.parse(readFileSync('docs/migration/phase-1-content-inventory.json', 'utf8'));
const fixed = JSON.parse(readFileSync('docs/migration/phase-1-fixed-pages.json', 'utf8'));
const pages = ['/', '/articles/', '/category/', ...['career', 'money', 'relocation'].map(c => `/category/${c}/`),
  ...inventory.map(p => `/${p.slug}/`), ...fixed.map(p => encodeURI(decodeURIComponent(new URL(p.url).pathname)))];
const redirects = [
  ['/feed', '/rss.xml'], ['/feed/', '/rss.xml'], ['/comments/feed/', '/rss.xml'],
  ['/wp-sitemap.xml', '/sitemap.xml'], ['/wp-sitemap.xml/', '/sitemap.xml'], ['/sitemap_index.xml', '/sitemap.xml'],
  ['/sitemap_index.xml/', '/sitemap.xml'], ['/sitemap.xml/', '/sitemap.xml'],
  ['/page/2/', '/articles/'], ...['career', 'money', 'relocation'].flatMap(c => [
    [`/category/${c}/page/2/`, `/category/${c}/`], [`/category/${c}/feed/`, '/rss.xml'],
  ]),
];
const portFor = () => new Promise((resolve, reject) => {
  const server = createServer();
  server.on('error', reject).listen(0, '127.0.0.1', () => {
    const port = server.address().port;
    server.close(() => resolve(port));
  });
});

const cases = [
  ['wrangler.jsonc', false, 'review.example'],
  ['wrangler.jsonc', false, 'calmapercorso.com'],
  ['wrangler.candidate.jsonc', false, 'calmapercorso.com'],
  ['wrangler.production.jsonc', true, 'calmapercorso.com'],
  ['wrangler.production.jsonc', true, 'personal-log-site-production.cloudflare-migration-plan.workers.dev'],
  ['wrangler.production.jsonc', true, 'version-personal-log-site-production.cloudflare-migration-plan.workers.dev'],
  ['wrangler.production.jsonc', true, 'calmapercorso.com.example'],
];
// Split across parallel processes with RELEASE_CASE=<index>; unset runs all.
const selected = process.env.RELEASE_CASE ? [cases[Number(process.env.RELEASE_CASE)]] : cases;
for (const [config, production, host] of selected) {
  const indexable = production && host === 'calmapercorso.com';
  const port = await portFor();
  const base = `http://127.0.0.1:${port}`;
  let logs = '';
  const child = spawn('pnpm', ['exec', 'wrangler', 'dev', '--local', '--config', config,
    '--port', String(port), '--ip', '127.0.0.1', '--inspector-port', '0', '--local-upstream', host, '--upstream-protocol', 'https'], {
    detached: true,
    env: { ...process.env, WRANGLER_SEND_METRICS: 'false', WRANGLER_LOG_PATH: '.wrangler/logs' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  child.stdout.on('data', data => { logs += data; });
  child.stderr.on('data', data => { logs += data; });
  // Wrangler rewrites incoming Host headers. --local-upstream controls the URL
  // seen by the asset router, while every request stays on the loopback server.
  const request = (path) => fetch(new URL(path, base), {
    redirect: 'manual', signal: AbortSignal.timeout(10000),
  });
  try {
    let ready = false;
    for (let attempt = 0; attempt < 150; attempt++) {
      if (child.exitCode !== null) throw new Error(`Wrangler exited: ${logs}`);
      try { await request('/'); ready = true; break; } catch { await delay(200); }
    }
    assert.ok(ready, `Local server did not start: ${logs}`);
    for (const path of pages) {
      const response = await request(path);
      assert.equal(response.status, 200, `${config}: ${path}`);
      if (indexable) assert.equal(response.headers.get('x-robots-tag'), null, `production blocked: ${path}`);
      else assert.match(response.headers.get('x-robots-tag') ?? '', /noindex/, `${config}: ${host} ${path}`);
      const html = await response.text();
      if (!production) assert.match(html, /name="robots" content="noindex/);
    }
    for (const [from, to] of redirects) {
      const response = await request(from);
      assert.equal(response.status, 301, `${config}: legacy URL ${from}`);
      assert.equal(new URL(response.headers.get('location'), base).pathname, to);
      assert.equal((await request(to)).status, 200, `redirect target: ${to}`);
    }
    const slash = await request('/first-career-change');
    assert.ok([301, 307, 308].includes(slash.status), 'slash normalization missing');
    assert.equal(new URL(slash.headers.get('location'), base).pathname, '/first-career-change/');
    for (const path of ['/release-audit-missing/', '/category/unknown/', '/wp-admin/not-a-static-page/']) {
      const response = await request(path);
      assert.equal(response.status, 404, `unknown URL must remain 404: ${path}`);
      assert.match(await response.text(), /name="robots" content="noindex/);
    }
    for (const path of ['/robots.txt', '/sitemap.xml', '/rss.xml']) {
      const response = await request(path);
      assert.equal(response.status, 200);
      if (!indexable) assert.match(response.headers.get('x-robots-tag') ?? '', /noindex/);
    }
    console.log(`Verified ${config}: 28 pages on ${host}, ${redirects.length} legacy 301s, slash normalization, feeds and genuine 404s.`);
  } finally {
    try { process.kill(-child.pid, 'SIGTERM'); } catch { child.kill('SIGTERM'); }
    await new Promise(resolve => child.exitCode !== null ? resolve() : child.once('exit', resolve));
  }
}
