import './style.css';
import { Game } from './core/Game.js';

const canvas = document.getElementById('game-canvas');
if (!(canvas instanceof HTMLCanvasElement)) {
  throw new Error('Missing #game-canvas element.');
}

function hasWebGL(el) {
  try {
    return Boolean(el.getContext('webgl2') || el.getContext('webgl') || el.getContext('experimental-webgl'));
  } catch {
    return false;
  }
}

if (!hasWebGL(canvas)) {
  const root = document.getElementById('ui-root') ?? document.body;
  root.innerHTML = `
    <div class="menu-overlay ui-interactive">
      <div class="menu-card">
        <h1 class="menu-title">WebGL Required</h1>
        <p class="menu-subtitle">Project Padma requires a browser with WebGL enabled (Chrome, Edge, or Firefox). Please enable hardware acceleration or WebGL and reload.</p>
      </div>
    </div>
  `;
} else {
  const game = new Game(canvas);
  if (import.meta.env.DEV) {
    window.__PADMA__ = game;
  }
  game.init().catch((err) => {
    console.error('Failed to initialize Project Padma:', err);
  });
}
