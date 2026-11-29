#!/usr/bin/env node
/**
 * AGENT_MEMORY_HOOK_PLAN batch B — Claude Code SessionStart hook.
 * Claude Code runs this at session start; stdout is injected into context.
 * Best-effort: any failure exits 0 silently so the session never breaks.
 * Install (Claude Code settings JSON):
 *   { "hooks": { "SessionStart": [{ "hooks": [{ "type": "command",
 *       "command": "node <path-to-gsc>/integrations/claude-code/session-start.mjs" }] }] } }
 */
const API = process.env.GSC_API ?? 'http://127.0.0.1:8788';
const TOKEN = process.env.GSC_TOKEN ?? '';

try {
  const res = await fetch(`${API}/api/memory/recap?hours=24`, {
    headers: TOKEN ? { authorization: `Bearer ${TOKEN}` } : {},
    signal: AbortSignal.timeout(5000),
  });
  if (!res.ok) process.exit(0);
  const data = await res.json();
  if (!data.ok || !Array.isArray(data.memories) || data.memories.length === 0) process.exit(0);

  const lines = ['[GSC session recap — recent agent memory, last 24h]'];
  for (const m of data.memories.slice(0, 8)) {
    lines.push(`- ${m.title} — ${m.excerpt.slice(0, 120).replace(/\n/g, ' ')}`);
  }
  if (data.pending_proposals > 0) {
    lines.push(`(GSC has ${data.pending_proposals} pending proposals awaiting user review)`);
  }
  process.stdout.write(lines.join('\n') + '\n');
} catch {
  /* recap is optional — never break the session */
}
process.exit(0);
