import './style.css';
import { Game } from './core/Game.js';

const canvas = document.getElementById('game-canvas');
if (!(canvas instanceof HTMLCanvasElement)) {
  throw new Error('Missing #game-canvas element.');
}

const game = new Game(canvas);
if (import.meta.env.DEV) {
  window.__PADMA__ = game;
}
game.init().catch((err) => {
  console.error('Failed to initialize Project Padma:', err);
});
