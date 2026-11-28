#!/usr/bin/env node
/* MC-2：MCP 插件单源同步——单源=GSC MCP for Codex 仓；GSC 侧为 vendored 拷贝。
   --check  只比对不写（漂移告警）；无参    从单源拷入 GSC。 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const SRC_ROOT = path.resolve(process.env.MCP_CODEX_ROOT ?? 'D:/github projects/GSC MCP for Codex/src');
const DEST = path.resolve('server/mcp');
const FILES = ['index.ts', 'tools.ts'];
const check = process.argv.includes('--check');

let drift = 0;
for (const f of FILES) {
  const src = path.join(SRC_ROOT, f);
  const dst = path.join(DEST, f);
  if (!existsSync(src)) { console.error(`单源缺失: ${src}`); process.exit(2); }
  const a = readFileSync(src, 'utf-8');
  const b = existsSync(dst) ? readFileSync(dst, 'utf-8') : '';
  if (a === b) { console.log(`ok  ${f}`); continue; }
  drift += 1;
  if (check) { console.error(`DRIFT ${f}（单源与 GSC 拷贝不一致——跑 npm run mcp:sync）`); }
  else { writeFileSync(dst, a); console.log(`synced ${f}`); }
}
if (check && drift > 0) process.exit(1);
