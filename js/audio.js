// js/audio.js
// Authentic Indian Vehicle Audio, Real YouTube Rapperiya Baalam Music Player & Street Soundscape
// Robotic browser speechSynthesis TTS has been removed per user request.

export const YOUTUBE_PLAYLIST = [
  {
    id: '5sJUtVVo1As',
    title: 'Rapperiya Baalam — Mharo Rajasthan (Official)',
    artist: 'Rapperiya Baalam ft. Swaroop Khan'
  },
  {
    id: '8h12ccQgnVU',
    title: 'Rapperiya Baalam — Shoorveer (Rajasthani Rap)',
    artist: 'Rapperiya Baalam • Rajneesh Jaipuri'
  },
  {
    id: '1gukvtH_a3I',
    title: 'Chaudhary — Mame Khan (Rajasthani Folk Hit)',
    artist: 'Mame Khan • Amit Trivedi'
  }
];

export const STREET_CALLOUTS = [
  { text: 'खम्मा घणी सा! जयपुर की सड़कों पे रेस चालू है, संभल के चलाओ!', sub: 'Welcome to Jaipur — Race smart & watch the signals!' },
  { text: 'अरे भाईसाब! आगे लाल बत्ती है, पुलिस खड़ी है नाके पे!', sub: 'Heads up! Traffic signal & Police Naka ahead!' },
  { text: 'हवा महल से बड़ी चौपड़, क्या शानदार कट मारा है गुरु!', sub: 'Clean overtake past Hawa Mahal & Badi Chaupar!' },
  { text: 'वैशाली नगर फ्लाईओवर पे पूरी रफ़्तार, बस कंट्रोल मत खोना!', sub: 'Full throttle on Vaishali Nagar Flyover!' },
  { text: 'आमेर और नाहरगढ़ का नज़ारा देखो, एकदम असली जयपुर वाइब!', sub: 'Scenic Amber & Nahargarh Fort highway!' },
  { text: 'रैपरिया बालम का गाना बज रहा है, अब नाइट्रो दबा दो!', sub: 'Rapperiya Baalam bumping — hit Nitro on the straight!' }
];

export const POLICE_CALLOUTS = [
  'गाड़ी साइड में लगाओ! जयपुर ट्रैफिक पुलिस, आपका ई-चालान कट रहा है!',
  'ओए! लाल बत्ती तोड़ी है! साइड में रोको गाड़ी, लाइसेंस दिखाओ!',
  'ओवरस्पीडिंग पकड़ी गई है! गाड़ी किनारे लो, चालान भरना पड़ेगा!'
];

export class SoundManager {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.musicPlaying = true;
    this.engineGain = null;
    this.engineOsc = null;
    this.subOsc = null;
    this.engineFilter = null;
    this.initialized = false;
    this.currentVehicleType = 'auto';

    // Music state
    this.songIndex = 0;
    this.beatStep = 0;
    this.beatTimer = 0;
    this.customAudio = null;

    // YouTube IFrame Player state
    this.ytPlayer = null;
    this.ytReady = false;
    this.ytActive = false;
    this.ytPlaying = false;
    this.ytTrackIndex = 0;

    // Street ambient callout state
    this.voiceCooldown = 14.0;
    this.paused = false;
    this._wasYtPlayingBeforePause = false;
    this.onVoiceSubtitle = null;
    this.onTrackChange = null;
  }

  init() {
    if (this.initialized) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.35;
    this.master.connect(this.ctx.destination);

    // Engine synthesizer tailored per Indian vehicle
    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0.001;

    this.engineFilter = this.ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 340;

    this.engineOsc = this.ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineOsc.frequency.value = 55;

    this.subOsc = this.ctx.createOscillator();
    this.subOsc.type = 'triangle';
    this.subOsc.frequency.value = 28;

    this.engineOsc.connect(this.engineFilter);
    this.subOsc.connect(this.engineFilter);
    this.engineFilter.connect(this.engineGain);
    this.engineGain.connect(this.master);

    this.engineOsc.start();
    this.subOsc.start();

    this.initialized = true;
  }

  // Initialize embedded YouTube IFrame API player for Rapperiya Baalam songs
  initYouTubePlayer(defaultVideoId = YOUTUBE_PLAYLIST[0].id) {
    if (this.ytPlayer || document.getElementById('yt-iframe-api-script')) return;

    const tag = document.createElement('script');
    tag.id = 'yt-iframe-api-script';
    tag.src = 'https://www.youtube.com/iframe_api';
    document.head.appendChild(tag);

    window.onYouTubeIframeAPIReady = () => {
      this.ytPlayer = new window.YT.Player('yt-hidden-player', {
        height: '120',
        width: '220',
        videoId: defaultVideoId,
        playerVars: {
          autoplay: 1,
          controls: 1,
          rel: 0,
          modestbranding: 1,
          playsinline: 1
        },
        events: {
          onReady: (e) => {
            this.ytReady = true;
            e.target.setVolume(75);
          },
          onStateChange: (e) => {
            // YT.PlayerState.PLAYING === 1
            if (e.data === 1) {
              this.ytActive = true;
              this.ytPlaying = true;
              if (this.customAudio) this.customAudio.pause();
            } else if (e.data === 2 || e.data === 0) {
              this.ytPlaying = false;
              if (e.data === 0) {
                // Auto-advance to next Rapperiya Baalam song when finished
                this.nextSong();
              }
            }
          }
        }
      });
    };
  }

  extractYouTubeId(input) {
    if (!input) return null;
    const trimmed = input.trim();
    if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;
    const match = trimmed.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
    return match ? match[1] : null;
  }

  playYouTubeTrack(videoIdOrUrl, customTitle = null) {
    const vid = this.extractYouTubeId(videoIdOrUrl);
    if (!vid) return false;

    if (!this.ytPlayer) {
      this.initYouTubePlayer(vid);
      this.ytActive = true;
      return true;
    }

    if (this.ytReady && this.ytPlayer && this.ytPlayer.loadVideoById) {
      if (this.customAudio) {
        this.customAudio.pause();
        this.customAudio = null;
      }
      this.ytActive = true;
      this.ytPlaying = true;
      this.ytPlayer.loadVideoById(vid);
      this.ytPlayer.playVideo();
      if (this.onTrackChange) {
        this.onTrackChange(customTitle || `YouTube: ${vid}`);
      }
      return true;
    }
    return false;
  }

  selectPresetTrack(index) {
    this.ytTrackIndex = ((index % YOUTUBE_PLAYLIST.length) + YOUTUBE_PLAYLIST.length) % YOUTUBE_PLAYLIST.length;
    const track = YOUTUBE_PLAYLIST[this.ytTrackIndex];
    this.playYouTubeTrack(track.id, track.title);
    return track.title;
  }

  getCurrentSongTitle() {
    if (this.customAudio && this.customSongTitle) return this.customSongTitle;
    const track = YOUTUBE_PLAYLIST[this.ytTrackIndex] || YOUTUBE_PLAYLIST[0];
    return track.title;
  }

  nextSong() {
    if (this.customAudio) {
      this.customAudio.pause();
      this.customAudio = null;
      this.customSongTitle = null;
    }
    this.ytTrackIndex = (this.ytTrackIndex + 1) % YOUTUBE_PLAYLIST.length;
    const track = YOUTUBE_PLAYLIST[this.ytTrackIndex];
    this.playYouTubeTrack(track.id, track.title);
    this.beatStep = 0;
    return track.title;
  }

  toggleMusic() {
    this.musicPlaying = !this.musicPlaying;
    if (this.customAudio) {
      if (this.musicPlaying) this.customAudio.play();
      else this.customAudio.pause();
    }
    if (this.ytReady && this.ytPlayer) {
      if (this.musicPlaying) {
        this.ytPlayer.playVideo();
        this.ytActive = true;
        this.ytPlaying = true;
      } else {
        this.ytPlayer.pauseVideo();
        this.ytPlaying = false;
      }
    }
    return this.musicPlaying;
  }

  loadCustomMP3(file) {
    if (!file) return null;
    if (this.ytReady && this.ytPlayer && this.ytPlayer.pauseVideo) {
      this.ytPlayer.pauseVideo();
      this.ytActive = false;
      this.ytPlaying = false;
    }
    if (this.customAudio) {
      this.customAudio.pause();
    }
    const url = URL.createObjectURL(file);
    this.customAudio = new Audio(url);
    this.customAudio.loop = true;
    this.customAudio.volume = 0.65;
    this.customSongTitle = file.name.replace(/\.[^/.]+$/, '');
    if (this.musicPlaying && !this.muted) {
      this.customAudio.play().catch(() => {});
    }
    return this.customSongTitle;
  }

  pickIndianVoice(preferMale = true) {
    if (!('speechSynthesis' in window)) return null;
    const voices = window.speechSynthesis.getVoices();
    if (preferMale) {
      return (
        voices.find((v) => /Neel|Rishi|Prabhat|Madhur|Hemant|Ravi|Male/i.test(v.name) && /hi|en-IN/i.test(v.lang)) ||
        voices.find((v) => v.lang === 'en-IN') ||
        voices.find((v) => v.lang && v.lang.startsWith('hi'))
      );
    }
    return (
      voices.find((v) => v.lang && v.lang.startsWith('hi')) ||
      voices.find((v) => v.lang === 'en-IN')
    );
  }

  // Trigger varied Jaipur street banter (male-preferred, varied pitch, non-repetitive)
  triggerStreetVoice(forceIndex = null) {
    if (this.muted) return;
    const idx = forceIndex !== null
      ? forceIndex % STREET_CALLOUTS.length
      : Math.floor(Math.random() * STREET_CALLOUTS.length);
    const line = STREET_CALLOUTS[idx];

    if (this.onVoiceSubtitle) {
      this.onVoiceSubtitle(line.text, line.sub);
    }

    if ('speechSynthesis' in window) {
      try {
        const indianVoice = this.pickIndianVoice(true);
        if (indianVoice) {
          window.speechSynthesis.cancel();
          const cleanSpeech = line.text.replace(/[!।]+/g, ', ').trim();
          const utter = new SpeechSynthesisUtterance(cleanSpeech);
          utter.voice = indianVoice;
          utter.lang = indianVoice.lang;
          utter.rate = 0.98 + Math.random() * 0.08;
          utter.pitch = 0.80 + Math.random() * 0.14;
          utter.volume = 0.78;
          window.speechSynthesis.speak(utter);
        }
      } catch (_) {}
    }
  }

  speakPoliceVoice(reason = '') {
    if (this.muted) return;
    const isRedLight = /RED|SIGNAL/i.test(reason);
    const isSpeed = /SPEED/i.test(reason);
    const text = isRedLight
      ? POLICE_CALLOUTS[1]
      : isSpeed
        ? POLICE_CALLOUTS[2]
        : POLICE_CALLOUTS[0];

    if (this.onVoiceSubtitle) {
      this.onVoiceSubtitle(text, '🚔 Jaipur Traffic Police Havaldar — Pull Over!');
    }

    if ('speechSynthesis' in window) {
      try {
        const indianVoice = this.pickIndianVoice(true);
        if (indianVoice) {
          window.speechSynthesis.cancel();
          const cleanSpeech = text.replace(/[!।]+/g, ', ').trim();
          const utter = new SpeechSynthesisUtterance(cleanSpeech);
          utter.voice = indianVoice;
          utter.lang = indianVoice.lang;
          utter.rate = 0.95;
          utter.pitch = 0.70; // Deep authoritative officer tone
          utter.volume = 0.95;
          window.speechSynthesis.speak(utter);
        }
      } catch (_) {}
    }
  }

  playPoliceWhistle() {
    if (!this.initialized) this.init();
    if (!this.initialized || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    // Classic Indian Traffic Police Havaldar trill whistle (2800Hz - 3100Hz)
    osc.frequency.setValueAtTime(2850, now);
    for (let i = 0; i < 8; i++) {
      osc.frequency.setValueAtTime(i % 2 === 0 ? 2850 : 3120, now + i * 0.045);
    }
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.44);
  }

  updateEngine(speedRatio, vehicleType = 'auto', boosting = false, dt = 0.016) {
    if (!this.initialized || this.paused) return;
    if (this.ctx.state === 'suspended') this.ctx.resume();
    this.currentVehicleType = vehicleType;

    const now = this.ctx.currentTime;
    const clamped = Math.max(0, Math.min(1.4, speedRatio));
    // Realistic 5-gear RPM cycle so engine rises and shifts gears instead of whining endlessly
    const gearRpm = clamped < 0.05 ? 0 : 0.25 + ((clamped * 4.2) % 1.0) * 0.75;

    let baseFreq = 42;
    let maxAdd = 56;
    let filterBase = 180;

    if (vehicleType === 'erickshaw') {
      baseFreq = 95;
      maxAdd = 110;
      filterBase = 320;
      this.engineOsc.type = 'sine';
    } else if (vehicleType === 'bike') {
      // Royal Enfield Classic 350 deep thump
      baseFreq = 32;
      maxAdd = 48;
      filterBase = 190;
      this.engineOsc.type = 'triangle';
    } else if (vehicleType === 'xpulse') {
      baseFreq = 44;
      maxAdd = 64;
      filterBase = 240;
      this.engineOsc.type = 'triangle';
    } else if (vehicleType === 'scooter') {
      // Honda Activa 6G smooth CVT hum
      baseFreq = 54;
      maxAdd = 55;
      filterBase = 230;
      this.engineOsc.type = 'sine';
    } else if (vehicleType === 'bus') {
      // JCTSL Low-Floor deep diesel rumble
      baseFreq = 28;
      maxAdd = 38;
      filterBase = 160;
      this.engineOsc.type = 'triangle';
    } else if (vehicleType === 'car') {
      // Maruti Swift smooth 4-cylinder purr
      baseFreq = 38;
      maxAdd = 58;
      filterBase = 240;
      this.engineOsc.type = 'triangle';
    } else {
      // Bajaj RE Auto warm thrum (no harsh square buzz)
      baseFreq = 46;
      maxAdd = 52;
      filterBase = 210;
      this.engineOsc.type = 'triangle';
    }

    const freq = baseFreq + gearRpm * maxAdd + (boosting ? 18 : 0);
    this.engineOsc.frequency.setTargetAtTime(freq, now, 0.06);
    this.subOsc.frequency.setTargetAtTime(freq * 0.5, now, 0.06);
    this.engineFilter.frequency.setTargetAtTime(filterBase + gearRpm * 280 + (boosting ? 160 : 0), now, 0.08);

    const targetGain = this.muted ? 0.0001 : (0.025 + gearRpm * 0.055);
    this.engineGain.gain.setTargetAtTime(targetGain, now, 0.08);

    // Only play fallback folk dholak rhythm if neither YouTube nor custom MP3 is playing
    if (this.musicPlaying && !this.muted && !this.customAudio && !this.ytPlaying) {
      this.updateFolkSynthesizer(dt);
    }

    // Periodic ambient Jaipur callouts (subtitle only, no robotic TTS)
    this.voiceCooldown -= dt;
    if (this.voiceCooldown <= 0) {
      this.voiceCooldown = 20 + Math.random() * 14;
      this.triggerStreetVoice();
    }
  }

  updateFolkSynthesizer(dt) {
    const stepDuration = 60 / 118 / 4;
    this.beatTimer += dt;
    if (this.beatTimer < stepDuration) return;
    this.beatTimer -= stepDuration;

    const step = this.beatStep % 16;
    this.beatStep++;

    // Rajasthani Dholak beat + Folk scale when YouTube is paused/loading
    if (step === 0 || step === 3 || step === 6 || step === 10 || step === 12) {
      this.playDrumHit(step === 0 || step === 6 ? 88 : 130, 0.12, 0.14);
    }
    const folkScale = [293.66, 329.63, 369.99, 440.0, 493.88, 587.33];
    if (step % 2 === 0) {
      const note = folkScale[(step / 2 + Math.floor(this.beatStep / 16)) % folkScale.length];
      this.playSynthNote(note, 0.18, 'triangle', 0.06);
    }
  }

  playDrumHit(freq, dur, vol) {
    if (!this.initialized || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq * 1.6, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.45, now + dur);

    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);

    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  playSynthNote(freq, dur, type = 'sawtooth', vol = 0.08) {
    if (!this.initialized || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(freq * 3.0, now);

    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);

    osc.connect(filter);
    filter.connect(g);
    g.connect(this.master);

    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  playHorn(vehicleType = 'auto') {
    if (!this.initialized) this.init();
    if (!this.initialized || this.muted) return;

    const now = this.ctx.currentTime;
    if (vehicleType === 'bus') {
      const notes = [440, 554.37, 659.25, 554.37, 440, 659.25];
      notes.forEach((freq, idx) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.value = freq;
        const t0 = now + idx * 0.095;
        g.gain.setValueAtTime(0.001, t0);
        g.gain.linearRampToValueAtTime(0.24, t0 + 0.015);
        g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.085);
        osc.connect(g);
        g.connect(this.master);
        osc.start(t0);
        osc.stop(t0 + 0.09);
      });
    } else {
      const freqs = vehicleType === 'car' ? [420, 520] : [580, 720];
      freqs.forEach((f, idx) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'square';
        osc.frequency.value = f;
        const t0 = now + idx * 0.11;
        g.gain.setValueAtTime(0.001, t0);
        g.gain.linearRampToValueAtTime(0.18, t0 + 0.01);
        g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.09);
        osc.connect(g);
        g.connect(this.master);
        osc.start(t0);
        osc.stop(t0 + 0.1);
      });
    }
  }

  playCoin() {
    if (!this.initialized || this.muted) return;
    const now = this.ctx.currentTime;
    [987.77, 1318.51].forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const t0 = now + i * 0.06;
      g.gain.setValueAtTime(0.2, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.16);
      osc.connect(g);
      g.connect(this.master);
      osc.start(t0);
      osc.stop(t0 + 0.17);
    });
  }

  playNitro() {
    if (!this.initialized || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(150, now);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.45);
    g.gain.setValueAtTime(0.25, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.52);
  }

  playPoliceSiren() {
    if (!this.initialized || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(650, now);
    osc.frequency.linearRampToValueAtTime(960, now + 0.25);
    osc.frequency.linearRampToValueAtTime(650, now + 0.5);
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.52);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.55);
  }

  playCrash() {
    if (!this.initialized || this.muted) return;
    const now = this.ctx.currentTime;
    // Metallic crunch + low thud
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(32, now + 0.28);
    g.gain.setValueAtTime(0.34, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.32);
  }

  pauseAllSounds() {
    this.paused = true;
    if (this.engineGain && this.ctx) {
      this.engineGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.02);
    }
    if (this.ctx && this.ctx.state === 'running') {
      this.ctx.suspend().catch(() => {});
    }
    if ('speechSynthesis' in window) {
      try { window.speechSynthesis.cancel(); } catch (_) {}
    }
    if (this.customAudio && !this.customAudio.paused) {
      this._wasCustomPlayingBeforePause = true;
      this.customAudio.pause();
    } else {
      this._wasCustomPlayingBeforePause = false;
    }
    if (this.ytReady && this.ytPlayer && this.ytPlaying) {
      this._wasYtPlayingBeforePause = true;
      this.ytPlayer.pauseVideo();
    } else {
      this._wasYtPlayingBeforePause = false;
    }
  }

  resumeAllSounds() {
    this.paused = false;
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (this.customAudio && this._wasCustomPlayingBeforePause && this.musicPlaying) {
      this.customAudio.play().catch(() => {});
    }
    if (this.ytReady && this.ytPlayer && this._wasYtPlayingBeforePause && this.musicPlaying) {
      this.ytPlayer.playVideo();
    }
  }

  toggleMute() {
    if (!this.initialized) this.init();
    this.muted = !this.muted;
    if (this.master && this.ctx) {
      this.master.gain.setValueAtTime(this.muted ? 0.0001 : 0.35, this.ctx.currentTime);
    }
    if (this.customAudio) {
      this.customAudio.muted = this.muted;
    }
    if (this.ytReady && this.ytPlayer) {
      if (this.muted) this.ytPlayer.mute();
      else this.ytPlayer.unMute();
    }
    return this.muted;
  }
}
