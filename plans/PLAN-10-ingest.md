# PLAN-10 · 「添加资料」：两类资产与两条生命周期

> 目标：上传进来的东西分两类走两条路——**要保住视觉的**留原文件；**要变成口径统一文档的**结构化后丢掉原文件。
> 状态：`PROPOSED`（待拍板 §2 的四个决策）
> 前置：G2 采集闭环 · G4 缩放 · G6 信息模型 · `PROJECT_GENERATOR_PIPELINE_DESIGN.md`

---

## 1. 两类资产，说人话

| | **视觉资产（visual）** | **文档资产（documental）** |
|---|---|---|
| 典型 | Logo、界面截图、图表、封面、流程图 | 访谈记录、方案文档、邮件、会议纪要、需求稿 |
| 上传后 | **原文件永久保留**，可预览、可嵌入 | 过 pipeline → 口径统一的结构化文档 |
| 原始文件 | **必须留**（丢了就没了） | **结构化通过后丢弃**（正文已进条目） |
| 用户看到 | 一张图，点开能看图 | 一条结构化条目（标题/正文/四轴/来源） |
| 可编辑 | 不能（视觉内容不拆） | 能（字段、标题、归类都能改） |

**一句话**：视觉资产卖的是"这张图本身"；文档资产卖的是"这份材料说了什么"。

---

## 2. 现状核实：现在的实现两条都走不通

| # | 现状 | 位置 | 后果 |
|---|---|---|---|
| 1 | 存储层**只写 `.txt`**，mime 只认 md/plain | `server/storage/local.ts` | **png/jpg/pdf 根本存不进去** |
| 2 | 前端 `addFiles` 用 `file.text()` 读一切 | `src/views/lightup.tsx:160` | 拖一张图进去 → 变成乱码文本 |
| 3 | `raw.filecontent` 字段是文本语义（content_text/storage_ref/mime_type） | `src/lib/items.ts` | 没有"原文件"和"派生文本"的区分 |
| 4 | 入料只有 JSON 批量 `/api/ingest/batch`，无 multipart | `server/router.ts:1957` | 二进制传不进来 |
| 5 | **没有任何丢弃逻辑** | — | 要么全留（占空间），要么手动删（断溯源） |
| 6 | `source_snapshots` 表已有（hash + 抽取结果） | `server/repo/snapshots.ts` | 可复用做"丢弃后的溯源凭据" |

**结论**：这不是加个上传框的事，是**存储层、入料契约、条目语义三处都要动**。

---

## 3. 四个决策（需要拍板）

### D1 · 两类共用 `raw.filecontent`，加 `asset_kind` 字段

不新建类型、不新建表。`asset_kind: 'visual' | 'documental'` 决定生命周期与 UI 形态。
理由：两者都是"一个文件进来"，差异只在后续处理；新建类型会让关系、共享、搜索各写一遍分支。

### D2 · 存储层加一条二进制通道

```
storeFile(config, id, filename, buffer)  → 原文件，路径 data/files/<id>.<ext>，记 mime + size
storeTextFile(...)                        → 现有，用于派生文本（保留）
```

- mime 白名单：`image/*`、`application/pdf`、`text/*`、`application/json`、`application/vnd.*`
- 单文件上限 20MB（可在 config 覆盖）
- **文件名不参与路径**（用 id），避免中文名/路径穿越

### D3 · 丢弃的是原文件，不是溯源

结构化通过后：
- 删 `data/files/<id>.<ext>`（原文件）
- **保留 `source_snapshots` 一行**：`content_hash` + 首 800 字 + 原文件名/大小/mime/时间
- 条目的 `source_label` 仍指向原文件名

这样"这份结构化文档从哪来"仍能回答，只是不能再下载原件。**没有这一行就不许丢**——否则违反 NumTrace「无源不进项目」。

### D4 · 判定：先猜后人改

上传面板里每个文件默认按 mime 猜：
- `image/*`、`svg`、`pdf`（含图）→ **visual**
- `text/*`、`md`、`docx` 抽文本 → **documental**
- 猜完给一行下拉，用户可以随时改（改了就按新类别走）

不做"自动判定内容"，只看 mime——判定错的代价是用户点一下，而自动判定错的代价是丢掉不该丢的原件。

---

## 4. 分批

### P1 · 存储层支持二进制（半天）

- [ ] `server/storage/local.ts` 加 `storeFile`（buffer + mime + size）、`absoluteStoragePath` 按扩展名
- [ ] `raw.filecontent` 字段加 `asset_kind`、`file_size`（`fieldsForType` 白名单，**不是** `requiredByType`）
- [ ] 单测：png 字节写入后能读回、超大文件被拒、中文文件名不参与路径

### P2 · 上传契约（半天）

- [ ] `POST /api/ingest/file`：multipart，接受 1..N 个文件，返回每条的 `{id, asset_kind, mime, size}`
- [ ] 服务端按 D4 猜类别，返回给前端展示
- [ ] 非白名单 mime → 400 并说明（不静默丢）

### P3 · 添加资料面板（1 天）

面板三步，不跳步：

```
① 拖入 / 选择文件   → 列表：文件名 · 大小 · 猜出的类别（可改）
② 预览             → 图片直接显示；文档显示前 400 字
③ 确认添加         → 视觉资产立即成为条目；文档资产排队进 pipeline
```

- [ ] `src/views/lightup.tsx` 的 `addFiles` 改成先调 P2 的接口，不再 `file.text()`
- [ ] 视觉资产条目详情页：显示原图 + 尺寸 + 原文件名（不是"正文"）
- [ ] 文档资产条目详情页：显示结构化正文 + 顶部"原文已归档/已删除"状态

### P4 · 丢弃与留存（半天）

- [ ] 结构化完成后触发 `discardOriginal(itemId)`：写 snapshot → 删文件 → 条目 `fields.original_state = 'discarded'`
- [ ] 全局开关 `GSC_KEEP_ORIGINALS=1`（默认开，即**先不删**，验证一轮再关）
- [ ] 详情页显示："原文件已释放（2026-12-05）· 摘录与元数据已保留"

### P5 · 引用与嵌入（半天）

- [ ] Markdown 里用 `![alt](gsc-asset://<item_id>)` 引用视觉资产
- [ ] 渲染时替换为 `/api/items/<id>/file`（需鉴权）
- [ ] 导出 markdown 时，图片转 base64 内联或复制到 `assets/` 子目录

---

## 5. 用户流程（逐屏）

**添加一份访谈 PDF + 一个 Logo PNG**

1. 项目页点「添加资料」→ 面板打开
2. 拖入两个文件 → 列表显示：
   - `访谈记录.pdf` · 1.8MB · 文档（可改）
   - `logo.png` · 24KB · 视觉（可改）
3. 点 `logo.png` 看预览 → 图正常显示
4. 确认 → Logo 立刻出现在成员里（显示缩略图）；PDF 显示"正在整理…"
5. 几十秒后 PDF 变成结构化条目；点开看正文与四轴归类
6. 三天后回看 PDF 条目 → 顶部一行：「原文件已释放 · 摘录与元数据已保留」

---

## 6. 风险

| 风险 | 后果 | 处置 |
|---|---|---|
| **丢弃不可逆** | 用户想再看原件，没了 | 默认 `GSC_KEEP_ORIGINALS=1` 先不删；开关关闭时弹一次确认；不可逆操作不进批量 |
| pdf 两难（既视觉又文本） | 归错类 | 默认 visual（保原件）+ 同时抽文本成 documental 条目（一个文件两个产物）——**待确认** |
| 二进制塞进 Volume | Railway 卷容量与备份成本 | 单文件 20MB 上限；超过 200MB 总量再考虑对象存储 |
| 上传图片被当文档结构化 | pipeline 拿乱码喂模型 | P2 的 mime 白名单 + P3 的预览确认双保险 |
| 删文件后导出断图 | 导出的 md 里图裂 | P5 要求导出时内联/复制，不留外链 |

---

## 7. 开放问题

1. **pdf 归哪类？** 我倾向"保原件 + 抽文本"双产物，但这样一份 pdf 会变成两个条目，成员列表会重复。要不要合并成一条（`asset_kind='visual'` 但带 `extracted_text`）？
2. **视觉资产要不要进 Light Up？** 现在 pipeline 只会切文本；图片进来如果不处理，它就只是"一张挂在项目里的图"。
3. **存储选型**：继续 Railway Volume（单实例够用）还是上 Cloudflare R2（多实例、便宜、但多一套凭据）？
4. **丢弃时机**：结构化完成即丢，还是"用户确认这条结构化结果没问题"再丢？后者更安全，但多一步。

---

## 8. 验收

**P3 完成时**

- [ ] 拖 1 张 png + 1 份 md：png 立刻成为视觉条目并能看原图；md 进入整理队列
- [ ] 拖 1 个 .exe：被拒并说明原因（不是静默失败）
- [ ] 拖 1 个 25MB 文件：被拒并给出上限

**P4 完成时**

- [ ] 关掉 `GSC_KEEP_ORIGINALS` 后，结构化条目顶部显示「原文件已释放」，点开仍能看到摘录与元数据
- [ ] `data/files/` 里对应文件确实不在了，`source_snapshots` 有记录
- [ ] 导出的交接文档里，该条目仍带来源行

**P5 完成时**

- [ ] 条目正文里引用 `gsc-asset://` 的图片在页面能显示，导出 md 里不裂
