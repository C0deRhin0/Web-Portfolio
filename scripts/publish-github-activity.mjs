import { readFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const endpoint = 'https://api.github.com/repos/C0deRhin0/Web-Portfolio/contents/src/data/githubActivity.json';
const activityPath = fileURLToPath(new URL('../src/data/githubActivity.json', import.meta.url));
const timeoutMs = 15_000;

// Keep the repository, branch, and destination fixed: the App only needs this file.
export async function publishActivity({ token, content, expectedSha, fetchImpl = fetch }) {
  if (typeof token !== 'string' || !token.trim()) {
    throw new Error('GITHUB_TOKEN is required to publish GitHub activity.');
  }
  if (typeof expectedSha !== 'string' || !/^[a-f0-9]{40}$/i.test(expectedSha)) {
    throw new Error('EXPECTED_ACTIVITY_SHA must be a valid 40-character Git blob SHA.');
  }
  const headers = {
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${token}`,
    'X-GitHub-Api-Version': '2022-11-28',
    'User-Agent': 'C0deRhin0-Web-Portfolio-Activity-Updater'
  };

  async function request(url, options, operation) {
    let response;
    try {
      response = await fetchImpl(url, { ...options, signal: AbortSignal.timeout(timeoutMs) });
    } catch {
      // Do not include fetch errors or response bodies: they may contain credentials.
      throw new Error(`GitHub request failed or timed out while ${operation}.`);
    }
    if (!response.ok) {
      throw new Error(`GitHub returned ${Number(response.status)} while ${operation}.`);
    }
    return response;
  }

  const current = await request(`${endpoint}?ref=main`, { headers }, 'reading activity');
  let metadata;
  try {
    metadata = await current.json();
  } catch {
    throw new Error('GitHub returned invalid metadata while reading activity.');
  }
  if (metadata?.type !== 'file' || typeof metadata.sha !== 'string' || !/^[a-f0-9]{40}$/i.test(metadata.sha)) {
    throw new Error('GitHub returned invalid file metadata while reading activity.');
  }
  if (metadata.sha.toLowerCase() !== expectedSha.toLowerCase()) {
    throw new Error('GitHub activity has changed since checkout; refusing to publish.');
  }

  await request(endpoint, {
    method: 'PUT',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      message: 'Update GitHub activity',
      content: Buffer.from(content).toString('base64'),
      sha: metadata.sha,
      branch: 'main'
    })
  }, 'publishing activity');
}

async function main() {
  if (!process.env.GITHUB_TOKEN?.trim()) throw new Error('GITHUB_TOKEN is required to publish GitHub activity.');
  const content = await readFile(activityPath);
  await publishActivity({ token: process.env.GITHUB_TOKEN, content, expectedSha: process.env.EXPECTED_ACTIVITY_SHA });
  console.log('Published GitHub activity to main.');
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch((error) => {
    // Local filesystem errors and other unexpected errors can contain sensitive data.
    console.error(error.message?.startsWith('GitHub ') || error.message?.startsWith('GITHUB_TOKEN ') || error.message?.startsWith('EXPECTED_ACTIVITY_SHA ')
      ? error.message : 'Could not read or publish GitHub activity.');
    process.exitCode = 1;
  });
}
