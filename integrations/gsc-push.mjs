/**
 * gsc-push — shared transport for the G2 capture loop. ONLY moves text:
 * harvests conversation excerpts and POSTs them to GSC /api/ingest/batch
 * as a grouped batch (client × project × session). No semantics — naming,
 * classification and block assignment stay with the GSC pipeline (D-042).
 *
 * AGENT_MEMORY_HOOK_PLAN batch A: automatic hook pushes (--codex-event) pass
 * a worth-saving filter and only send the LAST user turn onward (incremental,
 * not the whole rollout). Explicit pushes (--file / --stdin) are never filtered.
 *
 * Usage:
 *   node gsc-push.mjs --client codex --project GSC --session abc123 --file excerpt.txt
 *   node gsc-push.mjs --client opencode --project GSC --session s1 --stdin --title "round"
 *   node gsc-push.mjs --codex-event '{"type":"agent-turn-complete",...}'   (notify hook)
 *   cat notes.md | node gsc-push.mjs --client workbuddy --project GSC --session manual-1
 */
import { readFileSync, writeFileSync, readdirSync, unlinkSync, mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const args = process.argv.slice(2);
const opt = (name, fallback = '') => {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};
const API = opt('--api', process.env.GSC_API ?? 'http://127.0.0.1:8788');
const TOKEN = process.env.GSC_TOKEN ?? '';

function fail(msg) {
  process.stderr.write(`[gsc-push] ${msg}\n`);
  process.exit(1);
}

/**
 * D-163 P2: split docs into ≤maxCount / ≤maxBytes batches so a large push never
 * trips the 64KB JSON body cap or the 50-doc contract limit.
 */
export function chunkDocs(docs, maxCount = 50, maxBytes = 60_000) {
  const out = [];
  let cur = [];
  let bytes = 2; // []
  for (const d of docs) {
    const size = JSON.stringify(d).length + 1;
    if (cur.length > 0 && (cur.length >= maxCount || bytes + size > maxBytes)) {
      out.push(cur); cur = []; bytes = 2;
    }
    cur.push(d); bytes += size;
  }
  if (cur.length > 0) out.push(cur);
  return out;
}

/* ── D-165 (P2-9/P3-14): offline spool + single push helper ──
   If GSC is unreachable, a batch is written to the spool dir and retried on the
   next run — so a desktop session is never lost to a transient API outage. */

export function spoolSave(spoolDir, payload) {
  mkdirSync(spoolDir, { recursive: true });
  const f = path.join(spoolDir, `spool-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.json`);
  writeFileSync(f, JSON.stringify(payload), 'utf-8');
  return f;
}

async function pushBatch(group, docs) {
  const res = await fetch(`${API}/api/ingest/batch`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(TOKEN ? { authorization: `Bearer ${TOKEN}` } : {}) },
    body: JSON.stringify({ group, docs }),
  });
  const out = await res.json().catch(() => ({}));
  if (!res.ok || !out.ok) throw new Error(`push failed (${res.status}): ${JSON.stringify(out).slice(0, 160)}`);
  return out;
}

/** Retry spooled batches oldest-first; stops at the first failure (keeps the rest). */
export async function flushSpool(spoolDir) {
  if (!spoolDir || !existsSync(spoolDir)) return 0;
  let flushed = 0;
  for (const name of readdirSync(spoolDir).filter((n) => n.endsWith('.json')).sort()) {
    const f = path.join(spoolDir, name);
    try {
      const payload = JSON.parse(readFileSync(f, 'utf-8'));
      await pushBatch(payload.group, payload.docs);
      unlinkSync(f);
      flushed += 1;
    } catch {
      break; // still offline / bad payload — keep for the next run
    }
  }
  return flushed;
}

/* ── AGENT_MEMORY_HOOK_PLAN batch A — worth-saving heuristic (rule-based, no LLM) ── */

/** Signals worth remembering: corrections/preferences, decisions, key outputs. */
const SIGNAL_RULES = [
  /不用|别用|不要用|改用|换成|以后(都|就)|实际上|其实(我们|应该)/,
  /prefer\b|instead|rather than|no longer|switch(ed)? to|use \S+ instead/i,
  /决定|拍板|定下来|方案定为|定了[：，,]|go with|decided to|we'?ll (use|go)/i,
];
/** Key output: a file path near an action verb (either order). */
const ACTION_PATH_RULES = [
  /(?:修|改|加|删|重构|更新)[^\n]{0,40}[\w./\\-]+\.[A-Za-z]{1,4}\b/,
  /[\w./\\-]+\.[A-Za-z]{1,4}\b[^\n]{0,40}(?:修|改|加|删|重构|更新)/,
  /(?:fix|add|remove|refactor|update|clean)[^\n]{0,40}[\w./\\-]+\.[A-Za-z]{1,4}\b/i,
  /[\w./\\-]+\.[A-Za-z]{1,4}\b[^\n]{0,40}(?:fix|add|remove|refactor|update)/i,
];

/** Ratio of fenced/indented code vs prose — pure code dumps are noise. */
export function codeRatio(text) {
  const lines = text.split('\n').filter((l) => l.trim().length > 0);
  if (lines.length === 0) return 1;
  let code = 0;
  let inFence = false;
  for (const l of lines) {
    if (/^\s*```/.test(l)) { inFence = !inFence; code += 1; continue; }
    if (inFence || (/^\s{4,}\S/.test(l) && !/[。，；！？.!?]\s*$/.test(l))) code += 1;
  }
  return code / lines.length;
}

/** Rule-based worth-saving decision. Deliberately forgiving: parse/format drift = push. */
export function worthSaving(text) {
  const t = (text ?? '').trim();
  if (t.length < 6) return false; // noise ("好的", "ok")
  if (codeRatio(t) > 0.8) return false; // pure code dump
  if (SIGNAL_RULES.some((r) => r.test(t))) return true; // strong signal beats any length
  if (t.length >= 20 && ACTION_PATH_RULES.some((r) => r.test(t))) return true; // file+action output
  return false;
}

/** Keep only messages from the LAST user turn onward (incremental, not whole rollout). */
export function lastTurnMessages(messages) {
  const lastUser = messages.map((m) => m.role).lastIndexOf('user');
  return lastUser < 0 ? messages : messages.slice(lastUser);
}

/** Extract messages from a codex rollout JSONL (best-effort: format is not a stable API). */
export function harvestCodexRollout(text) {
  const messages = [];
  for (const line of text.split('\n')) {
    if (!line.includes('"response_item"')) continue;
    let rec;
    try {
      rec = JSON.parse(line);
    } catch {
      continue;
    }
    const p = rec.payload ?? {};
    if (p.type !== 'message' || !Array.isArray(p.content)) continue;
    const body = p.content
      .map((c) => (typeof c === 'string' ? c : c.text ?? c.content ?? ''))
      .filter(Boolean)
      .join('\n');
    if (body.trim()) {
      messages.push({ role: String(p.role ?? 'assistant'), body: body.trim() });
    }
  }
  return messages;
}

async function main() {
  // --codex-event: notify hook entry (argv JSON carries the event)
  let client = opt('--client');
  let project = opt('--project');
  let sessionId = opt('--session');
  let title = opt('--title');
  let text = '';

  const eventIdx = args.indexOf('--codex-event');
  const isAutoHook = eventIdx >= 0;
  if (isAutoHook) {
    const raw = args[eventIdx + 1] ?? '{}';
    let ev = {};
    try {
      ev = JSON.parse(raw);
    } catch {
      /* tolerate non-JSON argv */
    }
    client = 'codex';
    project = opt('--project', path.basename(process.cwd()));
    // Session-stable id: repeated notifies of the same turn dedupe by content hash;
    // the group stays one conversation instead of one group per turn.
    sessionId = opt('--session', ev['thread-id'] ?? ev.thread_id ?? process.env.CODEX_THREAD_ID ?? `codex-${Date.now()}`);
    title = title || `codex turn ${ev['turn-id'] ?? ''}`.trim();
    // locate the session rollout (format not stable — harvest best-effort)
    const root = path.join(os.homedir(), '.codex', 'sessions');
    try {
      const { execSync } = await import('node:child_process');
      const found = execSync(
        `powershell -NoProfile -Command "Get-ChildItem -Path '${root.replace(/\\/g, '\\\\')}' -Recurse -Filter rollout-*.jsonl | Sort-Object LastWriteTime | Select-Object -Last 1 -ExpandProperty FullName"`,
        { encoding: 'utf-8' },
      ).trim();
      if (found) text = readFileSync(found, 'utf-8');
    } catch {
      /* no rollout found — push nothing */
    }
    if (!text.trim()) {
      process.stdout.write('[gsc-push] codex event: no rollout text, nothing to push\n');
      return;
    }
  } else if (args.includes('--file')) {
    text = readFileSync(opt('--file'), 'utf-8');
  } else if (args.includes('--stdin')) {
    text = readFileSync(0, 'utf-8');
  } else {
    fail('need --file, --stdin or --codex-event');
  }

  if (!client) fail('--client required (opencode|codex|workbuddy|manual)');
  if (!project) fail('--project required');
  if (!sessionId) sessionId = `s-${Date.now()}`;

  const isRollout = text.includes('"response_item"');
  let docs;
  if (isRollout) {
    const messages = harvestCodexRollout(text);
    const turn = lastTurnMessages(messages); // incremental: last user turn onward
    const kept = (isAutoHook ? turn : messages).filter((m) => (isAutoHook ? worthSaving(m.body) : true));
    docs = kept.map((m) => ({ title: `${m.role} · ${m.body.slice(0, 24)}`, content_text: m.body }));
  } else {
    docs = [{ title: title || `${client} session ${sessionId}`, content_text: text.trim() }];
  }
  if (docs.length === 0) {
    process.stdout.write('[gsc-push] nothing worth saving (filtered)\n');
    return;
  }

  const spoolDir = opt('--spool', process.env.GSC_SPOOL ?? '');
  if (spoolDir) {
    const flushed = await flushSpool(spoolDir).catch(() => 0);
    if (flushed > 0) process.stdout.write(`[gsc-push] flushed ${flushed} spooled batch(es)\n`);
  }

  const batches = chunkDocs(docs);
  let imported = 0; let skipped = 0; let updated = 0; let blockProposals = 0;
  let spooled = 0;
  const group = { client, project, session_id: sessionId };
  for (const batch of batches) {
    try {
      const out = await pushBatch(group, batch);
      imported += out.imported ?? 0;
      skipped += out.skipped ?? 0;
      updated += out.updated ?? 0;
      blockProposals += out.block_proposals ?? 0;
    } catch (e) {
      if (spoolDir) { spoolSave(spoolDir, { group, docs: batch }); spooled += 1; }
      else fail(e instanceof Error ? e.message : String(e));
    }
  }
  const tail = spooled > 0 ? `, spooled ${spooled} (will retry next run)` : '';
  process.stdout.write(`[gsc-push] ok — imported ${imported}, skipped ${skipped}, updated ${updated}, block_proposals ${blockProposals} (${batches.length} batch(es)${tail})\n`);
}

/* Run as CLI only; importable for tests (AGENT_MEMORY_HOOK_PLAN batch A). */
const isCli = process.argv[1] && process.argv[1].replace(/\\/g, '/').endsWith('gsc-push.mjs');
if (isCli) main().catch((e) => fail(e instanceof Error ? e.message : String(e)));
