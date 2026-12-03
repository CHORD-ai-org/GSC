# ASSET_MODEL.md — 资料与资产的模型（2026-12-03，D-128）

> 状态：`DECIDED`（P0 落地）· 上游：`DECISION_LOG` D-013（原文件存磁盘）/ D-014（raw 不可编辑）/ D-128（本篇）
> 用途：回答「上传进来的东西到底是什么、什么时候可以被删」。加新文件类型前先读这篇。

## 1. 四个词

| 词 | 指什么 | 存在哪 | 能否删 |
|---|---|---|---|
| **原料**（source material） | 用户上传的原始文件字节：`.pdf`、`.png`、`.md` | 磁盘 `data/files/<id>.<ext>` + `storage_ref` | **可以**（有 snapshot 时） |
| **原文**（raw content） | 条目里的逐字正文 `item_content.content_text` | 数据库 | **不可以**（D-014） |
| **派生**（derivation） | 由原料产出的条目：正文条目、缩略图、转录稿 | 数据库 + 磁盘 | 按条目正常删除 |
| **附件**（attachment） | 挂在某个条目旁的资产，本身不独立成成员 | 条目 + `attached_to` 关系 | 可以 |

**关键区分**：删掉原料 ≠ 修改原文。原文是派生出来的那条 `raw.document` 的 `content_text`，它进了库就受 D-014 保护；原料只是它的来源凭据之一。

## 2. 两种角色：资产条目 vs 派生条目

```
上传 logo.png  → 资产条目（raw.filecontent, content_text 可空）→ 保留原料 → 可被引用
上传 访谈.pdf  → 资产条目（raw.filecontent, mime=application/pdf, 文本层进 content_text）
                     └─ 派生 → 正文条目（raw.document, content_text=统一口径正文）+ derived_from 指回资产
```

- **资产条目**：代表"这个文件本身"。视觉类只看它；文档类它是原料的载体。
- **派生条目**：代表"这份材料说了什么"。G4 的四层缩放、CQ 回答、导出，都只认派生条目。

## 3. 生命周期：谁能被丢

`decideRetention()` 按顺序判断，先命中者生效：

| 顺序 | 条件 | 结论 |
|---|---|---|
| 1 | profile 声明 `retention: 'keep'`（图片类） | 留 |
| 2 | 全局 `GSC_KEEP_ORIGINALS=1`（**默认开**） | 留 |
| 3 | 没有 `source_snapshots` 记录 | **不许丢** |
| 4 | 还有派生任务未跑完 | **不许丢** |
| 5 | 其余（documental 且派生完成） | 可丢 |

丢弃动作固定三步，任一步失败都不推进：
```
写 snapshot（hash + 首 800 字 + 文件名/大小/时间）
  → 删磁盘文件
  → 条目 original_state = 'discarded'
```

## 4. 四条不变量

1. **未知 mime 一律拒绝**（`profileFor` 返回 null → 415），不猜、不落盘；
2. **任何派生条目必须 `derived_from` 原始资产**，否则溯源断链；
3. **任何丢弃前必须有 snapshot**；
4. **派生失败不删原件** —— 宁可留垃圾，也不留断链。

## 5. 附件 vs 独立资产

| | 独立资产 | 附件 |
|---|---|---|
| 进 `cluster_members` | 是 | **否** |
| 与母条目 | 无 | `relations.kind='attached_to'` |
| 例子 | 品牌 Logo、封面、定稿图 | 访谈里的截图、邮件里的海报 |

一份带 8 张截图的访谈 = 1 个成员（访谈）+ 8 条 `attached_to` 边，不是 9 个成员。

## 6. 加一种新文件类型要做什么

1. 在 `server/assets/registry.ts` 的 `PROFILES` 加一个对象（class / match / ext / maxBytes / preview / processors / retention）；
2. 若需要新的派生方式，在 `derivations/` 加一个实现并在 profile 的 `processors` 里写上；
3. 其余（路由、存储、UI、详情页）**不改**。

例：加音频 = 一个 profile（`processors: ['transcribe']`）+ 一个 `transcribe.ts`。

## 7. 与既有文档的关系

| 文档 | 关系 |
|---|---|
| `DOMAIN_MODEL.md` | `raw.*` = 原文逐字。**资产条目的 content_text 允许为空**（D-128 补充），「逐字」由派生条目承担 |
| `DECISION_LOG` D-013 | 原料存磁盘 + 相对 `storage_ref`，本篇照此（`BlobStore` 的 LocalDisk 实现） |
| `DECISION_LOG` D-014 | raw 不可编辑：本条只管 `content_text`，不管原料 |
| `GOALS` G4 | 四层缩放只作用于派生条目；资产条目不进缩放 |
| `PROVENANCE_MODEL` | 五类信息状态里，资产条目与派生条目都属「原始来源信息」，机器解释仍走 `proposals` |
