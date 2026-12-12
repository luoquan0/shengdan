// Only bundle the viewer's module graph. The editor, photo store and camera stay out.
const root = new URL('../', import.meta.url);
const release = new URL(import.meta.url).search;
const modules = [
  'vendor/three/three.module.js',
  ...['EffectComposer','MaskPass','Pass','RenderPass','ShaderPass','UnrealBloomPass']
    .map(n => `vendor/three/examples/jsm/postprocessing/${n}.js`),
  ...['CopyShader','LuminosityHighPassShader'].map(n => `vendor/three/examples/jsm/shaders/${n}.js`),
  ...['config','effects','frost','aurora','pine','gift-view','santa','scene','shaders'].map(n => `js/${n}.js`),
];

async function asset(path) {
  // fetch 不走 import map，打包时也要请求页面当前使用的脚本和样式。
  const url = new URL(path, root);
  if (path.startsWith('js/') || path === 'style.css') url.search = release;
  const res = await fetch(url);
  if (!res.ok) throw Error(path);
  return res;
}

function dataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

async function embedModule(path) {
  const source = await (await asset(path)).text();
  // Data URLs have no base directory. Resolve relative imports before embedding.
  const code = source.replace(/(\bfrom\s+)(['"])(\.{1,2}\/[^'"]+|three(?:\/addons\/[^'"]+)?)\2/g,
    (_, prefix, quote, spec) => {
      const file = spec === 'three' ? modules[0] : spec.startsWith('three/addons/')
        ? spec.replace('three/addons/', 'vendor/three/examples/jsm/')
        : new URL(spec, new URL(path, root)).href.slice(root.href.length);
      if (!modules.includes(file)) throw Error(`Missing module ${file}`);
      return `${prefix}'card/${file}'`;
    });
  return [`card/${path}`, await dataUrl(new Blob([code], { type: 'text/javascript' }))];
}

async function embedStyle() {
  let css = await (await asset('style.css')).text();
  const fonts = [...css.matchAll(/url\("([^"]+\.woff2)"\)/g)];
  await Promise.all(fonts.map(async ([, path]) => {
    const font = await (await asset(path)).blob();
    const url = await dataUrl(font);
    css = css.replace(path, url);
  }));
  return css;
}

export async function downloadGift(params) {
  const [entries, css, licenses] = await Promise.all([
    Promise.all(modules.map(embedModule)),
    embedStyle(),
    Promise.all(['LICENSE','assets/LICENSE','assets/yellowtail/LICENSE','assets/ma-shan-zheng/LICENSE']
      .map(async path => (await asset(path)).text())),
  ]);
  const importMap = JSON.stringify({ imports: Object.fromEntries(entries) });
  const html = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Merry Christmas</title><style>${css}</style>
    <script type="importmap">${importMap}</script></head><body class="gift-view">
    <div id="canvas-container"></div><header class="top-header">
    <span id="greeting">Merry Christmas</span><span id="dedication" dir="auto" hidden></span></header>
    <nav class="bottom-bar"><button id="replayBtn" class="orb-btn" title="重播">↻</button></nav>
    <script type="module">import {openGift} from 'card/js/gift-view.js';
    openGift(${JSON.stringify(params.toString())});</script>
    <script type="text/plain">Three.js Copyright 2010-2023 Three.js Authors (MIT)
    ${licenses.join('\n')}</script></body></html>`;
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' }));
  const name = params.get('to').replace(/[<>:"/\\|?*\x00-\x1f]/g, '').trim();
  a.download = name ? `Merry Christmas - ${name}.html` : 'Merry Christmas.html';
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
