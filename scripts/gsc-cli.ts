/**
 * gsc CLI (AGENT_INTEGRATION_RESEARCH P1) — init / link / sync-context / doctor.
 * One-shot commands only. No local database, no daemon, no token written to disk.
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { BINDING_PATH, CONTEXT_PATH, renderHostConfig, renderContextPack, readBinding, writeBinding, writeContextPack, type ContextPack, type Host } from '../server/cli/gsc.ts';

const API = (process.env.GSC_API_URL ?? 'http://127.0.0.1:8788').replace(/\/$/, '');
const GSC_ROOT = process.env.GSC_ROOT ?? path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TOKEN = process.env.GSC_API_TOKEN ?? '';
const HOSTS: Host[] = ['cursor', 'codex', 'claude', 'generic'];

function usage(): number {
  process.stdout.write('gsc <init|link|sync-context|doctor> [cluster-id]\n  --host cursor|codex|claude|generic\n');
  return 2;
}

async function api(requestPath: string): Promise<Record<string, unknown>> {
  const res = await fetch(`${API}${requestPath}`, {
    headers: TOKEN ? { authorization: `Bearer ${TOKEN}` } : {},
    signal: AbortSignal.timeout(10_000),
  });
  const body = await res.json().catch(() => ({})) as Record<string, unknown>;
  if (!res.ok || body.ok === false) throw new Error(`API ${res.status}: ${String(body.message ?? 'failed')}`);
  return body;
}

async function findClusters(): Promise<{ id: string; title: string }[]> {
  const body = await api('/api/v1/clusters');
  return (body.clusters ?? []) as { id: string; title: string }[];
}

function toContextPack(body: Record<string, unknown>, id: string, title: string): ContextPack {
  const profile = (body.profile ?? {}) as Record<string, unknown>;
  return {
    cluster_id: id,
    title,
    description: String(profile.description ?? ''),
    four_asks: (profile.four_asks ?? {}) as Record<string, unknown>,
    boundary: (profile.boundary ?? {}) as Record<string, unknown>,
    as_of: new Date().toISOString(),
    ref: `v1/${id}`,
    top_items: (profile.members as ContextPack['top_items']) ?? [],
  };
}

export async function main(argv: string[] = process.argv.slice(2)): Promise<number> {
  const [command, ...args] = argv;
  const hostFlag = args.find((a) => a.startsWith('--host='))?.slice(7)
    ?? (args.includes('--host') ? args[args.indexOf('--host') + 1] : undefined);
  const positional = args.find((a) => !a.startsWith('--') && a !== hostFlag);
  const transport: 'stdio' | 'http' = args.includes('--transport=http') ? 'http' : 'stdio';
  const projectDir = process.cwd();
  const host: Host = HOSTS.includes(hostFlag as Host) ? hostFlag as Host : 'cursor';

  if (command === 'init') {
    const clusters = await findClusters();
    const cluster = positional ? clusters.find((c) => c.id === positional || c.title === positional) : clusters[0];
    if (!cluster) throw new Error('No cluster found; create one in GSC first');
    const binding = {
      project_dir: projectDir, api_url: API, cluster_id: cluster.id, cluster_title: cluster.title,
      host, linked_at: new Date().toISOString(),
    };
    writeBinding(projectDir, binding);
    const profile = await api(`/api/v1/clusters/${encodeURIComponent(cluster.id)}/profile`);
    writeContextPack(projectDir, toContextPack(profile, cluster.id, cluster.title));
    const cfg = renderHostConfig(host, API, GSC_ROOT, transport);
    if (cfg && cfg.file !== '(print)') {
      const target = path.join(projectDir, cfg.file);
      mkdirSync(path.dirname(target), { recursive: true });
      writeFileSync(target, cfg.content, 'utf8');
    }
    if (cfg) process.stdout.write(`${cfg.file}:\n${cfg.content}`);
    process.stdout.write(`GSC linked to ${cluster.id}\nGenerated: ${BINDING_PATH.replace(/\\/g, '/')}, ${CONTEXT_PATH.replace(/\\/g, '/')}\n`);
    return 0;
  }

  if (command === 'link') {
    const binding = readBinding(projectDir);
    if (!binding) throw new Error('No .gsc/project.json; run gsc init first');
    if (!positional) throw new Error('link requires a cluster id');
    const clusters = await findClusters();
    const cluster = clusters.find((c) => c.id === positional);
    if (!cluster) throw new Error(`Cluster not found: ${positional}`);
    writeBinding(projectDir, { ...binding, cluster_id: cluster.id, cluster_title: cluster.title, linked_at: new Date().toISOString() });
    process.stdout.write(`GSC linked to ${cluster.id}\n`);
    return 0;
  }

  if (command === 'sync-context') {
    const binding = readBinding(projectDir);
    if (!binding) throw new Error('No .gsc/project.json; run gsc init first');
    const profile = await api(`/api/v1/clusters/${encodeURIComponent(binding.cluster_id)}/profile`);
    writeContextPack(projectDir, toContextPack(profile, binding.cluster_id, binding.cluster_title));
    process.stdout.write(`Context pack refreshed: ${CONTEXT_PATH}\n`);
    return 0;
  }

  if (command === 'doctor') {
    const binding = readBinding(projectDir);
    if (!binding) throw new Error('No .gsc/project.json; run gsc init first');
    const health = await api('/healthz');
    const tools = await api('/api/v1/meta/mcp');
    const cfg = renderHostConfig(binding.host, API, GSC_ROOT);
    const safeRead = (p: string) => { try { return readFileSync(path.join(projectDir, p), 'utf8'); } catch { return ''; } };
    const configText = cfg && cfg.file !== '(print)' ? safeRead(cfg.file) : 'n/a';
    const pack = safeRead(CONTEXT_PATH);
    const lines = [
      `API: ${API} (${String(health.ok ?? false)})`,
      `Binding: ${binding.cluster_id} · ${binding.cluster_title}`,
      `MCP tools: ${String((tools.tools as unknown[] | undefined)?.length ?? 0)}`,
      `Host: ${binding.host} · config token-ref: ${cfg && !cfg.content.includes('sk-') ? 'ok' : 'n/a'}`,
      `Context pack: ${pack ? `${pack.length} chars` : 'MISSING'}`,
      `Token in env: ${TOKEN ? 'yes' : 'NO (set GSC_API_TOKEN)'}`,
    ];
    process.stdout.write(`${lines.join('\n')}\n`);
    return TOKEN && pack && (configText === 'n/a' || configText.length > 0) ? 0 : 1;
  }

  return usage();
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().then((code) => { process.exitCode = code; }).catch((e) => {
    process.stderr.write(`gsc: ${e instanceof Error ? e.message : String(e)}\n`);
    process.exitCode = 1;
  });
}
