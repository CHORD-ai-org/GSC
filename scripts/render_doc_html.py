#!/usr/bin/env python3
"""Render a project Markdown design document to a polished, self-contained HTML page.

Design language: warm paper, editorial serif display, orange accent, generous spacing
(Anthropic-like). Single file, no build step. Web fonts are progressive enhancement:
the page falls back to system fonts when offline.

Usage:
  python scripts/render_doc_html.py CONVERSATION_SYSTEM_DESIGN.md \
      -o CONVERSATION_SYSTEM_DESIGN.html \
      --dek "一句话摘要……"

Requires: Python 3 + markdown (pip package `markdown`).
"""
from __future__ import annotations

import argparse
import html as html_lib
import re
from pathlib import Path

import markdown

TEMPLATE = r"""<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<title>__TITLE__ · GSC</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&amp;family=Source+Serif+4:opsz,wght@8..60,400;8..60,500;8..60,600&amp;family=Noto+Sans+SC:wght@400;500;600;700&amp;family=Noto+Serif+SC:wght@500;600&amp;family=JetBrains+Mono:wght@400;500&amp;display=swap" rel="stylesheet">
<style>
:root{
  --paper:#f4f1e9;
  --paper-2:#faf8f2;
  --surface:#fffdf9;
  --ink:#1b1917;
  --ink-2:#3f3b35;
  --muted:#726c61;
  --line:#e4ded1;
  --line-strong:#cec5b4;
  --accent:#c15f3c;
  --accent-2:#9f4928;
  --accent-soft:#f3e3da;
  --accent-wash:#faf2ec;
  --code-bg:#211f1c;
  --code-ink:#f3eee4;
  --serif:"Source Serif 4","Noto Serif SC","Source Han Serif SC","Songti SC","STSong","SimSun",Georgia,"Times New Roman",serif;
  --sans:"Inter","Noto Sans SC","Source Han Sans SC","PingFang SC","Microsoft YaHei",system-ui,-apple-system,"Segoe UI",sans-serif;
  --mono:"JetBrains Mono","Cascadia Code",Consolas,"SFMono-Regular",monospace;
  --maxw:1280px;
}
*{box-sizing:border-box}
html{scroll-behavior:smooth}
body{
  margin:0;background:var(--paper);color:var(--ink);
  font-family:var(--sans);font-size:16.5px;line-height:1.8;
  -webkit-font-smoothing:antialiased;text-rendering:optimizeLegibility;
}
::selection{background:var(--accent-soft);color:var(--ink)}
a{color:var(--accent-2);text-decoration:none;border-bottom:1px solid rgba(193,95,60,.28);transition:border-color .18s,color .18s}
a:hover{color:var(--accent);border-bottom-color:var(--accent)}

.skip{position:absolute;left:-9999px;top:0;background:var(--ink);color:#fff;padding:10px 16px;z-index:200;border-radius:0 0 8px 0}
.skip:focus{left:0}
.progress{position:fixed;top:0;left:0;height:2px;width:0;background:var(--accent);z-index:100;transition:width .08s linear}

/* ---------- header ---------- */
.site-header{position:sticky;top:0;z-index:60;background:rgba(244,241,233,.82);backdrop-filter:saturate(160%) blur(14px);border-bottom:1px solid rgba(206,197,180,.55)}
.site-header-inner{max-width:var(--maxw);margin:0 auto;height:62px;padding:0 32px;display:flex;align-items:center;justify-content:space-between;gap:18px}
.brand{display:flex;align-items:center;gap:12px;border:0;color:var(--ink)}
.brand:hover{border:0;color:var(--ink)}
.brand-mark{font-family:var(--serif);font-weight:600;font-size:17px;letter-spacing:.14em}
.brand-divider{width:1px;height:16px;background:var(--line-strong)}
.brand-label{font-size:11px;letter-spacing:.16em;text-transform:uppercase;color:var(--muted);font-weight:600}
.header-actions{display:flex;align-items:center;gap:14px}
.header-meta{font-size:12px;color:var(--muted);letter-spacing:.04em}
.btn{font:500 13px/1 var(--sans);padding:10px 18px;border-radius:999px;border:1px solid var(--line-strong);background:transparent;color:var(--ink);cursor:pointer;transition:background .18s,border-color .18s,color .18s,transform .18s}
.btn:hover{border-color:var(--ink);background:rgba(27,25,23,.04)}
.btn:active{transform:translateY(1px)}
.btn.small{padding:8px 14px;font-size:12.5px}
.btn-primary{background:var(--ink);color:#fff;border-color:var(--ink)}
.btn-primary:hover{background:var(--accent);border-color:var(--accent);color:#fff}

/* ---------- hero ---------- */
.hero{
  background:
    radial-gradient(1100px 520px at 18% -12%, #fbf2ea 0%, rgba(251,242,234,0) 62%),
    radial-gradient(900px 460px at 88% 0%, #f6eee2 0%, rgba(246,238,226,0) 58%),
    var(--paper);
  border-bottom:1px solid var(--line);
}
.hero-inner{max-width:var(--maxw);margin:0 auto;padding:72px 32px 48px}
.eyebrow{font-size:11.5px;letter-spacing:.22em;text-transform:uppercase;color:var(--accent);font-weight:700;margin:0 0 22px}
.hero h1{font-family:var(--serif);font-weight:500;font-size:clamp(40px,5vw,68px);line-height:1.06;letter-spacing:-.028em;margin:0;max-width:18ch;color:var(--ink)}
.dek{font-size:clamp(17px,1.5vw,20px);line-height:1.65;color:var(--ink-2);max-width:62ch;margin:22px 0 0;font-weight:400}
.meta-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));margin-top:32px;border-top:1px solid var(--line-strong);border-bottom:1px solid var(--line-strong)}
.meta-item{padding:16px 20px 16px 0;border-left:1px solid var(--line)}
.meta-item:first-child{border-left:0;padding-left:0}
.meta-item dt{font-size:10.5px;letter-spacing:.14em;text-transform:uppercase;color:var(--muted);font-weight:600;margin-bottom:5px}
.meta-item dd{margin:0;font-size:14px;font-weight:500;color:var(--ink)}
.status-pill{display:inline-block;font-size:11px;font-weight:700;letter-spacing:.08em;padding:3px 10px;border-radius:999px;background:var(--accent-soft);color:var(--accent-2)}
.hero-actions{display:flex;align-items:center;gap:22px;margin-top:26px}
.text-link{font-size:14px;font-weight:500;color:var(--ink);border:0;display:inline-flex;align-items:center;gap:8px}
.text-link:hover{color:var(--accent);border:0}
.docmeta{margin-top:22px;max-width:80ch;font-size:12.5px;line-height:1.7;color:var(--muted)}
.docmeta p{margin:3px 0}
.docmeta code{font-family:var(--mono);font-size:11.5px;background:rgba(27,25,23,.05);padding:1px 5px;border-radius:4px;color:var(--ink-2)}

/* ---------- layout ---------- */
.page{max-width:var(--maxw);margin:0 auto;padding:56px 32px 110px;display:grid;grid-template-columns:236px minmax(0,840px);gap:58px;justify-content:center}
aside.toc{position:relative}
.toc-inner{position:sticky;top:88px;max-height:calc(100vh - 110px);overflow:auto;padding-right:6px}
.toc-label{font-size:10.5px;letter-spacing:.16em;text-transform:uppercase;color:var(--muted);font-weight:700;margin:0 0 14px}
aside.toc ul{list-style:none;margin:0;padding:0}
aside.toc ul ul{padding-left:12px;margin:2px 0 6px}
aside.toc li{margin:0}
aside.toc a{display:block;padding:5px 10px;border-left:2px solid transparent;color:var(--muted);font-size:13px;line-height:1.5;border-bottom:0;border-radius:0 6px 6px 0;transition:color .15s,border-color .15s,background .15s}
aside.toc a:hover{color:var(--ink);background:rgba(27,25,23,.035);border-bottom:0}
aside.toc a.active{color:var(--accent-2);border-left-color:var(--accent);background:var(--accent-wash);font-weight:600}
.toc-mobile{display:none}

.article-col{min-width:0}
article.content{background:var(--surface);border:1px solid var(--line);border-radius:20px;padding:clamp(28px,4.6vw,68px);box-shadow:0 1px 0 rgba(27,25,23,.03),0 18px 50px -30px rgba(27,25,23,.18)}
.content{font-size:16.5px;line-height:1.85}
.content h2{font-family:var(--serif);font-weight:500;font-size:clamp(26px,2.7vw,34px);line-height:1.25;letter-spacing:-.018em;margin:64px 0 18px;padding-top:28px;border-top:1px solid var(--line);scroll-margin-top:84px}
.content h2:first-child{margin-top:0;padding-top:0;border-top:0}
.content h3{font-family:var(--sans);font-weight:600;font-size:18.5px;line-height:1.45;letter-spacing:-.006em;margin:34px 0 10px;scroll-margin-top:84px;color:var(--ink)}
.content h4{font-size:15px;font-weight:650;margin:24px 0 6px;color:var(--ink)}
.content p{margin:13px 0;color:var(--ink-2)}
.content strong{font-weight:650;color:var(--ink)}
.content em{font-style:italic}
.content ul,.content ol{margin:12px 0;padding-left:1.35em}
.content li{margin:5px 0;color:var(--ink-2)}
.content li::marker{color:var(--line-strong)}
.content hr{border:0;border-top:1px solid var(--line);margin:46px 0}
.content code{font-family:var(--mono);font-size:.86em;background:#f4efe6;color:#7a3b24;padding:2px 6px;border-radius:5px;word-break:break-word}
.content pre{position:relative;background:var(--code-bg);color:var(--code-ink);border:1px solid #322d27;border-radius:14px;padding:22px 22px;overflow-x:auto;line-height:1.66;margin:22px 0;box-shadow:0 10px 30px -24px rgba(0,0,0,.5)}
.content pre code{background:transparent;color:inherit;padding:0;font-size:12.5px;border-radius:0}
.copy-btn{position:absolute;top:10px;right:10px;font:500 11px/1 var(--sans);color:#cfc7b9;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.14);border-radius:6px;padding:5px 9px;cursor:pointer;opacity:0;transition:opacity .15s,color .15s,border-color .15s}
pre:hover .copy-btn{opacity:1}
.copy-btn:hover{color:#fff;border-color:rgba(255,255,255,.35)}
.content blockquote{margin:24px 0;padding:18px 22px;background:var(--accent-wash);border-left:3px solid var(--accent);border-radius:0 12px 12px 0;color:var(--ink-2)}
.content blockquote p{margin:7px 0;color:var(--ink-2)}
.content blockquote p:first-child{margin-top:0}
.content blockquote p:last-child{margin-bottom:0}

.table-wrap{margin:22px 0;overflow-x:auto;border-top:1.5px solid var(--ink);border-bottom:1.5px solid var(--ink)}
.content table{width:100%;border-collapse:collapse;font-size:14px;min-width:680px}
.content th{font-family:var(--sans);font-size:10.5px;font-weight:700;letter-spacing:.09em;text-transform:uppercase;color:var(--muted);text-align:left;vertical-align:bottom;padding:12px 16px;border-bottom:1px solid var(--line-strong);white-space:nowrap;background:transparent}
.content td{padding:14px 16px;border-bottom:1px solid var(--line);vertical-align:top;color:var(--ink-2);line-height:1.65}
.content tbody tr:last-child td{border-bottom:0}
.content tbody tr:hover td{background:var(--accent-wash)}
.content th code,.content td code{font-size:12px;white-space:nowrap}
.anchor{margin-left:.4em;font-size:.62em;color:var(--accent);border:0;opacity:0;transition:opacity .15s;font-weight:400}
h2:hover .anchor,h3:hover .anchor{opacity:1;border:0}
.anchor:hover{border:0;color:var(--accent-2)}

.article-footer{margin-top:34px;padding:22px 4px 0;border-top:1px solid var(--line);display:flex;justify-content:space-between;gap:20px;color:var(--muted);font-size:12px;line-height:1.6}
.article-footer b{color:var(--ink);font-weight:600}
.to-top{position:fixed;right:26px;bottom:26px;width:42px;height:42px;border-radius:50%;border:1px solid var(--line-strong);background:var(--surface);color:var(--ink);font-size:16px;cursor:pointer;box-shadow:0 8px 24px -12px rgba(27,25,23,.4);opacity:0;transform:translateY(8px);pointer-events:none;transition:opacity .2s,transform .2s,background .2s}
.to-top.visible{opacity:1;transform:none;pointer-events:auto}
.to-top:hover{background:var(--ink);color:#fff;border-color:var(--ink)}

@media (max-width:1080px){
  .page{grid-template-columns:minmax(0,820px);gap:24px;padding:34px 20px 80px}
  aside.toc{display:none}
  .toc-mobile{display:block;background:var(--surface);border:1px solid var(--line);border-radius:14px;padding:0 18px;margin-bottom:20px}
  .toc-mobile summary{cursor:pointer;font-weight:600;font-size:13.5px;padding:14px 0;list-style:none}
  .toc-mobile summary::-webkit-details-marker{display:none}
  .toc-mobile summary::after{content:"＋";float:right;color:var(--muted)}
  .toc-mobile[open] summary::after{content:"－"}
  .toc-mobile ul{list-style:none;margin:0 0 12px;padding:0}
  .toc-mobile ul ul{padding-left:14px}
  .toc-mobile a{display:block;padding:4px 0;font-size:13px;border:0;color:var(--muted)}
  .meta-grid{grid-template-columns:repeat(2,minmax(0,1fr))}
  .meta-item:nth-child(3){border-left:0;padding-left:0}
  .hero-inner{padding:52px 20px 36px}
  .site-header-inner{padding:0 18px;height:56px}
  .header-meta{display:none}
}
@media (max-width:560px){
  .hero h1{font-size:38px}
  .content{font-size:16px;border-radius:14px}
  .content h2{font-size:25px}
  .article-footer{flex-direction:column}
}

@media print{
  @page{size:A4;margin:15mm}
  body{background:#fff;color:#000;font-size:10.5pt}
  .site-header,.progress,aside.toc,.toc-mobile,.to-top,.hero-actions,.header-actions,.copy-btn,.article-footer{display:none!important}
  .hero{background:#fff;border:0}
  .hero-inner{max-width:none;padding:0 0 18px}
  .hero h1{font-size:30pt;max-width:none}
  .dek{font-size:12pt;margin-top:10px}
  .meta-grid{margin-top:18px}
  .page{display:block;max-width:none;padding:0}
  article.content{border:0;box-shadow:none;border-radius:0;padding:0;background:#fff}
  .content h2{break-after:avoid;border-top:0;padding-top:0;margin-top:24pt}
  .content h3{break-after:avoid}
  .content table{min-width:0;font-size:8.5pt}
  .content th,.content td{padding:5pt 7pt}
  .table-wrap,.content pre,.content blockquote,.content table{break-inside:avoid}
  .content pre{background:#f4f4f4;color:#111;border:1px solid #ddd;box-shadow:none}
  .content a{color:#000;border:0}
  .content code{background:#f2f2f2;color:#111}
}
@media (prefers-reduced-motion:reduce){html{scroll-behavior:auto}*{transition:none!important;animation:none!important}}
</style>
</head>
<body>
<a class="skip" href="#main-content">跳到正文</a>
<div class="progress" id="progress"></div>
<header class="site-header">
  <div class="site-header-inner">
    <a class="brand" href="#top">
      <span class="brand-mark">GSC</span>
      <span class="brand-divider"></span>
      <span class="brand-label">Design Document</span>
    </a>
    <div class="header-actions">
      <span class="header-meta">v3 · __DATE__</span>
      <button class="btn small" onclick="window.print()">打印 / PDF</button>
    </div>
  </div>
</header>

<main id="top">
  <section class="hero">
    <div class="hero-inner">
      <p class="eyebrow">__KICKER__</p>
      <h1>__TITLE__</h1>
      __DEK__
      <div class="meta-grid">__METAGRID__</div>
      <div class="hero-actions">
        <button class="btn btn-primary" onclick="window.print()">保存为 PDF</button>
        <a class="text-link" href="#main-content">开始阅读 <span aria-hidden="true">↓</span></a>
      </div>
      <div class="docmeta">__DOCMETA__</div>
    </div>
  </section>

  <div class="page">
    <aside class="toc"><div class="toc-inner"><p class="toc-label">On this page</p>__TOC__</div></aside>
    <div class="article-col">
      <details class="toc-mobile"><summary>本页目录</summary>__TOC__</details>
      <article class="content" id="main-content">__BODY__</article>
      <footer class="article-footer">
        <span>__FOOTER__</span>
        <span>由 <b>__SOURCE__</b> 生成 · __DATE__</span>
      </footer>
    </div>
  </div>
</main>

<button class="to-top" id="toTop" aria-label="回到顶部">↑</button>
<script>
(function(){
  var bar=document.getElementById('progress');
  var toTop=document.getElementById('toTop');
  function onScroll(){
    var h=document.documentElement, max=h.scrollHeight-h.clientHeight;
    bar.style.width=(max>0?h.scrollTop/max*100:0)+'%';
    if(h.scrollTop>640){toTop.classList.add('visible')}else{toTop.classList.remove('visible')}
  }
  document.addEventListener('scroll',onScroll,{passive:true});onScroll();
  toTop.addEventListener('click',function(){window.scrollTo({top:0,behavior:'smooth'})});

  // heading anchors
  document.querySelectorAll('.content h2, .content h3').forEach(function(h){
    if(!h.id)return;
    var a=document.createElement('a');
    a.href='#'+h.id;a.className='anchor';a.textContent='#';a.setAttribute('aria-label','链接到本节');
    h.appendChild(a);
  });

  // code copy buttons
  document.querySelectorAll('.content pre').forEach(function(pre){
    var btn=document.createElement('button');
    btn.className='copy-btn';btn.type='button';btn.textContent='复制';
    btn.addEventListener('click',function(){
      var code=pre.querySelector('code');var text=code?code.innerText:pre.innerText;
      if(navigator.clipboard){navigator.clipboard.writeText(text).then(function(){btn.textContent='已复制';setTimeout(function(){btn.textContent='复制'},1400)})}
    });
    pre.appendChild(btn);
  });

  // active TOC
  var links=Array.prototype.slice.call(document.querySelectorAll('aside.toc a'));
  var map={};
  links.forEach(function(a){
    var id=decodeURIComponent((a.getAttribute('href')||'').slice(1));
    var el=document.getElementById(id);if(el&&!map[id])map[id]=a;
  });
  if('IntersectionObserver' in window){
    var obs=new IntersectionObserver(function(entries){
      entries.forEach(function(e){
        if(e.isIntersecting&&map[e.target.id]){
          links.forEach(function(x){x.classList.remove('active')});
          map[e.target.id].classList.add('active');
        }
      });
    },{rootMargin:'-12% 0px -72% 0px',threshold:0});
    Object.keys(map).forEach(function(id){var el=document.getElementById(id);if(el)obs.observe(el)});
  }
  // close mobile toc after click
  document.querySelectorAll('.toc-mobile a').forEach(function(a){
    a.addEventListener('click',function(){var d=a.closest('details');if(d)d.open=false});
  });
})();
</script>
</body>
</html>
"""


def inline_md(text: str) -> str:
    out = html_lib.escape(text)
    out = re.sub(r"`([^`]+)`", r"<code>\1</code>", out)
    out = re.sub(r"\*\*([^*]+)\*\*", r"<strong>\1</strong>", out)
    return out


def split_front_matter(text: str):
    lines = text.splitlines()
    title = ""
    start = 0
    for i, line in enumerate(lines):
        if line.startswith("# "):
            title = line[2:].strip()
            start = i + 1
            break
    while start < len(lines) and not lines[start].strip():
        start += 1
    meta = []
    while start < len(lines) and lines[start].lstrip().startswith(">"):
        raw = lines[start].lstrip()
        raw = raw[1:].strip() if raw.startswith(">") else raw
        if raw:
            meta.append(raw)
        start += 1
    body = "\n".join(lines[start:]).lstrip("\n")
    body = re.sub(r"^(?:\s*---\s*\n)+", "", body, count=1)
    return title, meta, body


def doc_stats(body_md: str):
    sections = len(re.findall(r"^##\s+", body_md, re.M))
    tables = len(re.findall(r"^\|[\s:|-]+\|$", body_md, re.M))
    refs = len(re.findall(r"\*\*\[L\d+\]\*\*", body_md))
    cjk = len(re.findall(r"[\u4e00-\u9fff]", body_md))
    words = len(re.findall(r"[A-Za-z0-9]+", body_md))
    minutes = max(1, round(cjk / 380 + words / 220))
    return {"sections": sections, "tables": tables, "refs": refs, "minutes": minutes}


def build(md_path: Path, out_path: Path, kicker: str, dek: str, footer: str) -> None:
    source = md_path.read_text(encoding="utf-8")
    title, meta, body_md = split_front_matter(source)
    if " — " in title:
        title = title.split(" — ", 1)[1].strip()
    elif " - " in title:
        title = title.split(" - ", 1)[1].strip()

    md = markdown.Markdown(
        extensions=["extra", "toc", "sane_lists"],
        extension_configs={"toc": {"permalink": False, "toc_depth": "2-3"}},
    )
    body_html = md.convert(body_md)
    body_html = re.sub(r"<table>(.*?)</table>", r'<div class="table-wrap"><table>\1</table></div>', body_html, flags=re.S)
    toc_html = getattr(md, "toc", "")

    stats = doc_stats(body_md)
    status = "PROPOSED" if re.search(r"\bPROPOSED\b", "\n".join(meta)) else ""
    date_match = re.search(r"(20\d{2}-\d{2}-\d{2})", "\n".join(meta))
    date = date_match.group(1) if date_match else ""

    meta_items = []
    if status:
        meta_items.append(('状态', f'<span class="status-pill">{status}</span>'))
    if date:
        meta_items.append(('日期', html_lib.escape(date)))
    meta_items.append(('规模', f'{stats["sections"]} 节 · {stats["tables"]} 表'))
    meta_items.append(('文献 / 阅读', f'{stats["refs"]} 篇 · 约 {stats["minutes"]} 分钟'))
    metagrid = "".join(
        f'<div class="meta-item"><dt>{k}</dt><dd>{v}</dd></div>' for k, v in meta_items
    )
    dek_html = f'<p class="dek">{inline_md(dek)}</p>' if dek else ""
    docmeta = "".join(f"<p>{inline_md(m)}</p>" for m in meta)

    html_out = TEMPLATE
    html_out = html_out.replace("__TITLE__", html_lib.escape(title))
    html_out = html_out.replace("__KICKER__", html_lib.escape(kicker))
    html_out = html_out.replace("__DEK__", dek_html)
    html_out = html_out.replace("__METAGRID__", metagrid)
    html_out = html_out.replace("__DOCMETA__", docmeta)
    html_out = html_out.replace("__TOC__", toc_html)
    html_out = html_out.replace("__BODY__", body_html)
    html_out = html_out.replace("__SOURCE__", html_lib.escape(md_path.name))
    html_out = html_out.replace("__DATE__", html_lib.escape(date))
    html_out = html_out.replace("__FOOTER__", inline_md(footer))
    out_path.write_text(html_out, encoding="utf-8")


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("input", type=Path)
    ap.add_argument("-o", "--output", type=Path, required=True)
    ap.add_argument("--kicker", default="GSC · Conversation Workspace")
    ap.add_argument("--dek", default="")
    ap.add_argument("--footer", default="GSC — Give Information a Persistent Identity.")
    args = ap.parse_args()
    build(args.input, args.output, args.kicker, args.dek, args.footer)
    print(f"wrote {args.output} ({args.output.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
