// Overlays for the「如果十天干有不同状态」series (one 天干, five 五行 states).
// Usage: node states_titles.js OUT_DIR CONFIG_JSON
// CONFIG_JSON: {"gan":"壬","color":"#1c6fd8","icon":"wave"|"sun","pian":"壬水篇","pian_en":"Ren · Yang Water",
//   "states":[{"zh":"金多水浊","tag":"反生","en":"Too much Metal muddies the water"}, ...],
//   "disc_en":"..."}           # tag / en / pian_en / disc_en are optional (English subtitles for Facebook etc.)
// Writes (1920x1080 transparent PNGs):
//   title_000..title_NNN.png  title card reveal (dark band + coloured headline + English + 篇名), last frame = static
//   chrome.png                top-left notice + bottom disclaimer (whole video)
//   badge.png                 white rounded badge with the 天干 character + small icon (state part only)
//   label_K.png               centred "-木多火塞-" per state
// Fonts: tools/fonts/NotoSerifSC-Black.ttf (headline, labels), NotoSansSC-Bold.ttf (small text).
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const [out, cfgPath] = process.argv.slice(2);
const CFG = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
const { gan, color: ganColor, pian, states } = CFG;
const FONTS = path.resolve(__dirname, '../../../../tools/fonts');
fs.mkdirSync(out, { recursive: true });

const css = `
@font-face{font-family:HeadSerif;src:url(file://${FONTS}/NotoSerifSC-Black.ttf)}
@font-face{font-family:PF;font-style:italic;src:url(file://${FONTS}/playfair-display-latin-400-italic.woff2)}
@font-face{font-family:PF;font-weight:700;src:url(file://${FONTS}/playfair-display-latin-700-normal.woff2)}
@font-face{font-family:Sans;src:url(file://${FONTS}/NotoSansSC-Bold.ttf)}
html,body{margin:0;width:1920px;height:1080px;background:transparent;overflow:hidden}
.abs{position:absolute}
.band{left:0;right:0;top:348px;height:345px;background:linear-gradient(180deg,rgba(8,18,32,.50),rgba(8,18,32,.62) 50%,rgba(8,18,32,.50))}
.line{left:0;right:0;text-align:center;font-family:HeadSerif;color:#fff;white-space:nowrap}
.l1{top:385px;font-size:104px;letter-spacing:.21em;padding-left:.21em}
.l2{top:520px;font-size:74px;letter-spacing:.17em;padding-left:.17em}
.en{top:638px;font-family:PF,Georgia,serif;font-size:27px;letter-spacing:.47em;font-weight:bold}
.pian{top:808px;font-family:Sans;font-size:32px;letter-spacing:.05em;font-weight:500}
.ch{display:inline-block;text-shadow:0 0 18px rgba(0,0,0,.55),0 3px 6px rgba(0,0,0,.6)}
.y{color:#ffd61c}.r{color:#ff2a2a}
.g{background:linear-gradient(180deg,#f2feff 5%,#7ff0ff 45%,#28c8e0);-webkit-background-clip:text;color:transparent;text-shadow:none;
   filter:drop-shadow(0 3px 5px rgba(0,0,0,.6))}
.notice{left:6px;top:10px;font-family:HeadSerif;font-size:27px;color:#fff;text-shadow:0 0 6px rgba(0,0,0,.8)}
.disc{left:0;right:0;top:906px;text-align:center;font-family:Sans;font-size:17.5px;line-height:19px;color:#fff;
      text-shadow:0 0 4px rgba(0,0,0,.9),0 0 2px #000}
.badge{left:16px;top:56px;width:180px;height:170px;border-radius:22px;background:#fbfbfb;box-shadow:0 2px 10px rgba(0,0,0,.35)}
.badge .c{position:absolute;left:28px;top:22px;font-family:Sans;font-size:104px;line-height:120px;color:${ganColor}}
.badge svg{position:absolute;left:122px;top:62px}
.label{left:0;right:0;top:500px;text-align:center;font-family:HeadSerif;font-size:66px;color:#fff;letter-spacing:.04em;
       text-shadow:0 0 3px rgba(0,0,0,.95),0 0 8px rgba(0,0,0,.85),0 0 22px rgba(0,0,0,.7),0 2px 4px rgba(0,0,0,.9)}
.plate{left:460px;right:460px;top:470px;height:210px;
       background:radial-gradient(ellipse at center,rgba(0,0,0,.42) 0%,rgba(0,0,0,.28) 45%,rgba(0,0,0,0) 72%)}
.sub{left:0;right:0;top:606px;text-align:center;white-space:nowrap;
     text-shadow:0 0 3px rgba(0,0,0,.95),0 0 10px rgba(0,0,0,.8),0 0 20px rgba(0,0,0,.6)}
.sub .tag{font-family:HeadSerif;font-size:27px;color:#f1d08a;letter-spacing:.32em;vertical-align:middle}
.sub .dot{display:inline-block;width:6px;height:6px;border-radius:3px;background:#f1d08a;margin:0 18px 0 10px;vertical-align:middle}
.sub .enl{font-family:PF;font-style:italic;font-size:31px;color:rgba(255,255,255,.93);letter-spacing:.03em;vertical-align:middle}
.pian-en{top:852px;font-family:PF;font-style:italic;font-size:24px;letter-spacing:.12em;color:rgba(255,255,255,.88)}
.disc .den{font-family:PF;font-style:italic;font-size:16px;letter-spacing:.02em;opacity:.9}
`;
const ICONS = {
  sun: `<svg width="46" height="46" viewBox="-23 -23 46 46"><g stroke="#ff8a00" stroke-width="3.2" stroke-linecap="round">
${[...Array(8)].map((_, i) => { const a = i * Math.PI / 4; return `<line x1="${(13 * Math.cos(a)).toFixed(1)}" y1="${(13 * Math.sin(a)).toFixed(1)}" x2="${(20 * Math.cos(a)).toFixed(1)}" y2="${(20 * Math.sin(a)).toFixed(1)}"/>`; }).join('')}
</g><circle r="9.5" fill="#ff5a00"/><circle r="6" fill="#ffb000"/></svg>`,
  wave: `<svg width="48" height="46" viewBox="0 0 48 46"><g fill="none" stroke-linecap="round" stroke-width="4">
<path d="M3 16 q5.5 -7 11 0 t11 0 t11 0 t9 0" stroke="#2a8cf0"/><path d="M3 28 q5.5 -7 11 0 t11 0 t11 0 t9 0" stroke="#1565c8"/>
<path d="M3 40 q5.5 -7 11 0 t11 0 t11 0 t9 0" stroke="#0d4a9e"/></g></svg>`,
};

// headline pieces: [text, class]
const L1 = [['如果', ''], ['十天干', 'y'], ['有', ''], ['不同状态', 'g']];
const L2 = [['请参考以下', ''], ['几种情况', 'r'], ['：', '']];
const EN = 'Take stock of the different states of ten days';
const chars = (pieces) => pieces.flatMap(([t, c]) => [...t].map(ch => `<span class="ch ${c}">${ch}</span>`)).join('');
const enChars = [...EN].map(ch => `<span class="ch">${ch === ' ' ? '&nbsp;' : ch}</span>`).join('');

const titleHtml = `<div class="abs band" id="band"></div>
<div class="abs line l1" id="l1">${chars(L1)}</div><div class="abs line l2" id="l2">${chars(L2)}</div>
<div class="abs line en" id="en">${enChars}</div><div class="abs line pian" id="pian">${pian}</div>
${CFG.pian_en ? `<div class="abs line pian-en" id="pianen">${CFG.pian_en}</div>` : ''}`;

(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
  // setContent runs on about:blank, which cannot load file:// fonts; navigate to a real file instead
  const tmp = path.join(out, '_page.html');
  const load = async (html) => { fs.writeFileSync(tmp, `<html><head><meta charset="utf-8"><style>${css}</style></head><body>${html}</body></html>`);
    await p.goto('file://' + tmp); await p.evaluate(() => document.fonts.ready); };
  const shot = async (html, f) => {
    await load(html);
    await p.screenshot({ path: path.join(out, f), omitBackground: true });
  };
  // title reveal: each character fades in from blur + wide spacing, staggered left to right (like the reference)
  await load(titleHtml);
  const N = 40; // frames of reveal at 30fps
  for (let f = 0; f <= N; f++) {
    await p.evaluate(({ f, N }) => {
      const ease = x => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
      const band = document.getElementById('band'); band.style.opacity = ease(f / 8);
      const rows = [['l1', 2, 20], ['l2', 8, 20], ['en', 14, 20]];
      for (const [id, start, span] of rows) {
        const cs = [...document.getElementById(id).children];
        cs.forEach((c, i) => {
          const t0 = start + span * 0.6 * i / cs.length, k = ease((f - t0) / (span * 0.5));
          c.style.opacity = k; c.style.filter = (c.classList.contains('g') ? 'drop-shadow(0 3px 5px rgba(0,0,0,.6)) ' : '') + `blur(${(1 - k) * 14}px)`;
          c.style.transform = `translateX(${(1 - k) * (i - cs.length / 2) * 9}px)`;
        });
      }
      const pi = document.getElementById('pian'); const k = ease((f - 24) / 12);
      pi.style.opacity = k; pi.style.filter = `blur(${(1 - k) * 8}px)`;
      const pe = document.getElementById('pianen');
      if (pe) { const k2 = ease((f - 28) / 12); pe.style.opacity = k2; pe.style.filter = `blur(${(1 - k2) * 8}px)`; }
    }, { f, N });
    await p.screenshot({ path: path.join(out, `title_${String(f).padStart(3, '0')}.png`), omitBackground: true });
  }
  fs.writeFileSync(path.join(out, 'title_frames.txt'), String(N + 1));
  await shot(`<div class="abs notice">内容仅供娱乐参考<span style="opacity:.7;margin:0 8px">|</span>无不良引导</div>
<div class="abs disc">🔔免责声明：<br>本账号所有视频仅做中华传统国学、古籍哲思文化分享。<br>
视频中十天干五行相关内容，属于古人的意象比喻文化，不属于命理解读，不预测吉凶祸福，不做运势测算，<br>没有改运指导作用。${CFG.disc_en ? `<br><span class="den">${CFG.disc_en}</span>` : ''}</div>`, 'chrome.png');
  await shot(`<div class="abs badge"><div class="c">${gan}</div>${ICONS[CFG.icon || 'sun']}</div>`, 'badge.png');
  for (let i = 0; i < states.length; i++) {
    const st = states[i], sub = (st.tag || st.en) ? `<div class="abs sub">${st.tag ? `<span class="tag">${st.tag}</span>` : ''}${st.tag && st.en ? '<span class="dot"></span>' : ''}${st.en ? `<span class="enl">${st.en}</span>` : ''}</div>` : '';
    await shot(`${sub ? '<div class="abs plate"></div>' : ''}<div class="abs label">-${st.zh}-</div>${sub}`, `label_${i}.png`);
  }
  fs.unlinkSync(tmp); await b.close(); console.log('ok', out);
})();
