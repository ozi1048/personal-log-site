import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';

const origin = process.env.PUBLIC_SITE_URL || 'https://personal-log-site-preview.cloudflare-migration-plan.workers.dev';
const postCount = readdirSync(resolve(process.cwd(), 'src/content/posts'), { recursive: true })
  .filter((file) => file.endsWith('.md')).length;
const mapping = readFileSync(resolve(process.cwd(), 'docs/migration/url-mapping.csv'), 'utf8')
  .trim().split(/\r?\n/).slice(1)
  .map((line) => new URL(line.split(',')[0]));

for (const sourceUrl of mapping) {
  const response = await fetch(new URL(sourceUrl.pathname, origin), { redirect: 'follow' });
  assert.equal(response.status, 200, `preview route did not resolve to HTTP 200: ${sourceUrl.pathname}`);
  const finalPath = new URL(response.url).pathname;
  assert.equal(decodeURIComponent(finalPath), decodeURIComponent(sourceUrl.pathname), `preview path changed: ${sourceUrl.pathname} -> ${finalPath}`);
  assert.ok(finalPath.endsWith('/'), `trailing slash missing: ${finalPath}`);
  assert.match(response.headers.get('x-robots-tag') ?? '', /noindex/, `X-Robots-Tag missing: ${finalPath}`);
}

const notFound = await fetch(new URL('/phase-3-known-404/', origin));
assert.equal(notFound.status, 404, 'unknown preview route must return HTTP 404');
const robots = await (await fetch(new URL('/robots.txt', origin))).text();
assert.match(robots, /Allow: \//);
assert.doesNotMatch(robots, /Disallow: \/(?:\r?\n|$)/);
const sitemap = await (await fetch(new URL('/sitemap.xml', origin))).text();
assert.equal((sitemap.match(/<url>/g) ?? []).length, postCount + 9);
const rss = await (await fetch(new URL('/rss.xml', origin))).text();
assert.equal((rss.match(/<item>/g) ?? []).length, postCount);

const featuredImages = readdirSync(resolve(process.cwd(), 'public/images/posts'))
  .filter((file) => file.endsWith('.webp'));
assert.equal(featuredImages.length, postCount, 'every post needs a deployed featured image');
for (const image of featuredImages) {
  const response = await fetch(new URL(`/images/posts/${image}`, origin));
  assert.equal(response.status, 200, `deployed featured image did not resolve: ${image}`);
  assert.match(response.headers.get('content-type') ?? '', /image\/webp/, `unexpected featured image content type: ${image}`);
}

console.log(`Verified ${mapping.length} deployed WordPress paths, ${featuredImages.length} WebP featured images, noindex headers, 404, sitemap and RSS.`);
