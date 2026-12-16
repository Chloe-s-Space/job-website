import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dataPath = path.join(root, 'public', 'interviews.json');

test('public/interviews.json meets schema, coverage, and privacy requirements', () => {
  const raw = fs.readFileSync(dataPath, 'utf8');
  assert.ok(!/feishu|larksuite|offerqianxian|婉清/i.test(raw), 'must not contain source watermarks or Feishu references');
  assert.ok(!/[—–→]/.test(raw), 'must not contain em dashes, en dashes, or decorative arrows');

  const data = JSON.parse(raw);
  assert.match(data.updatedAt, /^\d{4}-\d{2}-\d{2}$/);
  assert.ok(data.disclaimer?.short && data.disclaimer?.full && data.disclaimer?.issueUrl);

  assert.ok(Array.isArray(data.prepOutline) && data.prepOutline.length >= 4);
  for (const note of data.prepOutline) {
    assert.ok(note.id && note.title && note.subtitle);
    assert.ok(Array.isArray(note.items) && note.items.length >= 3);
    for (const item of note.items) {
      assert.ok(item.id && item.label && item.hint);
    }
  }

  assert.ok(Array.isArray(data.roleGuides) && data.roleGuides.length >= 12);
  const validRoleFamilies = new Set(data.roleGuides.map((guide) => guide.name));
  for (const requiredFamily of ['生物与医药', '芯片与半导体', '能源化工与基建', '咨询法务与职能', '设计与教育']) {
    assert.ok(validRoleFamilies.has(requiredFamily), `roleGuides must include ${requiredFamily}`);
  }
  for (const guide of data.roleGuides) {
    assert.ok(guide.id && guide.name && guide.tagline);
    assert.ok(Array.isArray(guide.focus) && guide.focus.length >= 3);
    assert.ok(Array.isArray(guide.questions) && guide.questions.length >= 3);
    assert.ok(Array.isArray(guide.tips) && guide.tips.length >= 2);
  }

  assert.ok(Array.isArray(data.companies) && data.companies.length >= 85);
  const companyIds = new Set();
  const recordIds = new Set();
  let totalRecords = 0;

  for (const company of data.companies) {
    assert.ok(company.id && /^[a-z0-9-]+$/.test(company.id), `invalid company id: ${company.id}`);
    assert.ok(!companyIds.has(company.id), `duplicate company id: ${company.id}`);
    companyIds.add(company.id);

    assert.ok(company.name && company.industry && company.preference);
    assert.ok(Array.isArray(company.aliases));
    assert.ok(Array.isArray(company.records) && company.records.length >= 1);

    for (const record of company.records) {
      totalRecords += 1;
      assert.ok(record.id && !recordIds.has(record.id), `duplicate or empty record id: ${record.id}`);
      recordIds.add(record.id);
      assert.ok(record.role && record.round && record.batch && record.format && record.summary);
      assert.ok(validRoleFamilies.has(record.roleFamily), `unknown roleFamily "${record.roleFamily}" on ${record.id}`);
      assert.ok(Array.isArray(record.questions) && record.questions.length >= 2);
      assert.ok(Array.isArray(record.tips) && record.tips.length >= 1);
    }
  }

  assert.ok(totalRecords >= 115, `expected >= 115 records, got ${totalRecords}`);
  const industries = new Set(data.companies.map((company) => company.industry));
  for (const requiredIndustry of [
    '生物医药与医疗',
    '半导体与芯片',
    '能源化工与材料',
    '建筑基建与地产',
    '航空航天与科研院所',
    '专业服务（咨询/法务/HR）',
    '教育与设计创意',
  ]) {
    assert.ok(industries.has(requiredIndustry), `companies must include industry ${requiredIndustry}`);
  }
});
