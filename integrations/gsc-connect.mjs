#!/usr/bin/env node
/**
 * AGENT_MEMORY_HOOK_PLAN batch B — gsc-connect install wizard.
 * Detects installed clients and wires up what each can accept:
 *   codex       → notify hook (already documented in G2) + AGENTS.md rules fragment
 *   claude code → prints the SessionStart hook JSON to paste into settings
 *   opencode    → prints plugin install line
 * Never edits client config files beyond the idempotent AGENTS.md fragment.
 * Usage: node gsc-connect.mjs [--project <name>]
 */
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const projectIdx = process.argv.indexOf('--project');
const PROJECT = projectIdx >= 0 ? process.argv[projectIdx + 1] : path.basename(process.cwd());
const home = os.homedir();

function line(s = '') { process.stdout.write(s + '\n'); }

async function apiAlive() {
  try {
    const res = await fetch('http://127.0.0.1:8788/healthz', { signal: AbortSignal.timeout(3000) });
    return res.ok;
  } catch { return false; }
}

line('GSC connect — wiring your agents to local memory');
line('');

// 0) API health
const alive = await apiAlive();
line(alive
  ? `✓ GSC API reachable on 127.0.0.1:8788 (project: ${PROJECT})`
  : '✗ GSC API NOT running — start it first: npm run api (memory hooks will still install)');
line('');

// 1) codex: AGENTS.md rules fragment (idempotent)
const agentsMd = path.join(home, '.codex', 'AGENTS.md');
if (existsSync(path.dirname(agentsMd))) {
  const r = spawnSync(process.execPath, [path.join(HERE, 'append-rules.mjs'), '--target', agentsMd], { encoding: 'utf-8' });
  line(`✓ codex: rules fragment → ${agentsMd}${r.stdout ? ` (${r.stdout.trim()})` : ''}`);
} else {
  line('• codex: not detected (~/.codex missing) — skipped');
}

// 2) codex notify hook: check whether notify-dispatcher is wired in config.toml
const codexConfig = path.join(home, '.codex', 'config.toml');
if (existsSync(codexConfig)) {
  const cfg = readFileSync(codexConfig, 'utf-8');
  line(cfg.includes('notify-dispatcher')
    ? '✓ codex: notify hook already wired to gsc-push (memory capture active)'
    : '• codex: notify hook not wired — see integrations/codex/README.md to add notify = "..."');
} else {
  line('• codex: no config.toml found');
}

// 3) claude code: print SessionStart hook JSON (paste into settings)
line('');
line('Claude Code — paste into ~/.claude/settings.json → "hooks":');
line(JSON.stringify({
  hooks: {
    SessionStart: [{ hooks: [{ type: 'command', command: `node ${path.join(HERE, 'claude-code', 'session-start.mjs')}` }] }],
  },
}, null, 2));

// 4) opencode
line('');
line('opencode — plugin: copy integrations/opencode/gsc-push.js into your opencode plugins dir (see integrations/ README).');
line('');
line('Done. From now on: preferences you state get saved automatically; new sessions start with a recap.');
