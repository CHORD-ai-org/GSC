/**
 * 首次部署的引导 token（打破「要 token 才能发 token」的死循环）。
 *
 * 生产下所有 /api 都要 Bearer，而签发 token 的 /api/tokens 自身也是 session 级——
 * 全新库里一个 token 都没有，等于没人能登录。这里直接写 api-tokens.json，不走 HTTP。
 *
 *   npm run token:new                  # rw
 *   npm run token:new -- ci read       # 只读，给 CI / 只读 Agent
 */
import { dirname, resolve } from 'node:path';
import { createApiToken } from '../server/storage/tokens.ts';

const name = process.argv[2] ?? 'bootstrap';
const scope = process.argv[3] === 'read' ? 'read' : 'rw';

/* 与 server/router.ts 的 token 目录一致：dirname(PGLITE_DIR) */
const dataDir = resolve(dirname(process.env.PGLITE_DIR ?? './.data/pglite'));

const { token } = createApiToken(dataDir, name, scope);
process.stdout.write(`${token}\n`);
