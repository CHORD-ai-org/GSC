#!/usr/bin/env node
/**
 * AGENT_MEMORY_HOOK_PLAN batch B — append the GSC rules fragment to a client's
 * agent instructions (codex: ~/.codex/AGENTS.md). Idempotent via gsc:start/end
 * markers; an existing fragment is replaced, not duplicated.
 * Usage: node append-rules.mjs [--target ~/.codex/AGENTS.md]
 *   (no --target: prints the fragment to stdout)
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const START = '<!-- gsc:start (auto-managed by gsc-connect) -->';
const END = '<!-- gsc:end -->';

const FRAGMENT = [
  START,
  '## GSC memory',
  '- This machine runs GSC, a persistent context memory shared by all your agents.',
  '- At session start: check what you previously did via the `gsc_search` MCP tool (or GET http://127.0.0.1:8788/api/memory/recap) before asking the user for background.',
  '- When the user states a preference, a decision, or a correction ("use X, not Y", "we decided Z"), save it with `gsc_propose` so every other agent honors it.',
  '- Never re-ask things already in GSC; propose an update instead.',
  END,
].join('\n');

const args = process.argv.slice(2);
const targetIdx = args.indexOf('--target');
const target = targetIdx >= 0 ? args[targetIdx + 1] : null;

if (!target) {
  process.stdout.write(FRAGMENT + '\n');
  process.exit(0);
}

const file = target.replace(/^~(?=$|[\\/])/, os.homedir());
let existing = '';
try {
  existing = readFileSync(file, 'utf-8');
} catch {
  /* new file */
}
mkdirSync(path.dirname(file), { recursive: true });

const startIdx = existing.indexOf(START);
const endIdx = existing.indexOf(END);
let next;
if (startIdx >= 0 && endIdx > startIdx) {
  next = existing.slice(0, startIdx) + FRAGMENT + existing.slice(endIdx + END.length);
} else {
  next = existing.replace(/\s*$/, '') + (existing.trim() ? '\n\n' : '') + FRAGMENT + '\n';
}
writeFileSync(file, next);
process.stdout.write(`[gsc-connect] rules fragment written to ${file}\n`);
