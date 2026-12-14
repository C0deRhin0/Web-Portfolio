import test from 'node:test';
import assert from 'node:assert/strict';
import { publishActivity } from '../publish-github-activity.mjs';

const sha = 'a'.repeat(40);
const endpoint = 'https://api.github.com/repos/C0deRhin0/Web-Portfolio/contents/src/data/githubActivity.json';
const token = 'secret-test-token';
const metadata = () => ({ ok: true, json: async () => ({ type: 'file', sha }) });

test('reads main SHA and publishes only the fixed file with base64 content', async () => {
  const calls = [];
  await publishActivity({ token, expectedSha: sha, content: Buffer.from('{"activity":true}\n'), fetchImpl: async (...args) => {
    calls.push(args);
    return calls.length === 1 ? metadata() : { ok: true };
  } });
  assert.equal(calls.length, 2);
  assert.equal(calls[0][0], `${endpoint}?ref=main`);
  assert.equal(calls[0][1].headers.Authorization, `Bearer ${token}`);
  assert.ok(calls[0][1].signal instanceof AbortSignal);
  assert.equal(calls[1][0], endpoint);
  assert.equal(calls[1][1].method, 'PUT');
  assert.ok(calls[1][1].signal instanceof AbortSignal);
  assert.deepEqual(JSON.parse(calls[1][1].body), {
    message: 'Update GitHub activity', content: Buffer.from('{"activity":true}\n').toString('base64'), sha, branch: 'main'
  });
});

test('fails clearly on a conflict without exposing response content', async () => {
  let calls = 0;
  await assert.rejects(publishActivity({ token, expectedSha: sha, content: 'data', fetchImpl: async () => {
    calls++;
    return calls === 1 ? metadata() : { ok: false, status: 409, text: async () => token };
  } }), { message: 'GitHub returned 409 while publishing activity.' });
  assert.equal(calls, 2);
});

test('fails closed on read errors and malformed metadata', async () => {
  for (const response of [{ ok: false, status: 403 }, { ok: true, json: async () => ({ type: 'dir', sha }) }]) {
    let calls = 0;
    await assert.rejects(publishActivity({ token, expectedSha: sha, content: 'data', fetchImpl: async () => { calls++; return response; } }));
    assert.equal(calls, 1);
  }
});

test('does not expose token from network errors and rejects missing tokens', async () => {
  await assert.rejects(publishActivity({ token, expectedSha: sha, content: 'data', fetchImpl: async () => { throw new Error(token); } }),
    { message: 'GitHub request failed or timed out while reading activity.' });
  await assert.rejects(publishActivity({ token: '', content: 'data', fetchImpl: () => { throw new Error('unexpected request'); } }),
    { message: 'GITHUB_TOKEN is required to publish GitHub activity.' });
});

test('refuses to publish if the remote blob changed since checkout', async () => {
  let calls = 0;
  await assert.rejects(publishActivity({ token, expectedSha: 'b'.repeat(40), content: 'data', fetchImpl: async () => {
    calls++;
    return metadata();
  } }), { message: 'GitHub activity has changed since checkout; refusing to publish.' });
  assert.equal(calls, 1);
});

test('rejects missing or invalid expected SHA before making requests', async () => {
  for (const expectedSha of [undefined, '', 'not-a-sha', 'z'.repeat(40), 'a'.repeat(39)]) {
    let calls = 0;
    await assert.rejects(publishActivity({ token, expectedSha, content: 'data', fetchImpl: async () => { calls++; } }),
      { message: 'EXPECTED_ACTIVITY_SHA must be a valid 40-character Git blob SHA.' });
    assert.equal(calls, 0);
  }
});
