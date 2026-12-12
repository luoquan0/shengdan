import { createStarlightScene } from './scene.js';
import { THEMES } from './config.js';

// Keep the dedication out of plain sight without sending it to a server.
export function giftHash({theme, name}) {
  const bytes = new TextEncoder().encode(JSON.stringify([theme, name]));
  const token = btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `#gift=1.${token}`;
}

export function readGift(data) {
  const params = new URLSearchParams(data);
  let theme = params.get('gift');
  let name = params.get('to') || '';
  if (theme?.startsWith('1.')) {
    try {
      const token = theme.slice(2);
      if (!/^[A-Za-z0-9_-]{1,512}$/.test(token)) throw Error('Invalid gift');
      const binary = atob(token.replace(/-/g, '+').replace(/_/g, '/'));
      const bytes = Uint8Array.from(binary, c => c.charCodeAt(0));
      const pair = JSON.parse(new TextDecoder('utf-8', {fatal:true}).decode(bytes));
      if (!Array.isArray(pair) || pair.length !== 2 || !pair.every(v => typeof v === 'string')) {
        throw Error('Invalid gift');
      }
      [theme, name] = pair;
    } catch {
      return {theme:'silver', name:''};
    }
  }
  return {
    theme: Object.hasOwn(THEMES, theme) ? theme : 'silver',
    name: name.replace(/[\r\n\t]/g, ' ').trim().slice(0, 32),
  };
}

export function createLettering() {
  const name = document.getElementById('dedication');
  const title = document.getElementById('greeting');
  function fit() {
    const max = Math.min(innerWidth - 32, innerHeight * .72);
    for (const line of [title, name]) {
      if (line.hidden) continue;
      line.style.fontSize = '';
      const width = line.offsetWidth;
      if (width > max) line.style.fontSize = `${parseFloat(getComputedStyle(line).fontSize)*max/width}px`;
    }
  }
  window.addEventListener('resize', fit);
  document.fonts.addEventListener('loadingdone', fit);
  return text => {
    name.textContent = text.trim();
    name.hidden = !name.textContent;
    fit();
  };
}

export function openGift(data) {
  const canvas = document.getElementById('canvas-container');
  const app = createStarlightScene(canvas);
  const write = createLettering();
  function load(value) {
    const gift = readGift(value);
    if (location.hash.startsWith('#gift=') && new URLSearchParams(value).has('to')) {
      history.replaceState(history.state, '', giftHash(gift));
    }
    write(gift.name);
    app.setTheme(gift.theme);
    app.replayIntro();
  }
  load(data);
  window.addEventListener('hashchange', () => {
    if (location.hash.startsWith('#gift=')) load(location.hash.slice(1));
    else location.reload();
  });
  document.getElementById('replayBtn').onclick = app.replayIntro;
  canvas.onpointerdown = e => canvas.setPointerCapture(e.pointerId);
  canvas.onpointermove = e => {
    if (canvas.hasPointerCapture(e.pointerId)) app.ctrl.targetRotY += e.movementX * .0065;
  };
}
