// Input: keyboard (panah/WASD, Shift drift, Spasi/E item, P pause, M mute),
// mouse klik tombol layar, dan tombol sentuh besar untuk HP.

const KEYMAP = {
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ShiftLeft: 'drift', ShiftRight: 'drift',
  Space: 'item', KeyE: 'item',
  KeyP: 'pause', Escape: 'pause',
  KeyM: 'mute',
  Enter: 'confirm',
};

export class Input {
  constructor(canvas, viewWidth, viewHeight) {
    this.canvas = canvas;
    this.viewWidth = viewWidth;
    this.viewHeight = viewHeight;
    this.held = new Set();     // aksi yang sedang ditahan
    this.pressed = new Set();  // aksi yang baru ditekan frame ini
    this.released = new Set(); // aksi yang baru dilepas frame ini
    this.clicks = [];          // {x,y} dalam koordinat canvas internal
    this.anyGesture = false;   // untuk membuka AudioContext
  }

  attach() {
    window.addEventListener('keydown', (e) => {
      const action = KEYMAP[e.code];
      if (!action) return;
      e.preventDefault();
      this.anyGesture = true;
      if (!this.held.has(action)) this.pressed.add(action);
      this.held.add(action);
    });
    window.addEventListener('keyup', (e) => {
      const action = KEYMAP[e.code];
      if (!action) return;
      e.preventDefault();
      this.held.delete(action);
      this.released.add(action);
    });
    const toView = (clientX, clientY) => {
      const rect = this.canvas.getBoundingClientRect();
      return {
        x: ((clientX - rect.left) / rect.width) * this.viewWidth,
        y: ((clientY - rect.top) / rect.height) * this.viewHeight,
      };
    };
    this.canvas.addEventListener('pointerdown', (e) => {
      this.anyGesture = true;
      this.clicks.push(toView(e.clientX, e.clientY));
    });
    // Tombol sentuh di DOM: data-action="left|right|up|down|drift|item"
    document.querySelectorAll('[data-action]').forEach((el) => {
      const action = el.getAttribute('data-action');
      const on = (e) => {
        e.preventDefault();
        this.anyGesture = true;
        if (!this.held.has(action)) this.pressed.add(action);
        this.held.add(action);
        el.classList.add('active');
      };
      const off = (e) => {
        e.preventDefault();
        this.held.delete(action);
        this.released.add(action);
        el.classList.remove('active');
      };
      el.addEventListener('pointerdown', on);
      el.addEventListener('pointerup', off);
      el.addEventListener('pointerleave', off);
      el.addEventListener('pointercancel', off);
    });
  }

  isHeld(action) { return this.held.has(action); }
  wasPressed(action) { return this.pressed.has(action); }
  wasReleased(action) { return this.released.has(action); }

  // -1 kiri, +1 kanan
  steerAxis() {
    return (this.held.has('right') ? 1 : 0) - (this.held.has('left') ? 1 : 0);
  }

  takeClicks() {
    const c = this.clicks;
    this.clicks = [];
    return c;
  }

  // Dipanggil di akhir setiap frame.
  endFrame() {
    this.pressed.clear();
    this.released.clear();
  }
}
