import { defineConfig } from 'vitest/config';

/**
 * 新前端自己的测试运行器（FI-2a 引入）。
 * 与根 vitest.config.ts 相互独立：根配置只收 `src/`、`server/`、`integrations/`，
 * 不含 `frontend/`。
 */
export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    // 交付自带的 src/utils/uiflow.test.ts 用的是 Node 的 `node:test`（另一套 runner），
    // 不是 vitest 套件；由 `npm run test:node` 运行，这里排除。见 KNOWN_ISSUES。
    exclude: ['node_modules/**', 'dist/**', 'src/utils/uiflow.test.ts'],
  },
});
