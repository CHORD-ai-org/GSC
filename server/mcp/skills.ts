/**
 * P3 — Skills over MCP (SEP-2640, Final). Serves workflow instructions from
 * the same service they describe. Skill files live in code (no filesystem
 * dependency at runtime); manifest carries sha256 + byte size for host
 * approval binding. Skills teach OPERATIONS; .gsc/context.md carries PROJECT
 * DATA — the two do not overlap (research §14 Q5).
 */
import { createHash } from 'node:crypto';

export type SkillResource = { uri: string; digest: string; size: number };
export type SkillEntry = {
  uri: string;
  frontmatter: { name: string; description: string };
  resources: SkillResource[];
};

const GSC_SKILL = `---
name: gsc-using
description: Use GSC as a trusted context source: read the project pack, search, retrieve, and propose changes without direct writes.
---

# Using GSC

1. Start with the project pack: read \`.gsc/context.md\` if present. It names the
   project cluster, capability questions and the three items to read first.
2. Need more context: call \`gsc_get_cluster\` / \`gsc_get_context\` for the
   four-asks + boundary projection. Treat \`boundary.absent\` as unanswered —
   never infer beyond it.
3. Need one fact: \`gsc_search\` then \`gsc_get_chunk\`. Cite item ids in your work.
4. Information you read can be \`inferred\` or \`pending\`. Only confirmed values
   are facts. Never present a pending proposal as an accepted decision.
5. To change anything in GSC: call \`gsc_propose\`. You cannot write directly.
   Tell the user the proposal id; a human decides in the GSC UI.
6. If a long operation returns \`resultType: "task"\`, poll \`tasks/get\` with the
   returned \`taskId\` until it reaches \`completed\` / \`failed\` / \`cancelled\`.
`;

const REVIEW_SKILL = `---
name: gsc-reviewing
description: Review GSC proposals or drafts with provenance and boundary checks before a human accepts them.
---

# Reviewing GSC proposals

1. List pending proposals with \`gsc://proposals/pending\` or the REST endpoint.
2. For each proposal, fetch its target with \`gsc_get_chunk\` and check the
   source, timestamp and existing confirmed values.
3. Recommend accept/reject with one sentence. Do not accept it yourself.
4. Flag conflicts explicitly; a conflict is a proposal, not a silent merge.
5. Reviewing a project draft: call \`gsc_draft_brief\` and poll the task result.
`;

const FILES: Record<string, { text: string; mimeType: string }> = {
  'skill://gsc-using/SKILL.md': { text: GSC_SKILL, mimeType: 'text/markdown' },
  'skill://gsc-reviewing/SKILL.md': { text: REVIEW_SKILL, mimeType: 'text/markdown' },
};

const SKILL_URIS = Object.keys(FILES).filter((u) => u.endsWith('/SKILL.md'));

function frontmatter(text: string): { name: string; description: string } {
  const match = /^---\n([\s\S]*?)\n---/.exec(text);
  const lines = (match?.[1] ?? '').split('\n');
  const field = (key: string) => lines.find((l) => l.startsWith(`${key}:`))?.slice(key.length + 1).trim() ?? '';
  return { name: field('name'), description: field('description') };
}

function digest(text: string): string {
  return `sha256:${createHash('sha256').update(text, 'utf8').digest('hex')}`;
}

export function listSkills(): SkillEntry[] {
  return SKILL_URIS.map((uri) => {
    const text = FILES[uri].text;
    return {
      uri,
      frontmatter: frontmatter(text),
      resources: [{ uri, digest: digest(text), size: Buffer.byteLength(text, 'utf8') }],
    };
  });
}

export function getSkill(uri: string): SkillEntry | null {
  return listSkills().find((s) => s.uri === uri) ?? null;
}

export function readSkillFile(uri: string): { text: string; mimeType: string } | null {
  return FILES[uri] ?? null;
}
