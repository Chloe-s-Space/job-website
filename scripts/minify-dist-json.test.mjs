import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { minifyDistJson } from './minify-dist-json.mjs';

test('minifyDistJson strips whitespace while preserving JSON data and skips missing files', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'minify-dist-json-'));
  try {
    const jobsData = {
      generatedAt: '2026-12-14T00:00:00.000Z',
      jobs: [
        { id: 'job-1', company: '测试公司', cities: ['上海', '北京'], family: '后端开发' },
        { id: 'job-2', company: '另一家公司', cities: ['全国'], family: '其他' },
      ],
    };
    const jobsPath = path.join(tmpDir, 'jobs.json');
    const formatted = `${JSON.stringify(jobsData, null, 2)}\n`;
    fs.writeFileSync(jobsPath, formatted, 'utf8');

    const results = minifyDistJson(tmpDir, ['jobs.json', 'insights.json']);
    assert.equal(results.length, 1);
    assert.equal(results[0].file, 'jobs.json');
    assert.ok(results[0].afterBytes < results[0].beforeBytes);

    const minifiedContent = fs.readFileSync(jobsPath, 'utf8');
    assert.ok(!minifiedContent.includes('\n'));
    assert.deepEqual(JSON.parse(minifiedContent), jobsData);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
