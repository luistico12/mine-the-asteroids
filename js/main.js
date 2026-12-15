import { createSpace } from './render/scene.js';
import { Game } from './game.js';
import { UI } from './ui.js';
import { AudioBus } from './audio.js';
import { Net } from './net.js';
import { loadSave, saveToStorage } from './core/save.js';

const save = loadSave();
const persist = () => saveToStorage(save);
const audio = new AudioBus(save.settings);
const net = new Net({ save, persist });

const bootOverlay = document.querySelector('.overlay[data-screen="boot"]');

function showBootError(message) {
  if (!bootOverlay) return;
  const text = bootOverlay.querySelector('[data-bind="boot-message"]');
  if (text) text.textContent = message;
  bootOverlay.hidden = false;
}

let space;
try {
  space = createSpace(document.getElementById('viewport'), { quality: save.settings.quality });
} catch (error) {
  showBootError(error instanceof Error ? error.message : 'WebGL2 fehlt.');
  throw error;
}

const game = new Game({ space, save, persist, audio, net });
const ui = new UI({ game, save, persist, audio, net });
game.attachUI(ui);
game.start();
window.__miner = { game, ui, save, net, space };

net.init().then(() => ui.onNetChange());

window.addEventListener('offline', () => {
  net.goOffline();
  ui.onNetChange();
});

window.addEventListener('online', () => {
  net.goOnline();
  net.init().then(() => ui.onNetChange());
});
