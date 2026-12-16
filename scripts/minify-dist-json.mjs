import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const DEFAULT_PREVIEW_LIMIT = 300;

/**
 * Build a lightweight newest-first preview payload for instant first-screen rendering.
 */
export function buildPreviewDataset(dataset, limit = DEFAULT_PREVIEW_LIMIT) {
  const jobs = Array.isArray(dataset?.jobs) ? dataset.jobs : [];
  const previewJobs = [...jobs]
    .sort((a, b) => (b.updatedAt || b.manualUpdatedAt || '').localeCompare(a.updatedAt || a.manualUpdatedAt || ''))
    .slice(0, limit);
  return {
    ...dataset,
    partial: true,
    totalJobs: jobs.length,
    jobs: previewJobs,
  };
}

function readAndMinifyJson(filePath) {
  const before = fs.readFileSync(filePath, 'utf8');
  const parsed = JSON.parse(before);
  const after = JSON.stringify(parsed);
  if (after.length < before.length) {
    fs.writeFileSync(filePath, after, 'utf8');
  }
  return {
    parsed,
    stats: {
      file: path.basename(filePath),
      beforeBytes: Buffer.byteLength(before, 'utf8'),
      afterBytes: Buffer.byteLength(after.length < before.length ? after : before, 'utf8'),
    },
  };
}

/**
 * Minify a single JSON file in place by removing whitespace/indentation.
 */
export function minifyJsonFile(filePath) {
  return readAndMinifyJson(filePath).stats;
}

/**
 * Minify generated JSON files in the build output directory and emit jobs-preview.json.
 */
export function minifyDistJson(
  distDir = 'dist',
  files = ['jobs.json', 'insights.json', 'interviews.json'],
  { previewLimit = DEFAULT_PREVIEW_LIMIT } = {},
) {
  const results = [];
  for (const file of files) {
    const filePath = path.join(distDir, file);
    if (!fs.existsSync(filePath)) continue;
    const { parsed, stats } = readAndMinifyJson(filePath);
    results.push(stats);
    if (file === 'jobs.json' && Array.isArray(parsed?.jobs) && previewLimit > 0) {
      const previewPath = path.join(distDir, 'jobs-preview.json');
      const previewJson = JSON.stringify(buildPreviewDataset(parsed, previewLimit));
      fs.writeFileSync(previewPath, previewJson, 'utf8');
      const previewBytes = Buffer.byteLength(previewJson, 'utf8');
      results.push({
        file: 'jobs-preview.json',
        beforeBytes: previewBytes,
        afterBytes: previewBytes,
      });
    }
  }
  return results;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const distDir = path.resolve(root, 'dist');
  const results = minifyDistJson(distDir);
  const summary = results
    .map((r) => (
      r.file === 'jobs-preview.json'
        ? `${r.file}: ${(r.afterBytes / 1024).toFixed(1)}KB`
        : `${r.file}: ${(r.beforeBytes / 1024).toFixed(1)}KB -> ${(r.afterBytes / 1024).toFixed(1)}KB`
    ))
    .join(', ');
  if (summary) {
    console.log(`Minified dist JSON (${summary})`);
  }
}
