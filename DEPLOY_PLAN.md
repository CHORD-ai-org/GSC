# DEPLOY_PLAN.md — GSC 官网部署到 gsc.chordai.it.com

> 日期：2026-12-09　状态：`PROPOSED`（等你确认后执行 A/B 步，C 步由你配置）
> 目标域名：`https://gsc.chordai.it.com`
> 托管：`chord-ai-org.github.io` 仓库（GitHub Pages），`gsc/` 子目录

---

## 0. 结论先行

| 项 | 结论 |
|---|---|
| 能不能用 chord-ai-org.github.io 仓库 | 能。**但要用 `gsc/` 子目录**，不要建 `gsc.chordai.it.com` 这种"域名同名仓库"（那条路要求自定义域挂在根上，会把 `chordai.it.com` 其他子域绑死） |
| 需不需要改域名解析 | 需要，1 条 CNAME 记录（`gsc` → `chord-ai-org.github.io`） |
| 需不需要改站点代码 | 只有一处：`hreflang` 里的绝对地址从 `chord-ai-org.github.io/gsc/` 换成新域名 |
| 站点体积 | 16MB，其中 **14MB 是 `site/shots/` 验收截图，必须排除**；上线内容 ≈ 2.1MB |
| 谁做什么 | 我：A 步（发布脚本 + 生成发布目录）、B 步（预演验证）。你：C 步（仓库配置 + DNS + HTTPS） |

---

## 1. 现状核对（已实测）

- 站点是纯静态：`site/index.html`、`site/en/index.html`、`styles.css`、`field.js`、`assets/`。
- 无构建步骤、无框架、无 Node 依赖。可直接扔进静态托管。
- 相对路径写法正确：中文页 `assets/...`，英文页 `../assets/...`，落地即用。
- 外部依赖只有两处：
  1. Google Fonts（`fonts.googleapis.com` + `fonts.gstatic.com`）——中文 Noto Sans/Serif SC；
  2. 英文/数字字体已自托管在 `site/assets/fonts/`（Inter、Plex、Source Serif 4）。
- `site/shots/` 是 14MB 的验收截图，**页面不引用**。

---

## 2. 目录与分支约定

```
chord-ai-org/chord-ai-org.github.io        （现有仓库）
├── gsc/                    ← GSC 官网根目录（本次新增/覆盖）
│   ├── index.html          中文
│   ├── en/index.html       英文
│   ├── styles.css
│   ├── field.js
│   ├── assets/
│   └── CNAME               ← 只在仓库根写；gsc/ 里不写
├── ...（该仓库已有的其他内容，不动）
└── CNAME                   ← 仓库根，保持现状
```

规则：

1. **只动 `gsc/` 一个目录**，其它文件一律不碰。
2. `gsc/` 内**不能有 `CNAME`**。自定义域属于整个仓库（根），子目录放 CNAME 会失效甚至报错。
3. 分支：优先直接用仓库默认分支（Pages 从默认分支发布）。如果该仓库已配 `gh-pages` 分支，就推 `gh-pages` 的 `gsc/`——**这条要你在 C 步确认**。

---

## 3. 执行步骤

### A. 我这边做（生成发布目录 + 脚本）

| # | 动作 | 产物 |
|---|---|---|
| A1 | 写 `scripts/deploy-site.sh`：把 `site/` 里**除 `shots/`** 的文件同步到一个临时发布目录 | 脚本本身 |
| A2 | 在发布目录里做两处改写：① `hreflang` 三个绝对地址换 `https://gsc.chordai.it.com/`、`/en/`；② `<link rel="canonical">` 新增（指向新域名，中英各一条） | 改写后的 html |
| A3 | 校验：相对路径引用的文件必须全部存在；不得出现 `shots/`；HTML 标签配平；两页 `lang` 不同 | 校验脚本 `scripts/check-deploy.mjs` 输出 |
| A4 | 起本地静态服务，按**子目录**方式跑一遍（`/gsc/` 前缀），截图 1440/390 各一张，确认在新路径下不破图、不断链 | 2 张截图 + 0 错误报告 |
| A5 | 出 `DEPLOY_ARTIFACT.md`：列出将要写入的文件清单（含大小、md5），供你在本地核对后再推 | 清单 |

### B. 我这边做（预演 + 交付给你的推送命令）

| # | 动作 |
|---|---|
| B1 | 用 `git archive` 生成一个只含 `gsc/` 的 tar，交给 chord 仓库直接展开（避免手工复制漏文件） |
| B2 | 给你两条命令（你终端执行，我无 GitHub 凭据）：<br>`git clone git@github.com:chord-ai-org/chord-ai-org.github.io.git`<br>`tar -xzf gsc-site.tar.gz -C <repo>` → `git add gsc && git commit -m "Deploy GSC site" && git push` |
| B3 | push 后我这边做上线后验收清单（见 §5），你贴结果或让我读 URL |

### C. 你做（仓库 + DNS + HTTPS）

| # | 动作 | 在哪 | 备注 |
|---|---|---|---|
| C1 | 确认 Pages 发布源 | GitHub 仓库 → Settings → Pages | 记录：**分支名 + 目录（`/` 还是 `/docs`）**，告诉我 |
| C2 | 加自定义域 | 同上 → Custom domain 填 `gsc.chordai.it.com` → Save | **只填 gsc 这一级**，别填 `chordai.it.com` |
| C3 | 加 DNS 记录 | 你的 DNS 服务商（it.com 域名） | 见 §4 |
| C4 | 等证书 | Pages 页面的 Enforce HTTPS 变成可勾选 | 通常 5–30 分钟，最长 24h |
| C5 | 勾选 Enforce HTTPS | 同上 | 勾上后 http 自动跳 https |
| C6 | 若仓库已有 `CNAME`（根域） | 仓库根 `CNAME` 文件 | 确认它没被这次提交覆盖；根域与子域不能同时生效 |

---

## 4. DNS 记录（C3 具体值）

先查 `it.com` 这个域名现在把 DNS 托管在哪（Cloudflare / 阿里 / 腾讯 / Namecheap 都可能），然后在那个服务商里加：

| 类型 | 名称 / 主机 | 值 | TTL | 说明 |
|---|---|---|---|---|
| CNAME | `gsc` | `chord-ai-org.github.io` | Auto / 300 | 必须带尾点或由面板自动补；**不要**写成 `gsc.chordai.it.com` |
| （可选）AAAA/A | 不动 | — | — | 不要为子域另加 A 记录，会和 GitHub 的四个 IP 冲突 |

验证（你或我都可跑）：

```bash
nslookup gsc.chordai.it.com 8.8.8.8
# 期望出现 chord-ai-org.github.io 及其 CNAME 链
```

**坑位（按发生概率排序）**

1. **CNAME 到 `chordai.it.com` 而不是仓库名** → 证书签不下来，Pages 报 `NotServedByPages`。
2. **先刷 DNS 后填 Custom domain** 或反过来都会短暂 404，属正常，等 10 分钟。
3. **代理模式（Cloudflare 橙色云朵）** → GitHub 签证书时看不到真实解析，会卡住。命令：**灰云（DNS only）**，证书签发完成后再考虑开代理，且 SSL 模式必须 Full。
4. **`chordai.it.com` 已被别的记录占用为通配符 `*`** → 子域会被通配符抢走，需要在子域上显式加 `gsc` 记录覆盖。
5. **同时存在 `www.gsc` 或旧 A 记录** → 冲突，删掉再签。

---

## 5. 上线验收清单（B3 之后跑）

| # | 检查 | 期望 |
|---|---|---|
| 1 | `curl -I https://gsc.chordai.it.com/` | `200`，`content-type: text/html` |
| 2 | `curl -I https://gsc.chordai.it.com/en/` | `200` |
| 3 | `curl -I https://gsc.chordai.it.com/styles.css` | `200`，`text/css` |
| 4 | `curl -I https://gsc.chordai.it.com/assets/product/02-overview.png` | `200`，`image/png` |
| 5 | `http://gsc.chordai.it.com/` | `301/308` → https |
| 6 | 页面里 `hreflang` / `canonical` | 指向 `https://gsc.chordai.it.com/...` |
| 7 | 截图对比（1440 / 390） | 与本地一致，0 破图 |
| 8 | 语言切换 | 中文页 `EN` → `/en/`；英文页 `中文` → `/`，不 404 |
| 9 | 14MB 的 `shots/` | 不在线上（`curl .../shots/` 应 404） |

---

## 6. 风险与回退

| 风险 | 处理 |
|---|---|
| 推错分支导致 Pages 用旧内容 | 推之前 `git log -1` 确认分支；推完看 Pages 的 "last deployed" 时间戳 |
| 子目录部署后相对链接出错 | A4 已用 `/gsc/` 前缀本地预演；出错就回退到上一 commit |
| 证书卡在 `NotServedByPages` | 按 §4 坑位 1/3 顺序排查，DNS 改完最多等 30 分钟 |
| 该仓库根已有 CNAME（根域在用） | 不能两头同时生效：要么继续用根域 + 子域由 DNS 转发（不可行），要么把根域迁到子域，要么新建一个仓库专放 gsc |
| 仓库体积过大（含历史） | 只加 2.1MB，可接受；不建议把 `site/shots/` 一起推 |

---

## 7. 需要你先回答的三件事

1. `chord-ai-org.github.io` 的 Pages 现在从**哪个分支、哪个目录**发布？（Settings → Pages）
2. 这个仓库根目录**已经有 `CNAME` 吗**？现在指向哪个域？
3. `chordai.it.com` 的 DNS 托管在谁那里（Cloudflare / 国内云 / 注册商）？

这三条决定 A/B 步的落点和 §4 的具体操作；其余我可以先做完。
