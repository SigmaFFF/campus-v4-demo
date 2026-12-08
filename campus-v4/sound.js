'use strict';

const campusSound = (() => {
  const music = document.getElementById('campusMusic');
  const coverButton = document.getElementById('coverSound');
  const tracks = {
    campus: music.getAttribute('src'),
    montage: 'campus-v4/audio/memory-album.mp3',
    finish: 'campus-v4/audio/campus-fair.mp3'
  };
  const storageKey = 'campus-audio-settings';
  let prefs = {music:true, effects:true};
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (saved) prefs = {music:saved.music !== false, effects:saved.effects !== false};
  } catch {}
  music.volume = .62;

  let activated = false, away = false, ctx, noise;
  const voices = new Set();
  function updateCoverButton() {
    const playing = !music.paused && prefs.music;
    coverButton.setAttribute('aria-pressed', String(playing));
    coverButton.textContent = playing ? '♫ 关闭配乐' : '♪ 开启配乐';
  }
  music.addEventListener('playing', updateCoverButton);
  music.addEventListener('pause', updateCoverButton);
  function scene(name) {
    if (music.getAttribute('src') === tracks[name]) return;
    music.src = tracks[name];
    syncMusic();
  }
  function syncMusic() {
    if (!activated || away || document.hidden || !prefs.music) music.pause();
    else if (music.paused) music.play().catch(() => {});
  }
  function wakeEffects() {
    if (!activated || away || document.hidden || !prefs.effects) return;
    try {
      if (!ctx) {
        const Audio = window.AudioContext || window.webkitAudioContext;
        if (!Audio) return;
        ctx = new Audio();
        noise = ctx.createBuffer(1, Math.ceil(ctx.sampleRate*.4), ctx.sampleRate);
        const data = noise.getChannelData(0);
        for (let i=0;i<data.length;i++) data[i] = 2*Math.random()-1;
      }
      if (ctx.state !== 'running') ctx.resume().catch(() => {});
    } catch {}
  }
  function silenceEffects() {
    if (!ctx) return;
    for (const source of voices) source.stop();
    ctx.suspend().catch(() => {});
  }
  function sync() {
    syncMusic();
    if (away || document.hidden || !prefs.effects) silenceEffects();
    else wakeEffects();
  }
  function activate() {
    activated = true;
    syncMusic();
    wakeEffects();
  }
  document.addEventListener('click', event => {
    if (event.isTrusted && !coverButton.contains(event.target)) activate();
  }, true);
  coverButton.addEventListener('click', () => {
    const turnOn = music.paused || !prefs.music;
    activated = true;
    set(turnOn, prefs.effects);
    updateCoverButton();
  });
  document.addEventListener('visibilitychange', sync);
  window.addEventListener('pagehide', () => { away=true; sync(); });
  window.addEventListener('pageshow', () => { away=false; sync(); });

  function set(musicOn, effectsOn) {
    prefs = {music:musicOn, effects:effectsOn};
    try { localStorage.setItem(storageKey, JSON.stringify(prefs)); } catch {}
    sync();
  }

  // All voices have an attack and a release. Short bursts of filtered noise
  // give the shutter, paper and clapper their different physical textures.
  function play(action) {
    if (!activated || away || document.hidden || !prefs.effects || !ctx) return;
    const start = ctx.currentTime + .008;
    function voice(source, filter, offset, duration, level, attack) {
      const t = start+offset, envelope = ctx.createGain();
      envelope.gain.setValueAtTime(.0001,t);
      envelope.gain.exponentialRampToValueAtTime(level,t+attack);
      envelope.gain.exponentialRampToValueAtTime(.0001,t+duration);
      source.connect(filter || envelope);
      if (filter) filter.connect(envelope);
      envelope.connect(ctx.destination);
      voices.add(source);
      source.onended = () => {
        voices.delete(source);
        source.disconnect();filter?.disconnect();envelope.disconnect();
      };
      source.start(t);source.stop(t+duration+.004);
    }
    function tone(offset, hz, duration, level, endHz=hz, wave='sine') {
      const source = ctx.createOscillator();
      source.type = wave;
      source.frequency.setValueAtTime(hz,start+offset);
      source.frequency.exponentialRampToValueAtTime(endHz,start+offset+duration*.83);
      voice(source,null,offset,duration,level,.008);
    }
    function rustle(offset, hz, duration, level, attack=.005) {
      const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter();
      source.buffer=noise;filter.type='bandpass';filter.frequency.value=hz;filter.Q.value=.8;
      voice(source,filter,offset,duration,level,attack);
    }
    switch (action) {
      case 'paper':
        rustle(0,2100,.09,.11,.016);
        tone(.025,659,.11,.048,784);break;
      case 'album':
        [659,784,988].forEach((hz,i)=>tone(i*.11,hz,.32,.075));
        break;
      case 'finish':
        [523,659,784,1047].forEach((hz,i)=>tone(i*.105,hz,i===3 ? .48 : .22,.09,hz,'triangle'));
        break;
      case 'portal':
        [392,494,587,784].forEach((hz,i) => tone(i*.095,hz,.34,.105-i*.009,hz,'triangle'));
        tone(.35,1175,.35,.045);break;
      case 'sent':
        tone(0,587,.14,.13);tone(.10,880,.31,.13);break;
      case 'snap':
        rustle(0,2350,.042,.36);
        rustle(.085,1550,.055,.27);
        tone(.13,988,.16,.068);break;
      case 'read':
        rustle(0,3200,.16,.21,.036);
        rustle(.08,1850,.11,.17,.018);
        tone(.16,784,.24,.086);break;
      case 'print':
        rustle(0,1200,.052,.30);
        rustle(.068,1760,.046,.22);
        tone(.13,523,.14,.09,659,'triangle');break;
      case 'clap':
        rustle(0,1200,.050,.44);
        tone(0,340,.074,.15,245);
        rustle(.09,2050,.04,.19);break;
      case 'jump':
        tone(0,360,.17,.14,860,'triangle');
        tone(.20,710,.13,.095,540);break;
    }
  }
  return {get preferences(){return prefs;}, set, play, activate, scene};
})();
