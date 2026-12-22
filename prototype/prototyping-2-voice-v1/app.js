(() => {
  const story = window.DEMO;
  const app = document.getElementById('app');
  const audio = new Audio();
  let activePlayer = null;

  const svg = (d) => `<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${d}</svg>`;
  const PLAY = svg('<path d="M7 4.5v15a1 1 0 0 0 1.5.86l12-7.5a1 1 0 0 0 0-1.72l-12-7.5A1 1 0 0 0 7 4.5Z"/>');
  const PAUSE = svg('<rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/>');
  const BACK = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>';
  const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  const CHECK = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>';
  const orb = (v) => `<span class="orb" aria-hidden="true" style="--a:${v.orb[0]};--b:${v.orb[1]};--c:${v.orb[2]}"></span>`;
  const fullName = (v) => `${v.name} - ${v.style}`;
  const back = '<div class="top"><button class="back" type="button">' + BACK + 'Back</button></div>';

  function show(html) {
    audio.onended = audio.onloadedmetadata = null;
    audio.pause(); activePlayer = null;
    app.innerHTML = `<section class="screen">${html}</section>`;
    scrollTo(0, 0);
    const h = app.querySelector('h1');
    h.tabIndex = -1; h.focus({ preventScroll: true });
    return app.firstElementChild;
  }

  /* Real waveform when the page is served; an even stand-in when opened straight from disk. */
  const BARS = 56, peaks = {};
  async function getPeaks(src) {
    if (peaks[src]) return peaks[src];
    try {
      const data = await (await fetch(src)).arrayBuffer();
      const pcm = (await new OfflineAudioContext(1, 1, 44100).decodeAudioData(data)).getChannelData(0);
      const n = Math.floor(pcm.length / BARS);
      const v = Array.from({ length: BARS }, (_, i) => {
        let sum = 0;
        for (let j = i * n; j < (i + 1) * n; j += 8) sum += pcm[j] * pcm[j];
        return Math.sqrt(sum / (n / 8));
      });
      const max = Math.max(...v) || 1;
      const step = 2205; /* loudness 20 times a second, for the orb */
      const env = Array.from({ length: Math.floor(pcm.length / step) }, (_, i) => {
        let top = 0;
        for (let j = i * step; j < (i + 1) * step; j += 4) top = Math.max(top, Math.abs(pcm[j]));
        return top;
      });
      const loudest = Math.max(...env) || 1;
      peaks[src] = v.map((x) => x / max);
      peaks[src].env = env.map((x) => x / loudest);
      return peaks[src];
    } catch { return Array.from({ length: BARS }, (_, i) => 0.45 + 0.35 * Math.sin(i * 1.7) * Math.sin(i * 0.6)); }
  }

  /* One shared <audio>; each player on the page takes it over when played. */
  function player(el, src) {
    el.className = 'player';
    el.innerHTML = `<button class="play" type="button" aria-label="Play">${PLAY}</button><div class="wave" aria-hidden="true">${'<i></i>'.repeat(BARS)}</div><span class="time"></span>`;
    const btn = el.querySelector('.play'), wave = el.querySelector('.wave'), bars = [...wave.children], time = el.querySelector('.time');
    let pos = 0, length = 0;
    const p = {
      paint() {
        const mine = activePlayer === p;
        if (mine && audio.duration) { length = audio.duration; pos = audio.currentTime / length; }
        const playing = mine && !audio.paused;
        btn.innerHTML = playing ? PAUSE : PLAY;
        btn.setAttribute('aria-label', playing ? 'Pause' : 'Play');
        bars.forEach((b, i) => b.classList.toggle('on', i / BARS < pos));
        time.textContent = length ? fmt(pos ? pos * length : length) : '';
      },
      load(next) {
        src = next;
        getPeaks(src).then((v) => { if (src === next) bars.forEach((b, i) => { b.style.height = Math.max(8, v[i] * 100) + '%'; }); });
        const meta = new Audio(); meta.preload = 'metadata';
        meta.onloadedmetadata = () => { if (src === next) { length = meta.duration; p.paint(); } };
        meta.src = next;
      },
      play(at = pos) {
        const old = activePlayer; activePlayer = p;
        audio.pause(); pos = at >= 0.995 ? 0 : at;
        const start = pos;
        audio.onloadedmetadata = () => { audio.currentTime = start * audio.duration; };
        audio.src = src;
        audio.play().catch((e) => { if (e.name !== 'AbortError') time.textContent = 'Can’t play'; });
        if (old && old !== p) old.paint();
      },
      swap(next, at) { p.load(next); p.play(at); },
      position: () => pos
    };
    btn.onclick = () => (activePlayer === p && !audio.paused ? audio.pause() : p.play());
    wave.onclick = (e) => { const r = wave.getBoundingClientRect(); p.play((e.clientX - r.left) / r.width); };
    p.load(src); p.paint();
    return p;
  }
  for (const ev of ['play', 'pause', 'timeupdate', 'ended']) audio.addEventListener(ev, () => { if (activePlayer) activePlayer.paint(); });

  /* The orb is a play / pause button here, never a microphone. */
  function playOrb(el) {
    const icon = el.shadowRoot.querySelector('.icon');
    icon.innerHTML = `<span class="mic">${PLAY}</span><span class="stop">${PAUSE}</span>`;
    icon.querySelectorAll('svg').forEach((g) => { g.setAttribute('width', 28); g.setAttribute('height', 28); });
  }
  const orbButton = (listening) => `<holo-mic-orb size="148" source="external"${listening ? ' listening' : ''} label-start="Play the recording" label-stop="Pause the recording"></holo-mic-orb>`;

  /* Words light up as they are spoken, whichever voice is playing. */
  function transcript(el, heard) {
    if (!story.transcript.length) { el.remove(); return; }
    story.transcript.forEach(([word], i) => {
      const w = document.createElement('span');
      w.textContent = word;
      el.append(i ? ' ' : '', w);
    });
    const words = [...el.children];
    (function follow() {
      if (!el.isConnected) return;
      if (!heard()) words.forEach((w) => w.classList.remove('said'));
      else if (audio.readyState && !audio.seeking) words.forEach((w, i) => w.classList.toggle('said', audio.currentTime >= story.transcript[i][1]));
      requestAnimationFrame(follow);
    })();
  }

  function home() {
    const s = show(`<div class="mid"><h1>${story.question}</h1>${orbButton(false)}<p class="story">Hear one answer</p></div>`);
    const o = s.querySelector('holo-mic-orb');
    playOrb(o);
    o.addEventListener('listeningchange', playOriginal, { once: true });
  }

  function playOriginal() {
    const s = show(`${back}<div class="mid"><h1>${story.title}</h1>${orbButton(true)}<div><p class="time">0:00</p><p class="soft" data-status>Playing the original recording</p></div><p class="said-so-far live" data-transcript></p><button type="button" class="btn primary">Next</button></div>`);
    const o = s.querySelector('holo-mic-orb'), time = s.querySelector('.time'), status = s.querySelector('[data-status]');
    let env = null;
    playOrb(o);
    s.querySelector('.back').onclick = home;
    s.querySelector('.btn').onclick = chooseVoice;
    transcript(s.querySelector('[data-transcript]'), () => true);
    getPeaks(story.original).then((p) => { env = p.env; });
    const play = () => audio.play().catch((e) => { if (e.name !== 'AbortError') { status.textContent = 'The recording can’t play'; o.stop(); } });
    o.addEventListener('listeningchange', (e) => {
      status.textContent = e.detail.listening ? 'Playing the original recording' : 'Paused';
      if (e.detail.listening) play(); else audio.pause();
    });
    audio.src = story.original;
    audio.onended = chooseVoice;
    play();
    (function follow() {
      if (!s.isConnected) return;
      const t = audio.currentTime;
      if (audio.duration) time.textContent = `${fmt(t)} / ${fmt(audio.duration)}`;
      o.setLevel(audio.paused ? 0 : env ? env[Math.floor(t * 20)] || 0 : 0.4 + 0.3 * Math.sin(t * 9) * Math.sin(t * 2.3));
      requestAnimationFrame(follow);
    })();
  }

  /* Read-only: the clips are already made, so nothing here moves. */
  const setting = ({ label, value, as }) => `<div class="set ${as}"><dt>${label}</dt><dd>${as === 'switch' ? `<span class="sr">${value}</span><span class="toggle${value === 'Enabled' ? ' on' : ''}" aria-hidden="true"></span>` : value}</dd>${as === 'slider' ? `<span class="track" aria-hidden="true" style="--at:${value};--n:${parseFloat(value) / 100}"></span>` : ''}</div>`;

  function chooseVoice() {
    const s = show(`${back}<div class="studio"><h1>Same story, new voice</h1><div class="left"><div data-player></div><p class="said-so-far" data-transcript></p><div class="seg"><button type="button" aria-pressed="true">Original</button><button type="button" aria-pressed="false" disabled>New voice</button></div><div><button type="button" class="btn primary" disabled>Post story</button></div></div><div class="voices">${story.voices.map((v) => `<button type="button" class="voice" aria-pressed="false"${v.clip ? '' : ' disabled'}>${orb(v)}<span class="name">${fullName(v)}</span><span class="lang">English <span>${v.accent}</span></span><span class="state">${v.clip ? CHECK : 'Coming soon'}</span></button>`).join('')}<div class="foot"><details class="settings"><summary>Settings<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></summary><dl>${story.settings.map(setting).join('')}</dl></details><p class="credit">Voices by ElevenLabs</p></div></div></div>`);
    const p = player(s.querySelector('[data-player]'), story.original);
    transcript(s.querySelector('[data-transcript]'), () => activePlayer === p);
    const [before, after] = s.querySelectorAll('.seg button'), post = s.querySelector('.btn'), cards = [...s.querySelectorAll('.voice')];
    let voice = null;
    const side = (isNew) => { before.setAttribute('aria-pressed', !isNew); after.setAttribute('aria-pressed', isNew);
      const btn = s.querySelector('.play'); /* wears the colors of the voice you're hearing */
      btn.classList.toggle('voiced', isNew);
      if (isNew) ['--a', '--b', '--c'].forEach((k, i) => btn.style.setProperty(k, voice.orb[i]));
    };
    before.onclick = () => { side(false); p.swap(story.original, p.position()); };
    after.onclick = () => { side(true); p.swap(voice.clip, p.position()); };
    cards.forEach((c, i) => {
      c.onclick = () => {
        voice = story.voices[i];
        cards.forEach((x) => x.setAttribute('aria-pressed', x === c));
        after.disabled = post.disabled = false; after.textContent = voice.name;
        side(true); p.swap(voice.clip, 0);
      };
    });
    s.querySelector('.back').onclick = playOriginal;
    post.onclick = () => posted(voice);
  }

  function posted(voice) {
    const s = show(`<div class="top"></div><h1>${story.question}</h1><article class="card post holo-0"><div class="who">${orb(voice)}<span>${fullName(voice)}</span><span class="when">Just now</span></div><div><h2>${story.title}</h2><p class="hook">${story.hook}</p></div><div data-player></div></article><div class="others" aria-hidden="true">${story.others.map((o) => `<div class="other"><span class="face">${o.who[0]}</span><div><h2>${o.title}</h2><p>${o.hook}</p><p class="by">${o.who} · ${o.role}</p></div></div>`).join('')}</div><div class="end"><button type="button" class="btn">Start over</button></div>`);
    player(s.querySelector('[data-player]'), voice.clip);
    s.querySelector('.btn').onclick = home;
    document.getElementById('live').textContent = 'The story is posted';
  }

  home();
})();
