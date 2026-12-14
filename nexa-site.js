/* ================================================================
   NEXA AI — Official Website Experience Controller (Phase 2)
   nexa-site.js — Master Precision Build
   Features:
   - 01.mp3 / 02.mp3 / 03.mp3 Audio Controller
   - Product-Centered Feature Network (Nexa Core + 7 Core + 4 Supporting)
   - Nexa Life Pulse travelling energy animation
   - 1-open-at-a-time capsule expansion
   - Intent → Action 6-stage scroll pipeline
   - Room command demo (01.mp4 - 08.mp4, exact commands, reset)
   - Three.js authentic GLB discovery with intersection observer
   ================================================================ */

(function () {
    'use strict';

    // ============================================================
    // AUDIO CONTROLLER, AMBIENT BGM & SFX MANAGEMENT
    // ============================================================
    const BGM_BASE_VOLUME = 0.025;
    const BGM_DUCK_VOLUME = 0;

    const AudioController = {
        muted: false,
        bgmDuckCount: 0,
        bgmFadeRaf: 0,
        bgm: null,
        sounds: {
            act:           new Audio('assets/audio/01.mp3'),
            cmd:           new Audio('assets/audio/02.mp3'),
            dive:          new Audio('assets/audio/03.mp3'),
            lightSwitch:   new Audio('assets/sfx/dragon-studio-light-switch-382712.mp3'),
            curtains:      new Audio('assets/sfx/freesound_community-curtains-opening-or-closing-2-93377.mp3'),
            fluorescent:   new Audio('assets/sfx/freesound_community-flourescent-light-29596.mp3'),
            robot:         new Audio('assets/sfx/ArcadeGameButton_S011TE.16.mp3'),
            tvShutdown:    new Audio('assets/sfx/dragon-studio-tv-shutdown-386167.mp3'),
            cooling:       new Audio('assets/sfx/Air%20Conditioner%20Sounds%20-%20100%25%20Black%20Screen%20White%20Noise.mp3'),
            addingMachine: new Audio('assets/sfx/AddingMachine_S011OF.1.mp3')
        },
        init() {
            // Default to SOUND ON every fresh page entry/reload; clear stale mute flag
            this.muted = false;
            try { localStorage.removeItem('nexa_sound_muted'); } catch (_) {}

            Object.values(this.sounds).forEach(audio => {
                audio.preload = 'auto';
            });

            this.bgm = new Audio('assets/audio/bg-ambient.mp3');
            this.bgm.loop = true;
            this.bgm.preload = 'auto';
            this.bgm.volume = BGM_BASE_VOLUME;
            this.updateMuteUI();
            this.initVisibilityControl();
            if (!document.documentElement.classList.contains('nx-has-intro')) {
                this.welcomeSiteMusic();
            }
        },
        initVisibilityControl() {
            if (this._visBound) return;
            this._visBound = true;

            const onHidden = () => {
                if (this.bgm && !this.bgm.paused) {
                    this.pausedByVisibility = true;
                    this.stopBgm();
                } else {
                    this.pausedByVisibility = false;
                }
                this.stopAllSfx();

                const nexaVideo = document.getElementById('nexaVideo');
                if (nexaVideo && !nexaVideo.paused && !nexaVideo.ended) {
                    this._pausedCommandVideoOnHide = true;
                    try { nexaVideo.pause(); } catch (_) {}
                }

                const introVideo = document.getElementById('introVideo');
                if (document.documentElement.classList.contains('nx-has-intro') && introVideo && !introVideo.paused && !introVideo.ended) {
                    this._pausedIntroVideoOnHide = true;
                    try { introVideo.pause(); } catch (_) {}
                }
            };

            const onVisible = () => {
                if (document.hidden) return;
                if (document.documentElement.classList.contains('nx-has-intro')) {
                    const introVideo = document.getElementById('introVideo');
                    if (this._pausedIntroVideoOnHide && introVideo && !introVideo.ended) {
                        this._pausedIntroVideoOnHide = false;
                        const p = introVideo.play();
                        if (p && p.catch) p.catch(() => {});
                    }
                    return;
                }

                if (this._pausedCommandVideoOnHide) {
                    this._pausedCommandVideoOnHide = false;
                    const nexaVideo = document.getElementById('nexaVideo');
                    if (nexaVideo && !nexaVideo.ended) {
                        nexaVideo.muted = this.muted;
                        nexaVideo.volume = this.muted ? 0 : 1.0;
                        const p = nexaVideo.play();
                        if (p && p.catch) p.catch(() => {});
                    }
                }

                if (!this.muted && (this.pausedByVisibility || (this.bgm && this.bgm.paused))) {
                    this.pausedByVisibility = false;
                    this.startBgm();
                } else {
                    this.pausedByVisibility = false;
                }
            };

            document.addEventListener('visibilitychange', () => {
                if (document.hidden) onHidden();
                else onVisible();
            });
            window.addEventListener('pagehide', onHidden);
            window.addEventListener('pageshow', () => {
                if (!document.hidden) onVisible();
            });
        },
        welcomeSiteMusic() {
            if (this.muted) return;
            this.bindAutoplayUnlock();
            this.startBgm();
            if (!this._bgmLoadBound) {
                this._bgmLoadBound = true;
                this.bgm?.addEventListener('canplaythrough', () => {
                    if (!this.muted && this.bgm.paused && !document.documentElement.classList.contains('nx-has-intro')) {
                        this.startBgm();
                    }
                }, { once: true });
                window.addEventListener('load', () => {
                    if (!this.muted && this.bgm && this.bgm.paused && !document.documentElement.classList.contains('nx-has-intro')) {
                        this.startBgm();
                    }
                }, { once: true });
            }
        },
        bindAutoplayUnlock() {
            if (this._onFirstGesture) return;
            const onFirstGesture = (e) => {
                if (e && e.target && e.target.closest && e.target.closest('#globalSoundToggle, #mobileSoundToggle')) {
                    return;
                }
                if (!this.muted && this.bgm && this.bgm.paused) {
                    this.startBgm();
                }
            };
            ['pointerdown', 'mousedown', 'touchstart', 'keydown', 'click'].forEach(evt => {
                document.addEventListener(evt, onFirstGesture, { capture: true, passive: true });
            });
            this._onFirstGesture = onFirstGesture;
        },
        clearAutoplayUnlock() {
            if (!this._onFirstGesture) return;
            ['pointerdown', 'mousedown', 'touchstart', 'keydown', 'click'].forEach(evt => {
                document.removeEventListener(evt, this._onFirstGesture, { capture: true });
            });
            this._onFirstGesture = null;
        },
        rampBgmVolume(targetVol, durationMs = 1100) {
            if (!this.bgm) return;
            if (this.bgmFadeRaf) {
                cancelAnimationFrame(this.bgmFadeRaf);
                this.bgmFadeRaf = 0;
            }
            const startVol = Math.min(this.bgm.volume, targetVol);
            const startTime = performance.now();
            const step = (now) => {
                if (this.muted || !this.bgm || this.bgm.paused) {
                    this.bgmFadeRaf = 0;
                    return;
                }
                const p = Math.min(1, (now - startTime) / durationMs);
                const ease = 1 - Math.pow(1 - p, 2);
                this.bgm.volume = startVol + (targetVol - startVol) * ease;
                if (p < 1) {
                    this.bgmFadeRaf = requestAnimationFrame(step);
                } else {
                    this.bgmFadeRaf = 0;
                }
            };
            this.bgmFadeRaf = requestAnimationFrame(step);
        },
        startBgm() {
            if (this.muted || !this.bgm) return;
            const targetVol = this.bgmDuckCount > 0 ? BGM_DUCK_VOLUME : BGM_BASE_VOLUME;
            if (!this.bgm.paused) {
                this.bgm.volume = targetVol;
                this.clearAutoplayUnlock();
                return;
            }
            try {
                this.bgm.volume = 0.002;
                const p = this.bgm.play();
                if (p && typeof p.then === 'function') {
                    p.then(() => {
                        this.clearAutoplayUnlock();
                        this.rampBgmVolume(targetVol, 1200);
                    }).catch(() => {
                        this.bgm.volume = targetVol;
                    });
                } else {
                    this.clearAutoplayUnlock();
                    this.rampBgmVolume(targetVol, 1200);
                }
            } catch (_) {
                this.bgm.volume = targetVol;
            }
        },
        stopBgm() {
            if (this.bgmFadeRaf) {
                cancelAnimationFrame(this.bgmFadeRaf);
                this.bgmFadeRaf = 0;
            }
            if (!this.bgm) return;
            try {
                this.bgm.pause();
            } catch (_) {}
        },
        stopAllSfx() {
            if (this._sfxDelayTimer) {
                clearTimeout(this._sfxDelayTimer);
                this._sfxDelayTimer = null;
            }
            ['cmd', 'lightSwitch', 'curtains', 'fluorescent', 'robot', 'tvShutdown', 'cooling', 'addingMachine'].forEach(k => {
                this.stop(k);
            });
        },
        setBgmDuck(ducked) {
            this.bgmDuckCount = ducked ? 1 : 0;
            if (this.bgm && !this.muted) {
                this.bgm.volume = ducked ? BGM_DUCK_VOLUME : BGM_BASE_VOLUME;
            }
        },
        toggleMute() {
            this.muted = !this.muted;
            this.updateMuteUI();
            if (this.muted) {
                this.stopBgm();
                this.stopAllSfx();
            } else {
                if (!commandPlaying) {
                    this.play('act');
                }
                this.startBgm();
            }
            return this.muted;
        },
        updateMuteUI() {
            const isM = this.muted;
            const nexaVideo = document.getElementById('nexaVideo');
            if (nexaVideo) {
                nexaVideo.muted = isM;
                nexaVideo.volume = isM ? 0 : 1.0;
            }
            const navBtn = document.getElementById('globalSoundToggle');
            const navIcon = document.getElementById('globalSoundIcon');
            const navText = document.getElementById('globalSoundText');
            if (navBtn) navBtn.classList.toggle('nx-nav__sound-btn--muted', isM);
            if (navIcon) navIcon.textContent = isM ? '🔇' : '🔊';
            if (navText) navText.textContent = isM ? 'SOUND OFF' : 'SOUND ON';

            const mobIcon = document.getElementById('mobileSoundIcon');
            const mobText = document.getElementById('mobileSoundText');
            if (mobIcon) mobIcon.textContent = isM ? '🔇' : '🔊';
            if (mobText) mobText.textContent = isM ? 'Sound: OFF' : 'Sound: ON';
        },
        play(key, volume = 1.0) {
            if (this.muted) return;
            try {
                const s = this.sounds[key];
                if (!s) return;
                s.currentTime = 0;
                s.volume = Math.max(0, Math.min(1, volume));
                const p = s.play();
                if (p) p.catch(() => { /* Autoplay restriction */ });
            } catch (err) {
                console.warn('[Nexa Audio] Error:', err);
            }
        },
        stop(key) {
            try {
                const s = this.sounds[key];
                if (s) {
                    s.pause();
                    s.currentTime = 0;
                }
            } catch (_) {}
        }
    };

    // Preload audio metadata safely
    AudioController.init();

    // ============================================================
    // STATE
    // ============================================================
    let phase2Initialized  = false;
    let phase2Active       = false;

    // Command experience
    const VIDEOS_PATH = 'assets/room-base/videos/';
    const COMMANDS = [
        { 
            id: 1, 
            text: '\u201cNexa, wake up.\u201d',                   
            src: '01.mp4', 
            sfx: 'lightSwitch',
            tag: 'Wake Briefing',
            desc: 'Gradual illumination and morning briefing initialization.'
        },
        { 
            id: 2, 
            text: '\u201cNexa, open the curtains.\u201d',         
            src: '02.mp4', 
            sfx: 'curtains',
            tag: 'Fenestration',
            desc: 'Natural daylight optimization with motorized shade glide.'
        },
        { 
            id: 3, 
            text: '\u201cNexa, turn on the TV.\u201d',            
            src: '03.mp4', 
            sfx: 'fluorescent',
            tag: 'Display Power',
            desc: 'Low-latency CEC broadcast to main smart display cluster.'
        },
        { 
            id: 4, 
            text: '\u201cNexa, set the mood.\u201d',              
            src: '04.mp4', 
            sfx: 'lightSwitch',
            tag: 'Atmosphere',
            desc: 'Warm color temperature shift with acoustic dampening.'
        },
        { 
            id: 5, 
            text: '\u201cNexa, have the robot join us.\u201d',    
            src: '05.mp4', 
            sfx: 'robot',
            tag: 'Robot Assist',
            desc: 'Spawns companion robot pathfinding to the living lounge.'
        },
        { 
            id: 6, 
            text: '\u201cNexa, start cinema mode.\u201d',         
            src: '06.mp4', 
            sfx: 'tvShutdown',
            tag: 'Cinema Mode',
            desc: 'Dimmable edge lighting drops to 8%, spatial audio activates.'
        },
        { 
            id: 7, 
            text: '\u201cNexa, cool me down.\u201d',              
            src: '07.mp4', 
            sfx: 'cooling',
            tag: 'HVAC Cooling',
            desc: 'Smart HVAC microclimate airflow directed to seating zone.'
        },
        { 
            id: 8, 
            text: '\u201cNexa, let\u2019s call it a night.\u201d',
            src: '08.mp4', 
            sfx: 'tvShutdown',
            tag: 'Night Lockdown',
            desc: 'All non-essential circuits safe shutdown & perimeter armed.'
        }
    ];
    let currentCommandIndex = 0;
    let commandPlaying      = false;
    let commandComplete     = false;

    const preloadedVideoHints = new Set();
    const phase2ScrollTriggers = [];

    // ============================================================
    // FEATURE DEFINITIONS (7 Core + 8 Supporting Constellation Nodes)
    // ============================================================
    const FEATURES = [
        // ── CORE FEATURES (Closer to Nexa, Cyan/Blue themed) ──
        {
            id: 'hybrid',
            type: 'core',
            title: 'Multi-AI Cloud Intelligence',
            desc: 'Gemini, OpenAI, Grok, Perplexity & OpenRouter united through one voice.',
            color: '#00E5FF',
            icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" width="18" height="18"><path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"/><circle cx="12" cy="13" r="2"/></svg>`
        },
        {
            id: 'memory',
            type: 'core',
            title: 'Smart Audio Memory Mode',
            desc: 'Records meetings & voice notes, transcribes speech, extracts action items & recalls context.',
            color: '#00E5FF',
            icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" width="18" height="18"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="22"/></svg>`
        },
        {
            id: 'smarthome',
            type: 'core',
            title: 'Smart Home & Tinxy Control',
            desc: 'Voice control over lights, fans, AC, TV, plugs & Tinxy relays without extra hubs.',
            color: '#00E5FF',
            icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" width="18" height="18"><path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>`
        },
        {
            id: 'lighting',
            type: 'core',
            title: 'Emotion-Reactive Edge Lighting',
            desc: 'WS2812B LED glow shifts across 8 colors matching mood, curiosity & urgency.',
            color: '#00E5FF',
            icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" width="18" height="18"><circle cx="12" cy="12" r="5"/><path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"/></svg>`
        },
        {
            id: 'universal',
            type: 'core',
            title: 'Universal Device Control',
            desc: 'Routes commands across Android (ADB), Windows laptop & Chrome Profile 5 bridges.',
            color: '#00E5FF',
            icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" width="18" height="18"><circle cx="12" cy="12" r="10"/><path d="m4.93 4.93 4.24 4.24M14.83 14.83l4.24 4.24M14.83 9.17l4.24-4.24M4.93 19.07l4.24-4.24"/></svg>`
        },
        {
            id: 'crossapp',
            type: 'core',
            title: 'Cross-App & Service Bridges',
            desc: 'Gmail, Calendar, Drive, Todoist, Telegram, GitHub, Tavily, NewsData & Alpha Vantage.',
            color: '#00E5FF',
            icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" width="18" height="18"><rect width="7" height="7" x="3" y="3" rx="1"/><rect width="7" height="7" x="14" y="3" rx="1"/><rect width="7" height="7" x="14" y="14" rx="1"/><rect width="7" height="7" x="3" y="14" rx="1"/></svg>`
        },
        {
            id: 'character',
            type: 'core',
            title: 'Voice & Character Personas',
            desc: '75-language voice library + Gandhiji, APJ Abdul Kalam, Vivekananda, Einstein & Coach modes.',
            color: '#00E5FF',
            icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" width="18" height="18"><circle cx="12" cy="8" r="5"/><path d="M20 21a8 8 0 0 0-16 0"/></svg>`
        },

        // ── SUPPORTING FEATURES (Outer Ring, Violet themed) ──
        {
            id: 'gnss',
            type: 'supporting',
            title: 'Offline Multi-GNSS Location',
            desc: 'Quectel L89 dual-band GPS, Galileo, QZSS & NavIC (~1.8m precision, zero internet).',
            color: '#8B5CF6',
            icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" width="18" height="18"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>`
        },
        {
            id: 'offline_rtc',
            type: 'supporting',
            title: 'Offline RTC & Music Player',
            desc: 'DS3231 precision real-time clock, alarms/timers & 32GB microSD offline music playback.',
            color: '#8B5CF6',
            icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" width="18" height="18"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>`
        },
        {
            id: 'earphone',
            type: 'supporting',
            title: 'Bluetooth Audio & Earphones',
            desc: 'Private two-way Bluetooth earphone mode and wireless laptop/phone speakerphone bridge.',
            color: '#8B5CF6',
            icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" width="18" height="18"><path d="m7 7 10 10-5 5V2l5 5L7 17"/></svg>`
        },
        {
            id: 'tts_voice',
            type: 'supporting',
            title: 'Human-Like Text-to-Voice',
            desc: 'Converts written scripts, greetings & announcements into emotionally expressive speech.',
            color: '#8B5CF6',
            icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" width="18" height="18"><path d="M2 10v3M6 6v11M10 3v18M14 8v7M18 5v13M22 10v3"/></svg>`
        },
        {
            id: 'automation',
            type: 'supporting',
            title: 'Routine Automation Studio',
            desc: 'Good Morning, Night, Movie & Work routines plus 8-step safe DesktopWorkflows.',
            color: '#8B5CF6',
            icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" width="18" height="18"><path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"/><path d="M16 16h5v5"/></svg>`
        },
        {
            id: 'vision_ocr',
            type: 'supporting',
            title: 'Screen Vision & Local OCR',
            desc: 'Reads unlocked Android & Windows screens locally, extracts text & translates UI.',
            color: '#8B5CF6',
            icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" width="18" height="18"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>`
        },
        {
            id: 'dev_agent',
            type: 'supporting',
            title: 'AI Coding & VS Code Agent',
            desc: 'Inspects workspaces, writes & debugs code, runs scripts, checks syntax & builds tests.',
            color: '#8B5CF6',
            icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" width="18" height="18"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>`
        },
        {
            id: 'safety_haptics',
            type: 'supporting',
            title: 'Motion, Haptics & Safety Gates',
            desc: 'Bosch BMI270 gesture sensing, coin LRA tactile alerts, Emergency SOS & confirmation locks.',
            color: '#8B5CF6',
            icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" width="18" height="18"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>`
        }
    ];

    let activeFeatureId = null;

    // ============================================================
    // DIRECT WEBSITE & INTRO VIDEO ORCHESTRATOR
    // ============================================================
    function bootOfficialSite(opts = {}) {
        document.documentElement.classList.remove('nx-has-intro');
        const introVideo = document.getElementById('introVideo');
        if (introVideo) {
            try { introVideo.pause(); introVideo.muted = true; } catch (_) {}
        }
        const introOverlay = document.getElementById('introOverlay');
        if (introOverlay) {
            introOverlay.style.display = 'none';
        }

        const officialSite = document.getElementById('officialSite');
        if (officialSite) {
            officialSite.classList.add('official-site--active');
            officialSite.style.display = 'block';
        }
        document.body.style.overflow = 'auto';
        initPhase2(opts);
        AudioController.welcomeSiteMusic();
    }

    function runDiveExplosion() {
        const canvas = document.getElementById('diveBurstCanvas');
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        const w = window.innerWidth;
        const h = window.innerHeight;
        const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        const cx = w * 0.5;
        const cy = h * 0.5;
        const palette = ['#00E5FF', '#3B82F6', '#8B5CF6', '#F8FAFC', '#F5B94C'];
        const particles = Array.from({ length: 64 }, (_, i) => {
            const angle = (i / 64) * Math.PI * 2 + (Math.random() - 0.5) * 0.16;
            const speed = 280 + Math.random() * 540;
            return {
                x: cx,
                y: cy,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed,
                size: 1.8 + Math.random() * 3.0,
                drag: 0.94 + Math.random() * 0.03,
                color: palette[i % palette.length]
            };
        });

        const start = performance.now();
        const duration = 520;
        let prev = start;

        const frame = (now) => {
            const elapsed = now - start;
            const dt = Math.min(0.033, (now - prev) / 1000);
            prev = now;
            const t = Math.min(1, elapsed / duration);
            const alpha = Math.max(0, 1 - Math.pow(t, 1.8));

            ctx.clearRect(0, 0, w, h);

            // Expanding dual shockwave rings
            ctx.lineWidth = Math.max(1, 3.2 * (1 - t));
            for (let rIdx = 0; rIdx < 2; rIdx++) {
                const rt = Math.max(0, t - rIdx * 0.1);
                const radius = rt * Math.max(w, h) * 0.62;
                ctx.strokeStyle = rIdx === 0
                    ? `rgba(0, 229, 255, ${(alpha * 0.72).toFixed(3)})`
                    : `rgba(139, 92, 246, ${(alpha * 0.55).toFixed(3)})`;
                ctx.beginPath();
                ctx.arc(cx, cy, radius, 0, Math.PI * 2);
                ctx.stroke();
            }

            // Radiant shard burst (GPU-friendly without per-shard shadowBlur rasterization)
            ctx.lineCap = 'round';
            ctx.globalAlpha = alpha;
            for (let i = 0; i < particles.length; i++) {
                const p = particles[i];
                const ox = p.x;
                const oy = p.y;
                p.vx *= p.drag;
                p.vy *= p.drag;
                p.x += p.vx * dt;
                p.y += p.vy * dt;

                ctx.strokeStyle = p.color;
                ctx.lineWidth = p.size * 0.85;
                ctx.beginPath();
                ctx.moveTo(ox, oy);
                ctx.lineTo(p.x, p.y);
                ctx.stroke();
            }
            ctx.globalAlpha = 1;

            if (t < 1) {
                requestAnimationFrame(frame);
            } else {
                ctx.clearRect(0, 0, w, h);
            }
        };

        requestAnimationFrame(frame);
    }

    function initIntroExperience() {
        const hasIntro = document.documentElement.classList.contains('nx-has-intro');
        if (!hasIntro) {
            bootOfficialSite();
            return;
        }

        const introOverlay       = document.getElementById('introOverlay');
        const introVideo         = document.getElementById('introVideo');
        const btnSkipIntro       = document.getElementById('btnSkipIntro');
        const btnIntroMute       = document.getElementById('btnIntroMute');
        const btnIntroFullscreen = document.getElementById('btnIntroFullscreen');
        const btnExitIntroFs     = document.getElementById('btnExitIntroFs');
        const introMuteIcon      = document.getElementById('introMuteIcon');
        const introMuteLabel  = document.getElementById('introMuteLabel');
        const progressFill    = document.getElementById('introProgressFill');
        const diveInContainer = document.getElementById('diveInContainer');
        const btnDiveIn       = document.getElementById('btnDiveIn');
        const diveTransition  = document.getElementById('diveTransition');
        const diveVeil        = document.getElementById('diveVeil');
        const diveFlash       = document.getElementById('diveFlash');
        const diveLogoZoom    = document.getElementById('diveLogoZoom');

        if (!introOverlay || !introVideo || !btnDiveIn) {
            bootOfficialSite();
            return;
        }
        try { introVideo.disableRemotePlayback = true; } catch (_) {}

        let diveShown = false;
        let isDiving  = false;
        let progressRaf = 0;
        let introUserMuted = false;
        let introUnlocked = false;
        let introUnmuteCleanup = null;

        const syncIntroMuteUI = () => {
            if (!btnIntroMute) return;
            const isMuted = introVideo.muted;
            btnIntroMute.classList.toggle('intro-icon-btn--muted', isMuted);
            btnIntroMute.setAttribute('aria-pressed', String(isMuted));
            if (introMuteIcon) introMuteIcon.textContent = isMuted ? '🔇' : '🔊';
            if (introMuteLabel) {
                introMuteLabel.textContent = isMuted ? 'MUTED' : 'SOUND';
            }
        };

        const ensureIntroPlaysCleanly = () => {
            if (diveShown || isDiving || introVideo.ended) return;
            if (introVideo.paused) {
                const p = introVideo.play();
                if (p && p.catch) p.catch(() => {});
            }
            // Defensive mobile resume check if browser briefly stalled audio sink switch
            setTimeout(() => {
                if (!diveShown && !isDiving && !document.hidden && introVideo.paused && !introVideo.ended) {
                    const p2 = introVideo.play();
                    if (p2 && p2.catch) p2.catch(() => {});
                }
            }, 60);
        };

        let isFsActive = false;
        let usingNativeFs = false;

        const enterIntroFullscreen = async () => {
            if (isFsActive) return;
            isFsActive = true;
            introOverlay.classList.add('intro-overlay--fullscreen');
            if (btnExitIntroFs) btnExitIntroFs.hidden = false;
            if (btnIntroFullscreen) btnIntroFullscreen.setAttribute('aria-pressed', 'true');

            try {
                if (introOverlay.requestFullscreen) {
                    await introOverlay.requestFullscreen({ navigationUI: 'hide' });
                    usingNativeFs = true;
                } else if (introOverlay.webkitRequestFullscreen) {
                    introOverlay.webkitRequestFullscreen();
                    usingNativeFs = true;
                }
            } catch (_) {
                usingNativeFs = false;
            }

            if (screen.orientation && screen.orientation.lock) {
                try {
                    await screen.orientation.lock('landscape');
                    introOverlay.classList.add('intro-overlay--os-landscape');
                } catch (_) {
                    introOverlay.classList.remove('intro-overlay--os-landscape');
                }
            }
        };

        const exitIntroFullscreen = async () => {
            if (!isFsActive) return;
            const wasNativeFs = usingNativeFs;
            isFsActive = false;
            usingNativeFs = false;
            introOverlay.classList.remove('intro-overlay--fullscreen', 'intro-overlay--os-landscape');
            if (btnExitIntroFs) btnExitIntroFs.hidden = true;
            if (btnIntroFullscreen) btnIntroFullscreen.setAttribute('aria-pressed', 'false');

            if (wasNativeFs && screen.orientation && screen.orientation.lock) {
                try { await screen.orientation.lock('portrait'); } catch (_) {}
            }
            if (screen.orientation && screen.orientation.unlock) {
                try { screen.orientation.unlock(); } catch (_) {}
            }
            try {
                if (document.fullscreenElement && document.exitFullscreen) {
                    await document.exitFullscreen();
                } else if (document.webkitFullscreenElement && document.webkitExitFullscreen) {
                    document.webkitExitFullscreen();
                }
            } catch (_) {}
        };

        const onNativeFsChange = () => {
            const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
            if (!fsEl && usingNativeFs && isFsActive) {
                exitIntroFullscreen();
            }
        };
        document.addEventListener('fullscreenchange', onNativeFsChange);
        document.addEventListener('webkitfullscreenchange', onNativeFsChange);

        if (btnIntroFullscreen) {
            btnIntroFullscreen.addEventListener('click', (e) => {
                e.stopPropagation();
                if (!introUserMuted && introVideo.muted) {
                    if (introUnmuteCleanup) introUnmuteCleanup();
                    introUnlocked = true;
                    introVideo.muted = false;
                    introVideo.volume = 1.0;
                    ensureIntroPlaysCleanly();
                    syncIntroMuteUI();
                }
                enterIntroFullscreen();
            });
        }

        if (btnExitIntroFs) {
            btnExitIntroFs.addEventListener('click', (e) => {
                e.stopPropagation();
                exitIntroFullscreen();
            });
        }

        if (btnIntroMute) {
            btnIntroMute.addEventListener('click', (e) => {
                e.stopPropagation();
                if (introUnmuteCleanup) introUnmuteCleanup();
                introUnlocked = true;
                const nextMuted = !introVideo.muted;
                introUserMuted = nextMuted;
                introVideo.muted = nextMuted;
                introVideo.volume = nextMuted ? 0 : 1.0;
                ensureIntroPlaysCleanly();
                syncIntroMuteUI();
            });
        }

        const showDiveInStage = () => {
            if (diveShown) return;
            diveShown = true;
            if (introUnmuteCleanup) introUnmuteCleanup();
            if (progressRaf) {
                cancelAnimationFrame(progressRaf);
                progressRaf = 0;
            }
            if (progressFill) progressFill.style.width = '100%';
            if (btnSkipIntro) btnSkipIntro.classList.add('intro-skip-btn--hidden');

            if (diveInContainer) {
                diveInContainer.classList.add('divein-container--visible');
                if (typeof gsap !== 'undefined') {
                    gsap.fromTo(diveInContainer,
                        { opacity: 0, y: 18 },
                        { opacity: 1, y: 0, duration: 0.6, ease: 'power3.out' }
                    );
                } else {
                    diveInContainer.style.opacity = '1';
                }
            }
        };

        const tickProgress = () => {
            progressRaf = 0;
            if (diveShown || isDiving) return;
            if (introVideo.duration && Number.isFinite(introVideo.duration)) {
                const pct = Math.min(100, (introVideo.currentTime / introVideo.duration) * 100);
                if (progressFill) progressFill.style.width = `${pct.toFixed(2)}%`;
            }
            if (!introVideo.paused && !introVideo.ended) {
                progressRaf = requestAnimationFrame(tickProgress);
            }
        };

        // Default: always start unmuted MP4 audio + video; retry unmuted on buffering abort; only mute if browser strictly enforces NotAllowedError
        const startIntroPlayback = async (retryCount = 0) => {
            if (!introVideo.paused && !introVideo.ended && !introVideo.muted && !introUserMuted) {
                introUnlocked = true;
                syncIntroMuteUI();
                tickProgress();
                return;
            }
            try {
                introVideo.muted = introUserMuted;
                introVideo.volume = introUserMuted ? 0 : 1.0;
                await introVideo.play();
                introUnlocked = true;
                syncIntroMuteUI();
                tickProgress();
            } catch (err) {
                if (err && err.name === 'AbortError' && retryCount < 3) {
                    introVideo.addEventListener('canplay', () => startIntroPlayback(retryCount + 1), { once: true });
                    return;
                }
                if (err && err.name === 'NotAllowedError') {
                    try {
                        introVideo.muted = true;
                        await introVideo.play();
                        syncIntroMuteUI();
                        tickProgress();

                        let handledUnlock = false;
                        const unlockAudio = (e) => {
                            if (handledUnlock) return;
                            if (e && e.target && e.target.closest && e.target.closest('#btnSkipIntro, #btnDiveIn, #btnIntroMute, #btnExitIntroFs')) {
                                return;
                            }
                            handledUnlock = true;
                            cleanupUnmute();
                            introUnlocked = true;
                            if (!introUserMuted) {
                                introVideo.muted = false;
                                introVideo.volume = 1.0;
                            }
                            ensureIntroPlaysCleanly();
                            syncIntroMuteUI();
                        };
                        const cleanupUnmute = () => {
                            ['pointerup', 'touchend', 'click', 'keydown'].forEach(ev =>
                                document.removeEventListener(ev, unlockAudio, { capture: true })
                            );
                            introUnmuteCleanup = null;
                        };
                        introUnmuteCleanup = cleanupUnmute;
                        ['pointerup', 'touchend', 'click', 'keydown'].forEach(ev =>
                            document.addEventListener(ev, unlockAudio, { capture: true, passive: true })
                        );
                    } catch (_err) {
                        showDiveInStage();
                    }
                    return;
                }
                if (retryCount < 3) {
                    introVideo.addEventListener('canplay', () => startIntroPlayback(retryCount + 1), { once: true });
                } else {
                    showDiveInStage();
                }
            }
        };

        introVideo.addEventListener('play', () => {
            if (!progressRaf && !diveShown) progressRaf = requestAnimationFrame(tickProgress);
        });
        introVideo.addEventListener('ended', () => {
            showDiveInStage();
        });
        introVideo.addEventListener('error', () => {
            bootOfficialSite();
        });

        // Right-hand corner SKIP button -> jumps straight to the final frame and shows DIVE IN
        if (btnSkipIntro) {
            btnSkipIntro.addEventListener('click', (e) => {
                e.stopPropagation();
                if (diveShown || isDiving) return;
                AudioController.play('act');
                btnSkipIntro.classList.add('intro-skip-btn--hidden');

                const finishAtEnd = () => {
                    try { introVideo.pause(); } catch (_) {}
                    showDiveInStage();
                };

                if (introVideo.duration && Number.isFinite(introVideo.duration)) {
                    const targetTime = Math.max(0, introVideo.duration - 0.08);
                    let settled = false;
                    const done = () => {
                        if (settled) return;
                        settled = true;
                        finishAtEnd();
                    };
                    introVideo.addEventListener('seeked', done, { once: true });
                    introVideo.currentTime = targetTime;
                    setTimeout(done, 220);
                } else {
                    finishAtEnd();
                }
            });
        }

        // Pre-decode dive transition logo image so zero first-paint hitch occurs on DIVE IN click
        const diveLogoImg = diveLogoZoom.querySelector('img');
        if (diveLogoImg && typeof diveLogoImg.decode === 'function') {
            diveLogoImg.decode().catch(() => {});
        }

        // Press DIVE IN -> Exit fullscreen back to portrait + Locked 60/120fps Logo Explosion into Hero
        btnDiveIn.addEventListener('click', () => {
            if (isDiving) return;
            isDiving = true;

            if (introUnmuteCleanup) introUnmuteCleanup();
            exitIntroFullscreen();
            try { introVideo.pause(); introVideo.muted = true; } catch (_) {}

            // Play dive impact chime (BGM starts inside bootOfficialSite welcoming the user)
            AudioController.play('dive');

            if (diveInContainer && typeof gsap !== 'undefined') {
                gsap.to(diveInContainer, { opacity: 0, scale: 0.94, duration: 0.12, ease: 'power2.in' });
            }

            if (typeof gsap === 'undefined' || !diveTransition || !diveVeil || !diveLogoZoom) {
                bootOfficialSite();
                return;
            }

            diveTransition.classList.add('dive-transition--active');
            diveTransition.style.display = 'flex';

            const tl = gsap.timeline();
            tl.fromTo(diveVeil,
                  { opacity: 0 },
                  { opacity: 1, duration: 0.16, ease: 'power2.inOut', force3D: true },
                  0
              )
              .fromTo(diveLogoZoom,
                  { opacity: 0, scale: 0.52 },
                  { opacity: 1, scale: 1.05, duration: 0.2, ease: 'back.out(1.4)', force3D: true },
                  0.03
              )
              .call(() => {
                  window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
                  bootOfficialSite({ staged: true, keepOverlayDuringFade: true });
              }, null, 0.17)
              .call(() => {
                  runDiveExplosion();
              }, null, 0.22)
              .fromTo(diveFlash,
                  { opacity: 0.85, scale: 0.45 },
                  { opacity: 0, scale: 3.8, duration: 0.4, ease: 'power3.out', force3D: true },
                  0.22
              )
              .to(diveLogoZoom,
                  { scale: 5.8, opacity: 0, duration: 0.38, ease: 'power3.in', force3D: true },
                  0.23
              )
              .to(diveVeil,
                  { opacity: 0, duration: 0.34, ease: 'power2.out', force3D: true },
                  0.42
              )
              .call(() => {
                  if (introOverlay) introOverlay.style.display = 'none';
                  diveTransition.classList.remove('dive-transition--active');
                  diveTransition.style.display = 'none';
                  if (typeof window.__nexaFlushSecondarySections === 'function') {
                      window.__nexaFlushSecondarySections();
                  }
              }, null, 0.78);
        });

        startIntroPlayback();
    }

    function initPhase2(opts = {}) {
        if (phase2Initialized) return;
        phase2Initialized = true;
        phase2Active = true;

        if (window.nexaSetPhase2) window.nexaSetPhase2(true);

        // Stage A: Lightweight immediate Nav, Hero Reveal & Top Sound bindings
        initNav();
        initHeroReveal();
        initAudioButtons();

        let secondaryFlushed = false;
        const flushSecondary = () => {
            if (secondaryFlushed) return;
            secondaryFlushed = true;
            window.__nexaFlushSecondarySections = null;

            // Spread below-the-fold initialization across clean animation frames so hero transition never drops a frame
            requestAnimationFrame(() => {
                initHero3DCanvas();
                initFeatureNetwork();
                initCapabilityInventoryTabs();
                requestAnimationFrame(() => {
                    initCommandExperience();
                    initIntentActionSection();
                    initSectionAnimations();
                    requestAnimationFrame(() => {
                        initProductSection();
                        initInteractive3DTilt();
                        initCustomCursor();
                        initRequestAccessModal();
                        if (window.initReactBitsFX) {
                            window.initReactBitsFX();
                        }
                        if (window.ScrollTrigger) {
                            requestAnimationFrame(() => ScrollTrigger.refresh());
                        }
                    });
                });
            });
        };

        if (opts.staged) {
            window.__nexaFlushSecondarySections = flushSecondary;
        } else {
            initHero3DCanvas();
            initFeatureNetwork();
            initCapabilityInventoryTabs();
            initCommandExperience();
            initIntentActionSection();
            initSectionAnimations();
            initProductSection();
            initInteractive3DTilt();
            initCustomCursor();
            initRequestAccessModal();
            if (window.initReactBitsFX) {
                window.initReactBitsFX();
            }
            setTimeout(() => {
                if (window.ScrollTrigger) ScrollTrigger.refresh();
            }, 250);
        }
    }

    // ============================================================
    // BUTTON AUDIO BINDINGS & ACTION HOOKS
    // ============================================================
    function initAudioButtons() {
        const btnHeroExplore   = document.getElementById('btnHeroExplore');
        const btnHeroSeeAction = document.getElementById('btnHeroSeeAction');
        const ctaRequestBtn    = document.getElementById('ctaRequestBtn');
        const navCtaBtn        = document.getElementById('navCtaBtn');
        const btnExploreHub    = document.getElementById('btnExploreHub');
        const btnReadPrivacy   = document.getElementById('btnReadPrivacyPolicy');

        const bindSound01 = (el) => {
            if (!el) return;
            el.addEventListener('click', () => {
                AudioController.play('act');
            });
        };

        bindSound01(btnHeroExplore);
        bindSound01(btnHeroSeeAction);
        bindSound01(ctaRequestBtn);
        bindSound01(navCtaBtn);
        bindSound01(btnExploreHub);
        bindSound01(btnReadPrivacy);

        if (ctaRequestBtn) {
            ctaRequestBtn.addEventListener('click', (e) => {
                e.preventDefault();
                openRequestAccessModal();
            });
        }

        if (navCtaBtn) {
            navCtaBtn.addEventListener('click', (e) => {
                e.preventDefault();
                openRequestAccessModal();
            });
        }

        document.querySelectorAll('.nx-nav__mobile-link--cta').forEach(btn => {
            bindSound01(btn);
            btn.addEventListener('click', (e) => {
                e.preventDefault();
                openRequestAccessModal();
            });
        });

        // Global Sound Toggles
        const globalSound = document.getElementById('globalSoundToggle');
        if (globalSound) {
            globalSound.addEventListener('click', () => AudioController.toggleMute());
        }
        const mobileSound = document.getElementById('mobileSoundToggle');
        if (mobileSound) {
            mobileSound.addEventListener('click', () => AudioController.toggleMute());
        }

        // Tier Direct Reservation CTAs
        document.querySelectorAll('[data-reserve-tier]').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.preventDefault();
                AudioController.play('act');
                const tierName = btn.getAttribute('data-reserve-tier');
                const tierSelect = document.getElementById('reqTier');
                if (tierSelect && tierName) {
                    for (let opt of tierSelect.options) {
                        if (opt.value.toLowerCase().includes(tierName.toLowerCase())) {
                            tierSelect.value = opt.value;
                            break;
                        }
                    }
                }
                openRequestAccessModal();
            });
        });
    }

    // ============================================================
    // PRODUCT-CENTERED FEATURE NETWORK (Features 10 Split + Orbital)
    // ============================================================
    const FEATURE_SHORT_LABELS = {
        hybrid:         'Multi-AI',
        memory:         'Audio Memory',
        smarthome:      'Smart Home',
        lighting:       'Emotion LED',
        universal:      'Device Bridges',
        crossapp:       'Cross-Apps',
        character:      'Personas',
        gnss:           'Offline GNSS',
        offline_rtc:    'RTC & Music',
        earphone:       'Bluetooth',
        tts_voice:      'Voice TTS',
        automation:     'Routines',
        vision_ocr:     'Screen OCR',
        dev_agent:      'Code Agent',
        safety_haptics: 'Safety Gates'
    };

    const NETWORK_OVERVIEW = {
        eyebrow:  '03 // LIVING INTELLIGENCE SYSTEM',
        pill:     '15-NODE CONSTELLATION',
        pillType: '',
        title:    'The Nexa Capability Constellation.',
        desc:     'Nexa is the central intelligence. Features radiate through animated neural threads. Select any capability on either side to inspect it.',
        status:   '15 capabilities active'
    };

    let networkSwitchTimer = null;

    function initFeatureNetwork() {
        const stage     = document.getElementById('networkStage');
        const svg       = document.getElementById('networkSvg');
        const container = document.getElementById('networkNodesContainer');
        const chipsWrap = document.getElementById('networkLeftChips');
        const actionBtn = document.getElementById('networkActionBtn');
        const resetBtn  = document.getElementById('networkResetBtn');
        if (!stage || !svg || !container) return;

        container.innerHTML = '';
        svg.innerHTML = '';
        if (chipsWrap) chipsWrap.innerHTML = '';

        // Center coordinates in SVG viewBox (620 x 620)
        const cx = 310;
        const cy = 310;
        const rCore = 155;
        const rSupp = 260;

        const coreFeatures = FEATURES.filter(f => f.type === 'core');
        const suppFeatures = FEATURES.filter(f => f.type === 'supporting');
        const nodeCoordinates = {};

        coreFeatures.forEach((feat, i) => {
            const angle = (i / coreFeatures.length) * (Math.PI * 2) - Math.PI / 2;
            const x = Math.round(cx + Math.cos(angle) * rCore);
            const y = Math.round(cy + Math.sin(angle) * rCore);
            nodeCoordinates[feat.id] = { x, y, feat, angle, index: FEATURES.indexOf(feat) };
        });

        suppFeatures.forEach((feat, i) => {
            const angle = (i / suppFeatures.length) * (Math.PI * 2) - Math.PI / 8;
            const x = Math.round(cx + Math.cos(angle) * rSupp);
            const y = Math.round(cy + Math.sin(angle) * rSupp);
            nodeCoordinates[feat.id] = { x, y, feat, angle, index: FEATURES.indexOf(feat) };
        });

        // Build SVG radial threads, pulse dots, right orbital tiles, and left interactive chips
        FEATURES.forEach((feat, idx) => {
            const coord = nodeCoordinates[feat.id];
            if (!coord) return;

            const isCore = feat.type === 'core';
            const shortLabel = FEATURE_SHORT_LABELS[feat.id] || feat.title;

            // Subtle radial spoke thread
            const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
            path.setAttribute('d', `M ${cx} ${cy} L ${coord.x} ${coord.y}`);
            path.setAttribute('stroke', isCore ? 'rgba(0,229,255,0.12)' : 'rgba(139,92,246,0.12)');
            path.setAttribute('stroke-width', '1');
            path.setAttribute('fill', 'none');
            path.setAttribute('id', `thread_${feat.id}`);
            svg.appendChild(path);

            // Travelling pulse energy dot along radial spoke
            const pulseCircle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
            pulseCircle.setAttribute('r', '3.5');
            pulseCircle.setAttribute('fill', isCore ? '#00E5FF' : '#8B5CF6');
            pulseCircle.setAttribute('cx', cx);
            pulseCircle.setAttribute('cy', cy);
            pulseCircle.setAttribute('opacity', '0');
            pulseCircle.setAttribute('id', `pulse_${feat.id}`);
            svg.appendChild(pulseCircle);

            // Right-hand orbiting tile node (no popup capsule expansion)
            const nodeEl = document.createElement('button');
            nodeEl.type = 'button';
            nodeEl.className = `nx-node nx-node--${feat.type}`;
            nodeEl.id = `node_${feat.id}`;
            nodeEl.setAttribute('aria-label', `${feat.title}: ${feat.desc}`);
            nodeEl.style.left = `${(coord.x / 620) * 100}%`;
            nodeEl.style.top  = `${(coord.y / 620) * 100}%`;

            nodeEl.innerHTML = `
                <span class="nx-node__tile">${feat.icon}</span>
                <span class="nx-node__short">${shortLabel}</span>
            `;

            nodeEl.addEventListener('click', (e) => {
                e.stopPropagation();
                AudioController.play('act');
                selectFeatureNode(feat.id, coord);
            });

            container.appendChild(nodeEl);

            // Left-hand interactive selector chip
            if (chipsWrap) {
                const chip = document.createElement('button');
                chip.type = 'button';
                chip.className = `nx-net-chip nx-net-chip--${feat.type}`;
                chip.id = `chip_${feat.id}`;
                chip.setAttribute('role', 'tab');
                chip.setAttribute('aria-selected', 'false');
                chip.innerHTML = `${feat.icon}<span>${shortLabel}</span>`;
                chip.addEventListener('click', () => {
                    AudioController.play('act');
                    selectFeatureNode(feat.id, coord);
                });
                chipsWrap.appendChild(chip);
            }
        });

        // Cycle forward button on left side
        if (actionBtn) {
            actionBtn.addEventListener('click', () => {
                AudioController.play('act');
                const curIdx = activeFeatureId ? FEATURES.findIndex(f => f.id === activeFeatureId) : -1;
                const nextFeat = FEATURES[(curIdx + 1) % FEATURES.length];
                const coord = nodeCoordinates[nextFeat.id];
                if (coord) selectFeatureNode(nextFeat.id, coord, { forceSelect: true });
            });
        }

        // Overview reset button on left side
        if (resetBtn) {
            resetBtn.addEventListener('click', () => {
                AudioController.play('act');
                collapseAllNodes(true);
            });
        }

        // Click open background of right stage returns to overview
        stage.addEventListener('click', () => {
            if (activeFeatureId) collapseAllNodes(true);
        });
    }

    function initCapabilityInventoryTabs() {
        const tabs = document.querySelectorAll('.nx-inv-tab');
        const panels = document.querySelectorAll('.nx-inv-panel');
        if (!tabs.length || !panels.length) return;

        tabs.forEach(tab => {
            tab.addEventListener('click', () => {
                const target = tab.getAttribute('data-inv-tab');
                AudioController.play('act');

                tabs.forEach(t => {
                    const active = t === tab;
                    t.classList.toggle('nx-inv-tab--active', active);
                    t.setAttribute('aria-selected', String(active));
                });

                panels.forEach(panel => {
                    const match = panel.getAttribute('data-inv-panel') === target;
                    panel.classList.toggle('nx-inv-panel--active', match);
                });
            });
        });
    }

    // Smooth Blur + Slide Left-Hand Readout Switch
    function switchLeftReadout(payload) {
        const readout    = document.getElementById('networkReadout');
        const eyebrowEl  = document.getElementById('networkEyebrow');
        const pillEl     = document.getElementById('networkTypePill');
        const titleEl    = document.getElementById('networkTitle');
        const descEl     = document.getElementById('networkDesc');
        const statusEl   = document.getElementById('networkStatusCount');
        const resetBtn   = document.getElementById('networkResetBtn');
        const actionBtn  = document.getElementById('networkActionBtn');
        if (!readout || !titleEl || !descEl) return;

        const applyCopy = () => {
            if (eyebrowEl) eyebrowEl.textContent = payload.eyebrow;
            if (pillEl) {
                pillEl.textContent = payload.pill;
                pillEl.className = 'nx-network__type-pill' + (payload.pillType ? ` nx-network__type-pill--${payload.pillType}` : '');
            }
            titleEl.textContent = payload.title;
            descEl.textContent  = payload.desc;
            if (statusEl) statusEl.textContent = payload.status;
            if (resetBtn) resetBtn.hidden = !activeFeatureId;
            if (actionBtn) actionBtn.textContent = activeFeatureId ? 'Next Capability \u2192' : 'Explore Next Node \u2192';
        };

        if (networkSwitchTimer) {
            clearTimeout(networkSwitchTimer);
            networkSwitchTimer = null;
        }

        const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
        if (reduce) {
            applyCopy();
            return;
        }

        readout.classList.remove('nx-network__readout--in-start');
        readout.classList.add('nx-network__readout--out');

        networkSwitchTimer = setTimeout(() => {
            readout.classList.remove('nx-network__readout--out');
            readout.classList.add('nx-network__readout--in-start');
            applyCopy();
            requestAnimationFrame(() => {
                requestAnimationFrame(() => {
                    readout.classList.remove('nx-network__readout--in-start');
                });
            });
        }, 160);
    }

    // Clear active node & chip highlight and optionally restore Overview text
    function collapseAllNodes(restoreOverview = false) {
        if (activeFeatureId) {
            const prevNode   = document.getElementById(`node_${activeFeatureId}`);
            const prevChip   = document.getElementById(`chip_${activeFeatureId}`);
            const prevThread = document.getElementById(`thread_${activeFeatureId}`);
            if (prevNode) prevNode.classList.remove('nx-node--active');
            if (prevChip) {
                prevChip.classList.remove('nx-net-chip--active');
                prevChip.setAttribute('aria-selected', 'false');
            }
            if (prevThread) {
                const isCore = prevNode?.classList.contains('nx-node--core');
                prevThread.setAttribute('stroke', isCore ? 'rgba(0,229,255,0.12)' : 'rgba(139,92,246,0.12)');
                prevThread.setAttribute('stroke-width', '1');
                prevThread.style.filter = 'none';
            }
            activeFeatureId = null;
        }
        if (restoreOverview) {
            switchLeftReadout(NETWORK_OVERVIEW);
        }
    }

    // Activate feature node, fire Nexa Core pulse, and switch Left-Hand readout text
    function selectFeatureNode(featId, coord, opts = {}) {
        if (activeFeatureId === featId && !opts.forceSelect) {
            collapseAllNodes(true);
            return;
        }

        collapseAllNodes(false);
        activeFeatureId = featId;

        const feat     = coord.feat;
        const isCore   = feat.type === 'core';
        const pulseEl  = document.getElementById(`pulse_${featId}`);
        const threadEl = document.getElementById(`thread_${featId}`);
        const nodeEl   = document.getElementById(`node_${featId}`);
        const chipEl   = document.getElementById(`chip_${featId}`);
        const emitter  = document.getElementById('pulseEmitter');
        if (!nodeEl || !pulseEl) return;

        nodeEl.classList.add('nx-node--active');
        if (chipEl) {
            chipEl.classList.add('nx-net-chip--active');
            chipEl.setAttribute('aria-selected', 'true');
        }

        const numStr = String(coord.index + 1).padStart(2, '0');
        switchLeftReadout({
            eyebrow:  `03 // CAPABILITY ${numStr} OF ${FEATURES.length}`,
            pill:     isCore ? 'CORE CAPABILITY' : 'SUPPORTING MODULE',
            pillType: feat.type,
            title:    feat.title,
            desc:     feat.desc,
            status:   `Active node ${numStr} of ${FEATURES.length}`
        });

        if (emitter) {
            gsap.fromTo(emitter,
                { opacity: 1, scale: 1 },
                { opacity: 0, scale: 1.65, duration: 0.5, ease: 'power2.out' }
            );
        }

        if (threadEl) {
            threadEl.setAttribute('stroke', isCore ? 'rgba(0,229,255,0.7)' : 'rgba(139,92,246,0.75)');
            threadEl.setAttribute('stroke-width', '2');
            threadEl.style.filter = isCore ? 'drop-shadow(0 0 6px rgba(0,229,255,0.45))' : 'drop-shadow(0 0 6px rgba(139,92,246,0.5))';
        }

        gsap.fromTo(pulseEl,
            { cx: 310, cy: 310, opacity: 1, r: 4 },
            {
                cx: coord.x,
                cy: coord.y,
                duration: 0.42,
                ease: 'power2.inOut',
                onComplete: () => gsap.to(pulseEl, { opacity: 0, duration: 0.25 })
            }
        );
    }

    // ============================================================
    // INTENT → ACTION PIPELINE (Scroll-Reactive Spine + Click Sync)
    // ============================================================
    function initIntentActionSection() {
        const pipeline = document.getElementById('intentPipeline');
        if (!pipeline) return;

        const steps = pipeline.querySelectorAll('.nx-intent-step');
        if (!steps.length) return;

        const activateStepFallback = (idx) => {
            steps.forEach((s, i) => {
                s.classList.toggle('nx-intent-step--active', i === idx);
                s.classList.toggle('nx-intent-step--passed', i < idx);
            });
            const lineFill = document.getElementById('intentLineFill');
            if (lineFill) {
                const pct = Math.min(100, Math.max(8, ((idx + 1) / steps.length) * 100));
                lineFill.style.height = `${pct}%`;
            }
        };

        activateStepFallback(0);

        // Clicking or pressing Enter/Space smoothly scrolls the stage into the spine focal line
        steps.forEach((step, idx) => {
            const triggerStep = () => {
                AudioController.play('act');
                const marker = step.querySelector('.nx-intent-step__marker') || step;
                const rect = marker.getBoundingClientRect();
                const focalY = window.innerHeight * 0.56;
                const targetTop = Math.max(0, window.scrollY + (rect.top + rect.height * 0.5) - focalY);
                window.scrollTo({ top: targetTop, behavior: 'smooth' });
                window.dispatchEvent(new CustomEvent('nexa:intent-pulse', { detail: { idx } }));
            };

            step.addEventListener('click', triggerStep);
            step.addEventListener('keydown', (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    triggerStep();
                }
            });
        });
    }

    // ============================================================
    // SECTION 02: HARDWARE CRAFTSMANSHIP & 3D WEBGL STUDIO
    // ============================================================
    const PHOTO_VIEWS = {
        isometric: {
            src: 'assets/device/ChatGPT Image Aug 12, 2026, 08_05_02 AM.png',
            label: 'Front Profile — Screenless Pocket Form & Emotion-Reactive WS2812B Perimeter Glow'
        },
        chassis: {
            src: 'assets/device/ChatGPT Image Aug 9, 2026, 12_14_16 PM.png',
            label: 'Right Profile — Precision Unibody Edge, Momentary Tactile Switches & Slim Pocket Chassis'
        },
        acoustic: {
            src: 'assets/device/ChatGPT Image Aug 9, 2026, 12_14_19 PM.png',
            label: 'Left Profile — Contoured Side Rail, I²S Acoustic Architecture & USB-C Alignment'
        },
        sensor: {
            src: 'assets/device/ChatGPT Image Aug 9, 2026, 12_14_22 PM.png',
            label: 'Rear Profile — Matte Back Shell Housing Dual ESP32-S3 / WROOM-32E, L89HA GNSS & Haptics'
        }
    };

    let product3DInitialized = false;
    let product3DRenderer    = null;
    let product3DScene       = null;
    let product3DCamera      = null;
    let product3DModel       = null;
    let product3DRAF         = null;
    let product3DAutoRotate  = true;
    let product3DWireframe   = false;
    let product3DObserver    = null;
    let isProductVisible     = false;
    let product3DResizeFn    = null;
    let product3DRenderFn    = null;

    function initProductSection() {
        const productDisplay = document.getElementById('productDisplay');
        const viewSwitcher   = document.getElementById('productViewSwitcher');
        const photoWrap      = document.getElementById('productPhotoWrap');
        const wrap3D         = document.getElementById('product3DWrap');
        const mainImg        = document.getElementById('productMainImg');
        const photoLabel     = document.getElementById('productPhotoLabel');
        if (!productDisplay) return;

        // Animate section display reveal on scroll
        if (typeof gsap !== 'undefined' && typeof ScrollTrigger !== 'undefined') {
            const st = ScrollTrigger.create({
                trigger: '#productSection',
                start: 'top 80%',
                onEnter: () => {
                    gsap.fromTo(productDisplay,
                        { opacity: 0, y: 35, scale: 0.95 },
                        { opacity: 1, y: 0, scale: 1, duration: 0.9, ease: 'power2.out' }
                    );
                }
            });
            phase2ScrollTriggers.push(st);
        }

        // View Switcher Buttons
        if (viewSwitcher) {
            const buttons = viewSwitcher.querySelectorAll('.nx-product__view-btn');
            buttons.forEach(btn => {
                btn.addEventListener('click', () => {
                    const viewKey = btn.dataset.view;
                    AudioController.play('act');

                    buttons.forEach(b => {
                        b.classList.remove('nx-product__view-btn--active');
                        b.setAttribute('aria-selected', 'false');
                    });
                    btn.classList.add('nx-product__view-btn--active');
                    btn.setAttribute('aria-selected', 'true');

                    if (viewKey === '3d') {
                        // Switch to 3D WebGL mode
                        if (photoWrap) photoWrap.style.display = 'none';
                        if (wrap3D) wrap3D.style.display = 'flex';
                        init3DModelViewer();
                    } else if (PHOTO_VIEWS[viewKey]) {
                        // Switch to photographic perspective
                        if (wrap3D) wrap3D.style.display = 'none';
                        if (photoWrap) photoWrap.style.display = 'flex';

                        // Stop 3D render loop when hidden
                        if (product3DRAF) {
                            cancelAnimationFrame(product3DRAF);
                            product3DRAF = null;
                        }

                        const viewData = PHOTO_VIEWS[viewKey];
                        if (mainImg) {
                            gsap.to(mainImg, {
                                opacity: 0, scale: 0.96, duration: 0.2, ease: 'power2.in',
                                onComplete: () => {
                                    mainImg.src = viewData.src;
                                    if (photoLabel) photoLabel.textContent = viewData.label;
                                    gsap.to(mainImg, { opacity: 1, scale: 1, duration: 0.35, ease: 'power2.out' });
                                }
                            });
                        }
                    }
                });
            });
        }
    }

    function init3DModelViewer() {
        const wrap = document.getElementById('product3DWrap');
        const canvas = document.getElementById('product3DCanvas');
        const loadingBox = document.getElementById('product3DLoading');
        const loadText = document.getElementById('product3DLoadText');
        const loadFill = document.getElementById('product3DLoadFill');
        const productSection = document.getElementById('productSection');
        if (!wrap || !canvas) return;

        // If already initialized, ensure loop is active and resize
        if (product3DInitialized) {
            if (product3DResizeFn) product3DResizeFn();
            if (!product3DRAF && product3DRenderFn) product3DRenderFn();
            return;
        }

        if (typeof THREE === 'undefined' || typeof THREE.GLTFLoader === 'undefined') {
            if (loadText) loadText.textContent = '3D Library Initializing... Please verify network.';
            return;
        }

        product3DInitialized = true;

        // Renderer
        const width = wrap.clientWidth || 700;
        const height = wrap.clientHeight || 480;
        product3DRenderer = new THREE.WebGLRenderer({
            canvas: canvas,
            antialias: true,
            alpha: true,
            powerPreference: 'high-performance'
        });
        product3DRenderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
        product3DRenderer.setSize(width, height);
        product3DRenderer.outputEncoding = THREE.sRGBEncoding;
        product3DRenderer.toneMapping = THREE.ACESFilmicToneMapping;
        product3DRenderer.toneMappingExposure = 1.1;

        // Scene & Camera
        product3DScene = new THREE.Scene();
        product3DCamera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
        product3DCamera.position.set(0, 0.4, 3.8);

        // Lighting System
        const ambientLight = new THREE.AmbientLight(0xffffff, 0.9);
        product3DScene.add(ambientLight);

        // Cyan Key Light (Top-Left)
        const keyLight = new THREE.DirectionalLight(0x00E5FF, 2.2);
        keyLight.position.set(4, 5, 4);
        product3DScene.add(keyLight);

        // Violet Fill Light (Bottom-Right)
        const fillLight = new THREE.DirectionalLight(0x8B5CF6, 1.6);
        fillLight.position.set(-4, -3, 3);
        product3DScene.add(fillLight);

        // Warm Top Rim Light
        const rimLight = new THREE.DirectionalLight(0xffffff, 1.2);
        rimLight.position.set(0, 6, -3);
        product3DScene.add(rimLight);

        // GLTF Model Loading
        const loader = new THREE.GLTFLoader();
        const modelPath = 'assets/device/neon-device.glb';

        loader.load(
            modelPath,
            (gltf) => {
                product3DModel = gltf.scene;

                // Center & Scale Model
                const box = new THREE.Box3().setFromObject(product3DModel);
                const center = box.getCenter(new THREE.Vector3());
                const size = box.getSize(new THREE.Vector3());
                const maxDim = Math.max(size.x, size.y, size.z);
                const scaleFactor = 2.0 / maxDim;

                product3DModel.position.x = -center.x * scaleFactor;
                product3DModel.position.y = -center.y * scaleFactor;
                product3DModel.position.z = -center.z * scaleFactor;
                product3DModel.scale.set(scaleFactor, scaleFactor, scaleFactor);

                product3DModel.rotation.x = 0.25;
                product3DModel.rotation.y = -0.35;

                product3DScene.add(product3DModel);
                window.nexaProduct3DModel = product3DModel;

                if (loadingBox) {
                    gsap.to(loadingBox, {
                        opacity: 0, duration: 0.4,
                        onComplete: () => { loadingBox.style.display = 'none'; }
                    });
                }
            },
            (xhr) => {
                if (xhr.lengthComputable && xhr.total > 0) {
                    const pct = Math.min(100, Math.round((xhr.loaded / xhr.total) * 100));
                    if (loadText) loadText.textContent = `Loading 3D Hardware Model... ${pct}%`;
                    if (loadFill) loadFill.style.width = `${pct}%`;
                } else {
                    const mb = (xhr.loaded / 1048576).toFixed(1);
                    if (loadText) loadText.textContent = `Streaming 3D Mesh... ${mb} MB`;
                    if (loadFill) loadFill.style.width = '70%';
                }
            },
            (error) => {
                console.warn('[Nexa 3D] Failed to load model:', error);
                if (loadText) loadText.textContent = '3D Hardware Model loaded with photographic preview fallback.';
            }
        );

        // Mouse & Touch Drag Interaction
        let isDragging = false;
        let prevMouseX = 0;
        let prevMouseY = 0;
        let rotSpeedX = 0;
        let rotSpeedY = 0;

        const onPointerDown = (x, y) => {
            isDragging = true;
            prevMouseX = x;
            prevMouseY = y;
            rotSpeedX = 0;
            rotSpeedY = 0;
        };

        const onPointerMove = (x, y) => {
            if (!isDragging || !product3DModel) return;
            const deltaX = x - prevMouseX;
            const deltaY = y - prevMouseY;
            prevMouseX = x;
            prevMouseY = y;

            rotSpeedY = deltaX * 0.008;
            rotSpeedX = deltaY * 0.008;

            product3DModel.rotation.y += rotSpeedY;
            product3DModel.rotation.x += rotSpeedX;
        };

        const onPointerUp = () => { isDragging = false; };

        canvas.addEventListener('mousedown', (e) => onPointerDown(e.clientX, e.clientY));
        window.addEventListener('mousemove', (e) => onPointerMove(e.clientX, e.clientY));
        window.addEventListener('mouseup', onPointerUp);

        canvas.addEventListener('touchstart', (e) => {
            if (e.touches.length === 1) onPointerDown(e.touches[0].clientX, e.touches[0].clientY);
        }, { passive: true });
        window.addEventListener('touchmove', (e) => {
            if (e.touches.length === 1) onPointerMove(e.touches[0].clientX, e.touches[0].clientY);
        }, { passive: true });
        window.addEventListener('touchend', onPointerUp);

        // Zoom with wheel
        canvas.addEventListener('wheel', (e) => {
            e.preventDefault();
            if (!product3DCamera) return;
            product3DCamera.position.z += e.deltaY * 0.003;
            product3DCamera.position.z = Math.max(2.0, Math.min(6.5, product3DCamera.position.z));
        }, { passive: false });

        // Auto-Rotate Button
        const btnRotate = document.getElementById('btn3DRotateToggle');
        if (btnRotate) {
            btnRotate.addEventListener('click', () => {
                product3DAutoRotate = !product3DAutoRotate;
                btnRotate.textContent = `Auto-Rotate: ${product3DAutoRotate ? 'ON' : 'OFF'}`;
                AudioController.play('act');
            });
        }

        // Wireframe Button
        const btnWireframe = document.getElementById('btn3DWireframe');
        if (btnWireframe) {
            btnWireframe.addEventListener('click', () => {
                product3DWireframe = !product3DWireframe;
                btnWireframe.textContent = `Wireframe: ${product3DWireframe ? 'ON' : 'OFF'}`;
                AudioController.play('act');
                if (product3DModel) {
                    product3DModel.traverse((child) => {
                        if (child.isMesh && child.material) {
                            child.material.wireframe = product3DWireframe;
                        }
                    });
                }
            });
        }

        // Reset View Button
        const btnReset = document.getElementById('btn3DReset');
        if (btnReset) {
            btnReset.addEventListener('click', () => {
                AudioController.play('act');
                if (product3DModel) {
                    gsap.to(product3DModel.rotation, { x: 0.25, y: -0.35, z: 0, duration: 0.6, ease: 'power2.out' });
                }
                if (product3DCamera) {
                    gsap.to(product3DCamera.position, { z: 3.8, duration: 0.6, ease: 'power2.out' });
                }
            });
        }

        function on3DResize() {
            if (!wrap || !product3DRenderer || !product3DCamera) return;
            const w = wrap.clientWidth;
            const h = wrap.clientHeight;
            product3DCamera.aspect = w / h;
            product3DCamera.updateProjectionMatrix();
            product3DRenderer.setSize(w, h);
        }
        product3DResizeFn = on3DResize;
        window.addEventListener('resize', on3DResize, { passive: true });

        // IntersectionObserver to pause WebGL rendering when off-screen
        if (productSection && typeof IntersectionObserver !== 'undefined') {
            product3DObserver = new IntersectionObserver((entries) => {
                isProductVisible = entries[0].isIntersecting;
                if (isProductVisible && !product3DRAF && wrap.style.display !== 'none') {
                    render3D();
                }
            }, { threshold: 0.05 });
            product3DObserver.observe(productSection);
        } else {
            isProductVisible = true;
        }

        function render3D() {
            if (!phase2Active || !isProductVisible || wrap.style.display === 'none') {
                product3DRAF = null;
                return;
            }
            product3DRAF = requestAnimationFrame(render3D);

            if (product3DModel) {
                if (product3DAutoRotate && !isDragging) {
                    product3DModel.rotation.y += 0.005;
                }
                if (!isDragging) {
                    rotSpeedX *= 0.92;
                    rotSpeedY *= 0.92;
                    product3DModel.rotation.y += rotSpeedY;
                    product3DModel.rotation.x += rotSpeedX;
                }
            }

            product3DRenderer.render(product3DScene, product3DCamera);
        }
        product3DRenderFn = render3D;
        render3D();
    }

    // ============================================================
    // SECTION 04: COMMAND DEMONSTRATION & SEAMLESS ROOM AUTOMATION
    // ============================================================
    const VIDEO_CACHE_TAG   = '?v=audio3';
    const commandBlobCache  = new Array(COMMANDS.length).fill(null);
    let commandBlobPrefetchStarted = false;
    let commandVideoToken   = 0;
    let commandRevealTimer  = null;
    let loadedScenarioIdx   = -1;
    let hasPlayedAnyCommand = false;

    function getCommandVideoUrl(idx) {
        if (idx < 0 || idx >= COMMANDS.length) return '';
        return VIDEOS_PATH + COMMANDS[idx].src + VIDEO_CACHE_TAG;
    }

    function captureHoldFrame() {
        const video = document.getElementById('nexaVideo');
        const hold  = document.getElementById('nexaHoldCanvas');
        if (!video || !hold || video.readyState < 2 || !video.videoWidth || !video.videoHeight) return false;
        try {
            hold.width  = video.videoWidth;
            hold.height = video.videoHeight;
            const ctx = hold.getContext('2d');
            if (!ctx) return false;
            ctx.drawImage(video, 0, 0, hold.width, hold.height);
            hold.classList.add('nx-video-hold--visible');
            return true;
        } catch (_) {
            return false;
        }
    }

    function hideHoldFrame() {
        if (commandRevealTimer) {
            clearTimeout(commandRevealTimer);
            commandRevealTimer = null;
        }
        const hold = document.getElementById('nexaHoldCanvas');
        if (hold) hold.classList.remove('nx-video-hold--visible');
    }

    async function fetchVideoBlob(idx) {
        if (idx < 0 || idx >= COMMANDS.length || commandBlobCache[idx]) return commandBlobCache[idx];
        const url = getCommandVideoUrl(idx);
        try {
            const res = await fetch(url);
            if (!res.ok) return null;
            const blob = await res.blob();
            const objUrl = URL.createObjectURL(blob);
            commandBlobCache[idx] = objUrl;
            return objUrl;
        } catch (_) {
            return null;
        }
    }

    async function prefetchAllCommandVideos() {
        if (commandBlobPrefetchStarted) return;
        commandBlobPrefetchStarted = true;
        for (let i = 0; i < COMMANDS.length; i++) {
            await fetchVideoBlob(i);
        }
    }

    function updateCommandUI(index, opts = {}) {
        const commandText  = document.getElementById('commandText');
        const commandBtn   = document.getElementById('commandBtn');
        const roomStatus   = document.getElementById('roomStatusText');
        const sfxIndicator = document.getElementById('sfxIndicator');

        currentCommandIndex = index;
        commandComplete = (index >= COMMANDS.length);

        if (sfxIndicator && !opts.keepSfx) {
            sfxIndicator.classList.remove('nx-sfx-badge--active');
        }

        const chips = document.querySelectorAll('.nx-scenario-chip');
        chips.forEach((chip, idx) => {
            const isActive = (idx === index);
            chip.classList.toggle('nx-scenario-chip--active', isActive);
            chip.setAttribute('aria-selected', String(isActive));
        });

        if (commandText) {
            const nextStr = index < COMMANDS.length
                ? COMMANDS[index].text
                : '\u201cThe full room demonstration is complete.\u201d';
            if (commandText.textContent !== nextStr) {
                gsap.to(commandText, {
                    opacity: 0, y: -10, duration: 0.2, ease: 'power2.in',
                    onComplete: () => {
                        commandText.innerHTML = nextStr;
                        gsap.fromTo(commandText, { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.35, ease: 'power2.out' });
                    }
                });
            }
        }

        if (index < COMMANDS.length) {
            const cmd = COMMANDS[index];
            if (roomStatus && !opts.keepStatus) {
                roomStatus.innerHTML = `Environment Status: Ready &bull; Scenario 0${index + 1}: <strong>${cmd.tag}</strong>`;
            }
            if (commandBtn) {
                commandBtn.disabled = false;
                const label = commandBtn.querySelector('.nx-command-btn__label');
                if (label) label.textContent = 'COMMAND';
            }
        } else {
            if (roomStatus && !opts.keepStatus) {
                roomStatus.innerHTML = `Environment Status: Demonstration Complete &bull; All 8 Room States Verified`;
            }
            if (commandBtn) {
                commandBtn.disabled = true;
                const label = commandBtn.querySelector('.nx-command-btn__label');
                if (label) label.textContent = 'DEMO COMPLETE';
            }
        }
    }

    function initCommandExperience() {
        const video        = document.getElementById('nexaVideo');
        const commandBtn   = document.getElementById('commandBtn');
        const resetBtn     = document.getElementById('videoResetBtn');
        const scenariosBar = document.getElementById('commandScenariosBar');
        if (!video || !commandBtn) return;
        try { video.disableRemotePlayback = true; } catch (_) {}

        if (!commandBtn.querySelector('.nx-command-btn__label')) {
            commandBtn.innerHTML =
                '<span class="nx-command-btn__glow"></span>' +
                '<span class="nx-command-btn__label">COMMAND</span>';
        }

        // Build Dynamic Scenario Chips Playlist
        if (scenariosBar) {
            scenariosBar.innerHTML = '';
            COMMANDS.forEach((cmd, idx) => {
                const chip = document.createElement('button');
                chip.type = 'button';
                chip.className = `nx-scenario-chip ${idx === 0 ? 'nx-scenario-chip--active' : ''}`;
                chip.setAttribute('data-cmd-idx', String(idx));
                chip.setAttribute('role', 'tab');
                chip.setAttribute('aria-selected', idx === 0 ? 'true' : 'false');
                chip.innerHTML = `
                    <div class="nx-scenario-chip__top">
                        <span class="nx-scenario-chip__num">SCENARIO 0${idx + 1}</span>
                        <span class="nx-scenario-chip__sfx-badge">${cmd.tag}</span>
                    </div>
                    <span class="nx-scenario-chip__title">${cmd.text}</span>
                `;
                chip.addEventListener('click', () => {
                    commandPlaying = false;
                    updateCommandUI(idx);
                    handleCommandPress();
                });
                scenariosBar.appendChild(chip);
            });
        }

        video.addEventListener('ended', onVideoEnded);
        loadCommand(0);

        commandBtn.addEventListener('click', handleCommandPress);
        if (resetBtn) resetBtn.addEventListener('click', resetCommandExperience);

        // Pre-cache 01..08 MP4 blobs silently into RAM for instant zero-buffering switches
        setTimeout(() => prefetchAllCommandVideos(), 600);
    }

    function loadCommand(index) {
        const video = document.getElementById('nexaVideo');
        if (!video) return;

        commandVideoToken++;
        commandPlaying = false;
        hasPlayedAnyCommand = false;
        AudioController.stopAllSfx();
        AudioController.setBgmDuck(false);
        updateCommandUI(index);
        hideHoldFrame();

        if (index < COMMANDS.length) {
            const cmd = COMMANDS[index];
            loadedScenarioIdx = index;
            video.poster = cmd.preview || 'assets/room-base/00.png';
            video.src = commandBlobCache[index] || getCommandVideoUrl(index);
            video.preload = 'auto';
            video.load();
            video.pause();
        }
    }

    function handleCommandPress() {
        if (commandPlaying || commandComplete) return;

        const video        = document.getElementById('nexaVideo');
        const commandBtn   = document.getElementById('commandBtn');
        const roomStatus   = document.getElementById('roomStatusText');
        const sfxIndicator = document.getElementById('sfxIndicator');
        const sfxLabel     = document.getElementById('sfxLabel');
        if (!video) return;

        const targetIndex = currentCommandIndex;
        const cmd = COMMANDS[targetIndex];
        if (!cmd) return;

        // Stop any residual SFX/timers & silence ambient BGM so this scenario's full embedded audio plays cleanly in sync
        AudioController.stopAllSfx();
        AudioController.setBgmDuck(true);

        if (sfxIndicator) {
            sfxIndicator.classList.add('nx-sfx-badge--active');
            if (sfxLabel) sfxLabel.textContent = `Audio Synced: ${cmd.tag}`;
        }

        if (roomStatus) {
            roomStatus.innerHTML = `Executing: <strong>${cmd.text}</strong> — ${cmd.desc}`;
        }

        commandPlaying = true;
        const myToken = ++commandVideoToken;

        if (commandBtn) {
            gsap.to(commandBtn, {
                scale: 0.96, duration: 0.1, ease: 'power1.in',
                onComplete: () => gsap.to(commandBtn, { scale: 1, duration: 0.2, ease: 'power1.out' })
            });
        }

        const targetSrc = commandBlobCache[targetIndex] || getCommandVideoUrl(targetIndex);
        fetchVideoBlob(targetIndex + 1);

        // Hold exact last visible frame on canvas during swap if a command already ran
        const holding = hasPlayedAnyCommand && captureHoldFrame();
        hasPlayedAnyCommand = true;
        video.removeAttribute('poster');
        video.muted = AudioController.muted;
        video.volume = AudioController.muted ? 0 : 1.0;

        if (loadedScenarioIdx === targetIndex) {
            video.pause();
            try { video.currentTime = 0; } catch (_) {}
            hideHoldFrame();
            video.play().catch(err => {
                console.warn('[Nexa Command] Video play error:', err);
                commandPlaying = false;
                AudioController.stopAllSfx();
                AudioController.setBgmDuck(false);
            });
            return;
        }

        video.pause();

        let revealed = false;
        const reveal = () => {
            if (revealed || myToken !== commandVideoToken) return;
            revealed = true;
            video.removeEventListener('playing', onVideoReady);
            video.removeEventListener('timeupdate', onVideoReady);
            requestAnimationFrame(hideHoldFrame);
        };
        const onVideoReady = () => {
            if (video.readyState >= 2 && !video.paused) {
                reveal();
            }
        };

        if (holding) {
            video.addEventListener('playing', onVideoReady);
            video.addEventListener('timeupdate', onVideoReady);
            commandRevealTimer = setTimeout(reveal, 240);
        } else {
            hideHoldFrame();
        }

        loadedScenarioIdx = targetIndex;
        video.src = targetSrc;
        video.load();
        video.play().catch(err => {
            console.warn('[Nexa Command] Video play error:', err);
            reveal();
            commandPlaying = false;
            AudioController.stopAllSfx();
            AudioController.setBgmDuck(false);
        });
    }

    function onVideoEnded() {
        AudioController.stopAllSfx();
        AudioController.setBgmDuck(false);
        commandPlaying = false;

        // Freeze visibly on the exact end frame of the scenario that just completed
        const video = document.getElementById('nexaVideo');
        if (video) {
            video.pause();
            video.removeAttribute('poster');
        }
        captureHoldFrame();

        const sfxIndicator = document.getElementById('sfxIndicator');
        if (sfxIndicator) sfxIndicator.classList.remove('nx-sfx-badge--active');

        const roomStatus = document.getElementById('roomStatusText');
        const finishedCmd = COMMANDS[currentCommandIndex];
        if (roomStatus && finishedCmd) {
            roomStatus.innerHTML = `Completed: <strong>${finishedCmd.tag}</strong> &bull; Room state synchronized`;
        }

        const nextIndex = currentCommandIndex + 1;
        fetchVideoBlob(nextIndex);
        updateCommandUI(nextIndex, { keepStatus: true });
    }

    function resetCommandExperience() {
        AudioController.stopAllSfx();
        AudioController.setBgmDuck(false);
        AudioController.play('act');
        const video = document.getElementById('nexaVideo');
        if (video) {
            video.pause();
            try { video.currentTime = 0; } catch (_) {}
        }
        loadCommand(0);
    }

    // ============================================================
    // NAVIGATION
    // ============================================================
    function initNav() {
        const nav = document.getElementById('nexaNav');
        if (!nav) return;

        let navScrollRAF = null;
        window.addEventListener('scroll', () => {
            if (navScrollRAF) return;
            navScrollRAF = requestAnimationFrame(() => {
                navScrollRAF = null;
                if (window.scrollY > 80) {
                    nav.classList.add('nx-nav--scrolled');
                } else {
                    nav.classList.remove('nx-nav--scrolled');
                }
            });
        }, { passive: true });

        nav.querySelectorAll('a[href^="#"]').forEach(link => {
            link.addEventListener('click', (e) => {
                const target = document.querySelector(link.getAttribute('href'));
                if (target) {
                    e.preventDefault();
                    target.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    closeMobileMenu();
                }
            });
        });

        const toggle = document.getElementById('mobileMenuToggle');
        const menu   = document.getElementById('mobileMenu');
        if (toggle && menu) {
            toggle.addEventListener('click', () => {
                const open = toggle.getAttribute('aria-expanded') === 'true';
                toggle.setAttribute('aria-expanded', String(!open));
                menu.setAttribute('aria-hidden', String(open));
                toggle.classList.toggle('nx-nav__mobile-toggle--open', !open);
                menu.classList.toggle('nx-nav__mobile-menu--open', !open);
            });
            menu.querySelectorAll('a').forEach(link => link.addEventListener('click', closeMobileMenu));
        }
    }

    function closeMobileMenu() {
        const toggle = document.getElementById('mobileMenuToggle');
        const menu   = document.getElementById('mobileMenu');
        if (toggle) { toggle.setAttribute('aria-expanded', 'false'); toggle.classList.remove('nx-nav__mobile-toggle--open'); }
        if (menu)   { menu.setAttribute('aria-hidden', 'true'); menu.classList.remove('nx-nav__mobile-menu--open'); }
    }

    // ============================================================
    // HERO REVEAL & PARTICLES
    // ============================================================
    function initHeroReveal() {
        const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
        tl.from('#heroEyebrow',   { opacity: 0, y: -20, duration: 0.7 })
          .from('#heroCopy',      { opacity: 0, y: 15,  duration: 0.6 }, '-=0.35')
          .from('#heroActions',   { opacity: 0, y: 15,  duration: 0.6 }, '-=0.3')
          .from('#heroScrollCue', { opacity: 0,          duration: 0.8 }, '-=0.2');

        const container = document.getElementById('heroParticles');
        if (!container) return;

        const count = window.innerWidth < 768 ? 12 : 28;
        for (let i = 0; i < count; i++) {
            const p = document.createElement('div');
            p.className = 'nx-particle';
            p.style.cssText = [
                `left:${(Math.random() * 100).toFixed(1)}%`,
                `top:${(Math.random() * 100).toFixed(1)}%`,
                `width:${(1 + Math.random() * 1.5).toFixed(1)}px`,
                `height:${(1 + Math.random() * 1.5).toFixed(1)}px`,
                `opacity:${(0.08 + Math.random() * 0.22).toFixed(2)}`,
                `animation-delay:${(Math.random() * 6).toFixed(1)}s`,
                `animation-duration:${(7 + Math.random() * 8).toFixed(1)}s`,
            ].join(';');
            container.appendChild(p);
        }
    }

    // ============================================================
    // SECTION ANIMATIONS (GSAP ScrollTrigger)
    // ============================================================
    function initSectionAnimations() {
        if (typeof gsap === 'undefined' || typeof ScrollTrigger === 'undefined') return;
        gsap.registerPlugin(ScrollTrigger);

        document.querySelectorAll('.nx-section').forEach(section => {
            const lead  = section.querySelector('.nx-section-lead');

            if (lead && !lead.classList.contains('nx-network__desc')) {
                const tl = gsap.timeline({
                    scrollTrigger: {
                        trigger: section,
                        start: 'top 82%',
                        toggleActions: 'play none none none'
                    }
                });
                tl.from(lead, { opacity: 0, y: 20, duration: 0.7, ease: 'power2.out' });
                phase2ScrollTriggers.push(tl.scrollTrigger);
            }
        });

        const makeST = (config) => {
            const st = ScrollTrigger.create(config);
            phase2ScrollTriggers.push(st);
            return st;
        };

        // Use cases
        makeST({
            trigger: '#usecaseSection', start: 'top 92%', once: true,
            onEnter: () => gsap.fromTo('.nx-usecase', { opacity: 0.25, y: 18 }, { opacity: 1, y: 0, duration: 0.45, stagger: 0.05, clearProps: 'transform,opacity', ease: 'power2.out' })
        });

        // Hub items
        makeST({
            trigger: '#nexaHubSection', start: 'top 92%', once: true,
            onEnter: () => gsap.fromTo('.nx-hub-item', { opacity: 0.25, y: 18 }, { opacity: 1, y: 0, duration: 0.45, stagger: 0.05, clearProps: 'transform,opacity', ease: 'power2.out' })
        });

        // Privacy cards
        makeST({
            trigger: '#privacySection', start: 'top 92%', once: true,
            onEnter: () => gsap.fromTo('.nx-privacy-card', { opacity: 0.25, y: 18 }, { opacity: 1, y: 0, duration: 0.45, stagger: 0.06, clearProps: 'transform,opacity', ease: 'power2.out' })
        });

        // Product tiers
        makeST({
            trigger: '#tiersSection', start: 'top 92%', once: true,
            onEnter: () => gsap.fromTo('.nx-tier', { opacity: 0.25, y: 18 }, { opacity: 1, y: 0, duration: 0.45, stagger: 0.06, clearProps: 'transform,opacity', ease: 'power2.out' })
        });

        // Vision statements
        makeST({
            trigger: '#visionSection', start: 'top 92%', once: true,
            onEnter: () => gsap.fromTo('.nx-vision__statement', { opacity: 0.25, x: -12 }, { opacity: 1, x: 0, duration: 0.45, stagger: 0.06, clearProps: 'transform,opacity', ease: 'power2.out' })
        });
    }

    // ============================================================
    // HERO 3D AMBIENT QUANTUM LATTICE
    // ============================================================
    let hero3DRaf = null;
    let hero3DObserver = null;

    function initHero3DCanvas() {
        const canvas = document.getElementById('hero3DCanvas');
        const heroSection = document.getElementById('heroSection');
        if (!canvas || !heroSection) return;

        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        let width = 0;
        let height = 0;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);

        function resize() {
            if (!canvas.parentElement) return;
            width = canvas.parentElement.clientWidth;
            height = canvas.parentElement.clientHeight;
            canvas.width = width * dpr;
            canvas.height = height * dpr;
            ctx.setTransform(1, 0, 0, 1, 0, 0);
            ctx.scale(dpr, dpr);
        }
        resize();
        window.addEventListener('resize', resize, { passive: true });

        // 3D Icosahedron Vertices
        const phi = (1 + Math.sqrt(5)) / 2;
        const rawVertices = [
            [-1,  phi, 0], [ 1,  phi, 0], [-1, -phi, 0], [ 1, -phi, 0],
            [ 0, -1,  phi], [ 0,  1,  phi], [ 0, -1, -phi], [ 0,  1, -phi],
            [ phi, 0, -1], [ phi, 0,  1], [-phi, 0, -1], [-phi, 0,  1]
        ];
        const radius = Math.min(width, height) * 0.28;
        const vertices = rawVertices.map(v => {
            const len = Math.hypot(v[0], v[1], v[2]);
            return { x: (v[0] / len) * radius, y: (v[1] / len) * radius, z: (v[2] / len) * radius };
        });

        const edges = [];
        for (let i = 0; i < vertices.length; i++) {
            for (let j = i + 1; j < vertices.length; j++) {
                const dist = Math.hypot(
                    vertices[i].x - vertices[j].x,
                    vertices[i].y - vertices[j].y,
                    vertices[i].z - vertices[j].z
                );
                if (dist < radius * 1.18) {
                    edges.push([i, j]);
                }
            }
        }

        let rotX = 0.2;
        let rotY = 0;
        let rotZ = 0;
        let targetRotX = 0;
        let targetRotY = 0;

        window.addEventListener('mousemove', (e) => {
            if (!phase2Active) return;
            const nx = (e.clientX / window.innerWidth) - 0.5;
            const ny = (e.clientY / window.innerHeight) - 0.5;
            targetRotX = ny * 0.35;
            targetRotY = nx * 0.45;
        }, { passive: true });

        let isHeroVisible = true;
        hero3DObserver = new IntersectionObserver((entries) => {
            isHeroVisible = entries[0].isIntersecting;
            if (isHeroVisible && !hero3DRaf) {
                render();
            }
        }, { threshold: 0.05 });
        hero3DObserver.observe(heroSection);

        function render() {
            if (!phase2Active || !isHeroVisible) {
                hero3DRaf = null;
                return;
            }
            hero3DRaf = requestAnimationFrame(render);

            rotY += 0.0035;
            rotX += (targetRotX - rotX) * 0.04;
            rotZ += 0.001;

            ctx.clearRect(0, 0, width, height);

            const cx = width / 2;
            const cy = height / 2 + 15;
            const fov = 420;

            const cosY = Math.cos(rotY), sinY = Math.sin(rotY);
            const cosX = Math.cos(rotX), sinX = Math.sin(rotX);
            const cosZ = Math.cos(rotZ), sinZ = Math.sin(rotZ);

            const projected = vertices.map(v => {
                let x1 = v.x * cosY - v.z * sinY;
                let z1 = v.z * cosY + v.x * sinY;
                let y2 = v.y * cosX - z1 * sinX;
                let z2 = z1 * cosX + v.y * sinX;
                let x3 = x1 * cosZ - y2 * sinZ;
                let y3 = y2 * cosZ + x1 * sinZ;

                const scale = fov / (fov + z2 + 220);
                return {
                    x: cx + x3 * scale,
                    y: cy + y3 * scale,
                    z: z2,
                    scale: scale
                };
            });

            ctx.lineWidth = 1;
            edges.forEach(([i, j]) => {
                const p1 = projected[i];
                const p2 = projected[j];
                const avgZ = (p1.z + p2.z) / 2;
                const alpha = Math.max(0.06, Math.min(0.42, 0.24 + avgZ / 400));
                ctx.strokeStyle = `rgba(0, 229, 255, ${alpha})`;
                ctx.beginPath();
                ctx.moveTo(p1.x, p1.y);
                ctx.lineTo(p2.x, p2.y);
                ctx.stroke();
            });

            projected.forEach(p => {
                const nodeAlpha = Math.max(0.12, Math.min(0.85, 0.42 + p.z / 350));
                ctx.fillStyle = `rgba(0, 229, 255, ${nodeAlpha})`;
                ctx.beginPath();
                ctx.arc(p.x, p.y, 2.5 * p.scale, 0, Math.PI * 2);
                ctx.fill();

                ctx.fillStyle = `rgba(139, 92, 246, ${nodeAlpha * 0.35})`;
                ctx.beginPath();
                ctx.arc(p.x, p.y, 5.5 * p.scale, 0, Math.PI * 2);
                ctx.fill();
            });
        }
        render();
    }

    // ============================================================
    // CUSTOM RESPONSIVE CURSOR (Desktop only, Phase 2 only)
    // ============================================================
    let cursorRaf = null;

    function initCustomCursor() {
        if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;

        const cursor = document.getElementById('nxCursor');
        const dot = document.getElementById('nxCursorDot');
        const ring = document.getElementById('nxCursorRing');
        if (!cursor || !dot || !ring) return;

        cursor.classList.add('nx-cursor--active');

        let mouseX = -100, mouseY = -100;
        let ringX = -100, ringY = -100;

        const onMouseMove = (e) => {
            if (!phase2Active) return;
            mouseX = e.clientX;
            mouseY = e.clientY;
            dot.style.transform = `translate(${mouseX}px, ${mouseY}px)`;
        };

        const onMouseDown = () => cursor.classList.add('nx-cursor--pressed');
        const onMouseUp   = () => cursor.classList.remove('nx-cursor--pressed');
        const onMouseLeave = () => { cursor.style.opacity = '0'; };
        const onMouseEnter = () => { cursor.style.opacity = '1'; };

        window.addEventListener('mousemove', onMouseMove, { passive: true });
        window.addEventListener('mousedown', onMouseDown);
        window.addEventListener('mouseup', onMouseUp);
        document.body.addEventListener('mouseleave', onMouseLeave);
        document.body.addEventListener('mouseenter', onMouseEnter);

        const interactiveSelector = 'a, button, .nx-btn, .nx-feat-card, .nx-hub-item, .nx-tier, .nx-node, input, select, textarea';
        document.addEventListener('mouseover', (e) => {
            if (e.target.closest(interactiveSelector)) {
                cursor.classList.add('nx-cursor--hover');
            }
        });
        document.addEventListener('mouseout', (e) => {
            if (e.target.closest(interactiveSelector)) {
                cursor.classList.remove('nx-cursor--hover');
            }
        });

        function cursorLoop() {
            if (!phase2Active) {
                cursorRaf = null;
                return;
            }
            cursorRaf = requestAnimationFrame(cursorLoop);
            ringX += (mouseX - ringX) * 0.18;
            ringY += (mouseY - ringY) * 0.18;
            ring.style.transform = `translate(${ringX}px, ${ringY}px)`;
        }
        cursorLoop();
    }

    // ============================================================
    // INTERACTIVE 3D PERSPECTIVE TILT (Desktop only)
    // ============================================================
    function initInteractive3DTilt() {
        if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;

        const cards = document.querySelectorAll('.nx-feat-card, .nx-hub-item, .nx-tier');
        cards.forEach(card => {
            card.addEventListener('mousemove', (e) => {
                const rect = card.getBoundingClientRect();
                const x = e.clientX - rect.left;
                const y = e.clientY - rect.top;
                const centerX = rect.width / 2;
                const centerY = rect.height / 2;

                const rotateX = ((y - centerY) / centerY) * -5;
                const rotateY = ((x - centerX) / centerX) * 5;

                card.style.transform = `perspective(800px) rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg) translateY(-4px)`;
            });

            card.addEventListener('mouseleave', () => {
                card.style.transform = '';
            });
        });
    }

    // ============================================================
    // REQUEST ACCESS MODAL & SECURE API SUBMISSION
    // ============================================================
    function openRequestAccessModal() {
        const modal = document.getElementById('requestAccessModal');
        const form = document.getElementById('requestAccessForm');
        const successBox = document.getElementById('modalSuccess');
        const statusBox = document.getElementById('formStatus');
        const renderTimeInput = document.getElementById('formRenderTime');
        const nameInput = document.getElementById('reqName');

        if (!modal) return;

        modal.classList.add('nx-modal--active');
        modal.setAttribute('aria-hidden', 'false');
        document.body.style.overflow = 'hidden';

        if (renderTimeInput) renderTimeInput.value = Date.now().toString();
        if (statusBox) { statusBox.className = 'nx-form-status'; statusBox.textContent = ''; }
        if (form) form.style.display = 'block';
        if (successBox) successBox.style.display = 'none';

        setTimeout(() => { if (nameInput) nameInput.focus(); }, 100);
    }

    function closeRequestAccessModal() {
        const modal = document.getElementById('requestAccessModal');
        if (!modal) return;
        modal.classList.remove('nx-modal--active');
        modal.setAttribute('aria-hidden', 'true');
        document.body.style.overflow = '';
    }

    function initRequestAccessModal() {
        const modal = document.getElementById('requestAccessModal');
        const backdrop = document.getElementById('modalBackdrop');
        const closeBtn = document.getElementById('modalCloseBtn');
        const successCloseBtn = document.getElementById('modalSuccessClose');
        const form = document.getElementById('requestAccessForm');
        const statusBox = document.getElementById('formStatus');
        const submitBtn = document.getElementById('btnSubmitRequest');

        if (!modal || !form) return;

        if (backdrop) backdrop.addEventListener('click', closeRequestAccessModal);
        if (closeBtn) closeBtn.addEventListener('click', closeRequestAccessModal);
        if (successCloseBtn) successCloseBtn.addEventListener('click', closeRequestAccessModal);

        window.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && modal.classList.contains('nx-modal--active')) {
                closeRequestAccessModal();
            }
        });

        form.addEventListener('submit', async (e) => {
            e.preventDefault();

            const name = document.getElementById('reqName')?.value.trim();
            const email = document.getElementById('reqEmail')?.value.trim();
            const tier = document.getElementById('reqTier')?.value;
            const useCase = document.getElementById('reqUseCase')?.value;
            const website = document.getElementById('company_website_input')?.value;
            const renderTime = document.getElementById('formRenderTime')?.value;

            // Client validation
            if (!name || name.length < 2) {
                showFormStatus('Please enter your full name (at least 2 characters).', 'error');
                return;
            }
            const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
            if (!email || !emailRegex.test(email)) {
                showFormStatus('Please enter a valid email address.', 'error');
                return;
            }

            if (submitBtn) {
                submitBtn.disabled = true;
                submitBtn.innerHTML = '<span class="nx-btn__label">TRANSMITTING...</span>';
            }

            try {
                const res = await fetch('/api/request-access', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ name, email, tier, useCase, website, renderTime })
                });
                const result = await res.json();

                if (res.ok && result.success) {
                    form.style.display = 'none';
                    const successBox = document.getElementById('modalSuccess');
                    const msgText = document.getElementById('successMsgText');
                    if (msgText && result.ref) {
                        msgText.textContent = `Your early access priority spot has been recorded (Reference: ${result.ref}). We will notify you at ${email} as hardware production begins.`;
                    }
                    if (successBox) successBox.style.display = 'block';
                } else {
                    showFormStatus(result.error || 'Unable to register request. Please try again.', 'error');
                }
            } catch (err) {
                showFormStatus('Network connection error. Please verify connectivity and try again.', 'error');
            } finally {
                if (submitBtn) {
                    submitBtn.disabled = false;
                    submitBtn.innerHTML = '<span class="nx-btn__label">RESERVE EARLY ACCESS SPOT</span>';
                }
            }
        });

        function showFormStatus(msg, type) {
            if (!statusBox) return;
            statusBox.className = `nx-form-status nx-form-status--${type}`;
            statusBox.textContent = msg;
        }
    }

    // ============================================================
    // BOOT (Intro Video on New Tab, Direct Site on Same-Tab Reload)
    // ============================================================
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initIntroExperience);
    } else {
        initIntroExperience();
    }

})();
