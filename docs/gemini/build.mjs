import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const root = 'D:/github projects/GSC';
const dir = path.join(root, 'docs/gemini');
const b64 = (p, mime) => `data:${mime};base64,${readFileSync(p).toString('base64')}`;

/* ---------- 2 页面地图 SVG ---------- */
const layers = [
  { label: '入口', y: 14, nodes: [
    { x: 150, t: 'Start', s: '一句话 + 输入框' },
    { x: 320, t: 'Onboarding', s: '三屏' },
    { x: 490, t: 'Login', s: '本地账户' },
  ] },
  { label: '工作', y: 96, nodes: [
    { x: 110, t: 'Overview', s: '数据卡 + 活动流' },
    { x: 300, t: 'Recently', s: '最近打开' },
    { x: 490, t: 'Chat', s: '计划/提案/结果' },
  ] },
  { label: '信息', y: 178, nodes: [
    { x: 40, w: 112, t: 'Raw', s: '原始信息' },
    { x: 162, w: 112, t: 'Objects', s: '结构化对象' },
    { x: 284, w: 112, t: 'Clusters', s: '项目列表' },
    { x: 406, w: 112, t: 'Contexts', s: '筛选集合' },
    { x: 528, w: 122, t: 'Cluster Detail', s: '三栏（重构）' },
  ] },
  { label: '系统', y: 260, nodes: [
    { x: 80, w: 118, t: 'Settings', s: '模型/标签/账户' },
    { x: 214, w: 118, t: 'Sync', s: '来源 + 导出' },
    { x: 348, w: 118, t: 'User', s: '画像画布' },
    { x: 482, w: 118, t: 'Docs', s: '产品自述' },
  ] },
];

const DX = 36;
const node = (n, y, h = 52) => {
  const w = n.w ?? 130;
  const x = n.x + DX;
  return `<g>
    <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="7" fill="#fff" stroke="#c9c9c5" stroke-width="1"/>
    <text x="${x + w / 2}" y="${y + 21}" text-anchor="middle" font-size="10.5" font-weight="600" fill="#111">${n.t}</text>
    <text x="${x + w / 2}" y="${y + 37}" text-anchor="middle" font-size="7.8" fill="#777">${n.s}</text>
  </g>`;
};

const layerBand = (l) => `<g>
    <rect x="30" y="${l.y - 4}" width="672" height="${l.label === '信息' ? 64 : 60}" rx="8" fill="#f7f7f5"/>
    <text x="4" y="${l.y + 30}" font-size="8.5" fill="#8a8a86" letter-spacing="1">${l.label}</text>
  </g>`;

const arrow = (x1, y1, x2, y2, dash = '') => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#b9b9b4" stroke-width="1.2" ${dash ? `stroke-dasharray="3 3"` : ''} marker-end="url(#ah)"/>`;
const pathArrow = (d) => `<path d="${d}" fill="none" stroke="#b9b9b4" stroke-width="1.2" marker-end="url(#ah)"/>`;

const mapSvg = `<svg width="100%" viewBox="0 0 702 330" xmlns="http://www.w3.org/2000/svg" font-family="-apple-system,'Microsoft YaHei',sans-serif">
  <defs><marker id="ah" markerWidth="7" markerHeight="7" refX="6" refY="3.2" orient="auto">
    <path d="M0,0 L6,3.2 L0,6.4 z" fill="#b9b9b4"/></marker></defs>
  ${layers.map(layerBand).join('\n  ')}
  ${layers.map((l) => l.nodes.map((n) => node(n, l.y, l.label === '信息' ? 56 : 52)).join('\n  ')).join('\n  ')}
  ${arrow(251, 66, 211, 96)}
  ${pathArrow('M316,66 L316,80 L591,80 L591,96')}
  ${arrow(211, 148, 356, 178)}
  ${arrow(432, 206, 564, 206)}
  ${pathArrow('M625,178 L625,168 L591,168 L591,148')}
  <text x="506" y="76" font-size="7.2" fill="#999">起会话</text>
  <text x="644" y="200" font-size="7.2" fill="#999">裁决</text>
  <text x="366" y="198" font-size="7.2" fill="#999">进项目</text>
</svg>`;

/* ---------- 4 Cluster 三栏线框 ---------- */
const row = (label, meta, checked) => `
      <div style="display:flex;align-items:center;gap:6pt;padding:3.5pt 0;border-bottom:.5pt solid #eee">
        <span style="width:7pt;height:7pt;border:.75pt solid ${checked ? '#111' : '#bbb'};border-radius:1.5pt;background:${checked ? '#111' : '#fff'};flex:none"></span>
        <span style="flex:1;font-size:8pt;color:#222;overflow:hidden;white-space:nowrap;text-overflow:ellipsis">${label}</span>
        <span style="font-size:6.4pt;color:#999">${meta}</span>
      </div>`;

const cq = (axis, q, state) => `
      <div style="display:flex;gap:5pt;align-items:baseline;padding:3pt 0;border-bottom:.5pt solid #eee">
        <span style="font-size:6pt;letter-spacing:.05em;color:#999;min-width:26pt">${axis}</span>
        <span style="flex:1;font-size:7.8pt;color:#111">${q}</span>
        <span style="font-size:6.4pt;color:${state === '未答' ? '#999' : '#111'}">${state}</span>
      </div>`;

const outCard = (title, badge) => `
      <div style="border:.5pt solid #e2e2de;border-radius:5pt;padding:5pt 6pt;margin-bottom:4pt">
        <div style="display:flex;align-items:center;gap:4pt">
          <span style="font-size:7.2pt;font-weight:600;color:#111;flex:1">${title}</span>
          <span style="font-size:6pt;padding:1pt 4pt;border-radius:99pt;background:#fce8f0;color:#8c2a52">${badge}</span>
        </div>
        <div style="font-size:6.4pt;color:#999;margin-top:2pt">点击查看 · 就地裁决</div>
      </div>`;

const clusterWire = `<div class="wire" style="padding:0;overflow:hidden">
  <div class="wire-label" style="padding:6pt 6pt 0">Layout · 1440 × 900（左 300 / 中自适应 / 右 320）</div>
  <div style="display:grid;grid-template-columns:29% 43% 28%;gap:0;border-top:.5pt solid #eee">

    <div style="border-right:.5pt solid #e6e6e2;padding:6pt 7pt;background:#fcfcfb">
      <div style="display:flex;align-items:center;gap:4pt;margin-bottom:4pt">
        <span style="font-size:7.4pt;font-weight:600">来源</span>
        <span style="font-size:6.2pt;color:#999;flex:1">12 份</span>
        <span style="font-size:6.2pt;color:#666">全选</span>
      </div>
      <div style="border:.5pt solid #e2e2de;border-radius:3pt;padding:2pt 4pt;font-size:6.4pt;color:#aaa;margin-bottom:3pt">搜索材料…</div>
      ${row('访谈记录 · 第三轮', '文档', true)}
      ${row('产品方向争议', '对话', true)}
      ${row('竞品拆解', '文档', true)}
      ${row('成本模型 v2', '表格', true)}
      ${row('用户原话摘录', '文档', false)}
      ${row('设计稿评审意见', '文档', false)}
      <div style="font-size:6.2pt;color:#aaa;margin-top:4pt">勾选即上下文边界</div>
    </div>

    <div style="padding:7pt 9pt">
      <div style="height:44pt;border-radius:5pt;background:linear-gradient(135deg,#efe4d8,#e2d0bf);display:flex;align-items:flex-end;padding:5pt 7pt;margin-bottom:5pt">
        <span style="font-size:9pt;font-weight:700;color:#3a2b22">智能床垫 · 产品线</span>
      </div>
      <div style="font-size:7.6pt;color:#444;line-height:1.55;margin-bottom:6pt">
        把三轮用户访谈与成本模型整理成可执行的取舍：先做哪一档、放弃什么、用什么证据说服渠道。
      </div>
      <div style="display:flex;align-items:baseline;gap:4pt;margin-bottom:2pt">
        <span style="font-size:7.4pt;font-weight:600">能力问题</span>
        <span style="font-size:6.4pt;color:#999;flex:1">已答 2 / 3</span>
      
      </div>
      ${cq('信息', '用户说“贵”时，具体贵在哪一层？', '已答 2')}
      ${cq('轨迹', '两个被否决的版本因为什么被否决？', '已答 1')}
      ${cq('立场', '如果只能保一条证据说明值得做，是哪条？', '未答')}
      <div style="margin-top:7pt;border:.75pt solid #d8d8d8;border-radius:999pt;padding:4pt 8pt;display:flex;align-items:center;gap:5pt">
        <span style="font-size:6.8pt;color:#aaa;flex:1">基于这 4 份材料做点什么…</span>
        <span style="font-size:6.2pt;color:#666">4 份来源</span>
        <span style="width:11pt;height:11pt;border-radius:99pt;background:#111;color:#fff;font-size:6.5pt;text-align:center;line-height:11px">↑</span>
      </div>
    </div>

    <div style="border-left:.5pt solid #e6e6e2;padding:6pt 7pt;background:#fcfcfb">
      <div style="font-size:7.4pt;font-weight:600;margin-bottom:4pt">产出</div>
      ${outCard('项目定义草案', '待确认')}
      ${outCard('归组建议 × 5', '待确认')}
      ${outCard('导出 · 交接文档', '已采纳')}
      <div style="border:.5pt dashed #ddd;border-radius:5pt;padding:6pt;text-align:center;font-size:6.2pt;color:#aaa">痕迹回放：谁在什么时候改了什么</div>
    </div>
  </div>
</div>`;

/* ---------- 拼装 ---------- */
let html = readFileSync(path.join(dir, 'spec.template.html'), 'utf8');
html = html
  .replace('{{LOGO}}', b64(path.join(root, 'public/brand/gsc-logo.png'), 'image/png'))
  .replace('{{TAU}}', b64(path.join(root, 'public/brand/tau.jpg'), 'image/jpeg'))
  .replace('{{GAMMA}}', b64(path.join(root, 'public/brand/gamma.jpg'), 'image/jpeg'))
  .replace('{{MAP_SVG}}', mapSvg)
  .replace('{{CLUSTER_WIRE}}', clusterWire);

const outHtml = path.join(dir, 'spec.html');
writeFileSync(outHtml, html, 'utf8');
console.log('html:', outHtml, (html.length / 1024).toFixed(0) + 'KB');
