// Acceptance checks on the built deploy directory.
//
//   node scripts/check-deploy.mjs .deploy/gsc https://gsc.chordai.it.com
//
// Fails loudly instead of shipping something broken. Checks:
//   · every local href/src resolves to a file
//   · no shots/ file ships
//   · no CNAME inside the subdirectory
//   · canonical + three hreflang links, pointing at production
//   · both pages present, each with its own lang
//   · total weight under budget

import { readFileSync, existsSync, statSync, readdirSync } from 'node:fs';
import { join, dirname, resolve, extname } from 'node:path';

const [dir, prod] = process.argv.slice(2);
if (!dir || !prod) {
  console.error('usage: check-deploy.mjs <site-dir> <production-origin>');
  process.exit(1);
}

const problems = [];
const notes = [];
const pages = ['index.html', 'en/index.html'];

const walk = (root, base = root) => {
  const out = [];
  for (const name of readdirSync(root)) {
    const full = join(root, name);
    const st = statSync(full);
    if (st.isDirectory()) out.push(...walk(full, base));
    else out.push(full);
  }
  return out;
};

const all = walk(dir);
const rel = all.map((f) => f.slice(dir.length + 1).replace(/\\/g, '/'));

// 1 · forbidden paths
if (rel.some((f) => f.startsWith('shots/') || f.includes('/shots/'))) problems.push('shots/ must not ship');
if (rel.includes('CNAME')) problems.push('CNAME must not live inside gsc/');
if (!rel.includes('robots.txt')) problems.push('robots.txt missing');
if (!rel.includes('sitemap.xml')) problems.push('sitemap.xml missing');

// 2 · pages and their metadata
for (const page of pages) {
  const full = join(dir, page);
  if (!existsSync(full)) { problems.push(`${page} missing`); continue; }
  const html = readFileSync(full, 'utf8');
  const expectedLang = page.startsWith('en/') ? 'en' : 'zh-CN';
  if (!new RegExp(`<html lang="${expectedLang}"`).test(html)) problems.push(`${page}: lang should be ${expectedLang}`);

  const canon = [...html.matchAll(/<link rel="canonical" href="([^"]+)"/g)].map((m) => m[1]);
  if (canon.length !== 1) problems.push(`${page}: expected 1 canonical, found ${canon.length}`);
  else if (!canon[0].startsWith(prod)) problems.push(`${page}: canonical does not point at production (${canon[0]})`);

  const alts = [...html.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)"/g)].map((m) => [m[1], m[2]]);
  if (alts.length !== 3) problems.push(`${page}: expected 3 hreflang links, found ${alts.length}`);
  for (const [lang, href] of alts) {
    if (!href.startsWith(prod)) problems.push(`${page}: hreflang ${lang} not on production (${href})`);
  }
  // the old host must be gone from metadata
  if (html.includes('chord-ai-org.github.io/gsc')) problems.push(`${page}: still references the old Pages host`);

  // 3 · local references resolve
  const refs = [...html.matchAll(/(?:href|src)="([^"#?][^"]*)"/g)]
    .map((m) => m[1])
    .filter((u) => !/^(https?:|mailto:|tel:|data:|\/\/)/.test(u));

  for (const ref of refs) {
    const clean = ref.split('?')[0].split('#')[0];
    if (clean === '') continue;
    const target = clean.endsWith('/')
      ? join(dir, page === 'index.html' ? clean : '../'.repeat(page.split('/').length - 1) + clean, 'index.html')
      : resolve(join(dir, dirname(page)), clean);
    const ok = existsSync(target) && statSync(target).isFile();
    if (!ok) problems.push(`${page}: broken reference ${ref}`);
    else notes.push(`${page}: ${ref} → ok`);
  }
}

// 4 · weight budget
const bytes = all.reduce((sum, f) => sum + statSync(f).size, 0);
const mb = bytes / 1024 / 1024;
notes.push(`weight ${mb.toFixed(2)} MB across ${all.length} files`);
if (mb > 4) problems.push(`weight ${mb.toFixed(2)} MB exceeds the 4 MB budget`);

// 5 · the fonts the build actually declares must exist on disk
const css = readFileSync(join(dir, 'styles.css'), 'utf8');
const declared = [...css.matchAll(/url\("(assets\/fonts\/[^"]+)"\)/g)].map((m) => m[1]);
if (!declared.length) problems.push('styles.css declares no local font files');
for (const rel of new Set(declared)) {
  if (!existsSync(join(dir, rel))) problems.push(`declared font missing: ${rel}`);
}
notes.push(`fonts declared: ${new Set(declared).size}`);

const uniq = [...new Set(notes)];
for (const note of uniq.slice(0, 12)) console.log('  ' + note);
if (uniq.length > 12) console.log(`  … ${uniq.length - 12} more references`);

if (problems.length) {
  console.error('\nFAILED');
  for (const p of problems) console.error('  ✗ ' + p);
  process.exit(1);
}
console.log(`\nOK · ${all.length} files · ${mb.toFixed(2)} MB · canonical + hreflang on ${prod}`);
