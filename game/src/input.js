// Mouse and keyboard input, translated into game coordinates.
// The canvas is letterboxed to 1280x800; clicks are unscaled here so
// the controller only ever thinks in logical pixels.

import { VIEW } from './config.js';

export function fitCanvas(canvas) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
  canvas.width = Math.round(VIEW.width * dpr);
  canvas.height = Math.round(VIEW.height * dpr);
  canvas.style.width = `${Math.round(VIEW.width * scale)}px`;
  canvas.style.height = `${Math.round(VIEW.height * scale)}px`;
  canvas.style.position = 'fixed';
  canvas.style.left = `${Math.round((window.innerWidth - VIEW.width * scale) / 2)}px`;
  canvas.style.top = `${Math.round((window.innerHeight - VIEW.height * scale) / 2)}px`;
  return dpr;
}

export function attachInput(canvas, handlers) {
  const toGame = (event) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * VIEW.width,
      y: ((event.clientY - rect.top) / rect.height) * VIEW.height,
    };
  };
  canvas.addEventListener('pointermove', (event) => handlers.onMove(toGame(event)));
  canvas.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    handlers.onClick(toGame(event));
  });
  window.addEventListener('keydown', (event) => {
    if (['Tab', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) {
      event.preventDefault();
    }
    handlers.onKey(event.code);
  });
  window.addEventListener('resize', () => handlers.onResize());
}
