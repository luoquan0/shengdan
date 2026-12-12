import { createStarlightScene } from './scene.js';
import { THEMES } from './config.js';

export function readGift(data) {
  const params = new URLSearchParams(data);
  const theme = params.get('gift');
  return {
    theme: Object.hasOwn(THEMES, theme) ? theme : 'silver',
    name: (params.get('to') || '').replace(/[\r\n\t]/g, ' ').trim().slice(0, 32),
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
