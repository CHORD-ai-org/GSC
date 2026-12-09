// Rewrite the <link rel="alternate" hreflang> block of both pages so it names
// the production host, and add a self-referential canonical to each.
//
//   node scripts/deploy-rewrite.mjs .deploy/gsc https://gsc.chordai.it.com
//
// Idempotent: running it twice leaves one block, not two.

import { readFileSync, writeFileSync } from 'node:fs';

const [dir, prod] = process.argv.slice(2);
if (!dir || !prod) {
  console.error('usage: deploy-rewrite.mjs <site-dir> <production-origin>');
  process.exit(1);
}

const pages = [
  { file: `${dir}/index.html`, self: `${prod}/`, lang: 'zh-CN' },
  { file: `${dir}/en/index.html`, self: `${prod}/en/`, lang: 'en' },
];

const block = (self) =>
  [
    `<link rel="canonical" href="${self}">`,
    `<link rel="alternate" hreflang="x-default" href="${prod}/">`,
    `<link rel="alternate" hreflang="zh-CN" href="${prod}/">`,
    `<link rel="alternate" hreflang="en" href="${prod}/en/">`,
    '',
  ].join('\n');

const strip = (html) => {
  // remove any existing canonical, and the whole contiguous run of hreflang links
  let out = html.replace(/[ \t]*<link rel="canonical"[^>]*>\r?\n/g, '');
  out = out.replace(/(?:[ \t]*<link rel="alternate" hreflang="[^"]*"[^>]*>\r?\n)+/g, '');
  return out;
};

for (const page of pages) {
  const before = readFileSync(page.file, 'utf8');
  let after = strip(before);
  const anchor = after.indexOf('<link rel="stylesheet"');
  if (anchor === -1) {
    console.error(`no stylesheet link in ${page.file}`);
    process.exit(1);
  }
  after = after.slice(0, anchor) + block(page.self) + after.slice(anchor);
  writeFileSync(page.file, after);

  const canons = (after.match(/rel="canonical"/g) || []).length;
  const alts = (after.match(/rel="alternate"/g) || []).length;
  console.log(`  ${page.file.padEnd(24)} canonical=${canons} alternate=${alts}`);
  if (canons !== 1 || alts !== 3) {
    console.error('  unexpected metadata count');
    process.exit(1);
  }
}
