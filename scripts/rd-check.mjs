import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rdRoot = path.join(root, 'research', 'rd');
const experimentsRoot = path.join(rdRoot, 'experiments');

const required = [
  'README.md',
  'METHODOLOGY.md',
  'OUTPUT_RULES.md',
  'DOMAIN_INDEX.md',
  'templates/EXPERIMENT_CARD.md',
  'templates/EVALUATION_REPORT.md',
  'templates/DECISION_RECORD.md',
  'experiments/README.md',
  'fixtures/README.md',
  'reports/README.md',
  'decisions/README.md',
  'paper/README.md',
  'paper/OUTLINE.md',
  'paper/CLAIM_LEDGER.md',
  'paper/REFERENCES.md',
  'paper/AI_DISCLOSURE.md',
  'paper/SUBMISSION_CHECKLIST.md'
];

const requiredSections = [
  '## 1. Question',
  '## 2. Hypothesis',
  '## 3. Baseline',
  '## 4. Intervention',
  '## 6. Metrics',
  '## 8. Stopping rule',
  '## 10. Evidence',
  '## 11. Decision',
  '## 12. Outputs',
  '## 13. Paper contribution'
];

function section(text, heading) {
  const start = text.indexOf(heading);
  if (start < 0) return '';
  const rest = text.slice(start + heading.length);
  const next = rest.indexOf('\n## ');
  return next < 0 ? rest : rest.slice(0, next);
}

const statuses = new Set([
  'PLANNED',
  'READY',
  'RUNNING',
  'ANSWERED',
  'INCONCLUSIVE',
  'BLOCKED',
  'ARCHIVED'
]);

const errors = [];
const warnings = [];

function fail(message) {
  errors.push(message);
}

function warn(message) {
  warnings.push(message);
}

function read(file) {
  return fs.readFileSync(file, 'utf8');
}

function exists(file) {
  return fs.existsSync(file);
}

if (!exists(rdRoot)) {
  fail(`missing research/rd at ${rdRoot}`);
} else {
  for (const rel of required) {
    const file = path.join(rdRoot, rel);
    if (!exists(file)) fail(`missing required file: research/rd/${rel}`);
  }

  if (exists(experimentsRoot)) {
    const entries = fs
      .readdirSync(experimentsRoot, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .filter((entry) => !entry.name.startsWith('_') && !entry.name.startsWith('.'));

    const seen = new Map();
    for (const entry of entries) {
      const name = entry.name;
      const match = name.match(/^RD-(\d{2})-(\d{3})-([a-z0-9]+(?:-[a-z0-9]+)*)$/);
      if (!match) {
        fail(`experiment directory does not match RD-<domain>-<NNN>-<slug>: research/rd/experiments/${name}`);
        continue;
      }
      const [, domain, number] = match;
      if (domain < '01' || domain > '13') fail(`experiment domain out of range: ${name}`);
      const id = `RD-${domain}-${number}`;
      if (seen.has(id)) fail(`duplicate experiment id ${id}: ${seen.get(id)} and ${name}`);
      seen.set(id, name);

      const card = path.join(experimentsRoot, name, 'experiment.md');
      if (!exists(card)) {
        fail(`missing experiment.md: research/rd/experiments/${name}/experiment.md`);
        continue;
      }

      const text = read(card);
      const statusMatch = text.match(/^Status:\s*`?([A-Z_]+)`?/m);
      if (!statusMatch) {
        fail(`${name}: missing Status line`);
      } else if (!statuses.has(statusMatch[1])) {
        fail(`${name}: invalid Status "${statusMatch[1]}"`);
      }
      if (!/^Domain:\s*\S+/m.test(text)) fail(`${name}: missing Domain line`);

      for (const section of requiredSections) {
        if (!text.includes(section)) fail(`${name}: missing section "${section}"`);
      }

      const status = statusMatch?.[1];
      const needsRun = ['READY', 'RUNNING', 'ANSWERED', 'INCONCLUSIVE'].includes(status);
      if (needsRun) {
        if (!/^Branch:\s*\S+/m.test(text)) fail(`${name}: ${status} requires a Branch line`);
        const command = text.match(/^Run command:\s*(.+)$/m)?.[1]?.trim() ?? '';
        if (!command || command.includes('<fixed')) fail(`${name}: ${status} requires a recorded Run command`);
      }
      if (status === 'ANSWERED' || status === 'RUNNING') {
        const commit = text.match(/^Commit:\s*(.+)$/m)?.[1]?.trim() ?? '';
        if (!commit || commit.includes('<sha')) fail(`${name}: ${status} requires a recorded Commit`);
      }
      if (status === 'ANSWERED') {
        const outputs = section(text, '## 12. Outputs');
        const hasOutput = outputs
          .split(/\r?\n/)
          .some((line) => /^\|\s*[^|]+\|\s*[^|]+\|\s*[^|]*[/\\][^|]*\|/.test(line));
        if (!hasOutput) fail(`${name}: ANSWERED requires at least one durable Outputs row with a path`);

        const paper = section(text, '## 13. Paper contribution');
        if (!/Claim ID:\s*\**\s*(C\d+|NON-PAPER)/.test(paper)) {
          fail(`${name}: ANSWERED requires a Claim ID (C? or NON-PAPER)`);
        }
        if (!/Paper section:\s*\**\s*\S+/.test(paper)) {
          fail(`${name}: ANSWERED requires a Paper section`);
        }
        if (/Claim ID:\s*\**\s*NON-PAPER/.test(paper) && !/If NON-PAPER:\s*\**\s*\S+/.test(paper)) {
          fail(`${name}: NON-PAPER requires a reason`);
        }
      }
    }
  }
}

// A supported/refuted claim needs a real experiment and L4+ evidence.
const ledgerPath = path.join(rdRoot, 'paper', 'CLAIM_LEDGER.md');
if (exists(ledgerPath)) {
  const ledger = read(ledgerPath);
  const claimRows = ledger
    .split(/\r?\n/)
    .filter((line) => /^\|\s*C\d+\s*\|/.test(line));
  for (const row of claimRows) {
    const cells = row.split('|').slice(1, -1).map((cell) => cell.trim());
    const [id, , section, experiments, evidence, status] = cells;
    if (!/^(SUPPORTED|REFUTED)$/.test(status)) continue;
    if (!/RD-/.test(experiments)) fail(`claim ${id}: ${status} requires an experiment id`);
    if (!/L[45]/.test(evidence)) fail(`claim ${id}: ${status} requires L4+ evidence`);
    if (!section) fail(`claim ${id}: ${status} requires a paper section`);
  }
}

// High-confidence secret patterns only. Placeholders and prose are allowed.
const secretPatterns = [
  /sk-[A-Za-z0-9]{20,}/,
  /ghp_[A-Za-z0-9]{30,}/,
  /AKIA[0-9A-Z]{16}/,
  /BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY/
];

function walk(dir) {
  if (!exists(dir)) return [];
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else if (entry.isFile() && /\.(md|txt|json|ya?ml)$/i.test(entry.name)) out.push(full);
  }
  return out;
}

for (const file of walk(rdRoot)) {
  if (file.includes(`${path.sep}templates${path.sep}`)) continue;
  const text = read(file);
  for (const pattern of secretPatterns) {
    if (pattern.test(text)) fail(`possible secret in ${path.relative(root, file)}`);
  }
}

// Check relative markdown links in the workspace docs (skip templates).
function checkLinks(file) {
  const text = read(file);
  const dir = path.dirname(file);
  const links = [...text.matchAll(/\]\(([^)]+)\)/g)].map((m) => m[1].trim());
  for (const link of links) {
    if (!link || link.startsWith('http:') || link.startsWith('https:') || link.startsWith('mailto:') || link.startsWith('#')) continue;
    if (link.includes('<') || link.includes('{{')) continue;
    const clean = link.split('#')[0];
    if (!clean) continue;
    const target = path.resolve(dir, clean);
    if (!exists(target)) fail(`broken link in ${path.relative(root, file)}: ${link}`);
  }
}

for (const file of walk(rdRoot)) {
  if (file.includes(`${path.sep}templates${path.sep}`)) continue;
  if (file.endsWith('.md')) checkLinks(file);
}

const experimentCount = exists(experimentsRoot)
  ? fs.readdirSync(experimentsRoot, { withFileTypes: true }).filter((e) => e.isDirectory() && e.name.startsWith('RD-')).length
  : 0;

console.log('RD workspace check');
console.log(`  root:        ${root}`);
console.log(`  experiments: ${experimentCount}`);
console.log(`  errors:      ${errors.length}`);
console.log(`  warnings:    ${warnings.length}`);

for (const warning of warnings) console.log(`  warning: ${warning}`);
for (const error of errors) console.log(`  error:   ${error}`);

if (errors.length) {
  console.log('\nRD workspace check FAILED');
  process.exit(1);
}

console.log('\nRD workspace check OK');
