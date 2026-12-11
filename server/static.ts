/**
 * 生产静态托管：把 `dist/` 挂在同一个 Node 进程上（与 API 同域，免 CORS）。
 *
 * 开发态没有 `dist/` 时 `serveStatic()` 返回 null，调用方保持原 404 行为。
 */
import { createReadStream, existsSync, statSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { extname, join, normalize, resolve, sep } from 'node:path';

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
};

export type StaticHandler = (req: IncomingMessage, res: ServerResponse) => boolean;

/** 返回 null 表示没有可托管产物（开发态）。 */
export function serveStatic(distDir: string): StaticHandler | null {
  const root = resolve(distDir);
  const indexPath = join(root, 'index.html');
  if (!existsSync(indexPath)) return null;

  const send = (res: ServerResponse, file: string): void => {
    const ext = extname(file).toLowerCase();
    const immutable = file.includes(`${sep}assets${sep}`);
    /* 必须显式 content-length：不设就走 chunked，经 CDN/代理链路（Cloudflare、Railway edge）
       时偶发挂住直到超时——实测同一路径时好时坏。 */
    let size: number;
    try {
      size = statSync(file).size;
    } catch {
      res.statusCode = 404;
      res.end('Not found');
      return;
    }
    res.statusCode = 200;
    res.setHeader('content-type', MIME[ext] ?? 'application/octet-stream');
    res.setHeader('content-length', String(size));
    /* index.html 绝不缓存：否则发版后用户卡在旧壳子里请求已删的 chunk */
    res.setHeader('cache-control', immutable ? 'public, max-age=31536000, immutable' : 'no-cache');
    res.setHeader('x-content-type-options', 'nosniff');
    if (res.req?.method === 'HEAD') {
      res.end();
      return;
    }
    createReadStream(file).pipe(res);
  };

  return (req, res) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return false;
    const raw = req.url ?? '/';
    if (raw.startsWith('/api/')) return false;

    let pathname: string;
    try {
      pathname = decodeURIComponent(new URL(raw, 'http://static').pathname);
    } catch {
      return false;
    }

    const rel = normalize(pathname).replace(/^([/\\])+/, '');
    const file = resolve(root, rel);
    /* 路径穿越防护：解析后必须仍在 dist 内 */
    if (!file.startsWith(root + sep) && file !== root) return false;

    if (existsSync(file) && statSync(file).isFile()) {
      send(res, file);
      return true;
    }
    /* SPA fallback：/clusters/xxx 这类前端路由交给 index.html */
    send(res, indexPath);
    return true;
  };
}
