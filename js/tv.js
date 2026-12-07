// Big TV: channels, remote, glass. The set still powers on through snow, then a picture.
import { box, add } from './geom.js';

const BLOCKED = [
  { host: 'spelunkr.tv', why: 'Spelunkr refuses to be embedded (X-Frame-Options: SAMEORIGIN).' },
  { host: '90stv.io', why: '90sTV refuses to be embedded (X-Frame-Options: SAMEORIGIN).' },
];

const EMERGENCY = [
  { number: 2, name: 'Color bars', sources: [{ type: 'builtin', id: 'bars' }] },
  { number: 7, name: 'Local', sources: [{ type: 'builtin', id: 'show' }] },
];

function pad(n) { return String(n).padStart(2, '0'); }

function sourceKind(ch, idx) {
  const s = ch.sources[Math.min(idx, ch.sources.length - 1)];
  return s ? s.type : 'builtin';
}

export async function bootTV(ctx) {
  const { THREE } = ctx;
  const node = ctx.pendingTV;
  if (!node) return;

  const screenMat = ctx.matsIn(node, 'TVScreen')[0];
  const led = ctx.matsIn(node, 'PowerLED')[0];
  const cv = document.createElement('canvas');
  cv.width = 320; cv.height = 240;
  const cx = cv.getContext('2d', { willReadFrequently: true });
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.flipY = false;
  tex.wrapS = THREE.RepeatWrapping;
  tex.repeat.x = -1;
  const anchor = ctx.findAnchors(node, 'tv')[0] || node;
  const glow = new THREE.PointLight(0x9fb8ff, 0, 6, 2);
  anchor.add(glow);
  const img = cx.createImageData(320, 240);

  let channels = EMERGENCY.slice();
  let defCh = 7;
  try {
    const r = await fetch('channels/channels.json');
    if (r.ok) {
      const data = await r.json();
      if (Array.isArray(data.channels) && data.channels.length) channels = data.channels;
      if (data.defaultChannel) defCh = data.defaultChannel;
    }
  } catch (e) { console.warn('[rose-street] channels', e); }
  channels.sort((a, b) => a.number - b.number);

  let myTapes = [];
  try {
    const r = await fetch('channels/my-videos/index.json');
    if (r.ok) {
      const data = await r.json();
      myTapes = (data.files || []).filter(Boolean).map(name => ({
        name, url: 'channels/my-videos/' + encodeURIComponent(name).replace(/%2F/g, '/'),
      }));
    }
  } catch (e) { /* empty lineup is fine */ }

  let on = false, chIndex = channels.findIndex(c => c.number === defCh);
  if (chIndex < 0) chIndex = 0;
  let videoGen = 0;
  let srcIndex = 0, snowUntil = 0, t = 0, vol = 0.7, muted = false;
  let staticSnd = null, paintOk = true, tapeIndex = 0;
  let active = { kind: 'builtin', id: 'show' };
  let openUrl = '';
  const shownNotes = new Set();

  const video = document.createElement('video');
  video.playsInline = true;
  video.setAttribute('playsinline', '');
  video.setAttribute('webkit-playsinline', '');
  video.loop = true;
  let rewindTimer = 0;

  const osd = el('div', 'rose-ui', 'tvOsd');
  const remote = el('div', 'rose-ui', 'tvRemote');
  const guide = el('div', 'rose-ui', 'tvGuide');
  const glass = el('div', 'rose-ui', 'tvGlass');
  document.body.append(osd, remote, guide, glass);

  remote.innerHTML = `
    <div class="lcd"><b id="tvLcd">—</b><span id="tvLcdName">Off</span></div>
    <div class="row">
      <button type="button" class="power" data-act="power">Power</button>
      <button type="button" data-act="mute">Mute</button>
      <button type="button" data-act="guide">Guide</button>
    </div>
    <div class="row">
      <button type="button" data-act="ch-">CH−</button>
      <button type="button" data-act="ch+">CH+</button>
      <button type="button" data-act="vol-">VOL−</button>
      <button type="button" data-act="vol+">VOL+</button>
    </div>
    <div class="pad" id="tvPad"></div>
    <div class="row">
      <button type="button" data-act="watch">On the glass</button>
      <button type="button" data-act="tab">Open tab</button>
    </div>
    <div class="row" id="tvInputs"></div>
    <div class="row">
      <button type="button" data-act="play">Play</button>
      <button type="button" data-act="pause">Pause</button>
      <button type="button" data-act="stop">Stop</button>
    </div>
    <div class="row">
      <button type="button" data-act="rw">Rew</button>
      <button type="button" data-act="ff">FF</button>
      <button type="button" data-act="back">−10s</button>
      <button type="button" data-act="fwd">+10s</button>
    </div>
    <div class="row"><button type="button" data-act="close">Put down</button></div>`;
  const padEl = remote.querySelector('#tvPad');
  ;['1', '2', '3', '4', '5', '6', '7', '8', '9', 'CLR', '0', 'ENT'].forEach(k => {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = k; b.dataset.act = 'digit'; b.dataset.k = k;
    padEl.appendChild(b);
  });
  guide.innerHTML = `<h2>CHANNEL GUIDE</h2><div id="tvGuideList"></div><div class="row"><button type="button" id="tvGuideClose">Close</button></div>`;
  glass.innerHTML = `
    <div class="bezel"><div class="screen" id="tvGlassScreen"><div class="msg" id="tvGlassMsg"></div></div></div>
    <div class="bar">
      <input id="tvSeek" type="range" min="0" max="1000" value="0" aria-label="Seek">
      <button type="button" id="tvGlassBack">Back to the remote</button>
    </div>`;
  const stage = document.createElement('div');
  stage.id = 'tvStage';
  stage.style.cssText = 'position:fixed;left:-900px;top:0;width:320px;height:240px;pointer-events:none;';
  document.body.appendChild(stage);
  const glassScreen = glass.querySelector('#tvGlassScreen');
  const glassMsg = glass.querySelector('#tvGlassMsg');
  const seek = glass.querySelector('#tvSeek');

  function el(tag, cls, id) {
    const n = document.createElement(tag);
    n.className = cls; n.id = id;
    return n;
  }

  // digits buffer
  let digits = '', digitTimer = 0;

  function channel() { return channels[chIndex]; }
  function currentSource() {
    const ch = channel();
    return ch.sources[Math.min(srcIndex, ch.sources.length - 1)];
  }

  function setOsd(line, sub) {
    osd.style.display = on ? 'block' : 'none';
    osd.innerHTML = line + (sub ? `<small>${escapeHtml(sub)}</small>` : '');
  }
  function escapeHtml(s) {
    return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  }

  function updateLcd() {
    const lcd = remote.querySelector('#tvLcd');
    const name = remote.querySelector('#tvLcdName');
    if (!on) { lcd.textContent = '—'; name.textContent = 'Off'; return; }
    if (inputId !== 'tuner') {
      lcd.textContent = inputId.toUpperCase();
      name.textContent = (inputs[inputId] && inputs[inputId].label) || inputId;
      return;
    }
    const ch = channel();
    lcd.textContent = pad(ch.number);
    name.textContent = ch.name;
  }

  function applyGain() {
    video.volume = muted ? 0 : vol;
    video.muted = muted;
    const iframe = glassScreen.querySelector('iframe');
    if (iframe && !shownNotes.has('iframe-vol')) {
      shownNotes.add('iframe-vol');
      setOsd('CH ' + pad(channel().number), 'This station keeps its own sound. Mute closes the glass so the room goes quiet.');
    }
  }

  function stopSnowSound() {
    if (staticSnd) { staticSnd.stop(); staticSnd = null; }
  }

  function killRewind() {
    if (rewindTimer) { clearInterval(rewindTimer); rewindTimer = 0; }
  }

  function clearGlassMedia() {
    videoGen += 1;
    killRewind();
    video.onerror = null;
    video.pause();
    video.removeAttribute('src');
    try { video.load(); } catch (e) {}
    glassScreen.querySelectorAll('iframe').forEach(n => n.remove());
    if (video.parentNode) video.parentNode.removeChild(video);
    glassMsg.textContent = '';
    glass.classList.remove('open', 'transport', 'picture');
  }

  function stopTunerMedia() {
    clearGlassMedia();
    paintOk = true;
  }

  let inputId = 'tuner';
  const inputs = {
    tuner: { label: 'TV', activate() {}, deactivate() { stopTunerMedia(); } },
  };

  function setInput(id) {
    if (!inputs[id] || id === inputId) return;
    inputs[inputId].deactivate();
    inputId = id;
    inputs[id].activate();
    if (id !== 'tuner') {
      stopTunerMedia();
      if (!on) setPower(true, true);
      active = { kind: 'card', title: inputs[id].label || id, text: inputs[id].idle || 'No picture yet.' };
      updateLcd();
      renderGuide();
    } else if (on) tune(channel().number, true);
    else updateLcd();
    ctx.emit('tv', { input: id, on });
  }

  function addInput(id, spec) {
    inputs[id] = Object.assign(inputs[id] || {}, spec);
    const row = remote.querySelector('#tvInputs');
    if (!row.querySelector('[data-input="tuner"]')) {
      const tvBtn = document.createElement('button');
      tvBtn.type = 'button'; tvBtn.dataset.input = 'tuner'; tvBtn.textContent = 'TV';
      tvBtn.addEventListener('click', e => { e.stopPropagation(); if (inputId !== 'tuner') setInput('tuner'); });
      row.appendChild(tvBtn);
    }
    if (row.querySelector(`[data-input="${id}"]`)) return;
    const b = document.createElement('button');
    b.type = 'button'; b.dataset.input = id; b.textContent = spec.label || id;
    b.addEventListener('click', e => { e.stopPropagation(); if (spec.plugged && !spec.plugged()) { setOsd('INPUT', spec.unplugged || 'Plug the cable into the set first.'); return; } setInput(id); });
    row.appendChild(b);
  }

  function presentVideo(src, title, cors, onError) {
    const gen = ++videoGen;
    paintOk = true;
    active = { kind: 'video', title: title || 'Video' };
    video.crossOrigin = cors ? 'anonymous' : null;
    video.src = src;
    video.playbackRate = 1;
    stage.appendChild(video);
    glass.classList.add('open', 'picture');
    glass.classList.remove('transport');
    glassMsg.textContent = title || '';
    const play = () => { if (gen !== videoGen) return; video.play().catch(() => { if (gen === videoGen) glassMsg.textContent = 'Tap the glass for sound.'; }); };
    if (video.readyState >= 2) play(); else video.addEventListener('loadeddata', play, { once: true });
    video.addEventListener('error', () => {
      if (gen !== videoGen) return;
      if (onError) onError();
      else failSource('That picture would not start.');
    }, { once: true });
  }

  function presentIframe(url, title) {
    active = { kind: 'iframe', title, url };
    openUrl = url;
    const iframe = document.createElement('iframe');
    iframe.allow = 'autoplay; fullscreen; encrypted-media';
    iframe.referrerPolicy = 'strict-origin-when-cross-origin';
    iframe.src = url;
    glassScreen.appendChild(iframe);
    glass.classList.add('open', 'picture');
    glass.classList.remove('transport');
    glassMsg.textContent = 'Tuning…';
    iframe.addEventListener('load', () => {
      let blocked = false;
      try {
        const href = iframe.contentWindow.location.href;
        blocked = !href || href === 'about:blank';
      } catch (e) { blocked = false; }
      if (blocked) {
        iframe.remove();
        failSource('The station refused to play inside the TV.');
      } else glassMsg.textContent = '';
    });
  }

  function failSource(why) {
    const ch = channel();
    const src = currentSource();
    if (src && src.url) openUrl = src.url;
    setOsd('CH ' + pad(ch.number), why);
    if (srcIndex < ch.sources.length - 1) {
      srcIndex += 1;
      stopTunerMedia();
      startSource(true);
    } else {
      active = { kind: 'builtin', id: 'note', text: why };
      clearGlassMedia();
    }
  }

  function startSource(fromFallback) {
    if (inputId !== 'tuner') return;
    const ch = channel();
    const src = ch.sources[srcIndex];
    if (!src) return;
    openUrl = src.url || (src.id ? `https://www.youtube-nocookie.com/embed/${src.id}` : openUrl);
    if (src.type === 'builtin') {
      active = { kind: 'builtin', id: src.id, text: src.text || '' };
      if (!fromFallback) { /* picture is on the set itself */ }
      return;
    }
    if (src.type === 'file') {
      if (!myTapes.length) {
        active = { kind: 'builtin', id: 'note', text: 'Channel 14 plays videos you put in channels/my-videos/. None are there yet, and none are stored on this site.' };
        openUrl = '';
        return;
      }
      const tape = myTapes[tapeIndex % myTapes.length];
      openUrl = tape.url;
      presentVideo(tape.url, tape.name, false);
      return;
    }
    if (src.type === 'archive') {
      openUrl = src.page || src.url;
      // No crossOrigin: archive.org's file host often omits CORS, and asking for it
      // makes the element fail instead of playing. The glass shows the picture;
      // the set paints frames only when the browser allows it.
      presentVideo(src.url, src.title || ch.name, false);
      return;
    }
    if (src.type === 'youtube') {
      const url = `https://www.youtube-nocookie.com/embed/${src.id}?autoplay=1&rel=0&modestbranding=1`;
      openUrl = `https://www.youtube.com/watch?v=${src.id}`;
      if (src.note && !shownNotes.has(src.id)) { shownNotes.add(src.id); setOsd('CH ' + pad(ch.number), src.note); }
      presentIframe(url, src.title || ch.name);
      return;
    }
    if (src.type === 'site') {
      openUrl = src.url;
      const host = (() => { try { return new URL(src.url).host.replace(/^www\./, ''); } catch (e) { return ''; } })();
      const block = src.embed === false || BLOCKED.find(b => host.endsWith(b.host));
      if (block) {
        const why = src.note || (block.why || 'This station blocks embedding.');
        setOsd('CH ' + pad(ch.number), why + ' Use Open tab.');
        if (srcIndex < ch.sources.length - 1) { srcIndex += 1; startSource(true); return; }
        active = { kind: 'builtin', id: 'note', text: why };
        return;
      }
      if (ctx.isMobile && !fromFallback) {
        active = { kind: 'card', title: src.title || ch.name, text: 'Press On the glass to tune this station. It stays off until you ask, so the phone stays quick.' };
        return;
      }
      presentIframe(src.url, src.title || ch.name);
      return;
    }
    active = { kind: 'builtin', id: 'note', text: 'This source is not one the set knows.' };
  }

  function tune(number, keepSnow) {
    const idx = channels.findIndex(c => c.number === Number(number));
    if (idx < 0) { setOsd('NO CH', number + ' is not on this set.'); return false; }
    if (inputId !== 'tuner') {
      inputs[inputId].deactivate();
      inputId = 'tuner';
      inputs.tuner.activate();
    }
    chIndex = idx;
    srcIndex = 0;
    tapeIndex = 0;
    stopTunerMedia();
    if (!keepSnow) snowUntil = performance.now() + 450;
    if (ctx.isSoundOn() && performance.now() < snowUntil) {
      stopSnowSound();
      staticSnd = ctx.loopNoise(5000, 0.06, false, 'highpass');
    }
    startSource(false);
    updateLcd();
    renderGuide();
    const ch = channel();
    setOsd('CH ' + pad(ch.number) + '  ' + ch.name.toUpperCase(), sourceKind(ch, srcIndex));
    ctx.emit('tv', { on, channel: ch.number, name: ch.name, source: sourceKind(ch, srcIndex) });
    return true;
  }

  function stepChannel(dir) {
    if (inputId !== 'tuner') { setInput('tuner'); return; }
    chIndex = (chIndex + dir + channels.length) % channels.length;
    tune(channel().number);
  }

  function setPower(next, silent) {
    if (on === next) return;
    on = next;
    if (!silent && ctx.click) ctx.click(0.3);
    if (on) {
      snowUntil = performance.now() + 900;
      t = 0;
      if (screenMat) {
        screenMat.map = tex; screenMat.emissiveMap = tex;
        screenMat.emissive = new THREE.Color(1, 1, 1);
        screenMat.emissiveIntensity = 1.3;
        screenMat.color.set(0x000000);
        screenMat.needsUpdate = true;
      }
      if (led) { led.emissive = new THREE.Color(0.2, 1, 0.3); led.emissiveIntensity = 3; }
      if (ctx.isSoundOn()) { stopSnowSound(); staticSnd = ctx.loopNoise(5000, 0.08, false, 'highpass'); }
      if (inputId === 'tuner') tune(channel().number, true);
      else inputs[inputId].activate();
    } else {
      stopTunerMedia();
      if (inputId !== 'tuner') inputs[inputId].deactivate();
      if (screenMat) {
        screenMat.map = null; screenMat.emissiveMap = null;
        screenMat.emissiveIntensity = 0; screenMat.color.set(0x020304);
        screenMat.needsUpdate = true;
      }
      glow.intensity = 0;
      if (led) led.emissiveIntensity = 0;
      stopSnowSound();
      osd.style.display = 'none';
      glass.classList.remove('open');
    }
    updateLcd();
    ctx.emit('tv', { on, channel: on ? channel().number : null });
  }

  function drawSnow() {
    for (let i = 0; i < img.data.length; i += 4) {
      const v = Math.random() * 255;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
    cx.putImageData(img, 0, 0);
    glow.color.set(0xd0d0e0);
    glow.intensity = 1.15;
  }

  function drawBars() {
    const bars = ['#c0c0c0', '#c0c000', '#00c0c0', '#00c000', '#c000c0', '#c00000', '#0000c0'];
    bars.forEach((c, i) => { cx.fillStyle = c; cx.fillRect(i * 320 / 7, 0, 320 / 7 + 1, 165); });
    ['#0000c0', '#131313', '#c000c0', '#131313', '#00c0c0', '#131313', '#c0c0c0'].forEach((c, i) => {
      cx.fillStyle = c; cx.fillRect(i * 320 / 7, 165, 320 / 7 + 1, 20);
    });
    cx.fillStyle = '#00214c'; cx.fillRect(0, 185, 57, 55);
    cx.fillStyle = '#fff'; cx.fillRect(57, 185, 57, 55);
    cx.fillStyle = '#32006a'; cx.fillRect(114, 185, 57, 55);
    cx.fillStyle = '#131313'; cx.fillRect(171, 185, 149, 55);
    glow.color.set(0xc8c8ff); glow.intensity = 2.1;
  }

  function drawShow() {
    const k = t * 0.4;
    const g = cx.createLinearGradient(0, 0, 320, 240);
    g.addColorStop(0, `hsl(${30 + 20 * Math.sin(k)},55%,${38 + 6 * Math.sin(k * 2)}%)`);
    g.addColorStop(1, `hsl(${200 + 30 * Math.sin(k * 0.7)},45%,22%)`);
    cx.fillStyle = g; cx.fillRect(0, 0, 320, 240);
    cx.fillStyle = 'rgba(20,12,10,.85)';
    const x = 160 + 60 * Math.sin(k * 0.8);
    cx.beginPath(); cx.arc(x, 95, 26, 0, 7); cx.fill();
    cx.fillRect(x - 48, 125, 96, 140);
    cx.fillStyle = '#fff'; cx.font = 'bold 22px monospace';
    if ((t % 6) < 2) cx.fillText('CH ' + channel().number, 228, 32);
    glow.color.set(0xffd2a8);
    glow.intensity = 1.8 + 0.4 * Math.sin(t * 3);
  }

  function drawCard(title, text) {
    cx.fillStyle = '#140c08'; cx.fillRect(0, 0, 320, 240);
    cx.fillStyle = '#d8b67a'; cx.fillRect(0, 0, 320, 8);
    cx.font = 'bold 22px Georgia, serif'; cx.fillStyle = '#f3e6cf';
    wrapText(title || 'TV', 16, 48, 288, 26);
    cx.font = '14px sans-serif'; cx.fillStyle = '#e6d3b0';
    if (text) wrapText(text, 16, 110, 288, 18);
    glow.color.set(0xffe0b0); glow.intensity = 1.4;
  }

  function wrapText(text, x, y, max, lh) {
    const words = String(text).split(/\s+/);
    let line = '', yy = y;
    for (const w of words) {
      const test = line ? line + ' ' + w : w;
      if (cx.measureText(test).width > max) { cx.fillText(line, x, yy); line = w; yy += lh; if (yy > 220) return; }
      else line = test;
    }
    if (line) cx.fillText(line, x, yy);
  }

  function scanlines() {
    cx.fillStyle = 'rgba(0,0,0,.18)';
    for (let y = 0; y < 240; y += 3) cx.fillRect(0, y, 320, 1);
    const vg = cx.createRadialGradient(160, 120, 70, 160, 120, 210);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.5)');
    cx.fillStyle = vg; cx.fillRect(0, 0, 320, 240);
    tex.needsUpdate = true;
  }

  function paintVideoFrame() {
    if (!video.videoWidth) return false;
    try {
      cx.drawImage(video, 0, 0, 320, 240);
      paintOk = true;
      glow.color.set(0xffd8b0);
      glow.intensity = 1.7;
      if (glass.classList.contains('picture')) {
        glass.classList.remove('picture');
        glass.classList.add('transport');
        glassMsg.textContent = '';
        stage.appendChild(video);
      }
      return true;
    } catch (e) {
      paintOk = false;
      if (video.parentNode !== glassScreen) glassScreen.appendChild(video);
      glass.classList.add('open', 'picture');
      glass.classList.remove('transport');
      glassMsg.textContent = '';
      return false;
    }
  }

  let acc = 0;
  ctx.anims.push({
    update(dt) {
      if (!on || !screenMat) return true;
      t += dt;
      if (performance.now() < snowUntil) {
        drawSnow();
        scanlines();
        return true;
      }
      if (staticSnd) stopSnowSound();
      acc += dt;
      if (acc < 1 / 30) return true;
      acc = 0;
      if (inputId !== 'tuner') {
        const spec = inputs[inputId];
        if (spec && spec.draw) spec.draw(cx, 320, 240, t);
        else if (active.kind === 'video' && paintOk && paintVideoFrame()) { /* drawn */ }
        else drawCard(active.title || spec.label, active.text || '');
        scanlines();
        return true;
      }
      if (active.kind === 'video' && paintOk && video.readyState >= 2 && paintVideoFrame()) {
        scanlines();
        return true;
      }
      if (active.kind === 'builtin' && active.id === 'bars') drawBars();
      else if (active.kind === 'builtin' && active.id === 'show') drawShow();
      else if (active.kind === 'builtin' && active.id === 'snow') drawSnow();
      else if (active.kind === 'builtin' && active.id === 'note') drawCard(channel().name, active.text);
      else if (active.kind === 'card') drawCard(active.title, active.text);
      else if (active.kind === 'iframe' || active.kind === 'video') drawCard(active.title || channel().name, 'On the glass');
      else drawBars();
      scanlines();
      return true;
    },
  });

  function renderGuide() {
    const list = guide.querySelector('#tvGuideList');
    list.innerHTML = '';
    channels.forEach((c, i) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'ch' + (i === chIndex && inputId === 'tuner' ? ' on' : '');
      const kind = (c.sources[0] && c.sources[0].type) || '';
      b.innerHTML = `<b>${pad(c.number)}</b><span>${escapeHtml(c.name)}</span><span class="tag">${kind}</span>`;
      b.addEventListener('click', e => { e.stopPropagation(); if (!on) setPower(true, true); tune(c.number); });
      list.appendChild(b);
    });
  }
  renderGuide();

  function transport(cmd) {
    const spec = inputs[inputId];
    if (inputId !== 'tuner' && spec && spec.transport) { spec.transport(cmd); return; }
    if (active.kind !== 'video' && !video.src) {
      if (cmd === 'fwd' && channel().sources[0] && channel().sources[0].type === 'file' && myTapes.length) {
        tapeIndex = (tapeIndex + 1) % myTapes.length;
        tune(channel().number);
      }
      setOsd('REMOTE', 'Play, pause, and the seek bar work on a video picture.');
      return;
    }
    if (cmd === 'play') { video.playbackRate = 1; killRewind(); video.play().catch(() => {}); }
    else if (cmd === 'pause') { killRewind(); video.pause(); }
    else if (cmd === 'stop') { killRewind(); video.pause(); video.currentTime = 0; }
    else if (cmd === 'ff') { killRewind(); video.playbackRate = Math.min(4, (video.playbackRate || 1) * 2); video.play().catch(() => {}); }
    else if (cmd === 'rw') {
      video.pause();
      killRewind();
      rewindTimer = setInterval(() => { video.currentTime = Math.max(0, video.currentTime - 0.35); }, 80);
    } else if (cmd === 'back') video.currentTime = Math.max(0, video.currentTime - 10);
    else if (cmd === 'fwd') {
      if (channel().sources[0] && channel().sources[0].type === 'file' && myTapes.length > 1 && video.currentTime > (video.duration || 9) - 1) {
        tapeIndex = (tapeIndex + 1) % myTapes.length; tune(channel().number); return;
      }
      video.currentTime = Math.min((video.duration || video.currentTime + 10) - 0.1, video.currentTime + 10);
    }
  }

  function watch() {
    if (!on) setPower(true);
    if (inputId !== 'tuner') { setOsd('INPUT', 'The glass follows the TV channels. Switch back to TV.'); return; }
    const src = currentSource();
    if (!src) return;
    if (src.type === 'builtin') { setOsd('CH ' + pad(channel().number), 'This channel is already on the set.'); return; }
    if (src.type === 'site' || src.type === 'youtube') {
      stopTunerMedia();
      startSource(true);
      if (src.type === 'site' && src.embed !== false) presentIframe(src.url, src.title || channel().name);
      return;
    }
    if ((src.type === 'archive' || src.type === 'file') && video.src) {
      glass.classList.add('open', 'picture');
      glass.classList.remove('transport');
    }
  }

  function openTab() {
    if (!openUrl) { setOsd('REMOTE', 'This channel lives on the set.'); return; }
    window.open(openUrl, '_blank', 'noopener');
  }

  function act(name, extra) {
    ctx.audio();
    if (name === 'power') setPower(!on);
    else if (name === 'mute') {
      muted = !muted; applyGain();
      const iframe = glassScreen.querySelector('iframe');
      if (iframe) {
        if (muted) { iframe.dataset.src = iframe.src; iframe.src = 'about:blank'; glassMsg.textContent = 'Muted. The station’s own sound is stopped with the picture.'; }
        else if (iframe.dataset.src) { iframe.src = iframe.dataset.src; glassMsg.textContent = ''; }
      }
      setOsd(muted ? 'MUTE' : 'SOUND', muted ? 'Muted' : 'Volume ' + Math.round(vol * 100));
    } else if (name === 'vol-' || name === 'vol+') {
      vol = Math.max(0, Math.min(1, vol + (name === 'vol+' ? 0.1 : -0.1)));
      muted = false; applyGain();
      setOsd('VOL ' + Math.round(vol * 100), glassScreen.querySelector('iframe') ? 'The TV volume moves tapes and discs. A station in the glass keeps its own.' : '');
    } else if (name === 'ch-' || name === 'ch+') stepChannel(name === 'ch+' ? 1 : -1);
    else if (name === 'guide') { guide.classList.toggle('open'); renderGuide(); }
    else if (name === 'watch') watch();
    else if (name === 'tab') openTab();
    else if (name === 'close') setRemote(false);
    else if (name === 'digit') pressDigit(extra);
    else transport(name);
    updateLcd();
  }

  function pressDigit(k) {
    if (k === 'CLR') { digits = ''; return; }
    if (k === 'ENT') { if (digits) tune(parseInt(digits, 10)); digits = ''; return; }
    digits = (digits + k).slice(-3);
    setOsd('CH ' + digits, 'Enter, or wait');
    clearTimeout(digitTimer);
    digitTimer = setTimeout(() => { if (digits) { tune(parseInt(digits, 10)); digits = ''; } }, 1100);
  }

  remote.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    e.stopPropagation();
    act(b.dataset.act, b.dataset.k);
  });
  guide.querySelector('#tvGuideClose').addEventListener('click', e => { e.stopPropagation(); guide.classList.remove('open'); });
  glass.querySelector('#tvGlassBack').addEventListener('click', e => {
    e.stopPropagation();
    glass.classList.remove('open', 'picture');
    if (active.kind === 'video') glass.classList.add('open', 'transport');
  });
  seek.addEventListener('input', () => {
    if (video.duration) video.currentTime = (seek.value / 1000) * video.duration;
  });
  video.addEventListener('timeupdate', () => {
    if (video.duration && document.activeElement !== seek) seek.value = String(Math.round(1000 * video.currentTime / video.duration));
  });
  ;[remote, guide, glass].forEach(n => n.addEventListener('pointerdown', e => e.stopPropagation()));

  function setRemote(open) {
    remote.classList.toggle('open', open);
    if (!open) guide.classList.remove('open');
    ctx.emit('tv', { remote: open });
  }

  ctx.onKey(e => {
    if (!remote.classList.contains('open')) return false;
    if (e.target && e.target.closest && e.target.closest('input,textarea')) return false;
    if (ctx.getSitting && ctx.getSitting()) return false;
    const map = { ArrowUp: 'ch+', ArrowDown: 'ch-', Equal: 'vol+', Minus: 'vol-', KeyG: 'guide', KeyM: null };
    if (e.code === 'Escape') { setRemote(false); e.preventDefault(); return true; }
    if (/^Digit/.test(e.code)) { pressDigit(e.code.slice(5)); e.preventDefault(); return true; }
    if (e.code === 'NumpadEnter' || e.code === 'Enter') { pressDigit('ENT'); e.preventDefault(); return true; }
    if (map[e.code]) { act(map[e.code]); e.preventDefault(); return true; }
    return false;
  });

  // Physical remote, left on the rug in front of the set.
  const rig = new THREE.Group();
  rig.name = 'TVRemote';
  const body = box(THREE, 0.055, 0.018, 0.18, 0x2a241c, { roughness: 0.45 });
  rig.add(body);
  add(rig, box(THREE, 0.012, 0.006, 0.012, 0x8e2e24, { emissive: 0x3a0806, roughness: 0.4 }), 0.012, 0.012, -0.07);
  add(rig, box(THREE, 0.03, 0.004, 0.022, 0x1c2430, { roughness: 0.3, emissive: 0x102028, emissiveIntensity: 0.4 }), 0, 0.012, -0.04);
  const aPos = anchor.getWorldPosition(new THREE.Vector3());
  rig.position.set(aPos.x - 0.35, 0.02, aPos.z + 0.15);
  rig.rotation.y = 0.4;
  ctx.scene.add(rig);
  rig.traverse(o => { if (o.isMesh) ctx.pickables.push(o); });

  ctx.register('tv', {
    kind: 'tv', label: 'Big TV', node,
    isOn: () => on,
    state: () => on ? (inputId === 'tuner' ? 'on · ch ' + channel().number : 'on · ' + inputId) : 'off',
    verb: () => on ? 'Turn off' : 'Turn on',
    toggle() { setPower(!on); },
  });
  ctx.register('remote', {
    kind: 'remote', label: 'TV remote', node: rig,
    isOn: () => remote.classList.contains('open'),
    state: () => remote.classList.contains('open') ? 'in hand' : 'on the rug',
    verb: () => remote.classList.contains('open') ? 'Put down' : 'Pick up',
    toggle() { ctx.click && ctx.click(0.2); setRemote(!remote.classList.contains('open')); },
  });

  const api = {
    isOn: () => on,
    power: setPower,
    tune,
    stepChannel,
    channel: () => (on ? { ...channel(), source: sourceKind(channel(), srcIndex), input: inputId } : null),
    channels: () => channels.map(c => ({ number: c.number, name: c.name, type: (c.sources[0] && c.sources[0].type) || '' })),
    setVolume: v => { vol = Math.max(0, Math.min(1, v)); muted = false; applyGain(); },
    setMuted: m => { muted = !!m; applyGain(); },
    volume: () => (muted ? 0 : vol),
    debug: () => ({ on, snow: Math.max(0, snowUntil - performance.now()), input: inputId, channel: channel().number, kind: active.kind, id: active.id }),
    openRemote: () => setRemote(true),
    openGuide: () => { setRemote(true); guide.classList.add('open'); renderGuide(); },
    setInput,
    input: () => inputId,
    addInput,
    video,
    canvas: cv,
    context: cx,
    texture: tex,
    present(picture) { active = picture; },
    card(title, text) { active = { kind: 'card', title, text }; },
    note: msg => setOsd(inputId === 'tuner' ? 'CH ' + pad(channel().number) : inputId.toUpperCase(), msg),
    showGlass: (mode) => { glass.classList.add('open'); glass.classList.toggle('picture', mode !== 'transport'); glass.classList.toggle('transport', mode === 'transport'); },
    hideGlass: () => glass.classList.remove('open', 'picture', 'transport'),
    glassScreen,
    glassMsg,
    attachVideo(src, title, cors, onError) { stopTunerMedia(); presentVideo(src, title, !!cors, onError); },
    clearVideo: stopTunerMedia,
    transport,
    remoteNode: rig,
  };
  ctx.tv = api;
  ctx.extendApi({
    tune: n => tune(n),
    tvChannels: () => api.channels(),
    tvState: () => ({ on, input: inputId, channel: channel().number, name: channel().name, volume: api.volume(), remote: remote.classList.contains('open') }),
    openRemote: () => setRemote(true),
    openGuide: () => api.openGuide(),
  });
  updateLcd();
}
