import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from '../src/server.js';

// GET /api/shelf feeds the header's Shelf link (shared/shelf-link-server): SHELF_URL, trailing slash trimmed; null when unset.
async function shelf(env) {
  const server = createServer({ env });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const res = await fetch(`http://127.0.0.1:${server.address().port}/api/shelf`);
    return { status: res.status, cache: res.headers.get('cache-control'), body: await res.json() };
  } finally { server.close(); }
}

test('GET /api/shelf answers the Demo Shelf URL from SHELF_URL', async () => {
  const r = await shelf({ SHELF_URL: 'https://shelf.example:8443/demo-shelf/' });
  assert.equal(r.status, 200);
  assert.equal(r.cache, 'no-store');
  assert.deepEqual(r.body, { shelfUrl: 'https://shelf.example:8443/demo-shelf' });
});

test('GET /api/shelf answers null when SHELF_URL is unset', async () => {
  const r = await shelf({});
  assert.equal(r.status, 200);
  assert.deepEqual(r.body, { shelfUrl: null });
});
