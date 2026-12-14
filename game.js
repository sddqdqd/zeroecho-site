(() => {
  "use strict";

  /**
   * VOID ECHO v2 — 三关高难度宇宙弹幕射击游戏
   * 特性：
   *  - 完整选关主菜单（Stage 1 / Stage 2 / Stage 3，各自记录通关徽章与最高分）
   *  - 复杂多层次赛博矢量战机（前掠双翼、能量座舱、双发推进器、浮游轨道僚机、贴身血条）
   *  - 5 层动态深空视差背景（星云、行星光环 / 绯红双星 / 黑洞吸积盘、轨道网格、流星与星尘）
   *  - 精细血量显示（玩家 100 HP 缓冲残血条、敌机血条、Boss 多阶段分段血条 + 百分比）
   *  - 高压弹幕机制（精准小判定、擦弹充能、蓄力预警激光、多阶段 Boss 弹幕、回声清屏大招）
   */

  const GAME_W = 500;
  const GAME_H = 700;
  const PROGRESS_KEY = "zeroecho_void_progress_v2";

  const STAGES = [
    {
      id: 1,
      code: "STAGE 01",
      name: "静默轨道 · SILENT ORBIT",
      bossName: "ASTRAL WARDEN",
      stars: "★★★☆☆",
      accent: "#38bdf8",
      desc: "密集自机狙与旋转棱镜防线，迎战双阶段星轨守卫。",
      theme: {
        bgTop: "#040814",
        bgMid: "#081228",
        bgBot: "#0c1833",
        nebulaA: "rgba(56, 189, 248, 0.16)",
        nebulaB: "rgba(99, 102, 241, 0.18)",
        grid: "rgba(56, 189, 248, 0.065)",
        kind: "planet",
      },
      duration: 24,
      spawnBase: 1.08,
      enemyHpScale: 1.0,
      bulletSpeedScale: 1.05,
      bossHp: 2100,
      bossPhases: 2,
    },
    {
      id: 2,
      code: "STAGE 02",
      name: "绯红星云 · CRIMSON NEBULA",
      bossName: "SCARLET SERAPH",
      stars: "★★★★☆",
      accent: "#f472b6",
      desc: "蓄力狙击激光艇登场，高密度交错玫瑰弹幕封锁航道。",
      theme: {
        bgTop: "#12040d",
        bgMid: "#200918",
        bgBot: "#160a22",
        nebulaA: "rgba(244, 63, 94, 0.2)",
        nebulaB: "rgba(192, 132, 252, 0.16)",
        grid: "rgba(244, 114, 182, 0.065)",
        kind: "crimson",
      },
      duration: 27,
      spawnBase: 0.88,
      enemyHpScale: 1.32,
      bulletSpeedScale: 1.18,
      bossHp: 3100,
      bossPhases: 2,
    },
    {
      id: 3,
      code: "STAGE 03",
      name: "零点奇点 · ZERO SINGULARITY",
      bossName: "VOID EMPRESS",
      stars: "★★★★★",
      accent: "#c084fc",
      desc: "黑洞吸积盘深处全兵种高压潮汐，挑战三阶段虚空女皇。",
      theme: {
        bgTop: "#090416",
        bgMid: "#14082b",
        bgBot: "#090b1d",
        nebulaA: "rgba(168, 85, 247, 0.22)",
        nebulaB: "rgba(250, 204, 21, 0.13)",
        grid: "rgba(192, 132, 252, 0.075)",
        kind: "singularity",
      },
      duration: 30,
      spawnBase: 0.72,
      enemyHpScale: 1.62,
      bulletSpeedScale: 1.28,
      bossHp: 4600,
      bossPhases: 3,
    },
  ];

  /* =========================================================
     1. 实时合成打击感音效引擎（Web Audio Synth SFX）
     ========================================================= */
  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.lastShotAt = 0;
      this.lastHitAt = 0;
      this.lastGrazeAt = 0;
    }

    ensure() {
      if (this.muted) return null;
      if (!this.ctx) {
        const Ctor = window.AudioContext || window.webkitAudioContext;
        if (!Ctor) return null;
        this.ctx = new Ctor();
      }
      if (this.ctx.state === "suspended") this.ctx.resume();
      return this.ctx;
    }

    playShot(powerLevel) {
      const now = performance.now();
      if (now - this.lastShotAt < 68) return;
      this.lastShotAt = now;
      const ctx = this.ensure();
      if (!ctx) return;

      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = powerLevel >= 3 ? "sawtooth" : "triangle";
      osc.frequency.setValueAtTime(740 + powerLevel * 80 + (Math.random() - 0.5) * 50, t);
      osc.frequency.exponentialRampToValueAtTime(180, t + 0.052);
      gain.gain.setValueAtTime(0.042, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.054);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.058);
    }

    playHit() {
      const now = performance.now();
      if (now - this.lastHitAt < 34) return;
      this.lastHitAt = now;
      const ctx = this.ensure();
      if (!ctx) return;

      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "square";
      osc.frequency.setValueAtTime(300 + Math.random() * 160, t);
      osc.frequency.exponentialRampToValueAtTime(88, t + 0.03);
      gain.gain.setValueAtTime(0.038, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.032);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.036);
    }

    playLaser() {
      const ctx = this.ensure();
      if (!ctx) return;
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(1180, t);
      osc.frequency.exponentialRampToValueAtTime(220, t + 0.22);
      gain.gain.setValueAtTime(0.11, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.23);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.24);
    }

    playExplosion(big = false) {
      const ctx = this.ensure();
      if (!ctx) return;
      const t = ctx.currentTime;
      const dur = big ? 0.48 : 0.17;

      const sub = ctx.createOscillator();
      const subGain = ctx.createGain();
      sub.type = "sine";
      sub.frequency.setValueAtTime(big ? 145 : 190, t);
      sub.frequency.exponentialRampToValueAtTime(26, t + dur);
      subGain.gain.setValueAtTime(big ? 0.26 : 0.13, t);
      subGain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      sub.connect(subGain);
      subGain.connect(ctx.destination);
      sub.start(t);
      sub.stop(t + dur + 0.02);

      const bufSize = Math.floor(ctx.sampleRate * dur);
      const buffer = ctx.createBuffer(1, bufSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufSize, 1.45);
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(big ? 1800 : 2400, t);
      filter.frequency.exponentialRampToValueAtTime(200, t + dur);
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(big ? 0.19 : 0.095, t);
      nGain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      noise.connect(filter);
      filter.connect(nGain);
      nGain.connect(ctx.destination);
      noise.start(t);
    }

    playGraze() {
      const now = performance.now();
      if (now - this.lastGrazeAt < 60) return;
      this.lastGrazeAt = now;
      const ctx = this.ensure();
      if (!ctx) return;

      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(1500, t);
      osc.frequency.exponentialRampToValueAtTime(2350, t + 0.04);
      gain.gain.setValueAtTime(0.055, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.044);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.048);
    }

    playPickup(isSpecial = false) {
      const ctx = this.ensure();
      if (!ctx) return;
      const t = ctx.currentTime;
      const notes = isSpecial ? [523.25, 659.25, 783.99, 1046.5] : [880, 1174.66];
      notes.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "triangle";
        const start = t + idx * 0.045;
        osc.frequency.setValueAtTime(f, start);
        gain.gain.setValueAtTime(0.075, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.09);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.1);
      });
    }

    playNova() {
      const ctx = this.ensure();
      if (!ctx) return;
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(260, t);
      osc.frequency.exponentialRampToValueAtTime(38, t + 0.56);
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(2800, t);
      filter.frequency.exponentialRampToValueAtTime(140, t + 0.56);
      gain.gain.setValueAtTime(0.24, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.58);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.6);
    }

    playDamage() {
      const ctx = this.ensure();
      if (!ctx) return;
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(185, t);
      osc.frequency.linearRampToValueAtTime(58, t + 0.3);
      gain.gain.setValueAtTime(0.22, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.34);
    }

    playWarning() {
      const ctx = this.ensure();
      if (!ctx) return;
      const t = ctx.currentTime;
      for (let i = 0; i < 3; i++) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sawtooth";
        const start = t + i * 0.25;
        osc.frequency.setValueAtTime(440, start);
        osc.frequency.setValueAtTime(310, start + 0.11);
        gain.gain.setValueAtTime(0.095, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.21);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.22);
      }
    }
  }

  /* =========================================================
     2. 主游戏引擎（三关高难弹幕 + 复杂深空背景 + 精细血量）
     ========================================================= */
  class VoidEchoGame {
    constructor(canvas, ui) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.ui = ui;
      this.sfx = new SoundEngine();

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = GAME_W * dpr;
      canvas.height = GAME_H * dpr;
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      this.progress = this.loadProgress();
      this.currentStage = STAGES[0];
      this.state = "menu"; // menu | playing | paused | gameover | victory
      this.rafId = null;
      this.lastTs = 0;

      this.keys = new Set();
      this.pointer = { active: false, x: GAME_W / 2, y: GAME_H - 96 };

      this.initBackgroundAssets();
      this.resetStageState(STAGES[0]);
      this.renderStageMenu();
      this.bindInputs();
      this.draw();
    }

    loadProgress() {
      try {
        const raw = localStorage.getItem(PROGRESS_KEY);
        if (raw) return JSON.parse(raw);
      } catch {
        // ignore
      }
      return { cleared: {}, best: {} };
    }

    saveProgress() {
      try {
        localStorage.setItem(PROGRESS_KEY, JSON.stringify(this.progress));
      } catch {
        // ignore
      }
    }

    initBackgroundAssets() {
      this.stars = [];
      for (let i = 0; i < 110; i++) {
        const layer = i % 3;
        this.stars.push({
          x: Math.random() * GAME_W,
          y: Math.random() * GAME_H,
          size: layer === 2 ? 2.1 : layer === 1 ? 1.3 : 0.8,
          speed: layer === 2 ? 210 : layer === 1 ? 105 : 44,
          alpha: layer === 2 ? 0.78 : layer === 1 ? 0.48 : 0.25,
          tint: i % 6 === 0 ? "#7dd3fc" : i % 9 === 0 ? "#f472b6" : "#e2e8f0",
        });
      }

      // 缓慢飘移的体积星云团
      this.nebulae = [
        { x: 110, y: 120, r: 210, speed: 18, type: "A" },
        { x: 390, y: 360, r: 240, speed: 14, type: "B" },
        { x: 190, y: 590, r: 220, speed: 22, type: "A" },
        { x: 420, y: 740, r: 190, speed: 16, type: "B" },
      ];

      // 远景小行星剪影（第二关/深空层次感）
      this.asteroids = [];
      for (let i = 0; i < 9; i++) {
        const verts = [];
        const sides = 7;
        for (let s = 0; s < sides; s++) {
          const ang = (s / sides) * Math.PI * 2;
          const rad = 14 + Math.random() * 14;
          verts.push({ x: Math.cos(ang) * rad, y: Math.sin(ang) * rad });
        }
        this.asteroids.push({
          x: Math.random() * GAME_W,
          y: Math.random() * GAME_H,
          speed: 32 + Math.random() * 35,
          rot: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 0.5,
          verts,
        });
      }

      // 偶尔高速划过的流星
      this.meteors = [];
      this.gridOffset = 0;
    }

    renderStageMenu() {
      const list = this.ui.stageList;
      list.innerHTML = "";
      STAGES.forEach((st) => {
        const isCleared = Boolean(this.progress.cleared[st.id]);
        const best = this.progress.best[st.id] || 0;
        const card = document.createElement("button");
        card.type = "button";
        card.className = "stage-card";
        card.style.setProperty("--stage-accent", st.accent);
        card.innerHTML = `
          <div class="stage-left">
            <div class="stage-top-line">
              <span class="stage-num">${st.code}</span>
              <span class="stage-name">${st.name}</span>
              ${isCleared ? `<span class="stage-clear-badge">CLEAR</span>` : ""}
            </div>
            <div class="stage-desc">${st.desc}</div>
            <div class="stage-meta-line">
              <span class="stage-stars">${st.stars}</span>
              <span>BOSS: ${st.bossName}</span>
              <span>BEST: ${best}</span>
            </div>
          </div>
          <span class="stage-go">出击 ▶</span>
        `;
        card.addEventListener("click", () => this.startStage(st.id));
        list.appendChild(card);
      });
    }

    showMenu() {
      this.state = "menu";
      if (this.rafId) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
      this.renderStageMenu();
      this.ui.menuScreen.classList.remove("hidden");
      this.ui.overlay.classList.add("hidden");
      this.ui.menuBtn.classList.add("hidden");
      this.ui.pauseBtn.classList.add("hidden");
      this.ui.stageLabel.textContent = "STAGE SELECT";
      this.ui.novaBtn.disabled = true;
      this.ui.novaBtn.classList.remove("ready");
      this.draw();
    }

    resetStageState(stage) {
      this.currentStage = stage;
      this.score = 0;
      this.combo = 0;
      this.comboTimer = 0;
      this.grazeCount = 0;
      this.elapsed = 0;
      this.spawnTimer = 0.55;
      this.bossCountdown = stage.duration;
      this.warningTimer = 0;
      this.hitStop = 0;
      this.shakeMag = 0;
      this.screenFlash = 0;
      this.flashColor = stage.accent;
      this.planetY = 140;

      this.player = {
        x: GAME_W / 2,
        y: GAME_H - 94,
        hp: 100,
        maxHp: 100,
        power: stage.id === 3 ? 2 : 1, // 第三关直接 Lv.2 起步应对高压开局
        nova: 100,
        fireCd: 0,
        invuln: 1.5,
        bank: 0,
        orbitAngle: 0,
      };

      this.pBullets = [];
      this.eBullets = [];
      this.lasers = []; // 蓄力预警激光束
      this.enemies = [];
      this.boss = null;
      this.particles = [];
      this.shockwaves = [];
      this.pickups = [];
      this.floatTexts = [];

      this.syncHud();
    }

    startStage(stageId) {
      const stage = STAGES.find((s) => s.id === stageId) || STAGES[0];
      this.resetStageState(stage);
      this.state = "playing";
      this.ui.menuScreen.classList.add("hidden");
      this.ui.overlay.classList.add("hidden");
      this.ui.menuBtn.classList.remove("hidden");
      this.ui.pauseBtn.classList.remove("hidden");
      this.ui.pauseBtn.textContent = "暂停";
      this.ui.stageLabel.textContent = `${stage.code} · ${stage.bossName}`;
      this.sfx.ensure();
      this.lastTs = performance.now();
      this.loop(this.lastTs);
    }

    togglePause() {
      if (this.state === "playing") {
        this.state = "paused";
        this.ui.pauseBtn.textContent = "继续";
        this.showOverlay("PAUSED", `${this.currentStage.code} · 战机已悬停`, "继续战斗", false);
      } else if (this.state === "paused") {
        this.state = "playing";
        this.ui.overlay.classList.add("hidden");
        this.ui.pauseBtn.textContent = "暂停";
        this.lastTs = performance.now();
        this.loop(this.lastTs);
      }
    }

    stopWhenModalClosed() {
      if (this.state === "playing") {
        this.togglePause();
      }
      if (this.rafId) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
    }

    showOverlay(kicker, desc, primaryLabel, showNext) {
      this.ui.overlayKicker.textContent = kicker;
      this.ui.overlayTitle.textContent =
        kicker === "STAGE CLEAR" ? "MISSION COMPLETE" : kicker === "SIGNAL LOST" ? "DESTROYED" : "PAUSED";
      this.ui.overlayDesc.textContent = desc;
      this.ui.primaryBtn.textContent = primaryLabel;
      this.ui.nextBtn.classList.toggle("hidden", !showNext);
      this.ui.overlay.classList.remove("hidden");
    }

    toggleMute() {
      this.sfx.muted = !this.sfx.muted;
      return this.sfx.muted;
    }

    bindInputs() {
      window.addEventListener("keydown", (e) => {
        if (this.state !== "playing") return;
        const code = e.code;
        if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(code)) {
          e.preventDefault();
        }
        this.keys.add(code);
        if (code === "Space" || code === "KeyE" || code === "KeyX") {
          this.triggerNova();
        }
        if (code === "KeyP") {
          this.togglePause();
        }
      });

      window.addEventListener("keyup", (e) => {
        this.keys.delete(e.code);
      });

      const toCoords = (clientX, clientY, isTouch) => {
        const rect = this.canvas.getBoundingClientRect();
        const x = ((clientX - rect.left) / rect.width) * GAME_W;
        const y = ((clientY - rect.top) / rect.height) * GAME_H - (isTouch ? 44 : 0);
        return {
          x: Math.max(20, Math.min(GAME_W - 20, x)),
          y: Math.max(28, Math.min(GAME_H - 28, y)),
        };
      };

      this.canvas.addEventListener("pointerdown", (e) => {
        if (this.state !== "playing") return;
        if (e.button === 2) {
          this.triggerNova();
          return;
        }
        this.canvas.setPointerCapture(e.pointerId);
        const pos = toCoords(e.clientX, e.clientY, e.pointerType === "touch");
        this.pointer.active = true;
        this.pointer.x = pos.x;
        this.pointer.y = pos.y;
      });

      this.canvas.addEventListener("pointermove", (e) => {
        if (this.state !== "playing") return;
        if (e.pointerType === "mouse" || this.pointer.active) {
          const pos = toCoords(e.clientX, e.clientY, e.pointerType === "touch");
          this.pointer.active = true;
          this.pointer.x = pos.x;
          this.pointer.y = pos.y;
        }
      });

      this.canvas.addEventListener("pointerup", () => {
        this.pointer.active = false;
      });
      this.canvas.addEventListener("pointerleave", () => {
        this.pointer.active = false;
      });
      this.canvas.addEventListener("contextmenu", (e) => e.preventDefault());
    }

    /* ---------------- 特效与计分 ---------------- */
    addShake(mag) {
      this.shakeMag = Math.min(18, Math.max(this.shakeMag, mag));
    }

    spawnParticles(x, y, color, count, sMin = 40, sMax = 240, size = 2.6) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = sMin + Math.random() * (sMax - sMin);
        this.particles.push({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          life: 0.24 + Math.random() * 0.36,
          maxLife: 0.6,
          size: size * (0.6 + Math.random() * 0.8),
          color,
        });
      }
      if (this.particles.length > 300) this.particles.splice(0, this.particles.length - 300);
    }

    spawnShockwave(x, y, color, maxR = 110, width = 3) {
      this.shockwaves.push({ x, y, r: 8, maxR, color, width, alpha: 0.95 });
    }

    spawnFloatText(x, y, text, color = "#e0f2fe") {
      this.floatTexts.push({ x, y, text, color, life: 0.8, maxLife: 0.8 });
    }

    addScore(base, x, y, show = false) {
      const mult = 1 + Math.min(3, Math.floor(this.combo / 15) * 0.5);
      const pts = Math.round(base * mult);
      this.score += pts;
      const sid = this.currentStage.id;
      if (this.score > (this.progress.best[sid] || 0)) {
        this.progress.best[sid] = this.score;
        this.saveProgress();
      }
      if (show && x !== undefined) this.spawnFloatText(x, y, `+${pts}`, "#bae6fd");
    }

    /* ---------------- 玩家武器与清屏大招 ---------------- */
    firePlayerWeapons() {
      const p = this.player;
      const lv = p.power;
      this.sfx.playShot(lv);

      const add = (x, y, vx, vy, dmg, color = "#38bdf8", homing = false, r = 4.1) => {
        this.pBullets.push({ x, y, vx, vy, dmg, color, homing, r });
      };

      if (lv === 1) {
        add(p.x - 9, p.y - 18, 0, -800, 13);
        add(p.x + 9, p.y - 18, 0, -800, 13);
      } else if (lv === 2) {
        add(p.x, p.y - 24, 0, -840, 14, "#e0f2fe", false, 4.4);
        add(p.x - 14, p.y - 12, -80, -780, 11, "#38bdf8");
        add(p.x + 14, p.y - 12, 80, -780, 11, "#38bdf8");
      } else if (lv === 3) {
        add(p.x - 8, p.y - 24, 0, -880, 14, "#7dd3fc", false, 4.4);
        add(p.x + 8, p.y - 24, 0, -880, 14, "#7dd3fc", false, 4.4);
        add(p.x - 18, p.y - 10, -135, -790, 11, "#818cf8");
        add(p.x + 18, p.y - 10, 135, -790, 11, "#818cf8");
        if (Math.random() < 0.52) {
          const ox = Math.cos(p.orbitAngle) * 4;
          add(p.x - 30 + ox, p.y + 4, -120, -490, 12, "#c084fc", true, 4.6);
          add(p.x + 30 - ox, p.y + 4, 120, -490, 12, "#c084fc", true, 4.6);
        }
      } else {
        // LV.4 过载形态
        add(p.x, p.y - 26, 0, -940, 16, "#ffffff", false, 4.8);
        add(p.x - 11, p.y - 20, -48, -900, 13, "#38bdf8");
        add(p.x + 11, p.y - 20, 48, -900, 13, "#38bdf8");
        add(p.x - 22, p.y - 10, -165, -810, 12, "#818cf8");
        add(p.x + 22, p.y - 10, 165, -810, 12, "#818cf8");
        if (Math.random() < 0.72) {
          add(p.x - 32, p.y + 4, -150, -500, 13, "#f0abfc", true, 4.8);
          add(p.x + 32, p.y + 4, 150, -500, 13, "#f0abfc", true, 4.8);
        }
      }
    }

    triggerNova() {
      if (this.state !== "playing" || this.player.nova < 100) return;
      this.player.nova = 0;
      this.player.invuln = Math.max(this.player.invuln, 1.5);

      this.sfx.playNova();
      this.addShake(14);
      this.screenFlash = 0.48;
      this.flashColor = this.currentStage.accent;
      this.spawnShockwave(this.player.x, this.player.y, "#38bdf8", 580, 9);
      this.spawnShockwave(this.player.x, this.player.y, "#f472b6", 450, 5);
      this.spawnFloatText(this.player.x, this.player.y - 36, "ECHO NOVA!", "#7dd3fc");

      let cleared = 0;
      for (const b of this.eBullets) {
        cleared++;
        if (cleared % 2 === 0) this.spawnParticles(b.x, b.y, "#7dd3fc", 3, 25, 110, 2);
        if (cleared % 3 === 0) this.pickups.push({ x: b.x, y: b.y, vy: -40, type: "gem", magnet: true });
      }
      this.eBullets.length = 0;
      this.lasers.length = 0;
      if (cleared > 0) this.addScore(cleared * 28);

      for (let i = this.enemies.length - 1; i >= 0; i--) {
        this.damageEnemy(this.enemies[i], 190, i);
      }
      if (this.boss) this.damageBoss(290);
      this.syncHud();
    }

    /* ---------------- 高难度敌兵、狙击激光与多阶段 Boss ---------------- */
    spawnWaveEnemy() {
      const st = this.currentStage;
      const hpMul = st.enemyHpScale;
      const roll = Math.random();

      if (roll < 0.36) {
        // 高速自机狙编队（3～4 架）
        const count = st.id >= 2 ? 4 : 3;
        const side = Math.random() < 0.5 ? -1 : 1;
        const startX = GAME_W / 2 + side * (70 + Math.random() * 140);
        for (let i = 0; i < count; i++) {
          const hp = Math.round(38 * hpMul);
          this.enemies.push({
            kind: "scout",
            x: Math.max(30, Math.min(GAME_W - 30, startX + (i - 1.5) * 42)),
            y: -24 - i * 32,
            vx: -side * (34 + st.id * 10),
            vy: 122 + st.id * 16,
            hp,
            maxHp: hp,
            trailHp: hp,
            r: 15,
            fireTimer: 0.42 + i * 0.2,
            flash: 0,
            score: 160,
            color: "#fb7185",
          });
        }
      } else if (roll < 0.64) {
        // 旋转棱镜核心（高密环状旋转弹幕）
        const hp = Math.round(115 * hpMul);
        this.enemies.push({
          kind: "prism",
          x: 64 + Math.random() * (GAME_W - 128),
          y: -30,
          vx: (Math.random() - 0.5) * (50 + st.id * 18),
          vy: 74,
          stopY: 105 + Math.random() * 115,
          hp,
          maxHp: hp,
          trailHp: hp,
          r: 20,
          angle: Math.random() * Math.PI,
          fireTimer: 0.6,
          stayTime: 5.8,
          flash: 0,
          score: 400,
          color: "#f472b6",
        });
      } else if (st.id >= 2 && roll < 0.84) {
        // 第 2、3 关专属：蓄力激光狙击艇（预警红线 -> 极速光束）
        const hp = Math.round(135 * hpMul);
        this.enemies.push({
          kind: "sniper",
          x: 68 + Math.random() * (GAME_W - 136),
          y: -32,
          vx: 0,
          vy: 70,
          stopY: 85 + Math.random() * 85,
          hp,
          maxHp: hp,
          trailHp: hp,
          r: 21,
          fireTimer: 0.85,
          stayTime: 6.4,
          flash: 0,
          score: 520,
          color: "#fde047",
        });
      } else {
        // 重装弹幕炮艇（双翼扇形封位 + 环弹）
        const hp = Math.round(210 * hpMul);
        this.enemies.push({
          kind: "cruiser",
          x: 84 + Math.random() * (GAME_W - 168),
          y: -44,
          vx: (Math.random() - 0.5) * 32,
          vy: 56,
          stopY: 105 + Math.random() * 70,
          hp,
          maxHp: hp,
          trailHp: hp,
          r: 27,
          fireTimer: 0.72,
          stayTime: 7.4,
          flash: 0,
          score: 750,
          color: "#fb923c",
        });
      }
    }

    spawnBoss() {
      const st = this.currentStage;
      this.boss = {
        x: GAME_W / 2,
        y: -90,
        targetY: 126,
        vx: 85 + st.id * 16,
        hp: st.bossHp,
        maxHp: st.bossHp,
        trailHp: st.bossHp,
        r: 46,
        phase: 1,
        maxPhases: st.bossPhases,
        patternTimer: 0,
        laserTimer: 2.2,
        spin: 0,
        flash: 0,
        entering: true,
      };
      this.warningTimer = 2.1;
      this.sfx.playWarning();
    }

    spawnLaser(x, y, targetX, targetY, color = "#fb7185", width = 14) {
      const angle = Math.atan2(targetY - y, targetX - x);
      this.lasers.push({
        x,
        y,
        angle,
        color,
        width,
        charge: 0.72, // 0.72 秒激光预警线
        active: 0.34, // 0.34 秒致命灼烧光束
        fired: false,
      });
    }

    fireEnemyBullet(x, y, vx, vy, color = "#fb7185", r = 4.7) {
      const spdMul = this.currentStage.bulletSpeedScale;
      this.eBullets.push({ x, y, vx: vx * spdMul, vy: vy * spdMul, color, r, grazed: false });
      if (this.eBullets.length > 420) this.eBullets.shift();
    }

    fireAimedSpread(x, y, count, spreadRad, speed, color, r = 4.8) {
      const base = Math.atan2(this.player.y - y, this.player.x - x);
      for (let i = 0; i < count; i++) {
        const offset = count === 1 ? 0 : (i / (count - 1) - 0.5) * spreadRad;
        const a = base + offset;
        this.fireEnemyBullet(x, y, Math.cos(a) * speed, Math.sin(a) * speed, color, r);
      }
    }

    fireRing(x, y, count, speed, offsetAngle, color, r = 4.6) {
      for (let i = 0; i < count; i++) {
        const a = offsetAngle + (i / count) * Math.PI * 2;
        this.fireEnemyBullet(x, y, Math.cos(a) * speed, Math.sin(a) * speed, color, r);
      }
    }

    damageEnemy(enemy, dmg, index) {
      enemy.hp -= dmg;
      enemy.flash = 0.07;
      if (enemy.hp <= 0) {
        this.enemies.splice(index, 1);
        this.combo += 1;
        this.comboTimer = 3.2;
        this.player.nova = Math.min(100, this.player.nova + (enemy.kind === "cruiser" ? 13 : 5.5));
        this.addScore(enemy.score, enemy.x, enemy.y, enemy.kind !== "scout");

        const isHeavy = enemy.kind === "cruiser" || enemy.kind === "sniper";
        this.sfx.playExplosion(isHeavy);
        this.addShake(isHeavy ? 7.5 : 3.2);
        this.spawnParticles(enemy.x, enemy.y, enemy.color, isHeavy ? 28 : 14, 55, 250, isHeavy ? 3.4 : 2.5);
        this.spawnShockwave(enemy.x, enemy.y, enemy.color, isHeavy ? 88 : 48, isHeavy ? 3 : 2);

        const gems = isHeavy ? 4 : enemy.kind === "prism" ? 2 : 1;
        for (let g = 0; g < gems; g++) {
          this.pickups.push({
            x: enemy.x + (Math.random() - 0.5) * 24,
            y: enemy.y + (Math.random() - 0.5) * 18,
            vy: -48 - Math.random() * 40,
            type: "gem",
            magnet: false,
          });
        }
        if (enemy.kind === "cruiser" || (enemy.kind === "prism" && Math.random() < 0.32)) {
          this.pickups.push({ x: enemy.x, y: enemy.y, vy: -55, type: "power", magnet: false });
        } else if (enemy.kind === "sniper" && Math.random() < 0.28) {
          this.pickups.push({ x: enemy.x, y: enemy.y, vy: -55, type: "heal", magnet: false });
        }
      }
    }

    damageBoss(dmg) {
      if (!this.boss || this.boss.entering) return;
      const b = this.boss;
      b.hp -= dmg;
      b.flash = 0.055;

      // 多阶段阈值切换
      const ratio = b.hp / b.maxHp;
      let nextPhase = b.phase;
      if (b.maxPhases === 2 && b.phase === 1 && ratio <= 0.5) {
        nextPhase = 2;
      } else if (b.maxPhases === 3) {
        if (b.phase === 1 && ratio <= 0.66) nextPhase = 2;
        else if (b.phase === 2 && ratio <= 0.33) nextPhase = 3;
      }

      if (nextPhase !== b.phase) {
        b.phase = nextPhase;
        this.addShake(11);
        this.screenFlash = 0.34;
        this.flashColor = "#f43f5e";
        this.spawnShockwave(b.x, b.y, "#f472b6", 260, 6);
        this.spawnFloatText(b.x, b.y + 52, `PHASE ${b.phase} · OVERDRIVE`, "#fda4af");
        this.eBullets.length = 0;
        this.lasers.length = 0;
        this.sfx.playWarning();
      }

      if (b.hp <= 0) {
        const bx = b.x;
        const by = b.y;
        this.boss = null;
        this.hitStop = 0.11;
        this.addShake(16);
        this.screenFlash = 0.6;
        this.flashColor = this.currentStage.accent;
        this.sfx.playExplosion(true);

        this.eBullets.length = 0;
        this.lasers.length = 0;
        this.spawnShockwave(bx, by, "#38bdf8", 340, 8);
        this.spawnShockwave(bx, by, "#f472b6", 240, 5);
        this.spawnParticles(bx, by, "#f472b6", 55, 70, 340, 4.2);
        this.spawnParticles(bx, by, "#38bdf8", 40, 65, 300, 3.6);
        this.addScore(4000 * this.currentStage.id, bx, by, true);

        // 记录通关状态
        const sid = this.currentStage.id;
        this.progress.cleared[sid] = true;
        if (this.score > (this.progress.best[sid] || 0)) {
          this.progress.best[sid] = this.score;
        }
        this.saveProgress();

        this.state = "victory";
        const hasNext = sid < STAGES.length;
        this.showOverlay(
          "STAGE CLEAR",
          `成功击破 ${this.currentStage.bossName}！本关得分 ${this.score} · 擦弹 ${this.grazeCount} 次`,
          "再刷本关",
          hasNext
        );
      }
    }

    damagePlayer(amount) {
      const p = this.player;
      if (p.invuln > 0 || this.state !== "playing") return;

      p.hp = Math.max(0, p.hp - amount);
      p.invuln = 1.65;
      if (amount >= 20) p.power = Math.max(1, p.power - 1);
      this.combo = 0;
      this.hitStop = 0.055;
      this.addShake(12);
      this.screenFlash = 0.45;
      this.flashColor = "#fb7185";
      this.sfx.playDamage();
      this.spawnParticles(p.x, p.y, "#fb7185", 26, 60, 240, 3.2);
      this.spawnShockwave(p.x, p.y, "#fb7185", 145, 4);
      this.spawnFloatText(p.x, p.y - 24, `-${amount} HP`, "#fda4af");

      // 反震清掉贴身敌弹防连秒
      this.eBullets = this.eBullets.filter((b) => Math.hypot(b.x - p.x, b.y - p.y) > 130);

      if (p.hp <= 0) {
        this.state = "gameover";
        this.sfx.playExplosion(true);
        this.showOverlay(
          "SIGNAL LOST",
          `${this.currentStage.code} 战机损毁 · 得分 ${this.score} · 擦弹 ${this.grazeCount} 次`,
          "重战本关",
          false
        );
      }
      this.syncHud();
    }

    /* ---------------- 主循环更新 ---------------- */
    update(dt) {
      if (this.hitStop > 0) {
        this.hitStop -= dt;
        return;
      }

      this.elapsed += dt;
      this.gridOffset = (this.gridOffset + dt * 62) % 44;
      this.planetY += dt * 7;
      if (this.planetY > GAME_H + 220) this.planetY = -220;

      if (this.warningTimer > 0) this.warningTimer -= dt;
      if (this.shakeMag > 0) this.shakeMag = Math.max(0, this.shakeMag - dt * 34);
      if (this.screenFlash > 0) this.screenFlash = Math.max(0, this.screenFlash - dt * 1.4);
      if (this.comboTimer > 0) {
        this.comboTimer -= dt;
        if (this.comboTimer <= 0) this.combo = 0;
      }

      // 滚动背景元素
      for (const s of this.stars) {
        s.y += s.speed * dt;
        if (s.y > GAME_H) {
          s.y = -4;
          s.x = Math.random() * GAME_W;
        }
      }
      for (const n of this.nebulae) {
        n.y += n.speed * dt;
        if (n.y - n.r > GAME_H) {
          n.y = -n.r;
          n.x = Math.random() * GAME_W;
        }
      }
      for (const a of this.asteroids) {
        a.y += a.speed * dt;
        a.rot += a.vRot * dt;
        if (a.y > GAME_H + 40) {
          a.y = -40;
          a.x = Math.random() * GAME_W;
        }
      }
      if (Math.random() < dt * 0.75) {
        this.meteors.push({
          x: Math.random() * GAME_W,
          y: -20,
          vx: -110 - Math.random() * 140,
          vy: 420 + Math.random() * 240,
          len: 35 + Math.random() * 45,
          alpha: 0.55,
        });
      }
      for (let i = this.meteors.length - 1; i >= 0; i--) {
        const m = this.meteors[i];
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        m.alpha -= dt * 0.65;
        if (m.y > GAME_H + 60 || m.alpha <= 0) this.meteors.splice(i, 1);
      }

      // 玩家移动
      const p = this.player;
      const prevX = p.x;
      p.orbitAngle += dt * 4.5;
      if (p.invuln > 0) p.invuln -= dt;

      let dx = 0;
      let dy = 0;
      if (this.keys.has("ArrowLeft") || this.keys.has("KeyA")) dx -= 1;
      if (this.keys.has("ArrowRight") || this.keys.has("KeyD")) dx += 1;
      if (this.keys.has("ArrowUp") || this.keys.has("KeyW")) dy -= 1;
      if (this.keys.has("ArrowDown") || this.keys.has("KeyS")) dy += 1;

      const isFocus = this.keys.has("ShiftLeft") || this.keys.has("ShiftRight");
      if (dx !== 0 || dy !== 0) {
        this.pointer.active = false;
        const len = Math.hypot(dx, dy);
        const speed = isFocus ? 175 : 350;
        p.x += (dx / len) * speed * dt;
        p.y += (dy / len) * speed * dt;
      } else if (this.pointer.active) {
        const lerp = Math.min(1, dt * (isFocus ? 9 : 19));
        p.x += (this.pointer.x - p.x) * lerp;
        p.y += (this.pointer.y - p.y) * lerp;
      }

      p.x = Math.max(20, Math.min(GAME_W - 20, p.x));
      p.y = Math.max(30, Math.min(GAME_H - 28, p.y));
      p.bank = Math.max(-1, Math.min(1, (p.x - prevX) * 0.14));

      // 自动开火
      p.fireCd -= dt;
      if (p.fireCd <= 0) {
        this.firePlayerWeapons();
        p.fireCd = p.power >= 4 ? 0.075 : 0.092;
      }

      // 关卡刷怪与 Boss 登场
      if (!this.boss) {
        this.bossCountdown -= dt;
        if (this.bossCountdown <= 0) {
          this.spawnBoss();
        } else {
          this.spawnTimer -= dt;
          if (this.spawnTimer <= 0) {
            this.spawnWaveEnemy();
            this.spawnTimer = Math.max(0.42, this.currentStage.spawnBase - this.elapsed * 0.008);
          }
        }
      }

      // 玩家子弹更新与命中检测
      for (let i = this.pBullets.length - 1; i >= 0; i--) {
        const b = this.pBullets[i];
        if (b.homing) {
          let target = this.boss;
          let bestDist = Infinity;
          if (!target) {
            for (const e of this.enemies) {
              const d = Math.hypot(e.x - b.x, e.y - b.y);
              if (d < bestDist) {
                bestDist = d;
                target = e;
              }
            }
          }
          if (target) {
            const ang = Math.atan2(target.y - b.y, target.x - b.x);
            b.vx += (Math.cos(ang) * 650 - b.vx) * Math.min(1, dt * 10);
            b.vy += (Math.sin(ang) * 650 - b.vy) * Math.min(1, dt * 10);
          }
        }

        b.x += b.vx * dt;
        b.y += b.vy * dt;
        if (b.y < -22 || b.y > GAME_H + 22 || b.x < -22 || b.x > GAME_W + 22) {
          this.pBullets.splice(i, 1);
          continue;
        }

        let hit = false;
        for (let j = this.enemies.length - 1; j >= 0; j--) {
          const e = this.enemies[j];
          if (Math.hypot(b.x - e.x, b.y - e.y) < e.r + b.r) {
            this.sfx.playHit();
            this.spawnParticles(b.x, b.y, "#bae6fd", 4, 40, 150, 1.8);
            this.damageEnemy(e, b.dmg, j);
            hit = true;
            break;
          }
        }
        if (!hit && this.boss && !this.boss.entering) {
          if (Math.hypot(b.x - this.boss.x, b.y - this.boss.y) < this.boss.r + b.r) {
            this.sfx.playHit();
            this.spawnParticles(b.x, b.y, "#f0abfc", 3, 45, 165, 1.9);
            this.damageBoss(b.dmg);
            hit = true;
          }
        }
        if (hit) this.pBullets.splice(i, 1);
      }

      // 敌机 AI 与弹幕发射
      const sid = this.currentStage.id;
      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const e = this.enemies[i];
        if (e.flash > 0) e.flash -= dt;
        e.trailHp += (e.hp - e.trailHp) * Math.min(1, dt * 8);

        if (e.kind === "scout") {
          e.x += e.vx * dt;
          e.y += e.vy * dt;
          e.fireTimer -= dt;
          if (e.fireTimer <= 0 && e.y > 24 && e.y < GAME_H * 0.68) {
            this.fireAimedSpread(e.x, e.y + 10, sid >= 3 ? 5 : 3, 0.48, 235, "#fb7185");
            e.fireTimer = Math.max(0.85, 1.25 - sid * 0.14);
          }
        } else if (e.kind === "prism") {
          e.angle += dt * (2.2 + sid * 0.4);
          if (e.y < e.stopY) e.y += e.vy * dt;
          else {
            e.x += e.vx * dt;
            if (e.x < 38 || e.x > GAME_W - 38) e.vx *= -1;
            e.stayTime -= dt;
            if (e.stayTime <= 0) e.y += 120 * dt;
          }
          e.fireTimer -= dt;
          if (e.fireTimer <= 0 && e.y > 30 && e.y < GAME_H * 0.72) {
            this.fireRing(e.x, e.y, 10 + sid * 3, 180, e.angle, "#f472b6", 4.5);
            e.fireTimer = Math.max(0.7, 1.0 - sid * 0.1);
          }
        } else if (e.kind === "sniper") {
          if (e.y < e.stopY) e.y += e.vy * dt;
          else {
            e.stayTime -= dt;
            if (e.stayTime <= 0) e.y += 110 * dt;
          }
          e.fireTimer -= dt;
          if (e.fireTimer <= 0 && e.y > 26 && e.y < GAME_H * 0.6) {
            this.spawnLaser(e.x, e.y + 16, p.x, p.y, "#fde047", 12);
            e.fireTimer = Math.max(1.5, 2.0 - sid * 0.15);
          }
        } else if (e.kind === "cruiser") {
          if (e.y < e.stopY) e.y += e.vy * dt;
          else {
            e.x += e.vx * dt;
            if (e.x < 54 || e.x > GAME_W - 54) e.vx *= -1;
            e.stayTime -= dt;
            if (e.stayTime <= 0) e.y += 96 * dt;
          }
          e.fireTimer -= dt;
          if (e.fireTimer <= 0 && e.y > 30 && e.y < GAME_H * 0.72) {
            this.fireAimedSpread(e.x - 18, e.y + 18, 5, 0.85, 225, "#fb923c");
            this.fireAimedSpread(e.x + 18, e.y + 18, 5, 0.85, 225, "#fb923c");
            if (sid >= 2) this.fireRing(e.x, e.y, 12, 145, this.elapsed * 2, "#f472b6", 4.2);
            e.fireTimer = Math.max(0.95, 1.25 - sid * 0.1);
          }
        }

        if (Math.hypot(e.x - p.x, e.y - p.y) < e.r + 6) {
          this.damagePlayer(25);
        }
        if (e.y > GAME_H + 55 || e.x < -65 || e.x > GAME_W + 65) {
          this.enemies.splice(i, 1);
        }
      }

      // Boss 专属高难度弹幕模式
      if (this.boss) {
        const b = this.boss;
        if (b.flash > 0) b.flash -= dt;
        b.trailHp += (b.hp - b.trailHp) * Math.min(1, dt * 6);
        b.spin += dt * (1.5 + b.phase * 0.75);

        if (b.entering) {
          b.y += 96 * dt;
          if (b.y >= b.targetY) {
            b.y = b.targetY;
            b.entering = false;
          }
        } else {
          b.x += b.vx * dt;
          if (b.x < 78 || b.x > GAME_W - 78) b.vx *= -1;
          b.patternTimer += dt;
          b.laserTimer -= dt;

          // Stage 2 & 3 Boss 发射蓄力预警激光
          if (sid >= 2 && b.laserTimer <= 0) {
            this.spawnLaser(b.x - 30, b.y + 20, p.x, p.y, "#f43f5e", 15);
            if (b.phase >= 2) this.spawnLaser(b.x + 30, b.y + 20, p.x, p.y, "#f472b6", 15);
            b.laserTimer = b.phase >= 3 ? 2.2 : 3.1;
          }

          const interval = b.phase === 3 ? 0.16 : b.phase === 2 ? 0.21 : 0.29;
          if (b.patternTimer >= interval) {
            b.patternTimer = 0;
            if (sid === 1) {
              // Boss 1: 星轨守卫
              if (b.phase === 1) {
                this.fireRing(b.x, b.y, 10, 175, b.spin, "#38bdf8", 4.8);
                this.fireRing(b.x, b.y, 7, 138, -b.spin * 1.1, "#818cf8", 4.4);
                if (Math.random() < 0.42) this.fireAimedSpread(b.x, b.y + 26, 5, 0.7, 250, "#fb7185");
              } else {
                this.fireRing(b.x, b.y, 14, 195, b.spin * 1.25, "#f472b6", 4.8);
                this.fireRing(b.x, b.y, 10, 145, -b.spin, "#38bdf8", 4.4);
                if (Math.random() < 0.5) {
                  this.fireAimedSpread(b.x - 34, b.y + 18, 4, 0.46, 270, "#fde047");
                  this.fireAimedSpread(b.x + 34, b.y + 18, 4, 0.46, 270, "#fde047");
                }
              }
            } else if (sid === 2) {
              // Boss 2: 绯红炽天使
              if (b.phase === 1) {
                this.fireRing(b.x, b.y, 12, 185, Math.sin(b.spin) * 1.6, "#f43f5e", 4.7);
                this.fireAimedSpread(b.x, b.y + 24, 5, 0.78, 240, "#fb923c");
              } else {
                this.fireRing(b.x, b.y, 16, 205, b.spin * 1.35, "#f43f5e", 4.8);
                this.fireRing(b.x, b.y, 12, 150, -b.spin * 1.2, "#e879f9", 4.4);
                if (Math.random() < 0.55) this.fireAimedSpread(b.x, b.y + 24, 7, 0.96, 265, "#fde047");
              }
            } else {
              // Boss 3: 虚空女皇（3 阶段终极高压弹幕）
              if (b.phase === 1) {
                this.fireRing(b.x, b.y, 14, 190, b.spin, "#c084fc", 4.7);
                this.fireRing(b.x, b.y, 10, 145, -b.spin * 1.3, "#38bdf8", 4.3);
              } else if (b.phase === 2) {
                this.fireRing(b.x, b.y, 16, 210, b.spin * 1.4, "#f472b6", 4.7);
                this.fireRing(b.x, b.y, 14, 160, -b.spin * 1.15, "#fb923c", 4.4);
                if (Math.random() < 0.48) this.fireAimedSpread(b.x, b.y + 26, 7, 0.9, 275, "#fde047");
              } else {
                // Phase 3 最终绝望万花筒弹幕
                this.fireRing(b.x, b.y, 18, 215, b.spin * 1.6, "#f43f5e", 4.6);
                this.fireRing(b.x, b.y, 14, 155, -b.spin * 1.4, "#c084fc", 4.5);
                if (Math.random() < 0.52) {
                  this.fireAimedSpread(b.x - 36, b.y + 18, 5, 0.6, 290, "#fde047");
                  this.fireAimedSpread(b.x + 36, b.y + 18, 5, 0.6, 290, "#fde047");
                }
              }
            }
          }
        }
      }

      // 更新蓄力激光束与碰撞检测
      for (let i = this.lasers.length - 1; i >= 0; i--) {
        const ls = this.lasers[i];
        if (ls.charge > 0) {
          ls.charge -= dt;
          if (ls.charge <= 0) {
            ls.fired = true;
            this.sfx.playLaser();
            this.addShake(5);
          }
        } else {
          ls.active -= dt;
          // 点到射线距离检测是否烧中玩家核心
          const vx = Math.cos(ls.angle);
          const vy = Math.sin(ls.angle);
          const px = p.x - ls.x;
          const py = p.y - ls.y;
          const proj = px * vx + py * vy;
          if (proj > 0) {
            const perp = Math.abs(px * vy - py * vx);
            if (perp < ls.width * 0.45 + 4) {
              this.damagePlayer(25);
            }
          }
          if (ls.active <= 0) this.lasers.splice(i, 1);
        }
      }

      // 敌弹碰撞 + 精准小判定 + 擦弹
      for (let i = this.eBullets.length - 1; i >= 0; i--) {
        const eb = this.eBullets[i];
        eb.x += eb.vx * dt;
        eb.y += eb.vy * dt;
        if (eb.x < -22 || eb.x > GAME_W + 22 || eb.y < -22 || eb.y > GAME_H + 22) {
          this.eBullets.splice(i, 1);
          continue;
        }
        const dist = Math.hypot(eb.x - p.x, eb.y - p.y);
        if (dist < 4.0 + eb.r * 0.52) {
          this.eBullets.splice(i, 1);
          this.damagePlayer(20);
          continue;
        }
        if (!eb.grazed && dist < 27) {
          eb.grazed = true;
          this.grazeCount += 1;
          this.player.nova = Math.min(100, this.player.nova + 3.6);
          this.addScore(50);
          this.sfx.playGraze();
          this.spawnParticles((eb.x + p.x) / 2, (eb.y + p.y) / 2, "#fde047", 4, 30, 110, 1.8);
        }
      }

      // 掉落物吸附
      for (let i = this.pickups.length - 1; i >= 0; i--) {
        const pk = this.pickups[i];
        const dist = Math.hypot(p.x - pk.x, p.y - pk.y);
        if (dist < 120 || pk.magnet) {
          pk.magnet = true;
          const ang = Math.atan2(p.y - pk.y, p.x - pk.x);
          pk.x += Math.cos(ang) * 460 * dt;
          pk.y += Math.sin(ang) * 460 * dt;
        } else {
          pk.vy = Math.min(170, pk.vy + 220 * dt);
          pk.y += pk.vy * dt;
        }
        if (dist < 22) {
          this.pickups.splice(i, 1);
          if (pk.type === "power") {
            this.sfx.playPickup(true);
            if (p.power < 4) {
              p.power += 1;
              this.spawnFloatText(p.x, p.y - 26, `POWER LV.${p.power}`, "#fde047");
            } else {
              this.addScore(600, p.x, p.y - 26, true);
              p.nova = Math.min(100, p.nova + 25);
            }
          } else if (pk.type === "heal") {
            this.sfx.playPickup(true);
            p.hp = Math.min(p.maxHp, p.hp + 25);
            this.spawnFloatText(p.x, p.y - 26, "+25 HP", "#34d399");
          } else {
            this.sfx.playPickup(false);
            this.addScore(65);
            p.nova = Math.min(100, p.nova + 2.5);
          }
          continue;
        }
        if (pk.y > GAME_H + 30) this.pickups.splice(i, 1);
      }

      // 粒子、冲击波、飘字
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const pt = this.particles[i];
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vx *= 0.95;
        pt.vy *= 0.95;
        pt.life -= dt;
        if (pt.life <= 0) this.particles.splice(i, 1);
      }
      for (let i = this.shockwaves.length - 1; i >= 0; i--) {
        const sw = this.shockwaves[i];
        sw.r += (sw.maxR - sw.r) * Math.min(1, dt * 8.5) + 125 * dt;
        sw.alpha = Math.max(0, 1 - sw.r / sw.maxR);
        if (sw.r >= sw.maxR) this.shockwaves.splice(i, 1);
      }
      for (let i = this.floatTexts.length - 1; i >= 0; i--) {
        const ft = this.floatTexts[i];
        ft.y -= 38 * dt;
        ft.life -= dt;
        if (ft.life <= 0) this.floatTexts.splice(i, 1);
      }

      this.syncHud();
    }

    syncHud() {
      const p = this.player;
      const pct = Math.max(0, Math.round((p.hp / p.maxHp) * 100));
      this.ui.hpText.textContent = `${p.hp} / ${p.maxHp}`;
      this.ui.hpBar.style.width = `${pct}%`;
      this.ui.hpTrail.style.width = `${pct}%`;
      this.ui.hpBar.classList.toggle("low", pct <= 35);

      this.ui.score.textContent = String(this.score);
      this.ui.power.textContent = p.power >= 4 ? "MAX" : `LV.${p.power}`;
      this.ui.graze.textContent = String(this.grazeCount);

      const novaPct = Math.floor(p.nova);
      this.ui.novaBar.style.width = `${novaPct}%`;
      this.ui.novaPct.textContent = `${novaPct}%`;
      const ready = novaPct >= 100 && this.state === "playing";
      this.ui.novaBtn.disabled = !ready;
      this.ui.novaBtn.classList.toggle("ready", ready);
    }

    /* ---------------- 5 层复杂宇宙背景 + 精细战机渲染 ---------------- */
    drawBackground(ctx) {
      const th = this.currentStage.theme;

      // Layer 1: 关卡专属深空渐变
      const bg = ctx.createLinearGradient(0, 0, 0, GAME_H);
      bg.addColorStop(0, th.bgTop);
      bg.addColorStop(0.55, th.bgMid);
      bg.addColorStop(1, th.bgBot);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, GAME_W, GAME_H);

      // Layer 2: 多层体积感漂移星云
      for (const n of this.nebulae) {
        const g = ctx.createRadialGradient(n.x, n.y, 12, n.x, n.y, n.r);
        g.addColorStop(0, n.type === "A" ? th.nebulaA : th.nebulaB);
        g.addColorStop(1, "transparent");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Layer 3: 关卡巨型天体奇观
      ctx.save();
      if (th.kind === "planet") {
        // 冰蓝光环行星
        const px = GAME_W - 90;
        const py = this.planetY;
        const pg = ctx.createRadialGradient(px - 28, py - 24, 14, px, py, 96);
        pg.addColorStop(0, "rgba(125, 211, 252, 0.32)");
        pg.addColorStop(0.65, "rgba(30, 58, 138, 0.35)");
        pg.addColorStop(1, "rgba(6, 12, 30, 0.1)");
        ctx.fillStyle = pg;
        ctx.beginPath();
        ctx.arc(px, py, 92, 0, Math.PI * 2);
        ctx.fill();

        ctx.translate(px, py);
        ctx.rotate(-0.34);
        ctx.strokeStyle = "rgba(125, 211, 252, 0.24)";
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.ellipse(0, 0, 160, 32, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = "rgba(192, 132, 252, 0.18)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(0, 0, 178, 38, 0, 0, Math.PI * 2);
        ctx.stroke();
      } else if (th.kind === "crimson") {
        // 绯红双星 + 飘浮陨石剪影
        const bx = 110;
        const by = this.planetY * 0.7 + 90;
        const rg = ctx.createRadialGradient(bx, by, 8, bx, by, 84);
        rg.addColorStop(0, "rgba(251, 113, 133, 0.45)");
        rg.addColorStop(0.5, "rgba(159, 18, 57, 0.22)");
        rg.addColorStop(1, "transparent");
        ctx.fillStyle = rg;
        ctx.beginPath();
        ctx.arc(bx, by, 84, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "rgba(32, 14, 28, 0.65)";
        ctx.strokeStyle = "rgba(244, 114, 182, 0.16)";
        ctx.lineWidth = 1;
        for (const a of this.asteroids) {
          ctx.save();
          ctx.translate(a.x, a.y);
          ctx.rotate(a.rot);
          ctx.beginPath();
          a.verts.forEach((v, idx) => ctx[idx === 0 ? "moveTo" : "lineTo"](v.x, v.y));
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
      } else {
        // 黑洞引力奇点与旋转吸积盘
        const cx = GAME_W / 2;
        const cy = 270;
        ctx.translate(cx, cy);
        const halo = ctx.createRadialGradient(0, 0, 34, 0, 0, 190);
        halo.addColorStop(0, "rgba(250, 204, 21, 0.28)");
        halo.addColorStop(0.35, "rgba(168, 85, 247, 0.24)");
        halo.addColorStop(1, "transparent");
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(0, 0, 190, 0, Math.PI * 2);
        ctx.fill();

        ctx.rotate(this.elapsed * 0.25);
        for (let r = 0; r < 3; r++) {
          ctx.strokeStyle = r === 0 ? "rgba(253, 224, 71, 0.25)" : "rgba(192, 132, 252, 0.2)";
          ctx.lineWidth = 2.2 - r * 0.5;
          ctx.beginPath();
          ctx.ellipse(0, 0, 115 + r * 32, 42 + r * 14, r * 0.5, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.fillStyle = "#030208";
        ctx.beginPath();
        ctx.arc(0, 0, 42, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "rgba(253, 224, 71, 0.55)";
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
      ctx.restore();

      // Layer 4: 流动轨道扫描坐标网格
      ctx.save();
      ctx.strokeStyle = th.grid;
      ctx.lineWidth = 1;
      for (let x = 25; x < GAME_W; x += 50) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, GAME_H);
        ctx.stroke();
      }
      for (let y = this.gridOffset; y < GAME_H; y += 44) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(GAME_W, y);
        ctx.stroke();
      }
      ctx.restore();

      // Layer 5: 高速视差星尘与流星
      for (const s of this.stars) {
        ctx.globalAlpha = s.alpha;
        ctx.fillStyle = s.tint;
        ctx.fillRect(s.x, s.y, s.size, s.size * 2.4);
      }
      ctx.globalAlpha = 1;

      for (const m of this.meteors) {
        ctx.save();
        ctx.strokeStyle = `rgba(224, 242, 254, ${Math.max(0, m.alpha)})`;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(m.x, m.y);
        ctx.lineTo(m.x - m.vx * 0.08, m.y - m.vy * 0.08);
        ctx.stroke();
        ctx.restore();
      }
    }

    draw() {
      const ctx = this.ctx;
      ctx.save();

      if (this.shakeMag > 0.2) {
        ctx.translate((Math.random() - 0.5) * this.shakeMag * 2, (Math.random() - 0.5) * this.shakeMag * 2);
      }

      this.drawBackground(ctx);

      // 掉落物
      for (const pk of this.pickups) {
        ctx.save();
        ctx.translate(pk.x, pk.y);
        if (pk.type === "power") {
          ctx.fillStyle = "#fde047";
          ctx.shadowColor = "#fde047";
          ctx.shadowBlur = 12;
          ctx.beginPath();
          ctx.moveTo(0, -8);
          ctx.lineTo(8, 0);
          ctx.lineTo(0, 8);
          ctx.lineTo(-8, 0);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = "#090d1f";
          ctx.font = "bold 9px monospace";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText("P", 0, 0.5);
        } else if (pk.type === "heal") {
          ctx.fillStyle = "#34d399";
          ctx.shadowColor = "#34d399";
          ctx.shadowBlur = 12;
          ctx.beginPath();
          ctx.arc(0, 0, 7.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#052e16";
          ctx.font = "bold 11px monospace";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText("+", 0, 0.5);
        } else {
          ctx.fillStyle = "#7dd3fc";
          ctx.beginPath();
          ctx.moveTo(0, -4.5);
          ctx.lineTo(4, 0);
          ctx.lineTo(0, 4.5);
          ctx.lineTo(-4, 0);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }

      // 蓄力激光与灼烧光束
      for (const ls of this.lasers) {
        ctx.save();
        ctx.translate(ls.x, ls.y);
        ctx.rotate(ls.angle);
        if (!ls.fired) {
          ctx.strokeStyle = ls.color;
          ctx.globalAlpha = 0.45 + Math.sin(this.elapsed * 32) * 0.25;
          ctx.setLineDash([8, 6]);
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(860, 0);
          ctx.stroke();
        } else {
          ctx.globalCompositeOperation = "lighter";
          ctx.fillStyle = ls.color;
          ctx.shadowColor = ls.color;
          ctx.shadowBlur = 18;
          ctx.fillRect(0, -ls.width / 2, 860, ls.width);
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, -ls.width * 0.24, 860, ls.width * 0.48);
        }
        ctx.restore();
      }

      // 玩家子弹
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      for (const b of this.pBullets) {
        ctx.fillStyle = b.color;
        ctx.shadowColor = b.color;
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.ellipse(b.x, b.y, b.r * 0.65, b.r * 2.6, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // 敌机与血条
      for (const e of this.enemies) this.drawEnemy(ctx, e);
      if (this.boss) this.drawBoss(ctx, this.boss);
      if (this.player.hp > 0) this.drawPlayer(ctx, this.player);

      // 双层高对比敌弹
      ctx.save();
      for (const eb of this.eBullets) {
        ctx.fillStyle = eb.color;
        ctx.shadowColor = eb.color;
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(eb.x, eb.y, eb.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(eb.x, eb.y, eb.r * 0.46, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // 冲击波与粒子
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      for (const sw of this.shockwaves) {
        ctx.strokeStyle = sw.color;
        ctx.globalAlpha = sw.alpha;
        ctx.lineWidth = sw.width;
        ctx.beginPath();
        ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
        ctx.stroke();
      }
      for (const pt of this.particles) {
        ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // 飘字
      ctx.save();
      ctx.font = "bold 12px ui-monospace, monospace";
      ctx.textAlign = "center";
      for (const ft of this.floatTexts) {
        ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y);
      }
      ctx.restore();

      // 连击与距离 Boss 倒计时
      if (this.state === "playing") {
        ctx.save();
        ctx.font = "bold 11.5px ui-monospace, monospace";
        if (!this.boss && this.bossCountdown > 0) {
          ctx.fillStyle = "rgba(148, 163, 184, 0.85)";
          ctx.textAlign = "left";
          ctx.fillText(`BOSS IN ${Math.ceil(this.bossCountdown)}s`, 14, 22);
        }
        if (this.combo >= 3) {
          ctx.fillStyle = "rgba(186, 230, 253, 0.92)";
          ctx.textAlign = "right";
          ctx.fillText(`${this.combo} COMBO`, GAME_W - 14, 22);
        }
        ctx.restore();
      }

      // Boss 警报条
      if (this.warningTimer > 0) {
        const blink = Math.sin(this.warningTimer * 20) > 0;
        ctx.save();
        ctx.fillStyle = blink ? "rgba(244, 63, 94, 0.24)" : "rgba(244, 63, 94, 0.08)";
        ctx.fillRect(0, GAME_H / 2 - 38, GAME_W, 76);
        ctx.fillStyle = "#fda4af";
        ctx.font = "bold 19px ui-monospace, monospace";
        ctx.textAlign = "center";
        ctx.fillText(`⚠ WARNING · ${this.currentStage.bossName} ⚠`, GAME_W / 2, GAME_H / 2 + 6);
        ctx.restore();
      }

      if (this.screenFlash > 0) {
        ctx.fillStyle = this.flashColor;
        ctx.globalAlpha = this.screenFlash * 0.34;
        ctx.fillRect(0, 0, GAME_W, GAME_H);
      }

      ctx.restore();
    }

    /**
     * 升级版多层次赛博星际战机（双前掠主翼、装甲脊线、能量座舱、双发推进器、浮游轨道僚机 + 贴身血条）
     */
    drawPlayer(ctx, p) {
      ctx.save();
      ctx.translate(p.x, p.y);

      if (p.invuln > 0 && Math.floor(p.invuln * 18) % 2 === 0) {
        ctx.globalAlpha = 0.45;
      }

      const tilt = p.bank * 4;

      // 1. 双发等离子矢量喷口尾焰
      const flameH = 16 + Math.random() * 12;
      [-7, 7].forEach((tx) => {
        const fg = ctx.createLinearGradient(tx, 13, tx, 13 + flameH);
        fg.addColorStop(0, "#ffffff");
        fg.addColorStop(0.35, "#38bdf8");
        fg.addColorStop(0.75, "#818cf8");
        fg.addColorStop(1, "transparent");
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.moveTo(tx - 3.6, 13);
        ctx.lineTo(tx, 13 + flameH);
        ctx.lineTo(tx + 3.6, 13);
        ctx.closePath();
        ctx.fill();
      });

      // 2. 外层前掠光翼与辅助安定片
      ctx.shadowColor = "#38bdf8";
      ctx.shadowBlur = 14;
      ctx.fillStyle = "#0b132b";
      ctx.strokeStyle = "#38bdf8";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, -10);
      ctx.lineTo(25 - tilt, 9);
      ctx.lineTo(21 - tilt, 17);
      ctx.lineTo(10, 11);
      ctx.lineTo(-10, 11);
      ctx.lineTo(-21 - tilt, 17);
      ctx.lineTo(-25 - tilt, 9);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // 3. 主装甲机身（锋利棱角双层轮廓）
      ctx.fillStyle = "#16203d";
      ctx.strokeStyle = "#bae6fd";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(0, -26);
      ctx.lineTo(8, -8);
      ctx.lineTo(13 - tilt * 0.5, 13);
      ctx.lineTo(5, 15);
      ctx.lineTo(0, 11);
      ctx.lineTo(-5, 15);
      ctx.lineTo(-13 - tilt * 0.5, 13);
      ctx.lineTo(-8, -8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // 4. 翼尖能量导流纹路
      ctx.strokeStyle = "#c084fc";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-18 - tilt * 0.6, 8);
      ctx.lineTo(-11, 2);
      ctx.moveTo(18 - tilt * 0.6, 8);
      ctx.lineTo(11, 2);
      ctx.stroke();

      // 5. 高光能量座舱罩
      const cg = ctx.createLinearGradient(0, -15, 0, 2);
      cg.addColorStop(0, "#e0f2fe");
      cg.addColorStop(1, "#38bdf8");
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.moveTo(0, -15);
      ctx.lineTo(4.2, -3);
      ctx.lineTo(0, 3);
      ctx.lineTo(-4.2, -3);
      ctx.closePath();
      ctx.fill();

      // 6. Lv.3+ 展开双侧浮游轨道僚机（带能量连线 + 旋转光环）
      if (p.power >= 3) {
        const hoverY = 4 + Math.sin(p.orbitAngle) * 3.5;
        [-31, 31].forEach((ox) => {
          ctx.strokeStyle = "rgba(192, 132, 252, 0.35)";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(ox * 0.45, 4);
          ctx.lineTo(ox, hoverY);
          ctx.stroke();

          ctx.fillStyle = "#e879f9";
          ctx.shadowColor = "#c084fc";
          ctx.shadowBlur = 10;
          ctx.beginPath();
          ctx.moveTo(ox, hoverY - 7);
          ctx.lineTo(ox + 4.5, hoverY + 4);
          ctx.lineTo(ox - 4.5, hoverY + 4);
          ctx.closePath();
          ctx.fill();
        });
      }

      // 7. 精准中心判定核（按 Shift 时展开精密刻度圈）
      const isFocus = this.keys.has("ShiftLeft") || this.keys.has("ShiftRight");
      if (isFocus) {
        ctx.strokeStyle = "rgba(253, 224, 71, 0.78)";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(0, 0, 12, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.shadowColor = "#ffffff";
      ctx.shadowBlur = 10;
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(0, 0, 3.4, 0, Math.PI * 2);
      ctx.fill();

      // 8. 满能量回声护环
      if (p.nova >= 100) {
        ctx.strokeStyle = "rgba(56, 189, 248, 0.55)";
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.arc(0, 0, 29 + Math.sin(this.elapsed * 8) * 2.5, 0, Math.PI * 2);
        ctx.stroke();
      }

      // 9. 战机下方贴身微型血条（眼不离弹幕也能盯紧血量）
      ctx.shadowBlur = 0;
      const hpRatio = Math.max(0, p.hp / p.maxHp);
      ctx.fillStyle = "rgba(15, 23, 42, 0.75)";
      ctx.fillRect(-18, 25, 36, 3.5);
      ctx.fillStyle = hpRatio <= 0.35 ? "#fb7185" : "#34d399";
      ctx.fillRect(-18, 25, 36 * hpRatio, 3.5);

      ctx.restore();
    }

    drawEnemy(ctx, e) {
      ctx.save();
      ctx.translate(e.x, e.y);
      const isFlash = e.flash > 0;
      ctx.shadowColor = isFlash ? "#ffffff" : e.color;
      ctx.shadowBlur = isFlash ? 18 : 10;
      ctx.fillStyle = isFlash ? "#ffffff" : "#14182e";
      ctx.strokeStyle = isFlash ? "#ffffff" : e.color;
      ctx.lineWidth = 1.8;

      if (e.kind === "scout") {
        ctx.beginPath();
        ctx.moveTo(0, 15);
        ctx.lineTo(14, -10);
        ctx.lineTo(0, -4);
        ctx.lineTo(-14, -10);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (e.kind === "prism") {
        ctx.save();
        ctx.rotate(e.angle);
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          const r = i % 2 === 0 ? 20 : 11;
          ctx[i === 0 ? "moveTo" : "lineTo"](Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      } else if (e.kind === "sniper") {
        ctx.beginPath();
        ctx.moveTo(0, 22);
        ctx.lineTo(14, 0);
        ctx.lineTo(18, -16);
        ctx.lineTo(6, -12);
        ctx.lineTo(0, -20);
        ctx.lineTo(-6, -12);
        ctx.lineTo(-18, -16);
        ctx.lineTo(-14, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.moveTo(0, 24);
        ctx.lineTo(26, 2);
        ctx.lineTo(19, -20);
        ctx.lineTo(-19, -20);
        ctx.lineTo(-26, 2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      // 所有敌机受击后或中重型敌机显示血条（含白色缓冲残血条）
      if (e.kind !== "scout" || e.hp < e.maxHp) {
        const bw = e.kind === "cruiser" ? 44 : e.kind === "scout" ? 26 : 36;
        const by = -e.r - 10;
        const rNow = Math.max(0, e.hp / e.maxHp);
        const rTrail = Math.max(rNow, e.trailHp / e.maxHp);
        ctx.shadowBlur = 0;
        ctx.fillStyle = "rgba(15, 23, 42, 0.78)";
        ctx.fillRect(-bw / 2, by, bw, 3.8);
        ctx.fillStyle = "rgba(255, 255, 255, 0.7)";
        ctx.fillRect(-bw / 2, by, bw * rTrail, 3.8);
        ctx.fillStyle = e.color;
        ctx.fillRect(-bw / 2, by, bw * rNow, 3.8);
      }
      ctx.restore();
    }

    drawBoss(ctx, b) {
      ctx.save();
      ctx.translate(b.x, b.y);
      const isFlash = b.flash > 0;
      const accent = b.phase === 3 ? "#fde047" : b.phase === 2 ? "#f43f5e" : this.currentStage.accent;

      // 外围旋转能量法阵
      ctx.save();
      ctx.rotate(b.spin);
      ctx.strokeStyle = accent;
      ctx.globalAlpha = 0.42;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        ctx[i === 0 ? "moveTo" : "lineTo"](Math.cos(a) * 56, Math.sin(a) * 56);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.restore();

      // Boss 战舰主体
      ctx.shadowColor = isFlash ? "#ffffff" : accent;
      ctx.shadowBlur = 22;
      ctx.fillStyle = isFlash ? "#ffffff" : "#15112c";
      ctx.strokeStyle = isFlash ? "#ffffff" : accent;
      ctx.lineWidth = 2.4;

      ctx.beginPath();
      ctx.moveTo(0, 42);
      ctx.lineTo(48, 8);
      ctx.lineTo(38, -28);
      ctx.lineTo(15, -18);
      ctx.lineTo(0, -36);
      ctx.lineTo(-15, -18);
      ctx.lineTo(-38, -28);
      ctx.lineTo(-48, 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // 能量核心
      ctx.fillStyle = b.phase >= 2 ? "#fda4af" : "#7dd3fc";
      ctx.beginPath();
      ctx.arc(0, 5, 11 + Math.sin(this.elapsed * 11) * 1.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // 顶部 Boss 多阶段详细血条 + 百分比
      const ratio = Math.max(0, b.hp / b.maxHp);
      const trailRatio = Math.max(ratio, b.trailHp / b.maxHp);
      const barX = 18;
      const barY = 26;
      const barW = GAME_W - 36;
      const barH = 10;

      ctx.save();
      ctx.font = "bold 10.5px ui-monospace, monospace";
      ctx.fillStyle = "#f8fafc";
      ctx.textAlign = "left";
      ctx.fillText(`${this.currentStage.bossName} · PHASE ${b.phase}/${b.maxPhases}`, barX, 19);
      ctx.textAlign = "right";
      ctx.fillStyle = "#fda4af";
      ctx.fillText(`${Math.ceil(ratio * 100)}%`, barX + barW, 19);

      ctx.fillStyle = "rgba(15, 23, 42, 0.84)";
      ctx.fillRect(barX, barY, barW, barH);
      ctx.fillStyle = "rgba(255, 255, 255, 0.6)";
      ctx.fillRect(barX, barY, barW * trailRatio, barH);

      const hpGrad = ctx.createLinearGradient(barX, 0, barX + barW, 0);
      hpGrad.addColorStop(0, "#f43f5e");
      hpGrad.addColorStop(0.5, "#c084fc");
      hpGrad.addColorStop(1, "#38bdf8");
      ctx.fillStyle = hpGrad;
      ctx.fillRect(barX, barY, barW * ratio, barH);

      // 阶段刻度分隔线
      ctx.strokeStyle = "rgba(255, 255, 255, 0.45)";
      ctx.lineWidth = 1;
      for (let p = 1; p < b.maxPhases; p++) {
        const sx = barX + (barW * p) / b.maxPhases;
        ctx.beginPath();
        ctx.moveTo(sx, barY);
        ctx.lineTo(sx, barY + barH);
        ctx.stroke();
      }
      ctx.strokeStyle = "rgba(255, 255, 255, 0.25)";
      ctx.strokeRect(barX, barY, barW, barH);
      ctx.restore();
    }

    loop(ts) {
      if (this.state !== "playing") return;
      const dt = Math.min(0.033, (ts - this.lastTs) / 1000);
      this.lastTs = ts;
      this.update(dt);
      this.draw();
      if (this.state === "playing") {
        this.rafId = requestAnimationFrame((next) => this.loop(next));
      }
    }
  }

  /* =========================================================
     3. 绑定游戏弹窗、菜单与按钮事件
     ========================================================= */
  const modal = document.getElementById("game-modal");
  const canvas = document.getElementById("game-canvas");
  if (!modal || !canvas) return;

  const ui = {
    hpText: document.getElementById("game-hp-text"),
    hpBar: document.getElementById("game-hp-bar"),
    hpTrail: document.getElementById("game-hp-trail"),
    score: document.getElementById("game-score"),
    power: document.getElementById("game-power"),
    graze: document.getElementById("game-graze"),
    novaBar: document.getElementById("game-nova-bar"),
    novaPct: document.getElementById("game-nova-pct"),
    novaBtn: document.getElementById("game-nova-btn"),
    stageLabel: document.getElementById("game-stage-label"),
    menuScreen: document.getElementById("game-menu-screen"),
    stageList: document.getElementById("stage-list"),
    menuBtn: document.getElementById("game-menu-btn"),
    pauseBtn: document.getElementById("game-pause-btn"),
    muteBtn: document.getElementById("game-mute-btn"),
    overlay: document.getElementById("game-overlay"),
    overlayKicker: document.getElementById("game-overlay-kicker"),
    overlayTitle: document.getElementById("game-overlay-title"),
    overlayDesc: document.getElementById("game-overlay-desc"),
    primaryBtn: document.getElementById("game-primary-btn"),
    nextBtn: document.getElementById("game-next-btn"),
    backMenuBtn: document.getElementById("game-back-menu-btn"),
  };

  const game = new VoidEchoGame(canvas, ui);

  function openGameModal() {
    modal.classList.add("open");
    modal.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
    if (game.state === "menu") game.renderStageMenu();
  }

  function closeGameModal() {
    game.stopWhenModalClosed();
    modal.classList.remove("open");
    modal.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
  }

  ["open-game-nav", "open-game-quick"].forEach((id) => {
    const btn = document.getElementById(id);
    if (btn) btn.addEventListener("click", openGameModal);
  });

  document.getElementById("game-close-btn").addEventListener("click", closeGameModal);
  modal.addEventListener("click", (e) => {
    if (e.target === modal) closeGameModal();
  });

  ui.menuBtn.addEventListener("click", () => game.showMenu());
  ui.backMenuBtn.addEventListener("click", () => game.showMenu());
  ui.pauseBtn.addEventListener("click", () => game.togglePause());
  ui.novaBtn.addEventListener("click", () => game.triggerNova());
  ui.muteBtn.addEventListener("click", () => {
    const muted = game.toggleMute();
    ui.muteBtn.textContent = muted ? "静音中" : "音效开";
  });

  ui.primaryBtn.addEventListener("click", () => {
    if (game.state === "paused") {
      game.togglePause();
    } else {
      game.startStage(game.currentStage.id);
    }
  });

  ui.nextBtn.addEventListener("click", () => {
    const nextId = Math.min(STAGES.length, game.currentStage.id + 1);
    game.startStage(nextId);
  });
})();
