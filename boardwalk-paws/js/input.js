// Touch stick + buttons, keyboard, mouse and gamepad, all folded into one simple state.
const $ = (id) => document.getElementById(id);

export class Input {
  constructor(canvas, cb) {
    this.cb = cb;
    this.x = 0;
    this.y = 0;
    this.sprint = false;
    this.jump = false;
    this.lookX = 0;
    this.lookY = 0;
    this.looking = false;
    this.zoom = 0;
    this.keys = new Set();
    this.stick = { id: null, x: 0, y: 0 };
    this.prevPad = [];
    this.mode(matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 1 ? 'touch' : 'keys');
    this.bindKeys();
    this.bindCanvas(canvas);
    this.bindStick();
    this.bindButtons();
    window.addEventListener('blur', () => this.reset());
    document.addEventListener('visibilitychange', () => this.reset());
    for (const ev of ['gesturestart', 'contextmenu', 'dblclick']) document.addEventListener(ev, (e) => e.preventDefault(), { passive: false });
    document.addEventListener('touchmove', (e) => { if (!e.target.closest?.('.scroll')) e.preventDefault(); }, { passive: false });
  }

  mode(m) {
    if (this.kind === m) return;
    this.kind = m;
    document.body.classList.toggle('touch', m === 'touch');
    document.body.classList.toggle('keys', m === 'keys');
  }

  reset() {
    this.keys.clear();
    this.stick.id = null;
    this.stick.x = this.stick.y = 0;
    this.look?.clear();
    this.looking = false;
    this.drawStick();
  }

  bindKeys() {
    window.addEventListener('keydown', (e) => {
      if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
      if (e.repeat) return;
      if (e.code !== 'Escape') this.mode('keys');
      this.keys.add(e.code);
      this.cb.key(e.code);
    }, { passive: false });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
  }

  bindCanvas(canvas) {
    // Any finger that isn't on the stick or a button turns the camera
    this.look = new Map();
    let moved = 0;
    canvas.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch') this.mode('touch');
      this.look.set(e.pointerId, [e.clientX, e.clientY]);
      canvas.setPointerCapture(e.pointerId);
      moved = 0;
      this.cb.anyTap();
    });
    canvas.addEventListener('pointermove', (e) => {
      const last = this.look.get(e.pointerId);
      if (!last) return;
      const dx = e.clientX - last[0];
      const dy = e.clientY - last[1];
      last[0] = e.clientX;
      last[1] = e.clientY;
      moved += Math.hypot(dx, dy);
      if (moved > 4) {
        this.looking = true;
        this.lookX += dx;
        this.lookY += dy;
      }
    });
    const up = (e) => {
      if (!this.look.delete(e.pointerId)) return;
      if (!this.look.size) this.looking = false;
      if (e.type === 'pointerup' && moved <= 8) this.cb.act('paw');
    };
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.zoom += e.deltaY;
    }, { passive: false });
  }

  bindStick() {
    const zone = $('stick-zone');
    const st = this.stick;
    const base = $('stick');
    const move = (e) => {
      const dx = (e.clientX - st.cx) / 54;
      const dy = (e.clientY - st.cy) / 54;
      const l = Math.hypot(dx, dy);
      const k = l > 1 ? 1 / l : 1;
      st.x = dx * k;
      st.y = dy * k;
      // Running takes a deliberate push well past the rim, and doesn't flicker on and off there
      st.full = l > (st.full ? 1.1 : 1.35);
      this.drawStick();
    };
    zone.addEventListener('pointerdown', (e) => {
      if (st.id !== null) return;
      this.cb.anyTap();
      st.id = e.pointerId;
      zone.setPointerCapture(e.pointerId);
      // The stick jumps under the thumb, wherever it lands
      const r = zone.getBoundingClientRect();
      const half = base.offsetWidth / 2;
      st.cx = Math.max(r.left + half + 22, Math.min(r.right - half, e.clientX));
      st.cy = Math.max(r.top + half, Math.min(r.bottom - half - 22, e.clientY));
      base.style.left = `${st.cx - r.left - half}px`;
      base.style.bottom = `${r.bottom - st.cy - half}px`;
      move(e);
    });
    zone.addEventListener('pointermove', (e) => e.pointerId === st.id && move(e));
    const end = (e) => {
      if (e.pointerId !== st.id) return;
      st.id = null;
      st.x = st.y = 0;
      st.full = false;
      base.style.left = base.style.bottom = '';
      this.drawStick();
    };
    zone.addEventListener('pointerup', end);
    zone.addEventListener('pointercancel', end);
    this.drawStick = () => {
      base.firstElementChild.style.transform = `translate(${st.x * 38}px,${st.y * 38}px)`;
      base.classList.toggle('run', Boolean(st.full));
    };
  }

  bindButtons() {
    for (const [id, name] of [['b-jump', 'jump'], ['b-paw', 'paw'], ['b-lick', 'lick'], ['b-special', 'special'], ['b-zoom', 'zoom']]) {
      const b = $(id);
      b.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        if (e.pointerType === 'touch') this.mode('touch');
        b.classList.add('down');
        this.cb.anyTap();
        if (name === 'jump') this.jump = true;
        else this.cb.act(name);
      }, { passive: false });
      for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(ev, () => b.classList.remove('down'));
    }
  }

  /** Once per frame. */
  poll(dt) {
    const k = this.keys;
    let x = (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0);
    let y = (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0) - (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0);
    let sprint = k.has('ShiftLeft') || k.has('ShiftRight');
    if (k.has('KeyQ')) this.lookX += 320 * dt;
    if (k.has('KeyR')) this.lookX -= 320 * dt;
    if (this.stick.id !== null) {
      x = this.stick.x;
      y = this.stick.y;
      // Small pushes tiptoe, so little corrections stay little
      const l = Math.hypot(x, y);
      const soft = l < 0.14 ? 0 : l ** 0.5;
      x *= soft;
      y *= soft;
      sprint = this.stick.full;
    }
    const pad = navigator.getGamepads?.()?.[0];
    if (pad) {
      const dz = (v) => (Math.abs(v ?? 0) > 0.17 ? v : 0);
      const gx = dz(pad.axes[0]);
      const gy = dz(pad.axes[1]);
      if (gx || gy) {
        x = gx;
        y = gy;
        sprint = Math.hypot(gx, gy) > 0.95 || sprint;
      }
      this.lookX -= dz(pad.axes[2]) * 380 * dt;
      this.lookY += dz(pad.axes[3]) * 260 * dt;
      const hit = (i) => pad.buttons[i]?.pressed && !this.prevPad[i];
      if (hit(0)) this.jump = true;
      if (hit(2) || hit(7)) this.cb.act('paw');
      if (hit(1) || hit(5)) this.cb.act('lick');
      if (hit(3)) this.cb.act('special');
      if (hit(4)) this.cb.act('zoom');
      this.prevPad = pad.buttons.map((b) => b.pressed);
    }
    this.x = x;
    this.y = y;
    this.sprint = sprint;
  }
}
