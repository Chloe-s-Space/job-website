import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Minify a single JSON file in place by removing whitespace/indentation.
 */
export function minifyJsonFile(filePath) {
  const before = fs.readFileSync(filePath, 'utf8');
  const parsed = JSON.parse(before);
  const after = JSON.stringify(parsed);
  if (after.length < before.length) {
    fs.writeFileSync(filePath, after, 'utf8');
  }
  return {
    file: path.basename(filePath),
    beforeBytes: Buffer.byteLength(before, 'utf8'),
    afterBytes: Buffer.byteLength(after.length < before.length ? after : before, 'utf8'),
  };
}

/**
 * Minify generated JSON files in the build output directory.
 */
export function minifyDistJson(distDir = 'dist', files = ['jobs.json', 'insights.json']) {
  const results = [];
  for (const file of files) {
    const filePath = path.join(distDir, file);
    if (!fs.existsSync(filePath)) continue;
    results.push(minifyJsonFile(filePath));
  }
  return results;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const distDir = path.resolve(root, 'dist');
  const results = minifyDistJson(distDir);
  const summary = results
    .map((r) => `${r.file}: ${(r.beforeBytes / 1024).toFixed(1)}KB -> ${(r.afterBytes / 1024).toFixed(1)}KB`)
    .join(', ');
  if (summary) {
    console.log(`Minified dist JSON (${summary})`);
  }
}
