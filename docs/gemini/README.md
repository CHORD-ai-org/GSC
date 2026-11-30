# docs/gemini — 交给 Google AI Studio 的规格包

供另一个环境（Google AI Studio / Gemini）做纯前端演示产品用。**不是给本仓库开发者读的文档**，
本仓库的正式设计文档在根目录。

## 文件

| 文件 | 用途 |
|---|---|
| `GSC_UI_SPEC_FOR_GEMINI.pdf` | **交付物**。17 页 A4，直接上传给 AI Studio |
| `spec.html` | PDF 的源（自包含，图片已 base64 内嵌），可单独发给别人预览 |
| `spec.template.html` | 可编辑模板，图片/SVG 用 `{{LOGO}}` `{{TAU}}` `{{GAMMA}}` `{{MAP_SVG}}` `{{CLUSTER_WIRE}}` 占位 |
| `build.mjs` | 把模板 + `public/brand/*` 打包成 `spec.html` |

## 改内容 → 重出 PDF

```bash
node docs/gemini/build.mjs
"/c/Program Files/Google/Chrome/Application/chrome.exe" --headless=new --disable-gpu --no-sandbox \
  --no-pdf-header-footer \
  --print-to-pdf="D:/github projects/GSC/docs/gemini/GSC_UI_SPEC_FOR_GEMINI.pdf" \
  "file:///D:/github%20projects/GSC/docs/gemini/spec.html"
```

页面地图与 Cluster 三栏线框是 `build.mjs` 里生成的 SVG / HTML 字符串，不在这份模板里。

## 怎么用

1. 打开 Google AI Studio，新建对话；
2. 上传 `GSC_UI_SPEC_FOR_GEMINI.pdf`；
3. 把 PDF 第 9 节的提示词整段粘进第一条消息；
4. 等它建完 `docs/` 与 `docs/PLAN.md`，先看计划再让它写代码。

提示词强制了三步：**先建文档文件夹 → 再写分步计划 → 停下等确认**。不要跳过第二步，
否则会直接开始堆页面。

## 包里有什么

1. 页面地图（15 视图 / 4 层 / 跳转关系）
2. 逐页布局（入口层 / 工作层 / 信息层 / 系统层）
3. Cluster 新布局——NotebookLM 三栏启发（左来源 / 中理解 / 右产出）
4. 对话 UI 交给 Gemini 原创的边界（六件事 + 自由区 + 不可改项）
5. 品牌资产（logo / Tau / Gamma）、用色、字体、节奏
6. Tier 0 的 8 条可检验标准 + 反例
7. 演示数据设定（人物 / 项目 / 条目 / 提案 / 痕迹 / 对话）
8. 初始提示词
9. 附录：术语表与路由表
