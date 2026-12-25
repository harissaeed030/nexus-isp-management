import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

function read(path) {
  return fs.readFileSync(new URL(path, import.meta.url), 'utf8');
}

test('worker audit log pagination query uses spaced LIMIT/OFFSET placeholders', () => {
  const production = read('../src/production-worker.js');
  const staging = read('../src/index.js');

  for (const [name, source] of [['production-worker.js', production], ['index.js', staging]]) {
    assert.doesNotMatch(
      source,
      /ORDER BY a\.created_at DESC LIMIT\? OFFSET\?/,
      `${name} still contains the invalid LIMIT? OFFSET? SQL token`,
    );
    assert.match(
      source,
      /ORDER BY a\.created_at DESC LIMIT \? OFFSET \?/,
      `${name} must use spaced LIMIT ? OFFSET ? placeholders for D1/SQLite binding`,
    );

    const fnMatch = source.match(/async function listAudit\(env,url,oid\)\{[\s\S]*?return json\(\{data:rows\.results\|\|\[\],pagination:\{page,pp,total:cnt\.t,totalPages:Math\.ceil\(cnt\.t\/pp\)\}\}\);?\s*\}/);
    assert.ok(fnMatch, `${name} listAudit() shape changed unexpectedly; review manually`);
    assert.match(fnMatch[0], /\.bind\(oid,pp,off\)\.all\(\)/, `${name} listAudit() must keep oid/pp/off bind order`);
  }
});
