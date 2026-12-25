import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

function read(path) {
  return fs.readFileSync(new URL(path, import.meta.url), 'utf8');
}

test('worker API catch blocks do not leak internal error messages to clients', () => {
  for (const name of ['../src/production-worker.js', '../src/index.js']) {
    const source = read(name);
    assert.doesNotMatch(
      source,
      /json\(\{error:'Server Error',message:e\.message\},500\)/,
      `${name} must not expose internal error.message in 500 responses`,
    );
    assert.match(
      source,
      /return json\(\{error:'Server Error'\},500\)/,
      `${name} must return a generic 500 response body`,
    );
  }
});
