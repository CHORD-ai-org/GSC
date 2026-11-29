import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts', 'server/**/*.test.ts', 'integrations/**/*.test.ts'],
    reporters: 'default',
    // Integration-heavy suite: server tests boot a real PGlite + run migrations per
    // file (some drive the whole HTTP router inside one it()). Under parallel worker
    // contention the default 5s timeout flakes (observed 2026-11-23: sharing /
    // attribution / engagement timing out at ~5.0s). 20s keeps hung tests failing fast
    // while giving cold boots headroom.
    testTimeout: 20_000,
    // 每个文件都会 boot 一个 PGlite 并跑全部迁移；满并发 worker 竞争下偶发非超时失败
    // （2026-11-29：router / detector / sync 三个文件随机红，单跑与复跑均通过）。
    // 限到 4 个 worker：跑得动且不互相抢内存；串行虽然更稳但要 3 分钟，代价过大。
    maxWorkers: 4,
  },
});
