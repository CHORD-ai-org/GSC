/**
 * gsc CLI core — pure helpers for project binding, host config generation and
 * bootstrap context packs. No local database, no daemon, no token material in
 * generated files (AGENT_INTEGRATION_RESEARCH §9/§10).
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

export type Host = 'cursor' | 'codex' | 'claude' | 'generic';

export type ProjectBinding = {
  project_dir: string;
  api_url: string;
  cluster_id: string;
  cluster_title: string;
  host: Host;
  linked_at: string;
};

export type ContextPack = {
  cluster_id: string;
  title: string;
  description: string;
  four_asks: Record<string, unknown>;
  boundary: Record<string, unknown>;
  as_of: string;
  ref: string;
  top_items?: { id: string; title: string; source?: string; at?: string }[];
};

const BINDING_DIR = '.gsc';
export const BINDING_PATH = path.join(BINDING_DIR, 'project.json');
export const CONTEXT_PATH = path.join(BINDING_DIR, 'context.md');

export function writeBinding(projectDir: string, binding: ProjectBinding): string {
  const target = path.join(projectDir, BINDING_PATH);
  mkdirSync(path.dirname(target), { recursive: true });
  writeFileSync(target, `${JSON.stringify(binding, null, 2)}\n`, 'utf8');
  return target;
}

export function readBinding(projectDir: string): ProjectBinding | null {
  try {
    return JSON.parse(readFileSync(path.join(projectDir, BINDING_PATH), 'utf8')) as ProjectBinding;
  } catch {
    return null;
  }
}

/** Render host config. Token is NEVER copied — only an env reference.
    P1 uses stdio because HTTP transport is explicitly P2 (not implemented). */
export function renderHostConfig(host: Host, apiUrl: string, gscRoot: string = '<GSC_ROOT>', transport: 'stdio' | 'http' = 'stdio'): { file: string; content: string } | null {
  const url = apiUrl.replace(/\/$/, '');
  const httpServer = { url: `${url}/api/mcp`, headers: { authorization: 'Bearer ${env:GSC_API_TOKEN}' } };
  const serverArgs = [path.join(gscRoot, 'server', 'mcp', 'index.ts')];
  const readTools = ['gsc_get_chunk', 'gsc_search', 'gsc_browse_clusters', 'gsc_get_cluster', 'gsc_browse_contexts', 'gsc_get_context', 'gsc_get_user_profile'];
  if (host === 'cursor') {
    return {
      file: '.cursor/mcp.json',
      content: `${JSON.stringify({
        mcpServers: {
          gsc: transport === 'http' ? httpServer : {
            command: 'node',
            args: serverArgs,
            env: { GSC_API_URL: url, GSC_API_TOKEN: '${env:GSC_API_TOKEN}' },
          },
        },
      }, null, 2)}\n`,
    };
  }
  if (host === 'claude') {
    return {
      file: '.mcp.json',
      content: `${JSON.stringify({
        mcpServers: {
          gsc: transport === 'http' ? { ...httpServer, headers: { authorization: 'Bearer ${GSC_API_TOKEN}' } } : {
            command: 'node',
            args: serverArgs,
            env: { GSC_API_URL: url, GSC_API_TOKEN: '${GSC_API_TOKEN}' },
          },
        },
      }, null, 2)}\n`,
    };
  }
  if (host === 'codex') {
    // Codex config.toml is user-level; print a fragment rather than overwrite it.
    return {
      file: '(print)',
      content: `[mcp_servers.gsc]\ncommand = "node"\nargs = [${serverArgs.map((a) => `"${a.replace(/\\/g, '/')}"`).join(', ')}]\nenv = { GSC_API_URL = "${url}", GSC_API_TOKEN = "\${GSC_API_TOKEN}" }\nenabled_tools = [${readTools.map((t) => `"${t}"`).join(', ')}]\n`,
    };
  }
  return null;
}

/** Bootstrap pack: pointers + metadata only. Must stay under ~1500 tokens. */
export function renderContextPack(pack: ContextPack): string {
  const asks = pack.four_asks as { info?: string };
  const coverage = (pack.boundary as { coverage?: { strong?: string[]; thin?: string[]; absent?: string[] } }).coverage;
  const items = (pack.top_items ?? []).slice(0, 3);
  return [
    '# GSC 上下文（自动生成，勿手改）',
    `project: ${pack.cluster_id} · ${pack.title}    as_of: ${pack.as_of}    ref: ${pack.ref}`,
    '',
    '## 这个项目在 GSC 里是什么',
    String(asks.info ?? pack.description ?? '（暂无项目定义）'),
    '',
    '## 覆盖与边界',
    coverage
      ? `- 强证据：${(coverage.strong ?? []).slice(0, 5).join('、') || '无'}`
        + `\n- 薄证据：${(coverage.thin ?? []).slice(0, 5).join('、') || '无'}`
        + `\n- 明确答不了：${(coverage.absent ?? []).slice(0, 3).join('、') || '无'}`
      : '（暂无覆盖信息）',
    '',
    '## 先读这三条',
    items.length ? items.map((i, n) => `${n + 1}. ${i.title} (${i.id}${i.source ? ` · ${i.source}` : ''})`).join('\n') : '（暂无成员条目）',
    '',
    '## 怎么用',
    '- 需要更多：调用 MCP 工具 gsc_search / gsc_get_cluster',
    '- 想改 GSC：只用 gsc_propose，不要假设能直接写',
    '- 本文件由 `gsc sync-context` 生成；过期时 `gsc doctor` 会提示',
    '',
  ].join('\n');
}

export function writeContextPack(projectDir: string, pack: ContextPack): string {
  const target = path.join(projectDir, CONTEXT_PATH);
  mkdirSync(path.dirname(target), { recursive: true });
  writeFileSync(target, renderContextPack(pack), 'utf8');
  return target;
}

export function isSafeTokenRef(config: string): boolean {
  return !/(GSC_API_TOKEN\s*[:=]\s*["']?sk-)|Bearer\s+sk-/i.test(config);
}
