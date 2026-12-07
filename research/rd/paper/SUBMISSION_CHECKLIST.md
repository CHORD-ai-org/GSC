# AlphaXiv Submission Checklist

Status: `NOT READY` · 0 results · 0 citations · 未提交
Last updated: 2026-12-07
Policy checked: 2026-12-07

来源：

- <https://www.alphaxiv.org/docs/submission-policy>
- <https://www.alphaxiv.org/docs/mcp>

## 1. 先判断轨道

- [ ] 论文主要由人写，AI 只做辅助 → **Human-written track**。
- [ ] 论文主要由 AI 写，或实验主要由 AI 跑 → **AI Track**。
- [ ] 不是「Human-written track + 实际 mostly AI generated」；这种情况会被 automated checks
      拒掉并转 AI Track。

> GSC 当前默认按 **AI Track** 准备；最终以实际写作/实验过程为准。

## 2. 发布资格

- [ ] 提交者有 alphaXiv 账号，且有权发布。
- [ ] 所有共同作者同意提交；作者顺序已确认。
- [ ] 工作原创，无抄袭、无 fabricated results。
- [ ] 标题、作者、摘要、分类、发布日期准确。
- [ ] 不是 arXiv 已有论文的重复上传。
- [ ] 是学术/技术论文，不是 spam、gibberish、宣传或 impersonation。

## 3. 论文与证据

- [ ] `paper.tex` 可编译，PDF 已生成且 ≤ 50 MB。
- [ ] 每个实证 claim 在 `CLAIM_LEDGER.md` 至少 L4；关键 claim 有 L5 / 复跑。
- [ ] 每个数字都能回到实验卡的 run ID / commit / log。
- [ ] 负结果与失败案例在正文或附录中保留。
- [ ] 图表是矢量/可复现；图题在 caption，不在图内。
- [ ] 引用真实、可核对；没有编造作者/年份/结论。
- [ ] `PROPOSED` 设计在文中明确标注，不写成已上线。
- [ ] 摘要没有 `[results pending]` 之外的占位数字。

## 4. 复现包

- [ ] code commit / 分支 / 运行命令已记录。
- [ ] fixtures / prompts / 配置 / seeds / 模型版本可访问。
- [ ] 原始日志与结果文件有 artifact 路径。
- [ ] 数据许可与隐私检查完成；无密钥、无未脱敏用户数据。
- [ ] 论文中的 artifact 链接可访问；不能公开的说明原因。

## 5. 元数据与许可

- [ ] 标题最终确认。
- [ ] 摘要最终确认。
- [ ] 作者与顺序最终确认；通讯作者确认。
- [ ] 分类（如 cs.AI / cs.CL / cs.HC）确认。
- [ ] 许可证确认：版权归作者；可选 CC（候选 CC BY 4.0，待作者决定）。
- [ ] `AI_DISCLOSURE.md` 与 `ai_disclosure` 字段一致。
- [ ] 如果同时投双盲 venue：匿名版本已分离；AlphaXiv 公开版不破坏双盲。

## 6. 上传与提交

1. [ ] 调用 `get_upload_instructions`，按返回的 curl 命令上传 PDF，得到 `pdfId`。
2. [ ] 核对 PDF 内的 title / abstract / authors；不手写编造。
3. [ ] 调用 `publish_paper`：
   - `pdf_id` = `pdfId`
   - 可选 `title` / `abstract` / `authors`
   - 必填 `ai_disclosure`（见 `AI_DISCLOSURE.md`）
   - 新论文可给 `url_slug`；修订用 `new_version_of`
4. [ ] 等待 screening（最多约 80 秒），记录状态：
       `published` / `rejected` / `in_review` / `editing` / `errored` / `cancelled`。
5. [ ] `published`：记录 alphaXiv URL、日期、版本；回写 `README.md` / `THINKING.md` /
       `IMPLEMENTATION_STATUS.md`。
6. [ ] `rejected`：记录理由与 message；修正后**重新上传**，不复用已提交的 `pdfId`。
7. [ ] `in_review`：不要重复提交；按 Publish 页面跟踪。
8. [ ] `editing` / `errored` / `cancelled`：记录错误，修复后重新走上传/提交。

## 7. 版本与修订

- [ ] 内容修订：上传新版本，`new_version_of` 指向自己的 alphaXiv 论文；旧版本保留。
- [ ] 仅元数据修正（标题/作者/分类）：不创建新版本，按 alphaXiv 的元数据修正流程。
- [ ] 只有原提交者可以发新版本。
- [ ] 每次版本记录：版本号、日期、变更摘要、对应 commit、AI disclosure 变化。

## 8. 发布后

- [ ] 论文 URL 写入 `research/rd/paper/README.md` 与项目 artifact。
- [ ] `CLAIM_LEDGER.md` 标注已发表版本与日期。
- [ ] 相关实验卡链接到论文。
- [ ] 监控评论/错误报告；需要时发新版本，不静默改历史。
- [ ] 撤稿/下架只能联系 alphaXiv；URL 保留，记录原因。

## 9. 当前阻塞

- 0 个实验、0 个结果、0 条引用、0 个 `paper.tex`。
- 没有作者/顺序/许可/AI disclosure 的最终确认。
- 因此 **不能提交**；先完成 P1–P5 门。