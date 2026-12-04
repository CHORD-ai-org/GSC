# PLAN-10-DEV v2 · 「添加资料」可扩展架构

> v1 的问题（2026-12-03 自审）：把「视觉 / 文档」写成了两个 if 分支，等于把当下两种文件钉进架构。
> 将来加视频、音频、表格时，路由、存储、UI 全要改。v2 改成**注册表 + 派生管线 + 关系表达**。
> 上游：`plans/PLAN-10-ingest.md` · `DECISION_LOG` D-013（原文件存磁盘）/ D-014（raw 不可编辑）
> 状态：`PROPOSED`

---

## 0. 架构转变：从「两类」到「一张表 + 三条边」

### v1（写死两种）

```
if (mime 是图片) → visual 分支 → 永久保留
else            → documental 分支 → 结构化后丢弃
```

问题：加音频要改 if，加表格要改 if，判断散在路由 / 前端 / 详情页三处。

### v2（一类载体 + 可注册的处理）

```
上传 → 一律先建「资产条目」(raw.filecontent)
         │
         ├─ profile.processors = ['text-layer']  → 派生 raw.document（正文）
         ├─ profile.processors = ['ocr']         → 派生正文（图里的字）
         ├─ profile.processors = ['thumbnail']   → 派生子资产（缩略图）
         └─ profile.processors = []              → 不派生，只是资产
         │
         └─ profile.retention 决定原件留多久
```

**关键**：上传只做一件事——字节落盘 + 建资产条目。之后发生什么，全由注册表里那一行 profile 决定。

---

## 1. 五个可扩展点

### 1.1 资产类型注册表 `server/assets/registry.ts`

```ts
export type AssetClass = 'image' | 'document' | 'text' | 'table' | 'audio' | 'video' | 'archive' | 'other';

export type AssetProfile = {
  class: AssetClass;
  /** 匹配：mime 前缀或明确 mime，按顺序取第一个命中 */
  match: (mime: string, filename: string) => boolean;
  ext: string;                        // 落盘扩展名（不从文件名取，防 .php）
  maxBytes: number;
  preview: 'image' | 'text' | 'none';  // 详情页怎么显示
  processors: ProcessorId[];           // 派生管线，空数组=纯资产
  retention: 'keep' | 'derive-then-discard';
};

export const PROFILES: AssetProfile[] = [imageProfile, pdfProfile, textProfile /* 将来加在这里 */];
export function profileFor(mime: string, filename: string): AssetProfile | null;  // null = 拒绝
```

**扩展成本**：加一种新类型 = 加一个 profile 对象（match / ext / processors / retention）。
路由、存储、UI、详情页**一行不改**。

### 1.2 派生管线 `server/assets/derivations/`

```ts
export type ProcessorId = 'text-layer' | 'ocr' | 'thumbnail' | 'transcribe' | 'table-parse';

export type DerivationInput = { itemId: string; bytes: Buffer; mime: string; filename: string };
export type DerivationOutput = {
  /** 有 text 就建一条 raw.document（正文），无则只产出元数据 */
  text?: string;
  meta?: Record<string, string>;
  /** 子资产（如缩略图）：会再走一遍落盘与建条目 */
  children?: { filename: string; mime: string; bytes: Buffer }[];
};
export type Derivation = {
  id: ProcessorId;
  accepts: AssetClass[];
  available: (config: Config) => boolean;   // 例如 ocr 需要外部服务
  run: (input: DerivationInput, config: Config) => Promise<DerivationOutput>;
};
export const DERIVATIONS: Record<ProcessorId, Derivation> = { /* ... */ };
```

**扩展成本**：加 OCR = 写一个 derivation + 在 image/pdf 的 profile.processors 里写 `'ocr'`。

`available()` 让"没配 key/服务"的处理器自然跳过，与现有 LLM 降级契约一致（不报错、不静默假成功）。

### 1.3 存储门面 `server/storage/store.ts`

```ts
export type BlobRef = { ref: string; size: number; mime: string };
export interface BlobStore {
  put(key: string, bytes: Buffer, mime: string): Promise<BlobRef>;
  get(ref: string): Promise<{ bytes: Buffer; mime: string }>;
  remove(ref: string): Promise<void>;
  exists(ref: string): Promise<boolean>;
}
export function makeStore(config: Config): BlobStore;  // local | s3（未实现则抛明确错误）
```

**扩展成本**：换 R2/S3 = 新增 `S3Store implements BlobStore` + `makeStore` 加一个 case。
`local.ts` 现有的 `storeTextFile` 保留给旧路径，新代码一律走门面。

### 1.4 生命周期策略 `server/assets/retention.ts`

```ts
export type RetentionDecision = {
  keepOriginal: boolean;
  reason: 'profile-keep' | 'global-keep' | 'no-snapshot' | 'derive-pending' | 'discard';
};
export function decideRetention(profile: AssetProfile, item, config): RetentionDecision;
```

规则（按优先级，先命中者生效）：
1. `profile.retention === 'keep'` → 永远留
2. `config.keepOriginals`（`GSC_KEEP_ORIGINALS=1`，默认开）→ 留
3. 没有 snapshot → 不许丢（`no-snapshot`）
4. 还有派生任务没跑完 → 不许丢（`derive-pending`）
5. 其余 → `discard`

**扩展成本**：加"保留 30 天后清理"只需在此函数加一条规则，调用方不动。

### 1.5 用关系表达「附件」，不用字段

```
独立资产：cluster_members 里有它          （Logo、封面 → 能被引用、能进导出）
附件：    relations kind='attached_to'    （访谈里的截图 → 挂在那份访谈旁边）
```

新增关系种类 `attached_to`（`src/lib/relations.ts`）。**不新增字段**。

这样一份带 8 张截图的访谈不会往项目里塞 9 个成员。

---

## 2. 数据结构：字段最小化

`item_content` 只加两列（migration `0030_ingest_assets.sql`）：

| 字段 | 用途 | 备注 |
|---|---|---|
| `file_size` | 字节数 | 显示与配额 |
| `original_state` | `kept` / `discarded` | 空 = 无原文件 |

**不加 `asset_kind`**：类别由 `profileFor(mime).class` 派生，库里只存 mime。
不加的理由：字段与注册表会变成两处真相，注册表改了字段不跟着改。
**不加 `extracted_text`**（v1 的冗余）：派生正文就是 `raw.document` 的 `content_text`（与 D-013 一致）。

`mime_type` 复用已有字段。

---

## 3. 接口契约（返回 descriptor，不返回「类别判断」）

### `POST /api/ingest/file`

```json
// 响应 201
{
  "ok": true,
  "items": [{
    "id": "raw_ab12",
    "title": "gsc-logo.png",
    "mime": "image/png",
    "size": 3452,
    "class": "image",
    "preview": "image",
    "retention": "keep",
    "processors": [],
    "file_url": "/api/items/raw_ab12/file"
  }],
  "rejected": [{ "filename": "setup.exe", "reason": "unsupported_mime" }]
}
```

**为什么要返回 `class` / `preview` / `retention`**：前端不该知道"图片永久保留"这种规则，只按 descriptor 渲染。
加新类型时前端零改动。

`hints` 仍可传（用户改类别），但只允许在**同一 class 内**改（把 png 标成 document 会跑到没有 text-layer 的管线上）。

### `GET /api/items/:id/file`

- 鉴权与读条目一致 → 非成员 **404**（不泄露存在性）
- `original_state='discarded'` → **410** + `{ reason, snapshot_id }`
- 视觉/图片加 `nosniff` + `Cache-Control: private, max-age=3600`
- SVG：`Content-Disposition: inline` + CSP `default-src 'none'`（防内嵌脚本当页面执行）

### `POST /api/items/:id/discard-original`

走 `decideRetention`：不满足条件返回 **409 + reason**，不静默跳过；成功返回 `{ original_state, snapshot_id, freed_bytes }`。

---

## 4. 代码结构

```
server/assets/
  registry.ts          ← 类型注册表（加新类型只动这里）
  derivations/
    index.ts           ← DERIVATIONS 表
    text-layer.ts      ← text/* 直读；pdf 文本层
    ocr.ts             ← 占位：available()=false 时跳过
    thumbnail.ts       ← 占位
  retention.ts         ← 生命周期规则
  ingest.ts            ← planIngest() + runDerivations()
server/storage/
  store.ts             ← BlobStore 门面
  local.ts             ← LocalDisk 实现（保留 storeTextFile 兼容旧路径）
  mime.ts              ← 白名单 + ext 反查
server/http.ts         ← readMultipart（手写，~90 行，不引 busboy）
```

---

## 5. 分批（先概念，后代码）

| 批 | 内容 | 产出 | 工期 |
|---|---|---|---|
| **P0** | **概念决策**：原料/原文/派生/附件四词定义；`filecontent.content_text` 改可选；新增 `attached_to` 关系 | DECISION_LOG 一条 + `docs/ASSET_MODEL.md` | 0.5d |
| P1 | registry + store 门面 + mime + 两字段 | 单测：profileFor 各类型命中与拒绝；字节写读一致 | 0.5d |
| P2 | readMultipart + `/api/ingest/file` + `/api/items/:id/file` | curl 传 png 得 descriptor，GET 回来字节相等 | 1d |
| P3 | 前端：AssetDropzone（按 descriptor 渲染）+ Light Up 分流 + 详情页 | 图片立即可见；md 进队列；exe 被拒 | 1d |
| P4 | text-layer 跑通 + retention/discard | md → 结构化条目；关开关后原件释放、snapshot 在 | 1d |
| P5 | `gsc-asset://` 引用 + 导出内联 + `attached_to` 附件区 | 引用能显示；导出不裂；截图挂在母条目下 | 0.5d |

**P0 不做完不写代码**——v1 就是概念没定直接铺开 7 个文件。

---

## 6. P0 要定的四件事（这是「可扩展」的地基）

| 决策 | 内容 | 不定的后果 |
|---|---|---|
| **1. 四个词** | 原料（上传的原文件）/ 原文（raw 条目的 content_text）/ 派生（由原料产出的条目）/ 附件（挂在母条目旁的资产） | 后面每次讨论各说各话 |
| **2. 丢弃 ≠ 修改原文** | 丢弃原料不违反 D-014（原文已是派生条目的 content_text） | 与「raw 不可变」看起来矛盾，评审被挡下 |
| **3. `content_text` 改可选** | 视觉资产无逐字文本；需同步校验与 UI | 图片创建直接被 400 挡住（v1 的 F2） |
| **4. 附件不进 `cluster_members`** | 附件靠 `attached_to` 挂母条目 | 一份带 8 图的访谈塞进 9 个成员 |

---

## 7. 扩展演练（证明它真的可扩展）

| 想加的东西 | 要改几处 | 具体 |
|---|---|---|
| **音频（mp3）** | **1 处** | registry 加一个 audio profile（processors: `['transcribe']`） |
| **视频（mp4）** | **1 处 + 1 个实现** | profile（processors: `['thumbnail','transcribe']`）+ 写 `transcribe.ts` |
| **扫描件 OCR** | **1 个实现 + 1 行** | 写 `ocr.ts`；在 image/pdf profile 的 processors 加 `'ocr'` |
| **换对象存储** | **1 个类** | `S3Store implements BlobStore`，`makeStore` 加 case |
| **保留 30 天后清理** | **1 条规则** | `decideRetention` 加一个分支 |

对照 v1：加音频要改 `kindFor()`、`hIngestFile`、`detail.tsx`、`lightup.tsx` 四处判断。这就是差别。

---

## 8. 四条不变量（扩展时的红线）

1. **未知 mime 一律拒绝**（`profileFor` 返回 null → 415），不猜、不落盘；
2. **任何派生条目必须 `derived_from` 原始资产**，否则溯源断链；
3. **任何丢弃前必须有 snapshot**，缺一行就不许删；
4. **派生失败不删原件**——宁可留垃圾，也不留断链。

---

## 9. 与既有设计的对齐

| 既有 | v2 怎么处理 |
|---|---|
| **D-013** 原文件存 `data/files/<id>` + 相对 ref | BlobStore 的 LocalDisk 实现照此；key = `<id>.<ext>` |
| **D-014** raw 内容不可编辑 | 不改 content_text；丢弃的是「原料」，见 P0 决策 2 |
| **DOMAIN_MODEL** `raw.*` = 原文逐字 | 资产条目 content_text 可为空（P0 决策 3）；「原文逐字」由派生条目承担 |
| **G4 四层缩放** | 视觉资产**不进缩放**（它不是原文）；只有派生的 `raw.document` 进缩放 |
| **五类信息状态** | 资产条目属「原始来源信息」（origin/source_label 齐全）；派生条目在 fields 记 `derived_by` |

---

## 10. 仍需你拍板（比 v1 更少，只剩产品判断）

1. **附件默认进不进成员列表**？我倾向不进（`attached_to` 关系），但「截图也算资料」的直觉可能相反。
2. **20MB 上限**够不够？pdf 常超 30MB。
3. **P0 四条决策**：一次全批，还是一条条过？

---

## 11. 执行进度（2026-12-03 夜）

| 批 | 状态 | 落地内容 |
|---|---|---|
| **P0** | ✅ | `docs/ASSET_MODEL.md`（四个词 + 四条不变量）；`DECISION_LOG` D-128；`relations` 加 `attached_to`；`filecontent.content_text` 改为可选 |
| **P1** | ✅ | `server/assets/registry.ts`（profile/mime/ext/上限）；`server/storage/store.ts`（BlobStore 门面 + LocalDisk）；migration `0030`/`0031`；`file_size` / `original_state` 字段贯通（schema → FIELD_DEFS → fieldsForType → DTO） |
| **P2** | ✅ | `server/http-multipart.ts`（手写解析，5 个单测）；`POST /api/ingest/file`；`GET /api/items/:id/file`（404/410 语义、SVG 加固） |
| **P3** | ✅ | `api.ts` 的 `uploadFiles()`（FormData，不设 content-type）；`lightup.tsx` 的 `addFiles` 分流（图片/pdf → 上传，文本 → composer）+ 上传结果提示 + accept 扩展；`detail.tsx` 视觉资产渲染 `<img src="/api/items/:id/file">` + 文件名/字节数/原件状态 |
| **P4** | ✅（pdf 抽取除外） | `assets/retention.ts`（纯函数判定 + 中文原因）；`repo/assets.ts`（快照凭据 + 标记）；`POST /api/items/:id/discard-original`（先写凭据→再判→再删，顺序即安全边界）；7 个单测 |
| **P5** | ✅ | `buildProjectExport(db, clusterId, store?)` 把视觉资产内联成 `data:` URI（≤500KB）；超限或已释放则如实标注；测试钉住 `![logo.png](data:image/png;base64,…)` |

**实测（2026-12-03）**

| 用例 | 结果 |
|---|---|
| 上传 `gsc-logo.png`（3452B） | descriptor：`class=image` / `retention=keep` / `processors=[]` |
| 下载回读 | **md5 一致、3452 字节完全一致**（这是整个功能的核心目标） |
| 上传 `README.md` | `class=text` / `retention=derive-then-discard` / `done_processors=['text-layer']` / `content_text` 6341 字 / `file_size=6391` |
| 上传 `setup.exe` | 被拒：`unsupported_mime`（`application/x-msdownload`），未落盘 |
| 详情页渲染 | `gsc-logo.png` 条目显示原图（naturalWidth 394×294，非裂图）+ 「gsc-logo.png · 3452 字节」（`ui-prototype/shots/p10-asset-detail.png`） |

**四个真踩到的坑**

1. **Node 类型剥离不支持构造器参数属性**：`constructor(readonly code: ...)` 直接 `ERR_UNSUPPORTED_TYPESCRIPT_SYNTAX`，进程起不来。必须显式字段赋值。
2. **`file_size` 用 integer 列会让写入静默丢失**：字段体系是字符串映射，INSERT 带 `'6391'` 进 int 列后读回 null。改 TEXT（`0031` 做类型转换，已跑的库也能升级）。
3. **DTO 只收字符串**：`toDTO` 原逻辑 `if (typeof value === 'string')` 会把 number 列丢掉；已补 number → String。
4. **写操作必须声明幂等**：`pipeline.test.ts` 会遍历所有路由断言 `idem`。文件上传的 body 是 multipart（无法做 JSON 指纹）且同一文件上传两次应各建一条，已在测试的例外清单里登记理由。

**P3 的一个坑（浪费了半小时）**：起 vite 时漏传 `GSC_API_PORT=8793`，`vite.config` 默认代理到 8788，
前端所有请求 `ECONNREFUSED`，列表永远停在骨架屏——现象很像「我的改动弄坏了列表」。
以后验证 UI 前先确认代理端口。

**未做真机验证的一项**：Light Up 里真实拖拽文件的交互（headless 无法真拖）。上传链路已用 curl 验过，但
「拖进去 → 看到提示」这一段需要人手点一次。

**P5 实测（2026-12-04）**：「项目生成器验证」加入 gsc-logo.png 后导出，material 里 1 条带 `image`，
markdown 长度 7663，正则匹配到 `![gsc-logo.png](data:image/png;base64,…)`。

**P4 实测（2026-12-04 凌晨）**

| 用例 | 结果 |
|---|---|
| 默认开关下释放文本原件 | **409** `global-keep`：「全局保留开关开着（GSC_KEEP_ORIGINALS=1）」 |
| 释放图片原件 | **409** `profile-keep`：「视觉内容一旦丢弃无法重建」 |
| 关开关后释放文本原件 | **200** `freed_bytes=6391` + `snapshot_id`；条目 `original_state=discarded`；**正文仍在 6341 字**；再取原文件 **410** |

第三条正是设计意图：**丢原料，不丢原文**。

**一处仍然没做**：pdf 的 `text-layer` 只在 profile 里登记了（`pending_processors`），还没实现抽取——上传 pdf 现在是"有原件、无正文"的状态，P4 补。
