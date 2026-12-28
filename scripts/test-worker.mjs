import assert from 'node:assert/strict';
import worker from '../src/worker.js';

const env = { ASSETS: { fetch: () => new Response('asset') } };
const get = (url) => worker.fetch(new Request(url), env);
for (const from of ['http://calmapercorso.com/a/?b=1', 'http://www.calmapercorso.com/a/?b=1', 'https://www.calmapercorso.com/a/?b=1']) {
  const response = await get(from);
  assert.equal(response.status, 301, from);
  assert.equal(response.headers.get('location'), 'https://calmapercorso.com/a/?b=1');
}
for (const url of ['https://calmapercorso.com/a/', 'https://calmapercorso.com.example/', 'https://x.workers.dev/']) {
  assert.equal(await (await get(url)).text(), 'asset', url);
}
console.log('Verified www and http redirects to the canonical host.');
