import { AudioBus } from './audio.js';
import { loadSave, saveToStorage } from './core/save.js';
import { Game } from './game.js';
import { Net } from './net.js';
import { createSpace } from './render/scene.js';
import { UI } from './ui.js';

const save = loadSave();
const persist = () => saveToStorage(save);

const canvas = document.getElementById('viewport');
let space;
try {
  space = createSpace(canvas, { quality: save.settings.quality });
} catch (error) {
  const overlay = document.getElementById('boot-error');
  const message = overlay?.querySelector('[data-bind="boot-message"]');
  if (message) {
    message.textContent =
      error instanceof Error
        ? `${error.message} Versuche es mit einem aktuellen Chrome, Firefox oder Safari.`
        : 'Der 3D-Renderer konnte nicht starten.';
  }
  if (overlay) overlay.hidden = false;
  throw error;
}

const audio = new AudioBus(save.settings);
const net = new Net({ save, persist });
const game = new Game({ space, save, persist, audio, net });
const ui = new UI({ game, save, persist, audio, net });
game.attachUI(ui);
game.start();
ui.showMenu();

document.body.classList.toggle('touch-mode', ui.mobile);

window.addEventListener('pointerdown', () => audio.ensure(), { once: true });

net.init().then(() => ui.onNetChange());

window.addEventListener('online', () => {
  net.goOnline();
  setTimeout(() => net.init().then(() => ui.onNetChange()), 900);
});
window.addEventListener('offline', () => {
  net.goOffline();
  ui.onNetChange();
});

// Keep the save current when the tab closes mid-session.
window.addEventListener('pagehide', () => persist());
