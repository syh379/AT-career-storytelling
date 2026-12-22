/*
 * <holo-mic-orb> — the "7b · Orb, holographic" mic button as a drop-in web component.
 * No dependencies. Works in plain HTML, React, Vue, Svelte, etc.
 *
 * Attributes
 *   size="96"            diameter in px (the glow spills a little past it)
 *   theme="light|dark"   light = 7b (sage platinum), dark = 7d (deep pine). Default light.
 *   source="mic|sample|external"
 *                        mic (default): asks for the microphone when listening starts,
 *                          falls back to a sample voice if it's blocked.
 *                        sample: always animates to a built-in sample voice (no mic prompt).
 *                        external: you drive it with setLevel() / setBands().
 *   listening            present while listening; set or remove it to start or stop.
 *   label-start / label-stop   accessible labels (default "Start listening" / "Stop listening")
 *
 * Properties and methods
 *   el.listening = true|false, el.start(), el.stop(), el.toggle()
 *   el.useStream(mediaStream)   animate to a stream you already have (it is not stopped by the orb)
 *   el.setLevel(0..1)           for source="external": overall loudness
 *   el.setBands([12 numbers 0..1]) for source="external": low → high pitch energy (optional)
 *
 * Events
 *   listeningchange   detail: { listening: boolean }
 *   micerror          detail: { error } (the orb keeps going on the sample voice)
 */
(function () {
  if (customElements.get('holo-mic-orb')) return;

  const C = { amande: '#e9b27f', honey: '#f0cb7c', sage: '#a4c795', fern: '#7fb27f', peri: '#8b9be0' };
  const SWIRL = `conic-gradient(from 0deg, ${C.amande}, ${C.honey}, ${C.sage}, ${C.fern}, ${C.peri}, ${C.amande})`;
  const SWIRL2 = `conic-gradient(from 90deg, ${C.peri}, ${C.sage}, ${C.amande}, ${C.fern}, ${C.honey}, ${C.peri})`;

  const TPL = `
<style>
  :host { display: inline-block; position: relative; width: 96px; height: 96px; vertical-align: middle; -webkit-tap-highlight-color: transparent; }
  .stage { position: absolute; left: 0; top: 0; width: 96px; height: 96px; transform-origin: 0 0; }
  .halo { position: absolute; inset: 0; border-radius: 50%; pointer-events: none; filter: blur(16px); opacity: 0; }
  button { position: absolute; inset: 0; width: 96px; height: 96px; padding: 0; margin: 0; overflow: hidden; border-radius: 50%; border: none;
    display: flex; align-items: center; justify-content: center; cursor: pointer; font: inherit;
    background: #e6ece2; color: #1e3527; box-shadow: 0 8px 24px rgba(30, 53, 39, 0.22); }
  button:focus-visible { outline: 3px solid #4f8052; outline-offset: 3px; }
  .base, .glow, .fill { position: absolute; inset: 0; }
  .base { border-radius: 50%; overflow: hidden; background: radial-gradient(circle at 50% 40%, #f6f9f3 0%, #e6ece2 60%, #c9d3c4 100%); }
  .swirl { position: absolute; inset: -34px; filter: blur(16px); background: ${SWIRL}; }
  .swirl2 { position: absolute; inset: -30px; filter: blur(18px); background: ${SWIRL2}; }
  .clouds { position: absolute; inset: -10px; filter: blur(14px); }
  .cloud { position: absolute; left: 0; top: 0; border-radius: 50%; }
  .c0 { background: radial-gradient(circle, ${C.amande} 0%, ${C.amande}00 70%); }
  .c1 { background: radial-gradient(circle, ${C.fern} 0%, ${C.fern}00 70%); }
  .c2 { background: radial-gradient(circle, ${C.sage} 0%, ${C.sage}00 70%); }
  .core { background: radial-gradient(circle at 50% 50%, rgba(255, 255, 255, var(--core, 0.08)) 0%, rgba(255, 255, 255, 0) 45%); }
  .fill.round { border-radius: 50%; }
  .sheen { --sheen-white: 0.6; }
  .rim { opacity: 0.28; -webkit-mask-image: radial-gradient(circle closest-side, transparent 70%, #000 96%, transparent 100%); mask-image: radial-gradient(circle closest-side, transparent 70%, #000 96%, transparent 100%); }
  .hl { background: radial-gradient(ellipse 55% 35% at 34% 20%, rgba(255, 255, 255, 0.85) 0%, rgba(255, 255, 255, 0) 100%); }
  .streak { opacity: 0.6; background: linear-gradient(115deg, rgba(255, 255, 255, 0) 32%, rgba(255, 255, 255, 0.6) 46%, rgba(255, 255, 255, 0) 58%); }
  .edge { box-shadow: inset 0 0 6px rgba(255, 255, 255, 0.35), inset 0 -8px 16px rgba(79, 128, 82, 0.16); }
  .icon { position: relative; z-index: 1; display: flex; filter: drop-shadow(0 0 4px rgba(255, 255, 255, 0.85)); }
  .icon svg { display: block; }
  .icon .stop { display: none; }
  :host([listening]) .icon .mic { display: none; }
  :host([listening]) .icon .stop { display: block; }

  /* dark = 7d */
  :host([theme="dark"]) button { background: #1a2d22; color: #ffffff; box-shadow: 0 8px 28px rgba(0, 0, 0, 0.5); }
  :host([theme="dark"]) .base { background: radial-gradient(circle at 50% 40%, #2a3d31 0%, #1e3527 60%, #122018 100%); }
  :host([theme="dark"]) .swirl2, :host([theme="dark"]) .cloud { mix-blend-mode: screen; }
  :host([theme="dark"]) .clouds { opacity: 0.9; filter: blur(11px); }
  :host([theme="dark"]) .sheen { --sheen-white: 0.18; }
  :host([theme="dark"]) .rim { display: none; }
  :host([theme="dark"]) .hl { background: radial-gradient(ellipse 50% 30% at 34% 18%, rgba(255, 255, 255, 0.16) 0%, rgba(255, 255, 255, 0) 100%); }
  :host([theme="dark"]) .streak { display: none; }
  :host([theme="dark"]) .edge { box-shadow: inset 0 -10px 18px rgba(0, 0, 0, 0.4); }
  :host([theme="dark"]) .icon { filter: drop-shadow(0 1px 3px rgba(0, 0, 0, 0.55)); }
</style>
<div class="stage" part="stage">
  <div class="halo" aria-hidden="true"></div>
  <button type="button" part="button" aria-pressed="false">
    <span class="base" aria-hidden="true">
      <span class="glow">
        <span class="swirl"></span>
        <span class="swirl2"></span>
        <span class="clouds"><span class="cloud c0"></span><span class="cloud c1"></span><span class="cloud c2"></span></span>
        <span class="fill core"></span>
      </span>
      <span class="fill round sheen"></span>
      <span class="fill round rim"></span>
      <span class="fill round hl"></span>
      <span class="fill round streak"></span>
      <span class="fill round edge"></span>
    </span>
    <span class="icon" aria-hidden="true">
      <svg class="mic" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" x2="12" y1="19" y2="22"/></svg>
      <svg class="stop" width="22" height="22" viewBox="0 0 24 24"><rect x="6" y="6" width="12" height="12" rx="3" fill="currentColor"/></svg>
    </span>
  </button>
</div>`;

  const ease = (v) => (1 - Math.exp(-2.2 * v)) / (1 - Math.exp(-2.2));
  const FQ = [[0.53, 0.31, 0.47, 0.29], [0.41, 0.67, 0.59, 0.23], [0.37, 0.71, 0.43, 0.53]];

  class HoloMicOrb extends HTMLElement {
    static get observedAttributes() { return ['size', 'listening', 'label-start', 'label-stop']; }

    constructor() {
      super();
      const root = this.attachShadow({ mode: 'open' });
      root.innerHTML = TPL;
      const q = (s) => root.querySelector(s);
      this._el = {
        stage: q('.stage'), halo: q('.halo'), btn: q('button'), glow: q('.glow'), swirl: q('.swirl'), swirl2: q('.swirl2'),
        clouds: [q('.c0'), q('.c1'), q('.c2')], core: q('.core'), sheen: q('.sheen'), rim: q('.rim')
      };
      this._on = false; this._p = 0; this._t = 0; this._lv = 0; this._sm = 0; this._sc = 1; this._sv = 0; this._spin = 0;
      this._b = new Array(12).fill(0); this._sb = new Array(12).fill(0);
      this._ext = null; this._extBands = null;
      this._raf = 0; this._last = 0;
      this._el.btn.addEventListener('click', () => this.toggle());
      this._tick = this._tick.bind(this);
    }

    connectedCallback() {
      this._applySize();
      this._labels();
      this._mq = window.matchMedia('(prefers-reduced-motion: reduce)');
      this._still = this._mq.matches;
      this._onMq = () => { this._still = this._mq.matches; this._still ? this._settle() : this._loop(); };
      this._mq.addEventListener('change', this._onMq);
      if (this.hasAttribute('listening') && !this._on) this._setOn(true, false);
      this._still ? this._settle() : this._loop();
    }

    disconnectedCallback() {
      cancelAnimationFrame(this._raf); this._raf = 0;
      if (this._mq) this._mq.removeEventListener('change', this._onMq);
      this._releaseMic();
    }

    attributeChangedCallback(name) {
      if (name === 'size') this._applySize();
      else if (name === 'listening') { const want = this.hasAttribute('listening'); if (want !== this._on) this._setOn(want, true); }
      else this._labels();
    }

    get listening() { return this._on; }
    set listening(v) { this._setOn(!!v, true); }
    start() { this._setOn(true, true); }
    stop() { this._setOn(false, true); }
    toggle() { this._setOn(!this._on, true); }
    setLevel(v) { this._ext = v == null ? null : Math.max(0, Math.min(1, +v || 0)); }
    setBands(a) { this._extBands = Array.isArray(a) ? a.slice(0, 12).map((v) => Math.max(0, Math.min(1, +v || 0))) : null; }
    useStream(stream) { this._releaseMic(); if (stream) { this._connect(stream, false); } }

    _applySize() {
      const s = Math.max(24, parseFloat(this.getAttribute('size')) || 96);
      this.style.width = s + 'px'; this.style.height = s + 'px';
      this._el.stage.style.transform = `scale(${s / 96})`;
    }

    _labels() {
      const on = this._on;
      this._el.btn.setAttribute('aria-label', on ? (this.getAttribute('label-stop') || 'Stop listening') : (this.getAttribute('label-start') || 'Start listening'));
      this._el.btn.setAttribute('aria-pressed', String(on));
    }

    _setOn(on, notify) {
      if (on === this._on) return;
      this._on = on;
      if (on && !this.hasAttribute('listening')) this.setAttribute('listening', '');
      if (!on && this.hasAttribute('listening')) this.removeAttribute('listening');
      this._labels();
      const src = this.getAttribute('source') || 'mic';
      if (on && src === 'mic' && !this._an) this._openMic();
      if (!on && this._ownStream) this._releaseMic();
      if (notify) this.dispatchEvent(new CustomEvent('listeningchange', { detail: { listening: on }, bubbles: true, composed: true }));
      if (this._still) this._settle();
    }

    async _openMic() {
      try {
        const st = await navigator.mediaDevices.getUserMedia({ audio: true });
        if (!this._on) { st.getTracks().forEach((t) => t.stop()); return; }
        this._connect(st, true);
      } catch (error) {
        this.dispatchEvent(new CustomEvent('micerror', { detail: { error }, bubbles: true, composed: true }));
      }
    }

    _connect(stream, own) {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const an = ctx.createAnalyser(); an.fftSize = 256; an.smoothingTimeConstant = 0.6;
      ctx.createMediaStreamSource(stream).connect(an);
      this._st = stream; this._ownStream = own; this._ctx = ctx; this._an = an; this._buf = new Uint8Array(an.frequencyBinCount);
    }

    _releaseMic() {
      if (this._st && this._ownStream) this._st.getTracks().forEach((t) => t.stop());
      if (this._ctx) this._ctx.close();
      this._st = this._ctx = this._an = null; this._ownStream = false;
    }

    _loop() {
      if (this._raf) return;
      this._last = performance.now();
      this._raf = requestAnimationFrame(this._tick);
    }

    _tick(now) {
      const dt = Math.min(0.05, (now - this._last) / 1000); this._last = now;
      this._step(dt); this._render();
      this._raf = this._still ? 0 : requestAnimationFrame(this._tick);
    }

    _settle() {
      this._p = this._on ? 1 : 0; this._lv = this._sm = this._on ? 0.45 : 0; this._sc = 1; this._sv = 0;
      this._sb = this._sb.map((_, i) => (this._on ? 0.3 + 0.4 * Math.abs(Math.sin(i * 1.3)) : 0));
      this._render();
    }

    _step(dt) {
      const on = this._on, b = this._b, src = this.getAttribute('source') || 'mic';
      this._t += dt;
      this._p += ((on ? 1 : 0) - this._p) * Math.min(1, dt * (on ? 4 : 6));
      let raw = 0;
      if (on && src === 'external') {
        raw = this._ext || 0;
        for (let i = 0; i < 12; i++) {
          const v = this._extBands ? (this._extBands[i] || 0) : raw * (0.6 + 0.4 * Math.sin(this._t * (1.3 + i * 0.4) + i));
          b[i] += (v - b[i]) * (v > b[i] ? 0.5 : 0.15);
        }
      } else if (on && this._an) {
        this._an.getByteFrequencyData(this._buf);
        let sum = 0;
        for (let i = 0; i < 12; i++) {
          const lo = Math.floor(2 * Math.pow(1.32, i)), hi = Math.max(lo + 1, Math.floor(2 * Math.pow(1.32, i + 1)));
          let s = 0; for (let j = lo; j < hi; j++) s += this._buf[j];
          const v = Math.min(1, s / (hi - lo) / 170);
          b[i] += (v - b[i]) * (v > b[i] ? 0.5 : 0.15); sum += v;
        }
        raw = Math.min(1, (sum / 12) * 1.6);
      } else if (on) {
        const s = this._t;
        const phrase = Math.max(0, Math.sin(s * 0.9) + 0.35) * Math.max(0, Math.sin(s * 0.37 + 2) + 0.6);
        const syl = Math.pow(0.5 + 0.5 * Math.sin(s * 10.5 + Math.sin(s * 2.3) * 3), 1.6);
        raw = Math.min(1, phrase * syl * 0.75);
        for (let i = 0; i < 12; i++) {
          const v = raw * (0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(s * (2.1 + i * 0.53) + i * 1.7), 2)) * (1 - i * 0.04);
          b[i] += (v - b[i]) * (v > b[i] ? 0.5 : 0.12);
        }
      } else { for (let i = 0; i < 12; i++) b[i] *= 0.9; }
      this._lv += (raw - this._lv) * (raw > this._lv ? 0.4 : 0.1);
      this._sm += (this._lv - this._sm) * Math.min(1, dt * 3);
      const kb = Math.min(1, dt * 2.5);
      for (let i = 0; i < 12; i++) this._sb[i] += (b[i] - this._sb[i]) * kb;
      const tgt = 1 + 0.07 * this._p * ease(this._lv);
      this._sv += ((tgt - this._sc) * 170 - this._sv * 13) * dt;
      this._sc += this._sv * dt;
      this._spin += dt * (0.9 + 1.6 * this._p * ease(this._sm));
    }

    _render() {
      const e = this._el, p = this._p, l = ease(this._sm), sp = this._spin, sb = this._sb;
      const spinDeg = 60 * Math.sin(sp * 0.37) + 35 * Math.sin(sp * 0.23 + 1) + 18 * Math.sin(sp * 0.61 + 2);
      e.btn.style.transform = `scale(${(this._sc + this._sv * 0.01).toFixed(4)}, ${(this._sc - this._sv * 0.01).toFixed(4)})`;
      e.halo.style.opacity = (p * (0.12 + 0.4 * l)).toFixed(3);
      e.halo.style.transform = `scale(${(0.95 + 0.25 * l * p).toFixed(3)})`;
      e.halo.style.background = `conic-gradient(from ${spinDeg.toFixed(1)}deg, ${C.amande}, ${C.honey}, ${C.sage}, ${C.fern}, ${C.peri}, ${C.amande})`;
      e.glow.style.opacity = (0.5 + 0.5 * p).toFixed(3);
      const dark = this.getAttribute('theme') === 'dark';
      e.swirl.style.opacity = (dark ? 0.1 + 0.16 * l * p : 0.72 + 0.2 * l * p).toFixed(3);
      e.swirl.style.transform = `rotate(${spinDeg.toFixed(1)}deg) scale(${(1 + 0.08 * l * p).toFixed(3)})`;
      e.swirl2.style.opacity = (dark ? 0.06 + 0.1 * l * p : 0.32 + 0.18 * l * p).toFixed(3);
      e.swirl2.style.transform = `rotate(${(50 * Math.sin(sp * 0.29 + 2) + 30 * Math.sin(sp * 0.53) - 20).toFixed(1)}deg)`;
      const bands = [(sb[0] + sb[1] + sb[2]) / 3, (sb[4] + sb[5] + sb[6]) / 3, (sb[8] + sb[9] + sb[10]) / 3];
      for (let k = 0; k < 3; k++) {
        const q = FQ[k], r = (dark ? 20 : 16) + 8 * l * p, size = (dark ? 46 + 26 * ease(bands[k]) * p : 74 + 30 * ease(bands[k]) * p);
        const dx = 0.7 * Math.sin(sp * q[0] + k * 2.1) + 0.3 * Math.sin(sp * q[1] + k * 4.3);
        const dy = 0.7 * Math.sin(sp * q[2] + k * 1.3 + 1.7) + 0.3 * Math.sin(sp * q[3] + k * 3.1);
        const c = e.clouds[k].style;
        c.width = c.height = size.toFixed(1) + 'px';
        c.transform = `translate(${(58 + dx * r - size / 2).toFixed(1)}px, ${(58 + dy * r - size / 2).toFixed(1)}px)`;
      }
      e.core.style.setProperty('--core', (dark ? 0.02 + 0.12 * l * p : 0.08 + 0.25 * l * p).toFixed(3));
      const sheenDeg = 115 + 28 * Math.sin(sp * 0.21) + 12 * Math.sin(sp * 0.47 + 1);
      e.sheen.style.opacity = (dark ? 0.12 + 0.18 * l * p : 0.22 + 0.22 * l * p).toFixed(3);
      e.sheen.style.background = `linear-gradient(${sheenDeg.toFixed(1)}deg, rgba(255,255,255,0) 28%, rgba(233,178,127,0.35) 40%, rgba(255,255,255,var(--sheen-white)) 50%, rgba(139,155,224,0.35) 60%, rgba(255,255,255,0) 72%)`;
      e.rim.style.background = `conic-gradient(from ${(40 * Math.sin(sp * 0.17 + 3) + 25 * Math.sin(sp * 0.41)).toFixed(1)}deg, ${C.amande}, ${C.sage}, ${C.peri}, ${C.honey}, ${C.fern}, ${C.amande})`;
    }
  }

  customElements.define('holo-mic-orb', HoloMicOrb);
})();
