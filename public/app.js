/**
 * NTB Dev VirtualOffice - 3D Isometric Roblox Multi-Agent Office
 * Three.js Procedural Avatar Engine & State Machine
 */

(function () {
  'use strict';

  // --- AUDIO SYNTHESIZER (Web Audio API) ---
  class SoundFX {
    constructor() {
      this.ctx = null;
      this.enabled = true;
    }
    init() {
      if (!this.ctx) {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AudioContext();
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume();
      }
    }
    playPop() {
      if (!this.enabled) return;
      this.init();
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(600, this.ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(1200, this.ctx.currentTime + 0.08);
      gain.gain.setValueAtTime(0.2, this.ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0.01, this.ctx.currentTime + 0.08);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start();
      osc.stop(this.ctx.currentTime + 0.08);
    }
    playEyesReaction() {
      if (!this.enabled) return;
      this.init();
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(450, this.ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(880, this.ctx.currentTime + 0.12);
      gain.gain.setValueAtTime(0.25, this.ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0.01, this.ctx.currentTime + 0.12);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start();
      osc.stop(this.ctx.currentTime + 0.12);
    }
    playSuccessChime() {
      if (!this.enabled) return;
      this.init();
      const notes = [523.25, 659.25, 783.99, 1046.50]; // C E G C
      notes.forEach((freq, idx) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        const time = this.ctx.currentTime + (idx * 0.09);
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, time);
        gain.gain.setValueAtTime(0.18, time);
        gain.gain.exponentialRampToValueAtTime(0.001, time + 0.35);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(time);
        osc.stop(time + 0.35);
      });
    }
    playKeyboardClick() {
      if (!this.enabled) return;
      this.init();
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(800 + Math.random() * 400, this.ctx.currentTime);
      gain.gain.setValueAtTime(0.04, this.ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0.001, this.ctx.currentTime + 0.03);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start();
      osc.stop(this.ctx.currentTime + 0.03);
    }
  }

  const sfx = new SoundFX();

  // --- 3D SCENE CONFIGURATION ---
  const container = document.getElementById('canvas-container');
  const overlaysContainer = document.getElementById('character-overlays');

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xfbf9f5); // Warm white
  scene.fog = new THREE.FogExp2(0xfbf9f5, 0.008);

  // --- DEVICE DETECTION & DYNAMIC BEST VIEW ---
  function getDeviceMode() {
    const ua = navigator.userAgent || '';
    const isAndroid = /Android/i.test(ua);
    const isIOS = /iPhone|iPad|iPod/i.test(ua);
    const isMobileOS = isAndroid || isIOS || /webOS|BlackBerry|IEMobile|Opera Mini/i.test(ua);
    const isTouch = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
    const w = window.innerWidth;
    const h = window.innerHeight;
    const isPortrait = h > w;
    const isMobile = isMobileOS || (isTouch && w <= 1024) || (w <= 840);
    return { isMobile, isAndroid, isIOS, isPortrait, w, h, isMobileOS };
  }

  function getBestView() {
    const dev = getDeviceMode();
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    const aspect = w / h;

    if (dev.isMobile || aspect < 1.0) {
      // Mobile / Android Best View:
      // In portrait, aspect ratio is narrow (e.g. 0.45 - 0.7).
      // Scale camera position back so full isometric office (workstations & lounge) fits horizontally
      const scale = Math.max(1.18, 0.96 / Math.min(aspect, 1.0));
      return {
        pos: new THREE.Vector3(24 * scale, 26 * scale, 24 * scale),
        look: new THREE.Vector3(0, 1.2, 0)
      };
    } else {
      // Desktop PC Best View:
      // Landscape widescreen. Perfect balanced isometric view.
      return {
        pos: new THREE.Vector3(28, 25, 28),
        look: new THREE.Vector3(0, 1.4, 0)
      };
    }
  }

  function getCameraPreset(key) {
    if (key === 'bestview' || key === 'overview') {
      return getBestView();
    }
    const dev = getDeviceMode();
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    const aspect = w / h;
    const isNarrow = dev.isMobile && aspect < 0.9;
    const zoomScale = isNarrow ? 1.25 : 1.0;

    const base = {
      draven: { pos: new THREE.Vector3(-13 * zoomScale, 7.5 * zoomScale, 1.5 * zoomScale), look: new THREE.Vector3(-10.5, 2, -6.5) },
      ahri: { pos: new THREE.Vector3(14.5 * zoomScale, 7.5 * zoomScale, -1.4 * zoomScale), look: new THREE.Vector3(14.5, 2, -7.5) },
      darius: { pos: new THREE.Vector3(-5 * zoomScale, 7.5 * zoomScale, 1.5 * zoomScale), look: new THREE.Vector3(-5.0, 2, -6.5) },
      meeting: { pos: new THREE.Vector3(4.75 * zoomScale, 8.5 * zoomScale, 3.2 * zoomScale), look: new THREE.Vector3(4.75, 1.5, -7.0) },
      manager: { pos: new THREE.Vector3(7.0 * zoomScale, 6.5 * zoomScale, 10.8 * zoomScale), look: new THREE.Vector3(7.0, 1.5, 5.6) },
      guest: { pos: new THREE.Vector3(-2.25 * zoomScale, 6.5 * zoomScale, 19.5 * zoomScale), look: new THREE.Vector3(-2.25, 2.8, 12.0) },
      pantry: { pos: new THREE.Vector3(-14.0 * zoomScale, 8.5 * zoomScale, 15.0 * zoomScale), look: new THREE.Vector3(-14.0, 1.8, 6.5) },
      bunk: { pos: new THREE.Vector3(14.5 * zoomScale, 9 * zoomScale, 17 * zoomScale), look: new THREE.Vector3(14.5, 1.8, 7.5) }
    };
    return base[key] || getBestView();
  }

  const aspect = container.clientWidth / container.clientHeight;
  const camera = new THREE.PerspectiveCamera(38, aspect, 0.1, 1000);

  // Auto Best View initialization based on detected device
  const initDev = getDeviceMode();
  document.body.classList.toggle('is-mobile', initDev.isMobile);
  document.body.classList.toggle('is-android', initDev.isAndroid);

  const initBest = getBestView();
  camera.position.copy(initBest.pos);

  // If Mobile / Android:
  // CHAT COLLAPSED BY DEFAULT so the 3D office is not obscured!
  if (initDev.isMobile) {
    document.body.classList.add('chat-collapsed');
  }

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);

  const controls = new THREE.OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.05;
  controls.target.set(0, 1.5, 0);
  controls.maxPolarAngle = Math.PI / 2.15; // don't go below floor
  controls.minDistance = 10;
  controls.maxDistance = 75;

  // Camera animation target
  let camTween = null;
  const BEST_VIEW_BTN_SELECTOR = '.cam-btn[data-cam="bestview"], .cam-btn[data-cam="overview"]';

  function isBestViewActive() {
    const bestBtn = document.querySelector(BEST_VIEW_BTN_SELECTOR);
    const activeBtn = document.querySelector('.cam-btn.active');
    if (!bestBtn) return true; // No preset UI -> default wide view, keep it stable
    return activeBtn === bestBtn;
  }

  function tweenCamera(targetPos, targetLookAt, duration = 1200) {
    // Kamera terkunci di Best View / Overview: abaikan auto-focus agar view tetap
    // dan gerakan 3D bot terlihat berjalan, bukan kamera pindah ke bot.
    if (isBestViewActive()) {
      camTween = null;
      return;
    }
    const startPos = camera.position.clone();
    const startLook = controls.target.clone();
    const startTime = performance.now();

    camTween = {
      update: (now) => {
        const elapsed = now - startTime;
        const progress = Math.min(elapsed / duration, 1);
        const ease = 0.5 - Math.cos(progress * Math.PI) / 2; // smooth in-out

        camera.position.lerpVectors(startPos, targetPos, ease);
        controls.target.lerpVectors(startLook, targetLookAt, ease);

        if (progress >= 1) {
          camTween = null;
        }
      }
    };
  }

  // --- LIGHTING ---
  const ambientLight = new THREE.AmbientLight(0xdce7ff, 0.7);
  scene.add(ambientLight);

  const sunLight = new THREE.DirectionalLight(0xfff7e6, 0.85);
  sunLight.position.set(24, 38, 20);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.width = 2048;
  sunLight.shadow.mapSize.height = 2048;
  sunLight.shadow.camera.near = 5;
  sunLight.shadow.camera.far = 80;
  sunLight.shadow.camera.left = -25;
  sunLight.shadow.camera.right = 25;
  sunLight.shadow.camera.top = 25;
  sunLight.shadow.camera.bottom = -25;
  sunLight.shadow.bias = -0.0005;
  scene.add(sunLight);

  const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.4);
  rimLight.position.set(-20, 15, -20);
  scene.add(rimLight);

  // --- ROOM LIGHTING SYSTEM (NOC, CS, PANTRY, REST/BUNK) ---
  const roomLights = {};

  function createCeilingLamp(roomId, x, y, z, lightColor = 0xffffff, maxIntensity = 1.6, distance = 16) {
    const fixtureGroup = new THREE.Group();
    fixtureGroup.position.set(x, y, z);

    // Lamp frame fixture
    const fixtureGeo = new THREE.BoxGeometry(2.4, 0.08, 0.6);
    const fixtureMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6, metalness: 0.5 });
    const fixtureMesh = new THREE.Mesh(fixtureGeo, fixtureMat);
    fixtureGroup.add(fixtureMesh);

    // Diffuser tube / glow surface
    const diffuserGeo = new THREE.BoxGeometry(2.2, 0.04, 0.44);
    const diffuserMat = new THREE.MeshBasicMaterial({ color: 0x334155 });
    const diffuserMesh = new THREE.Mesh(diffuserGeo, diffuserMat);
    diffuserMesh.position.y = -0.04;
    fixtureGroup.add(diffuserMesh);

    // Real PointLight emitting down into the room
    const pLight = new THREE.PointLight(lightColor, 0, distance, 1.2);
    pLight.position.set(0, -0.2, 0);
    pLight.castShadow = true;
    pLight.shadow.bias = -0.002;
    fixtureGroup.add(pLight);

    scene.add(fixtureGroup);

    if (!roomLights[roomId]) {
      roomLights[roomId] = [];
    }
    roomLights[roomId].push({
      group: fixtureGroup,
      diffuser: diffuserMesh,
      diffuserMat: diffuserMat,
      light: pLight,
      color: lightColor,
      maxIntensity: maxIntensity
    });
  }

  // Install ceiling fluorescent lamps in each room:
  // Ruang NOC: 2 Lamps (Cold White / Cyan tint)
  createCeilingLamp('noc', -11.0, 4.4, -9.0, 0xdbeafe, 1.6, 20);
  createCeilingLamp('noc', -5.5, 4.4, -6.5, 0xdbeafe, 1.6, 20);

  // Ruang CS: 2 Lamps (Warm Daylight White)
  createCeilingLamp('cs', 7.5, 4.4, -9.0, 0xfef9c3, 1.6, 20);
  createCeilingLamp('cs', 13.5, 4.4, -6.5, 0xfef9c3, 1.6, 20);

  // Ruang Pantry & Coffee Lounge: 2 Lamps (Warm Cozy White)
  createCeilingLamp('pantry', -10.0, 4.4, 8.0, 0xffedd5, 1.5, 20);
  createCeilingLamp('pantry', -5.0, 4.4, 4.0, 0xffedd5, 1.5, 20);

  // Ruang Istirahat / Sleep Bunk: 2 Lamps (Soft Amber Light)
  createCeilingLamp('rest', 6.0, 4.4, 7.5, 0xfde68a, 1.3, 18);
  createCeilingLamp('rest', 12.0, 4.4, 7.5, 0xfde68a, 1.3, 18);

  // Ruang Manager (Bos Galak): 1 Lamp (Cool Violet)
  createCeilingLamp('manager', 0.0, 4.4, 0.5, 0xc4b5fd, 1.6, 18);

  // ========================================================
  // REKAYASA JAM KERJA WITA (UTC+8) - 5 SEGMEN & STATE ENGINE
  // ========================================================
  let scheduleMode = 'auto'; // 'auto' or '0730_08', '08_12', '12_13', '13_17', '17_21', '21_0730'
  let currentSchedulePhase = null;

  const SCHEDULE_PHASES = {
    MORNING_WAKE: {
      title: 'Pagi: Bangun Tidur, Ngobrol Santai di Pantry',
      badge: '🌅 07.30-08.00 WITA',
      desc: 'Staff baru bangun tidur, berkumpul di pantry ngobrol santai sambil minum kopi. Saat diberi perintah langsung menuju meja bekerja.',
      statusText: '☕ Bangun & Ngopi',
      actionText: 'Bangun tidur, ngobrol santai sambil minum kopi di pantry',
      bubble: '☕ Bangun tidur, ngobrol santai minum kopi'
    },
    MORNING_DESK: {
      id: 'MORNING_DESK',
      title: 'Pagi: Meja Kerja (Santai / Sibuk Ketik)',
      badge: '🌅 08.00-12.00 WITA',
      desc: 'Staff bekerja di meja masing-masing dengan duduk santai. Saat diberi perintah langsung sibuk mengetik dan bekerja.',
      statusText: '🪑 Meja Santai',
      actionText: 'Duduk santai di meja kerja masing-masing',
      bubble: 'Standby santai di meja kerja'
    },
    LUNCH_PANTRY: {
      id: 'LUNCH_PANTRY',
      title: 'Siang: Istirahat di Pantry',
      badge: '🍱 12.00-13.00 WITA',
      desc: 'Staff berada di pantry untuk bersantai. Saat diberi perintah langsung menuju ke meja bekerja dan terlihat bekerja.',
      statusText: '🍱 Istirahat Pantry',
      actionText: 'Makan siang & bersantai di pantry lounge',
      bubble: '☕ Istirahat di pantry santai'
    },
    AFTERNOON_DESK: {
      id: 'AFTERNOON_DESK',
      title: 'Sore: Ruang Kerja & Minum Kopi Santai',
      badge: '☕ 13.00-17.00 WITA',
      desc: 'Staff di ruangan bekerja seperti biasa sambil minum kopi dan agak bersantai. Saat diberi perintah langsung sibuk mengetik bekerja.',
      statusText: '☕ Kerja & Kopi',
      actionText: 'Di meja kerja sambil minum kopi santai',
      bubble: '☕ Kerja santai sambil minum kopi'
    },
    EVENING_PANTRY: {
      id: 'EVENING_PANTRY',
      title: 'Sore Malam: Pantry & Santai Berbicara Bersama',
      badge: '🗣️ 17.00-21.00 WITA',
      desc: 'Staff berada di pantry sambil bersantai berbicara sesama staff. Saat diberi perintah langsung menuju meja bekerja.',
      statusText: '🗣️ Ngobrol Pantry',
      actionText: 'Bersantai mengobrol sesama staff di pantry',
      bubble: '🗣️ Santai ngobrol sesama staff'
    },
    NIGHT_REST: {
      id: 'NIGHT_REST',
      title: 'Malam: Istirahat Tidur di Kasur',
      badge: '🌙 21.00-07.30 WITA',
      desc: 'Staff berada di tempat tidur dan istirahat. Saat ada pekerjaan dan dimention langsung bangun dari kasur dan bekerja.',
      statusText: '🌙 Istirahat Tidur',
      actionText: 'Tidur di kasur ruang istirahat (Rest Room)',
      bubble: '🌙 Zzz... Istirahat tidur di kasur'
    }
  };

  function getWitaInfo() {
    const now = new Date();
    // Calculate UTC + 8 hours
    const utcMs = now.getTime() + (now.getTimezoneOffset() * 60000);
    const witaDate = new Date(utcMs + (8 * 3600000));
    const h = witaDate.getHours();
    const m = witaDate.getMinutes();
    const s = witaDate.getSeconds();
    const decimalHour = h + m / 60;
    const timeStr = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;

    let phase = 'NIGHT_REST';
    if (scheduleMode !== 'auto') {
      if (scheduleMode === '0730_08') phase = 'MORNING_WAKE';
      else if (scheduleMode === '08_12') phase = 'MORNING_DESK';
      else if (scheduleMode === '12_13') phase = 'LUNCH_PANTRY';
      else if (scheduleMode === '13_17') phase = 'AFTERNOON_DESK';
      else if (scheduleMode === '17_21') phase = 'EVENING_PANTRY';
      else if (scheduleMode === '21_0730') phase = 'NIGHT_REST';
    } else {
      if (decimalHour >= 7.5 && decimalHour < 8) phase = 'MORNING_WAKE';
      else if (decimalHour >= 8 && decimalHour < 12) phase = 'MORNING_DESK';
      else if (decimalHour >= 12 && decimalHour < 13) phase = 'LUNCH_PANTRY';
      else if (decimalHour >= 13 && decimalHour < 17) phase = 'AFTERNOON_DESK';
      else if (decimalHour >= 17 && decimalHour < 21) phase = 'EVENING_PANTRY';
      else phase = 'NIGHT_REST';
    }

    return { hours: h, minutes: m, seconds: s, timeStr, phase };
  }

  // --- HUD STATUS UPDATE ---
  function updateBotHud(botId, state, actionText) {
    const statusEl = document.getElementById(`status-${botId}`);
    const actionEl = document.getElementById(`action-${botId}`);

    if (statusEl) {
      statusEl.className = 'bot-status-tag';
      if (state === 'WORKING') {
        statusEl.classList.add('status-working');
        statusEl.textContent = '⚡ Sibuk Tugas';
      } else if (state === 'FINISHED') {
        statusEl.classList.add('status-finished');
        statusEl.textContent = '✅ Tugas Selesai';
      } else {
        statusEl.classList.add('status-idle');
        const wita = getWitaInfo();
        if (SCHEDULE_PHASES[wita.phase]) {
          statusEl.textContent = SCHEDULE_PHASES[wita.phase].statusText;
        } else {
          statusEl.textContent = '☕ IDLE';
        }
      }
    }
    if (actionEl && actionText) {
      actionEl.textContent = actionText;
    }

    // Sync ke 3D nameplate (nama + posisi pekerjaan di atas kepala avatar)
    const bot = bots[botId];
    if (bot && actionText) {
      bot.actionText = actionText;
    }
  }

  const BOT_ROOM_MAP = {
    'draven': 'noc',
    'darius': 'noc',
    'ahri': 'cs'
  };

  function updateRoomLighting() {
    const wita = getWitaInfo();
    const h = wita.hours;
    const m = wita.minutes;
    const decimalHour = h + m / 60;

    // Cek apakah ada bot yang sedang bertugas menjalankan perintah
    const activeBots = Object.values(bots).filter(b => b.state === 'WORKING' || b.state === 'WALKING_TO_WORK');
    const activeRooms = new Set();
    activeBots.forEach(b => {
      const room = BOT_ROOM_MAP[b.id];
      if (room) activeRooms.add(room);
    });

    const isDaylight = scheduleMode === 'auto' ? (decimalHour >= 6 && decimalHour < 18) : (scheduleMode === '08_12' || scheduleMode === '12_13' || scheduleMode === '13_17');
    const isSleepTime = scheduleMode === 'auto' ? (decimalHour >= 20 || decimalHour < 6) : (scheduleMode === '20_08');

    if (isDaylight) {
      // 06:00 - 18:00 WITA: Terang benderang alami, warm white background cerah & bersih
      ambientLight.intensity = 1.05;
      ambientLight.color.setHex(0xfffbeb); // Warm ambient light
      sunLight.intensity = 1.35;
      sunLight.color.setHex(0xfffaf0); // Soft warm sunlight
      rimLight.intensity = 0.45;
      scene.background.setHex(0xfbf9f5); // Warm white
      if (scene.fog) scene.fog.color.setHex(0xfbf9f5);

      Object.keys(roomLights).forEach(roomId => {
        roomLights[roomId].forEach(item => {
          item.light.intensity = 0;
          item.diffuserMat.color.setHex(0x334155);
        });
      });
    } else if (isSleepTime) {
      // 20:00 - 06:00 WITA: Waktu tidur/istirahat, latar belakang warm white temaram nyaman
      ambientLight.intensity = 0.45;
      ambientLight.color.setHex(0xfef3c7);
      sunLight.intensity = 0.25;
      sunLight.color.setHex(0xfde68a);
      rimLight.intensity = 0.2;
      scene.background.setHex(0xf5f0e6); // Soft muted warm white
      if (scene.fog) scene.fog.color.setHex(0xf5f0e6);

      Object.keys(roomLights).forEach(roomId => {
        const shouldBeOn = activeRooms.has(roomId);
        roomLights[roomId].forEach(item => {
          item.light.intensity = shouldBeOn ? item.maxIntensity : 0;
          item.diffuserMat.color.setHex(shouldBeOn ? item.color : 0x1e293b);
        });
      });
    } else {
      // 18:00 - 20:00 WITA: Senja/malam sebelum jam tidur, warm cozy white & lampu ruangan menyala
      ambientLight.intensity = 0.75;
      ambientLight.color.setHex(0xfef3c7);
      sunLight.intensity = 0.55;
      sunLight.color.setHex(0xfbbf24);
      rimLight.intensity = 0.35;
      scene.background.setHex(0xf7f2e7); // Warm white dusk
      if (scene.fog) scene.fog.color.setHex(0xf7f2e7);

      Object.keys(roomLights).forEach(roomId => {
        roomLights[roomId].forEach(item => {
          item.light.intensity = item.maxIntensity;
          item.diffuserMat.color.setHex(item.color);
        });
      });
    }
  }

  window.scene = scene;
  window.__camera = camera;
  window.ambientLight = ambientLight;
  window.sunLight = sunLight;
  window.roomLights = roomLights;
  window.updateRoomLighting = updateRoomLighting;

  // --- PROCEDURAL TEXTURES ---
  function createFaceCanvas(colorEye = '#1e293b', isAhri = false) {
    const cvs = document.createElement('canvas');
    cvs.width = 128;
    cvs.height = 128;
    const ctx = cvs.getContext('2d');
    ctx.fillStyle = '#fce7db';
    ctx.fillRect(0, 0, 128, 128);

    if (isAhri) {
      // Cute blush
      ctx.fillStyle = '#f472b6';
      ctx.beginPath();
      ctx.arc(32, 78, 10, 0, Math.PI * 2);
      ctx.arc(96, 78, 10, 0, Math.PI * 2);
      ctx.fill();
    }

    // Eyes
    ctx.fillStyle = colorEye;
    ctx.beginPath();
    ctx.arc(38, 54, 8, 0, Math.PI * 2);
    ctx.arc(90, 54, 8, 0, Math.PI * 2);
    ctx.fill();

    // Eye catchlight
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(36, 51, 3, 0, Math.PI * 2);
    ctx.arc(88, 51, 3, 0, Math.PI * 2);
    ctx.fill();

    // Friendly smile
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(64, 76, 12, 0.2, Math.PI - 0.2);
    ctx.stroke();

    return new THREE.CanvasTexture(cvs);
  }

  function createScreenTexture(title, color = '#38bdf8') {
    const cvs = document.createElement('canvas');
    cvs.width = 256;
    cvs.height = 160;
    const ctx = cvs.getContext('2d');
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 256, 160);

    // Header bar
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, 256, 24);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 12px sans-serif';
    ctx.fillText(title, 10, 16);

    // Terminal lines
    ctx.fillStyle = '#64748b';
    ctx.font = '10px monospace';
    ctx.fillText('IP: 103.18.xxx.1 [BGP UP]', 10, 48);
    ctx.fillStyle = color;
    ctx.fillText('PORT 10G-ETH: TRAFFIC 2.4 Gbps', 10, 68);
    ctx.fillStyle = '#10b981';
    ctx.fillText('HEALTH: STABLE 0.00% LOSS', 10, 88);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText('LOG > stream active', 10, 108);

    // Mini graph line
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(10, 140);
    ctx.lineTo(60, 120);
    ctx.lineTo(120, 135);
    ctx.lineTo(180, 115);
    ctx.lineTo(240, 125);
    ctx.stroke();

    return new THREE.CanvasTexture(cvs);
  }

  // --- ENVIRONMENT ARCHITECTURE ---
  const roomGroup = new THREE.Group();
  scene.add(roomGroup);

  // 1. Flooring Base
  const floorGeo = new THREE.BoxGeometry(38, 0.6, 28);
  const floorMat = new THREE.MeshStandardMaterial({
    color: 0x334155, // Cleaner modern neutral base
    roughness: 0.6,
    metalness: 0.15
  });
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.position.y = -0.3;
  floor.receiveShadow = true;
  roomGroup.add(floor);

  // 1a. Zone Flooring
  // NOC Server Vinyl Floor (North-West)
  const nocFloorGeo = new THREE.PlaneGeometry(16.5, 12.5);
  const nocFloorMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b, // Clean tech slate
    roughness: 0.35,
    metalness: 0.25
  });
  const nocFloor = new THREE.Mesh(nocFloorGeo, nocFloorMat);
  nocFloor.rotation.x = -Math.PI / 2;
  nocFloor.position.set(-9.75, 0.01, -7.15);
  nocFloor.receiveShadow = true;
  roomGroup.add(nocFloor);

  // CS Executive Carpet Floor (North-East)
  const csFloorGeo = new THREE.PlaneGeometry(18.5, 12.5);
  const csFloorMat = new THREE.MeshStandardMaterial({
    color: 0x2563eb,
    roughness: 0.8,
    metalness: 0.05
  });
  const csFloor = new THREE.Mesh(csFloorGeo, csFloorMat);
  csFloor.rotation.x = -Math.PI / 2;
  csFloor.position.set(8.75, 0.01, -7.15);
  csFloor.receiveShadow = true;
  roomGroup.add(csFloor);

  // Pantry Warm Wood Parquet Floor (South-West)
  const pantryFloorGeo = new THREE.PlaneGeometry(17.5, 12.0);
  const pantryFloorMat = new THREE.MeshStandardMaterial({
    color: 0xd97706, // Warm inviting wood parquet
    roughness: 0.45,
    metalness: 0.1
  });
  const pantryFloor = new THREE.Mesh(pantryFloorGeo, pantryFloorMat);
  pantryFloor.rotation.x = -Math.PI / 2;
  pantryFloor.position.set(-9.25, 0.01, 7.5);
  pantryFloor.receiveShadow = true;
  roomGroup.add(pantryFloor);

  // Rest & Sleep Room Cozy Carpet Floor (South-East)
  const restFloorGeo = new THREE.PlaneGeometry(17.5, 12.0);
  const restFloorMat = new THREE.MeshStandardMaterial({
    color: 0x475569, // Soft warm cozy carpet
    roughness: 0.75,
    metalness: 0.05
  });
  const restFloor = new THREE.Mesh(restFloorGeo, restFloorMat);
  restFloor.rotation.x = -Math.PI / 2;
  restFloor.position.set(9.25, 0.01, 7.5);
  restFloor.receiveShadow = true;
  roomGroup.add(restFloor);

  // Central Hallway Corridor Floor
  const hallFloorGeo = new THREE.PlaneGeometry(36.0, 2.3);
  const hallFloorMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0, // Bright modern corridor
    roughness: 0.3,
    metalness: 0.2
  });
  const hallFloor = new THREE.Mesh(hallFloorGeo, hallFloorMat);
  hallFloor.rotation.x = -Math.PI / 2;
  hallFloor.position.set(0, 0.015, 0.35);
  hallFloor.receiveShadow = true;
  roomGroup.add(hallFloor);

  // Manager Office Floor (distinct inside manager room bounds)
  const mgrFloorGeo = new THREE.PlaneGeometry(7.0, 2.3);
  const mgrFloorMat = new THREE.MeshStandardMaterial({
    color: 0x3b0764, // Deep violet executive carpet
    roughness: 0.85,
    metalness: 0.05
  });
  const mgrFloor = new THREE.Mesh(mgrFloorGeo, mgrFloorMat);
  mgrFloor.rotation.x = -Math.PI / 2;
  mgrFloor.position.set(0, 0.018, 0.35);
  mgrFloor.receiveShadow = true;
  roomGroup.add(mgrFloor);

  // Corridor Guide Neon LED Strips
  function createCorridorStrips() {
    const stripMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const strip1 = new THREE.Mesh(new THREE.BoxGeometry(35.5, 0.02, 0.05), stripMat);
    strip1.position.set(0, 0.02, -0.75);
    roomGroup.add(strip1);

    const strip2 = new THREE.Mesh(new THREE.BoxGeometry(35.5, 0.02, 0.05), stripMat);
    strip2.position.set(0, 0.02, 1.45);
    roomGroup.add(strip2);
  }
  createCorridorStrips();

  // --- WALL & DOORWAY ARCHITECTURAL HELPERS ---
  const wallBaseMat = new THREE.MeshStandardMaterial({
    color: 0x475569, // Modern slate grey acoustic base (replaces deep black)
    roughness: 0.6,
    metalness: 0.1
  });
  const wallGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0xbae6fd, // Crisp sky tint glass
    transparent: true,
    opacity: 0.35,
    roughness: 0.1,
    metalness: 0.05,
    transmission: 0.75,
    ior: 1.45
  });
  const wallTrimMat = new THREE.MeshStandardMaterial({
    color: 0x64748b, // Clean metal trim
    roughness: 0.3,
    metalness: 0.4
  });
  const doorFrameMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.4,
    metalness: 0.5
  });
  const doorLeafMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    roughness: 0.3,
    metalness: 0.2
  });
  const doorHandleMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.1,
    metalness: 0.95
  });

  // Solid Wall Segment with Acoustic Lower Base and Translucent Architectural Glass
  function createWallSegment(x1, z1, x2, z2, height = 3.5) {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.sqrt(dx * dx + dz * dz);
    if (len < 0.05) return null;

    const angle = Math.atan2(dz, dx);
    const midX = (x1 + x2) / 2;
    const midZ = (z1 + z2) / 2;
    const baseH = 1.15;
    const glassH = height - baseH;

    const segGroup = new THREE.Group();
    segGroup.position.set(midX, 0, midZ);
    segGroup.rotation.y = -angle;

    // Solid Lower Base
    const baseMesh = new THREE.Mesh(new THREE.BoxGeometry(len, baseH, 0.18), wallBaseMat);
    baseMesh.position.y = baseH / 2;
    baseMesh.castShadow = true;
    baseMesh.receiveShadow = true;
    segGroup.add(baseMesh);

    // Architectural Upper Glass
    const glassMesh = new THREE.Mesh(new THREE.BoxGeometry(len, glassH, 0.08), wallGlassMat);
    glassMesh.position.y = baseH + glassH / 2;
    segGroup.add(glassMesh);

    // Top Header Trim
    const trimMesh = new THREE.Mesh(new THREE.BoxGeometry(len, 0.12, 0.22), wallTrimMat);
    trimMesh.position.y = height + 0.06;
    segGroup.add(trimMesh);

    roomGroup.add(segGroup);
    return segGroup;
  }

  // Create High-Res Glowing Canvas Signboard for Room Doors
  function createRoomDoorSign(text, colorHex) {
    const cvs = document.createElement('canvas');
    cvs.width = 512;
    cvs.height = 128;
    const ctx = cvs.getContext('2d');

    ctx.fillStyle = '#050814';
    ctx.fillRect(0, 0, 512, 128);

    const cStr = '#' + colorHex.toString(16).padStart(6, '0');

    // Glowing border
    ctx.lineWidth = 6;
    ctx.strokeStyle = cStr;
    ctx.strokeRect(6, 6, 500, 116);

    // Neon Text
    ctx.shadowColor = cStr;
    ctx.shadowBlur = 18;
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 36px "Segoe UI", Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 256, 64);

    const texture = new THREE.CanvasTexture(cvs);
    const signMat = new THREE.MeshBasicMaterial({ map: texture });
    const signMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.45), signMat);
    return signMesh;
  }

  // Complete Wall with an Architectural Door Opening, Jambs, Open Door Leaf, Handle, and Glowing Signboard
  function createWallWithDoor(x1, z1, x2, z2, doorCenterX, doorCenterZ, doorWidth = 2.4, height = 3.5, labelText = '', labelColor = 0x38bdf8, openAngle = 0.85, swingInvert = false) {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const fullLen = Math.sqrt(dx * dx + dz * dz);
    const angle = Math.atan2(dz, dx);

    const dirX = dx / fullLen;
    const dirZ = dz / fullLen;

    // Distances
    const dDoorCenter = Math.sqrt((doorCenterX - x1) * (doorCenterX - x1) + (doorCenterZ - z1) * (doorCenterZ - z1));
    const dDoorLeft = Math.max(0, dDoorCenter - doorWidth / 2);
    const dDoorRight = Math.min(fullLen, dDoorCenter + doorWidth / 2);

    // Left wall segment
    const lx2 = x1 + dirX * dDoorLeft;
    const lz2 = z1 + dirZ * dDoorLeft;
    createWallSegment(x1, z1, lx2, lz2, height);

    // Right wall segment
    const rx1 = x1 + dirX * dDoorRight;
    const rz1 = z1 + dirZ * dDoorRight;
    createWallSegment(rx1, rz1, x2, z2, height);

    // Above-Door Lintel Infill Wall Segment
    const lintelH = height - 2.7;
    if (lintelH > 0.1) {
      const lintelMesh = new THREE.Mesh(new THREE.BoxGeometry(doorWidth, lintelH, 0.18), wallBaseMat);
      lintelMesh.position.set(doorCenterX, 2.7 + lintelH / 2, doorCenterZ);
      lintelMesh.rotation.y = -angle;
      roomGroup.add(lintelMesh);
    }

    // Doorway Frame Group
    const doorGroup = new THREE.Group();
    doorGroup.position.set(doorCenterX, 0, doorCenterZ);
    doorGroup.rotation.y = -angle;

    const postGeo = new THREE.BoxGeometry(0.14, 2.7, 0.22);
    // Left Jamb Post
    const leftPost = new THREE.Mesh(postGeo, doorFrameMat);
    leftPost.position.set(-doorWidth / 2 + 0.07, 1.35, 0);
    doorGroup.add(leftPost);

    // Right Jamb Post
    const rightPost = new THREE.Mesh(postGeo, doorFrameMat);
    rightPost.position.set(doorWidth / 2 - 0.07, 1.35, 0);
    doorGroup.add(rightPost);

    // Top Header Architrave
    const archGeo = new THREE.BoxGeometry(doorWidth, 0.14, 0.24);
    const archMesh = new THREE.Mesh(archGeo, doorFrameMat);
    archMesh.position.set(0, 2.7 - 0.07, 0);
    doorGroup.add(archMesh);

    // Door Leaf (Daun Pintu) Open Swing Group
    const leafWidth = doorWidth - 0.2;
    const leafHeight = 2.55;
    const leafThick = 0.08;

    const leafPivot = new THREE.Group();
    leafPivot.position.set(-doorWidth / 2 + 0.14, 0, 0);

    const leafMesh = new THREE.Mesh(new THREE.BoxGeometry(leafWidth, leafHeight, leafThick), doorLeafMat);
    leafMesh.position.set(leafWidth / 2, leafHeight / 2, 0);
    leafMesh.castShadow = true;
    leafMesh.receiveShadow = true;
    leafPivot.add(leafMesh);

    // Door Vision Glass Panel on leaf
    const leafGlass = new THREE.Mesh(new THREE.BoxGeometry(leafWidth * 0.45, leafHeight * 0.65, leafThick + 0.02), wallGlassMat);
    leafGlass.position.set(leafWidth / 2, leafHeight * 0.55, 0);
    leafPivot.add(leafGlass);

    // Chrome Vertical Door Pull Handle
    const handleGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.7, 16);
    const handleMesh1 = new THREE.Mesh(handleGeo, doorHandleMat);
    handleMesh1.position.set(leafWidth - 0.15, 1.25, leafThick / 2 + 0.05);
    leafPivot.add(handleMesh1);

    const handleMesh2 = new THREE.Mesh(handleGeo, doorHandleMat);
    handleMesh2.position.set(leafWidth - 0.15, 1.25, -leafThick / 2 - 0.05);
    leafPivot.add(handleMesh2);

    // Rotate Door Leaf Open into Room!
    const finalAngle = swingInvert ? -openAngle : openAngle;
    leafPivot.rotation.y = finalAngle;
    doorGroup.add(leafPivot);

    // Overhead Glowing Room Signboard above Door
    if (labelText) {
      const signFront = createRoomDoorSign(labelText, labelColor);
      signFront.position.set(0, 2.95, 0.12);
      doorGroup.add(signFront);

      const signBack = createRoomDoorSign(labelText, labelColor);
      signBack.position.set(0, 2.95, -0.12);
      signBack.rotation.y = Math.PI;
      doorGroup.add(signBack);
    }

    roomGroup.add(doorGroup);
  }

  // --- BUILD ENCLOSED ROOMS (LAYOUT BARU: Rapat / Manager / Tamu + Pintu Masuk) ---
  // Perimeter Outer Walls
  createWallSegment(-18.0, -13.5, 18.0, -13.5); // North Outer Wall
  createWallWithDoor(
    -18.0, 13.5, 18.0, 13.5,   // South Outer Wall
    -2.25, 13.5,               // Pintu Masuk Kantor
    2.6, 3.5,                  // Door Width, Height
    '🚪 PINTU MASUK KANTOR', 0x22c55e, // Label, Green
    0.85, false                // Open into Lobby
  );
  createWallSegment(-18.0, -13.5, -18.0, 13.5); // West Outer Wall
  createWallSegment(18.0, -13.5, 18.0, 13.5);   // East Outer Wall

  // 1. RUANGAN NOC (Network Operations Center) - North-West (TIDAK BERUBAH)
  createWallSegment(-1.5, -13.5, -1.5, -0.8); // East Dividing Wall between NOC and Meeting
  createWallWithDoor(
    -18.0, -0.8, -1.5, -0.8,
    -5.5, -0.8,
    2.4, 3.5,
    '🚨 RUANGAN NOC', 0xef4444,
    0.85, false
  );

  // 2. RUANG RAPAT (MEETING ROOM) - setengah kiri bekas Ruangan CS
  // Bounds: X: -0.5 to 10.0, Z: -13.5 to -0.8
  createWallSegment(-0.5, -13.5, -0.5, -0.8); // West Dividing Wall between NOC and Meeting
  createWallSegment(10.0, -13.5, 10.0, -0.8); // East Dividing Wall between Meeting and CS
  createWallWithDoor(
    -0.5, -0.8, 10.0, -0.8,
    4.5, -0.8,                 // Door ke koridor tengah
    2.4, 3.5,
    '🏛 RUANG RAPAT', 0x38bdf8,
    0.85, false
  );

  // 3. RUANGAN CS (Customer Support) - setengah kanan (X: 10.0 to 18.0)
  createWallWithDoor(
    10.0, -0.8, 18.0, -0.8,
    11.5, -0.8,                // Door pindah ke kanan
    2.4, 3.5,
    '🎧 RUANGAN CS', 0xec4899,
    0.85, false
  );

  // 4. RUANG PANTRY (Coffee Lounge & Pantry) - dikecilkan
  // Bounds: X: -18.0 to -10.0, Z: 1.5 to 11.0
  createWallSegment(-10.0, 1.5, -10.0, 11.0); // East Dividing Wall between Pantry and Guest
  createWallWithDoor(
    -18.0, 1.5, -10.0, 1.5,
    -13.5, 1.5,
    2.4, 3.5,
    '☕ RUANG PANTRY', 0xf59e0b,
    -0.85, false
  );
  // Pintu pantry dari arah LOBI MASUK dihapus (dinding solid) agar pintu pantry
  // tidak lagi terlihat dari pintu masuk kantor.
  createWallSegment(-18.0, 11.0, -10.0, 11.0);  // Dinding depan pantry (solid)

  // 5. RUANG TAMU / RESEPSIONIS + PINTU MASUK KANTOR
  // Bounds: X: -8.0 to 2.0, Z: 1.5 to 10.0
  createWallSegment(-10.0, 1.5, -8.0, 1.5);   // Dinding koridor (pantry -> tamu)
  createWallSegment(-8.0, 1.5, 2.0, 1.5);     // North Wall Ruang Tamu
  createWallWithDoor(
    -8.0, 1.5, 2.0, 1.5,
    -3.0, 1.5,                  // Pintu BELAKANG ruang tamu ke koridor tengah
    2.4, 3.5,
    '🛎 RUANG TAMU · BELAKANG', 0x10b981,
    -0.85, false
  );
  createWallSegment(-8.0, 1.5, -8.0, 10.0);   // West Wall Ruang Tamu
  createWallSegment(2.0, 1.5, 2.0, 10.0);     // East Wall Ruang Tamu
  createWallSegment(-10.0, 10.0, -8.0, 10.0); // Dinding depan (pantry -> koridor depan)
  createWallWithDoor(
    -8.0, 10.0, 2.0, 10.0,
    -2.25, 10.0,
    2.4, 3.5,
    '🛎 RUANG TAMU', 0x10b981,
    -0.85, false
  );

  // 6. Dinding pembatas antara Ruang Tamu dan Ruang Manager
  createWallSegment(2.0, 1.5, 4.0, 1.5);      // Dinding koridor (tamu -> manager)
  createWallSegment(3.0, 1.5, 3.0, 9.5);      // Vertical divider wall

  // 7. RUANGAN MANAGER "BOS GALAK" (RELOKASI) - X: 4.0 to 10.0, Z: 1.5 to 9.5
  createWallWithDoor(
    4.0, 1.5, 10.0, 1.5,
    7.0, 1.5,                  // Door ke koridor, buka ke selatan
    2.4, 3.5,
    '👔 RUANGAN MANAGER', 0xa855f7,
    -0.85, false
  );
  createWallSegment(4.0, 1.5, 4.0, 9.5);      // West Wall
  createWallSegment(10.0, 1.5, 10.0, 9.5);    // East Wall
  createWallSegment(4.0, 9.5, 10.0, 9.5);     // South Wall

  // 8. RUANGAN ISTIRAHAT / TEMPAT TIDUR - pindah ke timur (X: 10.5 to 18.0)
  createWallSegment(10.0, 1.5, 10.5, 1.5);    // Dinding koridor (manager -> rest)
  createWallSegment(10.5, 1.5, 10.5, 13.5);   // West Wall Rest Room
  createWallWithDoor(
    10.5, 1.5, 18.0, 1.5,
    15.0, 1.5,                 // Door pindah ke timur
    2.4, 3.5,
    '🌙 RUANG ISTIRAHAT', 0x38bdf8,
    -0.85, false
  );

  // 9. KORIDOR DEPAN & LOBI PINTU MASUK (Z: 10.0 - 13.5, X: -10.0 - 2.0)
  createWallWithDoor(
    -10.0, 11.0, 2.0, 11.0,
    -2.25, 11.0,
    2.4, 3.5,
    '🛎 LOBI MASUK', 0x10b981,
    -0.85, false
  );
  createWallSegment(2.0, 11.0, 10.5, 11.0);   // Penutup area luar di belakang manager

  // --- WORKSTATIONS IN ROOMS ---
  const workstations = {};

  function buildWorkstation(id, x, z, accentColor, monitorCount = 2, isLaptop = false, isTriple = false) {
    const wsGroup = new THREE.Group();
    wsGroup.position.set(x, 0, z);

    // Desk
    const deskGeo = new THREE.BoxGeometry(3.6, 0.12, 1.8);
    const deskMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.4,
      metalness: 0.1
    });
    const desk = new THREE.Mesh(deskGeo, deskMat);
    desk.position.y = 0.9;
    desk.castShadow = true;
    desk.receiveShadow = true;
    wsGroup.add(desk);

    // Legs
    const legGeo = new THREE.BoxGeometry(0.12, 0.9, 0.12);
    const legMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.2 });
    [
      [-1.65, 0.45, -0.75],
      [1.65, 0.45, -0.75],
      [-1.65, 0.45, 0.75],
      [1.65, 0.45, 0.75]
    ].forEach(([lx, ly, lz]) => {
      const leg = new THREE.Mesh(legGeo, legMat);
      leg.position.set(lx, ly, lz);
      leg.castShadow = true;
      wsGroup.add(leg);
    });

    // Ergonomic Chair
    const chairGroup = new THREE.Group();
    chairGroup.position.set(0, 0, 0.7);

    const seatMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.9, 0.12, 0.9),
      new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.8 })
    );
    seatMesh.position.y = 0.55;
    seatMesh.castShadow = true;
    chairGroup.add(seatMesh);

    const backMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.85, 0.85, 0.1),
      new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.8 })
    );
    backMesh.position.set(0, 0.95, 0.4);
    backMesh.castShadow = true;
    chairGroup.add(backMesh);

    const poleMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.06, 0.55),
      new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.8 })
    );
    poleMesh.position.y = 0.275;
    chairGroup.add(poleMesh);

    wsGroup.add(chairGroup);

    // Screens / Monitors
    const screenColor = id === 'draven' ? '#ef4444' : (id === 'ahri' ? '#ec4899' : '#3b82f6');
    const screenTexture = createScreenTexture(id.toUpperCase() + ' CONSOLE', screenColor);
    const screenMat = new THREE.MeshBasicMaterial({ map: screenTexture });

    if (isTriple) {
      // 3 Curved Monitors
      const monGeo = new THREE.BoxGeometry(1.0, 0.65, 0.04);
      const mCenter = new THREE.Mesh(monGeo, screenMat);
      mCenter.position.set(0, 1.4, -0.35);
      wsGroup.add(mCenter);

      const mLeft = new THREE.Mesh(monGeo, screenMat);
      mLeft.position.set(-1.0, 1.4, -0.2);
      mLeft.rotation.y = 0.35;
      wsGroup.add(mLeft);

      const mRight = new THREE.Mesh(monGeo, screenMat);
      mRight.position.set(1.0, 1.4, -0.2);
      mRight.rotation.y = -0.35;
      wsGroup.add(mRight);
    } else if (isLaptop) {
      // Laptop + 1 Monitor
      const mCenter = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.75, 0.04), screenMat);
      mCenter.position.set(0.4, 1.45, -0.35);
      wsGroup.add(mCenter);

      const laptopBase = new THREE.Mesh(
        new THREE.BoxGeometry(0.5, 0.03, 0.35),
        new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.8 })
      );
      laptopBase.position.set(-0.7, 0.98, -0.15);
      wsGroup.add(laptopBase);

      const laptopScreen = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.35, 0.02), screenMat);
      laptopScreen.position.set(-0.7, 1.15, -0.3);
      laptopScreen.rotation.x = -0.2;
      wsGroup.add(laptopScreen);
    } else {
      // Dual Monitors
      const monGeo = new THREE.BoxGeometry(1.1, 0.7, 0.04);
      const m1 = new THREE.Mesh(monGeo, screenMat);
      m1.position.set(-0.6, 1.42, -0.25);
      m1.rotation.y = 0.15;
      wsGroup.add(m1);

      const m2 = new THREE.Mesh(monGeo, screenMat);
      m2.position.set(0.6, 1.42, -0.25);
      m2.rotation.y = -0.15;
      wsGroup.add(m2);
    }

    // Keyboard & Desk Accessories
    const kbMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.7, 0.02, 0.25),
      new THREE.MeshStandardMaterial({ color: 0x020617, roughness: 0.7 })
    );
    kbMesh.position.set(0, 0.97, 0.1);
    wsGroup.add(kbMesh);

    // RGB Desk Pad
    const padMesh = new THREE.Mesh(
      new THREE.BoxGeometry(1.8, 0.01, 0.6),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.9 })
    );
    padMesh.position.set(0, 0.965, 0.05);
    wsGroup.add(padMesh);

    // Name Plate Acrylic Neon
    const npGeo = new THREE.BoxGeometry(0.7, 0.12, 0.08);
    const npMat = new THREE.MeshBasicMaterial({ color: accentColor });
    const namePlate = new THREE.Mesh(npGeo, npMat);
    namePlate.position.set(1.3, 1.02, 0.5);
    wsGroup.add(namePlate);

    roomGroup.add(wsGroup);

    workstations[id] = {
      room: id === 'ahri' ? 'cs' : 'noc',
      group: wsGroup,
      desk: desk,
      chair: chairGroup,
      screenTexture: screenTexture,
      screenMat: screenMat,
      seatPos: new THREE.Vector3(x, -0.18, z + 0.65),
      standPos: new THREE.Vector3(x, 0, z + 1.7)
    };
  }

  // Build Workstations in Their Dedicated Rooms:
  // Ruangan NOC: Draven and Darius
  buildWorkstation('draven', -10.5, -6.5, 0xef4444, 3, false, true);
  buildWorkstation('darius', -5.0, -6.5, 0x3b82f6, 2, false, false);

  // Ruangan CS (setengah kanan): Ahri
  // Dijauhkan dari pintu masuk CS (pintu di x≈11.5, z=-0.8): desk di sudut timur-selatan ruangan.
  buildWorkstation('ahri', 14.5, -7.5, 0xec4899, 1, true, false);

  // --- NOC INTERIOR ASSETS ---
  function buildNocEquipment() {
    const nocGroup = new THREE.Group();
    // High-Density Server Racks with Blinking LED Panels
    const rackGeo = new THREE.BoxGeometry(1.4, 3.0, 1.1);
    const rackMat = new THREE.MeshStandardMaterial({ color: 0x020617, roughness: 0.3, metalness: 0.7 });
    
    [-15.5, -13.5].forEach(rx => {
      const rack = new THREE.Mesh(rackGeo, rackMat);
      rack.position.set(rx, 1.5, -11.5);
      nocGroup.add(rack);

      // Blinking LEDs
      for (let i = 0; i < 6; i++) {
        const ledMat = new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0x22c55e : 0x38bdf8 });
        const led = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.06, 0.02), ledMat);
        led.position.set(rx, 0.6 + i * 0.4, -10.94);
        nocGroup.add(led);
      }
    });

    roomGroup.add(nocGroup);
  }
  buildNocEquipment();

  // --- CS INTERIOR ASSETS ---
  function buildCsEquipment() {
    const csGroup = new THREE.Group();
    // CS Analytics Whiteboard
    const wbGeo = new THREE.BoxGeometry(3.0, 1.8, 0.08);
    const wbMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.2 });
    const wb = new THREE.Mesh(wbGeo, wbMat);
    wb.position.set(14.0, 2.0, -13.4);
    csGroup.add(wb);

    // Whiteboard stand
    const frameMesh = new THREE.Mesh(new THREE.BoxGeometry(3.1, 1.9, 0.05), doorFrameMat);
    frameMesh.position.set(14.0, 2.0, -13.42);
    csGroup.add(frameMesh);

    // Decorative Potted Ficus Tree in CS Corner
    const potMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.25, 0.7), doorFrameMat);
    potMesh.position.set(16.5, 0.35, -12.0);
    csGroup.add(potMesh);

    const plantLeaves = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.7),
      new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.9 })
    );
    plantLeaves.position.set(16.5, 1.1, -12.0);
    csGroup.add(plantLeaves);

    roomGroup.add(csGroup);
  }
  buildCsEquipment();

  // --- MEJA SANTAI NGOPI & LEMARI KABINET ARSIP NOC ---
  function buildNocCoffeeLoungeAndArchives() {
    const nocExtraGroup = new THREE.Group();

    // 1. LEMARI KABINET ARSIP NOC (North wall: X = -7.2 to -5.0, Z = -12.8)
    const cabinetMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.5 });
    const woodShelfMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6 });
    const metalHandleMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.8, roughness: 0.2 });

    // Unit 1: Lemari Arsip Log & Dokumen Baja
    const cab1 = new THREE.Mesh(new THREE.BoxGeometry(1.8, 2.6, 0.65), cabinetMat);
    cab1.position.set(-7.2, 1.3, -12.8);
    nocExtraGroup.add(cab1);

    // Laci-laci Arsip dengan Handle Logam & Slot Label
    for (let row = 0; row < 4; row++) {
      const yPos = 0.4 + row * 0.55;
      [-0.45, 0.45].forEach(dx => {
        const drawerFace = new THREE.Mesh(
          new THREE.BoxGeometry(0.8, 0.48, 0.05),
          new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5, metalness: 0.4 })
        );
        drawerFace.position.set(-7.2 + dx, yPos, -12.45);
        nocExtraGroup.add(drawerFace);

        const handle = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.04, 0.06), metalHandleMat);
        handle.position.set(-7.2 + dx, yPos, -12.4);
        nocExtraGroup.add(handle);

        const labelTag = new THREE.Mesh(
          new THREE.BoxGeometry(0.2, 0.1, 0.02),
          new THREE.MeshBasicMaterial({ color: 0xe2e8f0 })
        );
        labelTag.position.set(-7.2 + dx, yPos + 0.12, -12.41);
        nocExtraGroup.add(labelTag);
      });
    }

    // Unit 2: Lemari Arsip Binder & Folder Berkas NOC
    const cab2 = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.6, 0.65), cabinetMat);
    cab2.position.set(-5.3, 1.3, -12.8);
    nocExtraGroup.add(cab2);

    // Rak Dokumen Terbuka Bagian Atas dengan Deretan Binder Warna-warni
    const binderColors = [0xef4444, 0x3b82f6, 0x10b981, 0xf59e0b, 0x6366f1, 0x06b6d4, 0xec4899];
    for (let s = 0; s < 2; s++) {
      const shelfY = 1.3 + s * 0.65;
      const shelfPlank = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.05, 0.6), woodShelfMat);
      shelfPlank.position.set(-5.3, shelfY, -12.75);
      nocExtraGroup.add(shelfPlank);

      for (let b = 0; b < 10; b++) {
        const binderMat = new THREE.MeshStandardMaterial({
          color: binderColors[(s * 5 + b) % binderColors.length],
          roughness: 0.4
        });
        const binder = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.42, 0.4), binderMat);
        binder.position.set(-5.95 + b * 0.14, shelfY + 0.22, -12.75);
        nocExtraGroup.add(binder);

        const spineTag = new THREE.Mesh(
          new THREE.BoxGeometry(0.06, 0.18, 0.02),
          new THREE.MeshBasicMaterial({ color: 0xffffff })
        );
        spineTag.position.set(-5.95 + b * 0.14, shelfY + 0.22, -12.54);
        nocExtraGroup.add(spineTag);
      }
    }

    // Papan Penanda Arsip NOC
    const nocSign = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 0.35, 0.04),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
    );
    nocSign.position.set(-6.2, 2.8, -12.8);
    nocExtraGroup.add(nocSign);

    // 2. MEJA SANTAI NGOPI NOC (X: -14.0, Z: -3.5)
    // Karpet Santai NOC
    const rugNoc = new THREE.Mesh(
      new THREE.PlaneGeometry(3.6, 2.8),
      new THREE.MeshStandardMaterial({ color: 0x0f2942, roughness: 0.9 })
    );
    rugNoc.rotation.x = -Math.PI / 2;
    rugNoc.position.set(-13.4, 0.015, -3.2);
    nocExtraGroup.add(rugNoc);

    // Meja Kopi Kayu Walnut Modern
    const tableTop = new THREE.Mesh(
      new THREE.BoxGeometry(2.2, 0.08, 1.1),
      new THREE.MeshStandardMaterial({ color: 0x3e2723, roughness: 0.35 })
    );
    tableTop.position.set(-14.0, 0.46, -3.5);
    nocExtraGroup.add(tableTop);

    // Kaki Meja Besi Hitam
    const legMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.2, metalness: 0.8 });
    [[-0.95, -0.45], [0.95, -0.45], [-0.95, 0.45], [0.95, 0.45]].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.42, 12), legMat);
      leg.position.set(-14.0 + lx, 0.21, -3.5 + lz);
      nocExtraGroup.add(leg);
    });

    // Baki Kayu & Cangkir Kopi di atas Meja
    const tray = new THREE.Mesh(
      new THREE.BoxGeometry(0.7, 0.03, 0.45),
      new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.5 })
    );
    tray.position.set(-14.0, 0.51, -3.5);
    nocExtraGroup.add(tray);

    // 2 Cangkir Kopi Keramik dengan Kopi
    [[-0.15, -0.05, 0xffffff], [0.15, 0.05, 0x3b82f6]].forEach(([cx, cz, mugColor]) => {
      const mug = new THREE.Mesh(
        new THREE.CylinderGeometry(0.1, 0.08, 0.18, 16),
        new THREE.MeshStandardMaterial({ color: mugColor, roughness: 0.2 })
      );
      mug.position.set(-14.0 + cx, 0.6, -3.5 + cz);
      nocExtraGroup.add(mug);

      const coffeeLiq = new THREE.Mesh(
        new THREE.CylinderGeometry(0.075, 0.075, 0.02, 16),
        new THREE.MeshBasicMaterial({ color: 0x271306 })
      );
      coffeeLiq.position.set(-14.0 + cx, 0.67, -3.5 + cz);
      nocExtraGroup.add(coffeeLiq);
    });

    // Kursi Santai Lounge Armchair NOC
    function createNocLoungeChair(x, z, rotY, cushionColor) {
      const chair = new THREE.Group();
      chair.position.set(x, 0, z);
      chair.rotation.y = rotY;

      const seat = new THREE.Mesh(
        new THREE.BoxGeometry(0.85, 0.12, 0.85),
        new THREE.MeshStandardMaterial({ color: cushionColor, roughness: 0.7 })
      );
      seat.position.y = 0.44;
      chair.add(seat);

      const back = new THREE.Mesh(
        new THREE.BoxGeometry(0.85, 0.65, 0.12),
        new THREE.MeshStandardMaterial({ color: cushionColor, roughness: 0.7 })
      );
      back.position.set(0, 0.76, 0.38);
      chair.add(back);

      [-0.42, 0.42].forEach(ax => {
        const arm = new THREE.Mesh(
          new THREE.BoxGeometry(0.1, 0.28, 0.75),
          new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 })
        );
        arm.position.set(ax, 0.56, 0.05);
        chair.add(arm);
      });

      [[-0.35, -0.35], [0.35, -0.35], [-0.35, 0.35], [0.35, 0.35]].forEach(([cx, cz]) => {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.025, 0.38, 12), legMat);
        leg.position.set(cx, 0.19, cz);
        chair.add(leg);
      });

      return chair;
    }

    // Kursi Draven (Menghadap Meja ke arah Utara)
    const chairDraven = createNocLoungeChair(-14.0, -2.4, 0, 0x334155);
    nocExtraGroup.add(chairDraven);

    // Kursi Darius (Menghadap Meja ke arah Barat)
    const chairDarius = createNocLoungeChair(-12.3, -3.5, Math.PI / 2, 0x1e293b);
    nocExtraGroup.add(chairDarius);

    roomGroup.add(nocExtraGroup);
  }
  buildNocCoffeeLoungeAndArchives();

  // --- MEJA SANTAI NGOPI & LEMARI KABINET ARSIP CS ---
  function buildCsCoffeeLoungeAndArchives() {
    const csExtraGroup = new THREE.Group();

    // 1. LEMARI KABINET ARSIP CS (North wall of CS: X = 13.0, Z = -12.8)
    const csWoodMat = new THREE.MeshStandardMaterial({ color: 0xd4a373, roughness: 0.4 });
    const csWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3 });
    const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.9, roughness: 0.1 });

    const cabCs = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.5, 0.65), csWoodMat);
    cabCs.position.set(13.0, 1.25, -12.8);
    csExtraGroup.add(cabCs);

    // 6 Laci Berkas Putih dengan Handle Chrome
    for (let r = 0; r < 3; r++) {
      const y = 0.4 + r * 0.55;
      [-0.7, 0.7].forEach(dx => {
        const drawer = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.48, 0.05), csWhiteMat);
        drawer.position.set(13.0 + dx, y, -12.45);
        csExtraGroup.add(drawer);

        const handle = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.035, 0.06), chromeMat);
        handle.position.set(13.0 + dx, y, -12.4);
        csExtraGroup.add(handle);
      });
    }

    // Rak Bagian Atas: Boks & Binder Kasus Pelanggan CS
    const shelfY = 2.0;
    const csBinderColors = [0xec4899, 0x06b6d4, 0x8b5cf6, 0xf59e0b, 0x10b981];
    for (let b = 0; b < 12; b++) {
      const binder = new THREE.Mesh(
        new THREE.BoxGeometry(0.12, 0.44, 0.42),
        new THREE.MeshStandardMaterial({ color: csBinderColors[b % csBinderColors.length], roughness: 0.3 })
      );
      binder.position.set(11.8 + b * 0.18, shelfY + 0.22, -12.75);
      csExtraGroup.add(binder);
    }

    // Papan Penanda Arsip CS
    const csSign = new THREE.Mesh(
      new THREE.BoxGeometry(3.0, 0.35, 0.04),
      new THREE.MeshBasicMaterial({ color: 0xec4899 })
    );
    csSign.position.set(13.0, 2.8, -12.8);
    csExtraGroup.add(csSign);

    // 2. MEJA SANTAI NGOPI CS (X: 13.5, Z: -4.5)
    // Karpet Halus Pastel CS
    const rugCs = new THREE.Mesh(
      new THREE.PlaneGeometry(3.4, 2.8),
      new THREE.MeshStandardMaterial({ color: 0x99f6e4, roughness: 0.9 })
    );
    rugCs.rotation.x = -Math.PI / 2;
    rugCs.position.set(16.4, 0.015, -9.9);
    csExtraGroup.add(rugCs);

    // Meja Kopi Minimalis Kayu Terang
    const csTable = new THREE.Mesh(
      new THREE.BoxGeometry(2.0, 0.08, 1.0),
      new THREE.MeshStandardMaterial({ color: 0xd4a373, roughness: 0.3 })
    );
    csTable.position.set(16.6, 0.46, -8.6);
    csExtraGroup.add(csTable);

    // Kaki Meja Kayu
    [[-0.85, -0.4], [0.85, -0.4], [-0.85, 0.4], [0.85, 0.4]].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.025, 0.42, 12), csWoodMat);
      leg.position.set(16.6 + lx, 0.21, -8.6 + lz);
      csExtraGroup.add(leg);
    });

    // Cangkir Kopi Pink & Putih di atas Meja
    [[-0.2, 0, 0xf472b6], [0.2, 0, 0xffffff]].forEach(([cx, cz, color]) => {
      const mug = new THREE.Mesh(
        new THREE.CylinderGeometry(0.09, 0.07, 0.16, 16),
        new THREE.MeshStandardMaterial({ color: color, roughness: 0.2 })
      );
      mug.position.set(16.6 + cx, 0.58, -8.6 + cz);
      csExtraGroup.add(mug);

      const liq = new THREE.Mesh(
        new THREE.CylinderGeometry(0.065, 0.065, 0.02, 16),
        new THREE.MeshBasicMaterial({ color: 0x3d2314 })
      );
      liq.position.set(16.6 + cx, 0.64, -8.6 + cz);
      csExtraGroup.add(liq);
    });

    // Tanaman Sukulen Mini Dekoratif Meja
    const pot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.06, 0.12, 12),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2 })
    );
    pot.position.set(16.0, 0.56, -4.75);
    csExtraGroup.add(pot);

    const succulent = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.08),
      new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.6 })
    );
    succulent.position.set(16.0, 0.66, -4.75);
    csExtraGroup.add(succulent);

    // Kursi Santai Armchair CS
    function createCsChair(x, z, rotY, cushionColor) {
      const chair = new THREE.Group();
      chair.position.set(x, 0, z);
      chair.rotation.y = rotY;

      const seat = new THREE.Mesh(
        new THREE.BoxGeometry(0.85, 0.12, 0.85),
        new THREE.MeshStandardMaterial({ color: cushionColor, roughness: 0.6 })
      );
      seat.position.y = 0.44;
      chair.add(seat);

      const back = new THREE.Mesh(
        new THREE.BoxGeometry(0.85, 0.65, 0.12),
        new THREE.MeshStandardMaterial({ color: cushionColor, roughness: 0.6 })
      );
      back.position.set(0, 0.76, 0.38);
      chair.add(back);

      [-0.42, 0.42].forEach(ax => {
        const arm = new THREE.Mesh(
          new THREE.BoxGeometry(0.1, 0.28, 0.75),
          csWoodMat
        );
        arm.position.set(ax, 0.56, 0.05);
        chair.add(arm);
      });

      [[-0.35, -0.35], [0.35, -0.35], [-0.35, 0.35], [0.35, 0.35]].forEach(([cx, cz]) => {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.025, 0.38, 12), csWoodMat);
        leg.position.set(cx, 0.19, cz);
        chair.add(leg);
      });

      return chair;
    }

    // Kursi Ahri (Menghadap Meja ke arah Utara)
    const chairAhri = createCsChair(16.6, -7.5, 0, 0x475569);
    csExtraGroup.add(chairAhri);

    // Kursi Rekan / Tamu (Menghadap Meja ke arah Timur)
    const chairGuest = createCsChair(14.9, -8.6, -Math.PI / 2, 0x64748b);
    csExtraGroup.add(chairGuest);

    roomGroup.add(csExtraGroup);
  }
  buildCsCoffeeLoungeAndArchives();

  // --- MANAGER OFFICE: Meja Kerja Bos Galak (objek 3D tambahan) ---
  // Letak: pusat ruangan manager (X: -3.5..3.5, Z: -0.8..1.5), menghadap pintu selatan.
  const MANAGER_REPORT_SPOT = new THREE.Vector3(7.0, 0, 3.8); // titik bot berdiri saat melapor (selatan meja, menghadap Bos Galak)
  function buildManagerDesk() {
    const mgrGroup = new THREE.Group();

    const legMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.6, roughness: 0.4 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.6 });
    const clothMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.7 });

    // --- KARPET RUANGAN (di bawah semua perabot) ---
    const rug = new THREE.Mesh(
      new THREE.BoxGeometry(5.0, 0.02, 7.2),
      new THREE.MeshStandardMaterial({ color: 0x581c87, roughness: 0.9 })
    );
    rug.position.set(7.0, 0.012, 5.5);
    rug.receiveShadow = true;
    mgrGroup.add(rug);

    // --- MEJA L-SHAPE MANAGER ---
    const deskMat = new THREE.MeshStandardMaterial({ color: 0x1e1b4b, roughness: 0.35, metalness: 0.2 });
    const desk = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.14, 1.6), deskMat);
    desk.position.set(7.0, 0.95, 5.5);
    desk.castShadow = true;
    desk.receiveShadow = true;
    mgrGroup.add(desk);

    [[-1.7, -0.55], [1.7, -0.55], [-1.7, 0.55], [1.7, 0.55]].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.9, 0.14), legMat);
      leg.position.set(7.0 + lx, 0.45, 5.5 + lz);
      leg.castShadow = true;
      mgrGroup.add(leg);
    });

    // Lemari kayu di bawah meja (sisi timur)
    const cabinet = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.8, 1.3), woodMat);
    cabinet.position.set(8.2, 0.4, 5.5);
    cabinet.castShadow = true;
    mgrGroup.add(cabinet);

    // --- MONITOR (tepat di hadapan Bos Galak: x = 6.9, z = 5.0, layar menghadap selatan) ---
    // Bos Galak duduk di (6.9, 0, 6.95) dengan rotation.y = PI (menghadap UTARA / -Z),
    // jadi monitor HARUS berada di utara posisinya agar figur benar-benar menghadap layar.
    // Arah ke monitor (0, -1.95) sejajar sempurna dengan arah ke pintu ruangan (0, -5.45).
    const monitorStand = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.3, 8), legMat);
    monitorStand.position.set(6.9, 1.17, 5.15);
    mgrGroup.add(monitorStand);
    const monitorBody = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 0.95, 0.08),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.4, roughness: 0.3 })
    );
    monitorBody.position.set(6.9, 1.75, 5.05);
    mgrGroup.add(monitorBody);
    const screen = new THREE.Mesh(
      new THREE.BoxGeometry(1.4, 0.85, 0.02),
      new THREE.MeshStandardMaterial({ color: 0x7c3aed, emissive: 0x4c1d95, emissiveIntensity: 0.9 })
    );
    screen.position.set(6.9, 1.75, 5.005);
    mgrGroup.add(screen);

    // Keyboard + mouse di meja (tepat di depan tangan Bos Galak)
    const keyboard = new THREE.Mesh(
      new THREE.BoxGeometry(0.9, 0.05, 0.28),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 })
    );
    keyboard.position.set(6.9, 1.04, 6.0);
    mgrGroup.add(keyboard);
    const mouse = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.06, 0.22),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5 })
    );
    mouse.position.set(7.42, 1.05, 6.0);
    mgrGroup.add(mouse);

    // Nameplate kecil di meja (digeser ke barat agar tidak menabrak monitor)
    const plate = new THREE.Mesh(
      new THREE.BoxGeometry(0.7, 0.12, 0.18),
      new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0x92400e, emissiveIntensity: 0.35, roughness: 0.3, metalness: 0.5 })
    );
    plate.position.set(5.55, 1.1, 5.05);
    plate.rotation.y = -0.18;
    mgrGroup.add(plate);

    // --- KURSI EKSEKUTIF + FIGUR BOS GALAK SEDANG DUDUK ---
    // Pintu ruangan manager ada di dinding UTARA (z = 1.5, x = 7.0), membuka ke koridor.
    // Kursi ada di sisi SELATAN meja (z ≈ 7.1), sandaran kursi di selatan,
    // dan figur Bos Galak MENGHADAP UTARA (-Z): ke meja, ke pintu, dan ke bot yang melapor.
    const chairGroup = new THREE.Group();
    chairGroup.position.set(6.9, 0, 7.1);

    const chairBase = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.1, 14), legMat);
    chairBase.position.y = 0.06;
    chairGroup.add(chairBase);
    const chairPost = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.42, 10), legMat);
    chairPost.position.y = 0.3;
    chairGroup.add(chairPost);
    const chairSeat = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.16, 0.85), clothMat);
    chairSeat.position.y = 0.56;
    chairSeat.castShadow = true;
    chairGroup.add(chairSeat);
    const chairBack = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.0, 0.14), clothMat);
    chairBack.position.set(0, 1.05, 0.36); // sandaran di sisi UTARA kursi
    chairBack.castShadow = true;
    chairGroup.add(chairBack);
    const chairHead = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.28, 0.14), clothMat);
    chairHead.position.set(0, 1.68, 0.36);
    chairGroup.add(chairHead);
    // Roda kursi
    [[-0.36, 0.3], [0.36, 0.3], [-0.36, -0.3], [0.36, -0.3]].forEach(([cx, cz]) => {
      const wheel = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), legMat);
      wheel.position.set(cx, 0.07, cz);
      chairGroup.add(wheel);
    });
    // Sandaran tangan
    [-0.46, 0.46].forEach(ax => {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 0.6), clothMat);
      arm.position.set(ax, 0.72, 0.02);
      chairGroup.add(arm);
    });
    mgrGroup.add(chairGroup);

    // --- FIGUR BOS GALAK (duduk di kursi, menghadap UTARA ke meja/pintu) ---
    const boss = new THREE.Group();
    boss.position.set(6.9, 0, 6.95);
    // Anggota badan di-build menghadap +Z; rotasi 180° membuat figur MENGHADAP UTARA (-Z):
    // ke meja, ke pintu ruangan (z = 1.5), dan ke bot yang sedang melapor.
    boss.rotation.y = Math.PI;
    const suitMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.75 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xe8b98a, roughness: 0.7 });
    const hairMat = new THREE.MeshStandardMaterial({ color: 0x0c0a09, roughness: 0.9 });

    // Paha (horizontal, dari pinggul ke depan/kaki ditekuk)
    // Seluruh anggota badan figur sudah di-build menghadap +Z (selatan),
    // jadi rotasi grup `boss.rotation.y = Math.PI` (180°) membuat figur
    // menghadap UTARA (-Z): ke meja, ke pintu ruangan, dan ke bot yang melapor.
    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.24, 0.72), suitMat);
    thigh.position.set(0, 0.68, 0.2);
    thigh.castShadow = true;
    boss.add(thigh);
    // Betis (vertikal turun ke lantai)
    const shin = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.5, 0.24), suitMat);
    shin.position.set(0, 0.35, 0.52);
    shin.castShadow = true;
    boss.add(shin);
    // Sepatu
    [-0.12, 0.12].forEach(sx => {
      const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.3),
        new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.5 }));
      shoe.position.set(sx, 0.06, 0.62);
      boss.add(shoe);
    });
    // Torso (tegak, sedikit condong ke depan)
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.85, 0.44), suitMat);
    torso.position.set(0, 1.24, -0.06);
    torso.rotation.x = 0.09;
    torso.castShadow = true;
    boss.add(torso);
    // Dasi (aksen warna supaya terbaca dari jauh)
    const tie = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.5, 0.06),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.5 }));
    tie.position.set(0, 1.16, 0.18);
    tie.rotation.x = 0.09;
    boss.add(tie);
    // Kepala
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.38, 0.36), skinMat);
    head.position.set(0, 1.83, 0.0);
    head.castShadow = true;
    boss.add(head);
    // Rambut
    const hair = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.12, 0.38), hairMat);
    hair.position.set(0, 2.03, 0.0);
    boss.add(hair);
    // Mata (mengarah ke utara = ke bot yang melapor & pintu)
    [-0.09, 0.09].forEach(ex => {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.03),
        new THREE.MeshStandardMaterial({ color: 0xffffff }));
      eye.position.set(ex, 1.85, 0.185);
      boss.add(eye);
      const pupil = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.02),
        new THREE.MeshStandardMaterial({ color: 0x111111 }));
      pupil.position.set(ex, 1.85, 0.2);
      boss.add(pupil);
    });
    // Lengan: bahu ke siku (lurus ke bawah), lalu siku ke tangan di meja
    [-0.46, 0.46].forEach((ax, i) => {
      const upper = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.55, 0.2), suitMat);
      upper.position.set(ax, 1.2, -0.02);
      upper.castShadow = true;
      boss.add(upper);
      const fore = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.55), suitMat);
      fore.position.set(ax, 0.95, 0.26);
      fore.rotation.x = 0.35;
      boss.add(fore);
      const hand = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.16), skinMat);
      hand.position.set(ax, 0.98, 0.52);
      boss.add(hand);
    });
    mgrGroup.add(boss);

    // --- KURSI TAMU DI SISI MEJA (menghadap Bos Galak) ---
    function bossGuestChair(x, z, color) {
      const c = new THREE.Group();
      c.position.set(x, 0, z);
      const mat = new THREE.MeshStandardMaterial({ color: color, roughness: 0.6 });
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.1, 0.62), mat);
      seat.position.y = 0.48;
      seat.castShadow = true;
      c.add(seat);
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.6, 0.1), mat);
      back.position.set(0, 0.79, -0.26);
      c.add(back);
      [[-0.26, -0.26], [0.26, -0.26], [-0.26, 0.26], [0.26, 0.26]].forEach(([lx, lz]) => {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.025, 0.44, 10), legMat);
        leg.position.set(lx, 0.22, lz);
        c.add(leg);
      });
      return c;
    }
    mgrGroup.add(bossGuestChair(6.1, 7.55, 0x4c1d95)); // kursi tamu dekat bos (selatan, menghadap bos)
    mgrGroup.add(bossGuestChair(7.7, 7.55, 0x5b21b6));

    // --- MEJA TAMU + KURSI DEKAT PINTU MASUK (area melapor) ---
    const loungeTable = new THREE.Mesh(
      new THREE.BoxGeometry(1.8, 0.08, 0.8),
      new THREE.MeshStandardMaterial({ color: 0x312e81, roughness: 0.5 })
    );
    loungeTable.position.set(7.0, 0.68, 8.2);
    loungeTable.castShadow = true;
    mgrGroup.add(loungeTable);
    [[-0.7, -0.3], [0.7, -0.3], [-0.7, 0.3], [0.7, 0.3]].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.64, 0.1), legMat);
      leg.position.set(7.0 + lx, 0.34, 8.2 + lz);
      mgrGroup.add(leg);
    });
    mgrGroup.add(bossGuestChair(6.1, 9.05, 0x6d28d9));
    mgrGroup.add(bossGuestChair(7.9, 9.05, 0x6d28d9));

    // --- HIASAN DINDING: LUKISAN KANVAS "BOS GALAK" ---
    const artCanvas = document.createElement('canvas');
    artCanvas.width = 512; artCanvas.height = 256;
    const actx = artCanvas.getContext('2d');
    const artGrad = actx.createLinearGradient(0, 0, 0, 256);
    artGrad.addColorStop(0, '#4c1d95');
    artGrad.addColorStop(1, '#1e1b4b');
    actx.fillStyle = artGrad;
    actx.fillRect(0, 0, 512, 256);
    actx.strokeStyle = '#fbbf24';
    actx.lineWidth = 8;
    actx.strokeRect(8, 8, 496, 240);
    actx.fillStyle = '#fbbf24';
    actx.font = 'bold 62px sans-serif';
    actx.textAlign = 'center';
    actx.fillText('BOS GALAK', 256, 118);
    actx.fillStyle = '#c4b5fd';
    actx.font = '30px sans-serif';
    actx.fillText('NTB DEV — MANAGER', 256, 168);
    const artTex = new THREE.CanvasTexture(artCanvas);
    const artFrame = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 1.3, 0.1),
      new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.5 })
    );
    artFrame.position.set(7.0, 2.35, 9.4);
    artFrame.castShadow = true;
    mgrGroup.add(artFrame);
    const artPic = new THREE.Mesh(
      new THREE.PlaneGeometry(2.4, 1.1),
      new THREE.MeshStandardMaterial({ map: artTex, roughness: 0.6 })
    );
    artPic.position.set(7.0, 2.35, 9.33);
    mgrGroup.add(artPic);

    // --- RAK BUKU DI DINDING BARAT ---
    const shelfMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.55 });
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(0.35, 1.9, 2.4), shelfMat);
    shelf.position.set(4.25, 1.15, 5.5);
    shelf.castShadow = true;
    mgrGroup.add(shelf);
    for (let r = 0; r < 3; r++) {
      const board = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.06, 2.4), shelfMat);
      board.position.set(4.22, 0.5 + r * 0.6, 5.5);
      mgrGroup.add(board);
      for (let b = 0; b < 6; b++) {
        const book = new THREE.Mesh(
          new THREE.BoxGeometry(0.26, 0.44, 0.14),
          new THREE.MeshStandardMaterial({ color: [0xef4444, 0x3b82f6, 0x22c55e, 0xf59e0b, 0xa855f7, 0x06b6d4][(r + b) % 6], roughness: 0.7 })
        );
        book.position.set(4.24, 0.76 + r * 0.6, 4.5 + b * 0.4);
        book.rotation.y = (b % 2 === 0 ? 0 : 0.05);
        book.castShadow = true;
        mgrGroup.add(book);
      }
    }

    // --- TANAMAN HIAS (pojok ruangan) ---
    function officePlant(x, z, scale) {
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      g.scale.setScalar(scale);
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.18, 0.42, 12),
        new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.6 }));
      pot.position.y = 0.21;
      pot.castShadow = true;
      g.add(pot);
      const leafMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.8 });
      for (let i = 0; i < 6; i++) {
        const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.75, 0.34), leafMat);
        const a = (i / 6) * Math.PI * 2;
        leaf.position.set(Math.cos(a) * 0.16, 0.72, Math.sin(a) * 0.16);
        leaf.rotation.set(Math.sin(a) * 0.35, a, Math.cos(a) * 0.35);
        leaf.castShadow = true;
        g.add(leaf);
      }
      return g;
    }
    mgrGroup.add(officePlant(4.5, 8.9, 1.15));
    mgrGroup.add(officePlant(9.6, 2.3, 0.95));

    mgrGroup.position.set(0, 0, 0);
    scene.add(mgrGroup);
  }
  buildManagerDesk();

  // --- PANTRY & COFFEE LOUNGE INTERIOR ASSETS ---
  function buildPantryAssets() {
    const pantryGroup = new THREE.Group();

    // Marble Coffee Bar Counter
    const barGeo = new THREE.BoxGeometry(6.0, 1.1, 1.4);
    const barMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.3 });
    const bar = new THREE.Mesh(barGeo, barMat);
    bar.position.set(-14.0, 0.55, 10.4);
    pantryGroup.add(bar);

    // White Marble Top
    const topGeo = new THREE.BoxGeometry(6.2, 0.08, 1.6);
    const topMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.1 });
    const top = new THREE.Mesh(topGeo, topMat);
    top.position.set(-14.0, 1.14, 10.4);
    pantryGroup.add(top);

    // Espresso Machine
    const espGeo = new THREE.BoxGeometry(0.9, 0.7, 0.7);
    const espMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.9, roughness: 0.1 });
    const esp = new THREE.Mesh(espGeo, espMat);
    esp.position.set(-16.2, 1.54, 10.3);
    pantryGroup.add(esp);

    // Water Dispenser
    const wdGeo = new THREE.BoxGeometry(0.6, 1.4, 0.6);
    const wdMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.3 });
    const wd = new THREE.Mesh(wdGeo, wdMat);
    wd.position.set(-11.8, 0.7, 10.3);
    pantryGroup.add(wd);

    // Blue Gallon
    const galGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.5, 16);
    const galMat = new THREE.MeshPhysicalMaterial({ color: 0x0284c7, transparent: true, opacity: 0.75 });
    const gal = new THREE.Mesh(galGeo, galMat);
    gal.position.set(-11.8, 1.65, 10.3);
    pantryGroup.add(gal);

    // Modern Sofa L-Shape
    const sofaMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 });
    const sofa1 = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.7, 1.3), sofaMat);
    sofa1.position.set(-14.5, 0.35, 5.6);
    pantryGroup.add(sofa1);

    const sofa2 = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.7, 2.5), sofaMat);
    sofa2.position.set(-16.4, 0.35, 7.0);
    pantryGroup.add(sofa2);

    // Low Coffee Table
    const tableMesh = new THREE.Mesh(
      new THREE.BoxGeometry(2.0, 0.45, 1.0),
      new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.3 })
    );
    tableMesh.position.set(-14.6, 0.225, 7.4);
    pantryGroup.add(tableMesh);

    // Soft Rug under Sofa
    const rugMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(5.0, 4.0),
      new THREE.MeshStandardMaterial({ color: 0x03284f, roughness: 0.9 })
    );
    rugMesh.rotation.x = -Math.PI / 2;
    rugMesh.position.set(-14.5, 0.02, 7.0);
    pantryGroup.add(rugMesh);

    roomGroup.add(pantryGroup);
  }
  buildPantryAssets();

  // Positions when bots chilling in Pantry
  const pantryPositions = {
    draven: new THREE.Vector3(-15.6, 0, 3.4),
    ahri: new THREE.Vector3(-12.4, 0, 8.4),
    darius: new THREE.Vector3(-15.6, 0, 9.2)
  };

  const eveningChatPositions = {
    draven: { pos: new THREE.Vector3(-16.0, 0, 8.4), rotY: 0.8 },
    ahri: { pos: new THREE.Vector3(-12.6, 0, 8.4), rotY: Math.PI },
    darius: { pos: new THREE.Vector3(-14.6, 0, 9.0), rotY: -0.8 }
  };

  // --- RUANGAN ISTIRAHAT / TEMPAT TIDUR ASSETS ---
  const bunkPositions = {
    draven: {
      bedCenter: new THREE.Vector3(14.5, 0.45, 4.0),
      layPos: new THREE.Vector3(14.5, 0.72, 4.0),
      standPos: new THREE.Vector3(12.0, 0, 4.0)
    },
    ahri: {
      bedCenter: new THREE.Vector3(14.5, 0.45, 7.5),
      layPos: new THREE.Vector3(14.5, 0.72, 7.5),
      standPos: new THREE.Vector3(12.0, 0, 7.5)
    },
    darius: {
      bedCenter: new THREE.Vector3(14.5, 0.45, 11.0),
      layPos: new THREE.Vector3(14.5, 0.72, 11.0),
      standPos: new THREE.Vector3(12.0, 0, 11.0)
    }
  };

  function buildRestAndBunkRoom() {
    const bunkGroup = new THREE.Group();

    // Bedside Runner Rug
    const runnerGeo = new THREE.PlaneGeometry(2.5, 10.0);
    const runnerMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.9 });
    const runner = new THREE.Mesh(runnerGeo, runnerMat);
    runner.rotation.x = -Math.PI / 2;
    runner.position.set(12.0, 0.02, 7.5);
    bunkGroup.add(runner);

    // Warm Ambient Night Lamp
    const nightLight = new THREE.PointLight(0xffedd5, 1.2, 18, 1.2);
    nightLight.position.set(14.5, 3.0, 7.5);
    bunkGroup.add(nightLight);

    // 3 Capsule Pod Beds
    function createPodBed(botId, x, z, accentColor, botName) {
      const pod = new THREE.Group();
      pod.position.set(x, 0, z);

      // Bed Frame
      const frameGeo = new THREE.BoxGeometry(3.0, 0.55, 1.8);
      const frameMat = new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.4 });
      const frame = new THREE.Mesh(frameGeo, frameMat);
      frame.position.y = 0.275;
      pod.add(frame);

      // Headboard
      const hbGeo = new THREE.BoxGeometry(0.2, 1.4, 1.8);
      const hb = new THREE.Mesh(hbGeo, frameMat);
      hb.position.set(1.4, 0.7, 0);
      pod.add(hb);

      // Thick White Mattress
      const matGeo = new THREE.BoxGeometry(2.6, 0.35, 1.6);
      const matMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.9 });
      const matMesh = new THREE.Mesh(matGeo, matMat);
      matMesh.position.set(-0.1, 0.6, 0);
      pod.add(matMesh);

      // Ergonomic Pillow
      const pilGeo = new THREE.BoxGeometry(0.55, 0.16, 1.1);
      const pilMat = new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.6 });
      const pillow = new THREE.Mesh(pilGeo, pilMat);
      pillow.position.set(0.9, 0.82, 0);
      pod.add(pillow);

      // Cozy Blanket / Duvet
      const blkGeo = new THREE.BoxGeometry(1.6, 0.18, 1.62);
      const blkMat = new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.7 });
      const blanket = new THREE.Mesh(blkGeo, blkMat);
      blanket.position.set(-0.6, 0.75, 0);
      pod.add(blanket);

      // Bedside Nightstand
      const nsGeo = new THREE.BoxGeometry(0.7, 0.55, 0.7);
      const ns = new THREE.Mesh(nsGeo, frameMat);
      ns.position.set(1.0, 0.275, 1.25);
      pod.add(ns);

      // Glowing Bedside Lamp
      const lampMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.12, 0.18, 0.25, 16),
        new THREE.MeshBasicMaterial({ color: 0xfde047 })
      );
      lampMesh.position.set(1.0, 0.68, 1.25);
      pod.add(lampMesh);

      // Name Badge
      const badgeMesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.8, 0.18, 0.04),
        new THREE.MeshBasicMaterial({ color: accentColor })
      );
      badgeMesh.position.set(1.49, 1.1, 0);
      badgeMesh.rotation.y = Math.PI / 2;
      pod.add(badgeMesh);

      bunkGroup.add(pod);
    }

    createPodBed('draven', 14.5, 4.0, 0xef4444, 'DRAVEN');
    createPodBed('ahri', 14.5, 7.5, 0xec4899, 'AHRI');
    createPodBed('darius', 14.5, 11.0, 0x3b82f6, 'DARIUS');

    roomGroup.add(bunkGroup);
  }
  buildRestAndBunkRoom();

  // --- RUANG RAPAT (MEETING ROOM) INTERIOR ASSETS ---
  // Bounds: X -0.5..10.0, Z -13.5..-0.8
  function buildMeetingRoom() {
    const g = new THREE.Group();

    // Karpet rapat
    const rug = new THREE.Mesh(
      new THREE.PlaneGeometry(7.6, 5.6),
      new THREE.MeshStandardMaterial({ color: 0x155e75, roughness: 0.9 })
    );
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(4.75, 0.021, -5.0);
    g.add(rug);

    const tableLegMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.6, roughness: 0.4 });

    // Meja rapat besar
    const tableTop = new THREE.Mesh(
      new THREE.BoxGeometry(3.0, 0.14, 1.4),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.25 })
    );
    tableTop.position.set(4.75, 0.95, -5.0);
    tableTop.castShadow = true;
    tableTop.receiveShadow = true;
    g.add(tableTop);
    [[-1.3, -0.5], [1.3, -0.5], [-1.3, 0.5], [1.3, 0.5]].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.88, 0.12), tableLegMat);
      leg.position.set(4.75 + lx, 0.44, -5.0 + lz);
      leg.castShadow = true;
      g.add(leg);
    });

    // Dokumen, pulpen & mug di meja rapat
    for (let i = 0; i < 3; i++) {
      const paper = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, 0.015, 0.28),
        new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.7 })
      );
      paper.position.set(3.9 + i * 0.85, 1.03, -4.85);
      paper.rotation.y = (i - 1) * 0.12;
      g.add(paper);
      const pen = new THREE.Mesh(
        new THREE.CylinderGeometry(0.018, 0.018, 0.24, 8),
        new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.3 })
      );
      pen.position.set(3.9 + i * 0.85, 1.04, -4.72);
      pen.rotation.z = Math.PI / 2;
      g.add(pen);
    }
    const mug = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.07, 0.16, 16),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.25 })
    );
    mug.position.set(5.9, 1.1, -4.7);
    g.add(mug);

    // Kursi rapat (8 kursi mengelilingi meja)
    function meetingChair(x, z, rotY, color) {
      const c = new THREE.Group();
      c.position.set(x, 0, z);
      c.rotation.y = rotY;
      const cushion = new THREE.MeshStandardMaterial({ color: color, roughness: 0.6 });
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.1, 0.62), cushion);
      seat.position.y = 0.48;
      seat.castShadow = true;
      c.add(seat);
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.62, 0.1), cushion);
      back.position.set(0, 0.79, -0.26);
      back.castShadow = true;
      c.add(back);
      [[-0.26, -0.26], [0.26, -0.26], [-0.26, 0.26], [0.26, 0.26]].forEach(([lx, lz]) => {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.024, 0.44, 10), tableLegMat);
        leg.position.set(lx, 0.22, lz);
        c.add(leg);
      });
      return c;
    }
    [3.7, 4.75, 5.8].forEach(cx => g.add(meetingChair(cx, -6.1, 0, 0x0f766e)));
    [3.7, 4.75, 5.8].forEach(cx => g.add(meetingChair(cx, -3.9, Math.PI, 0x115e59)));
    g.add(meetingChair(6.75, -5.45, -Math.PI / 2, 0x0f766e));
    g.add(meetingChair(6.75, -4.55, -Math.PI / 2, 0x115e59));
    g.add(meetingChair(2.75, -5.45, Math.PI / 2, 0x0f766e));
    g.add(meetingChair(2.75, -4.55, Math.PI / 2, 0x115e59));

    // LCD Proyektor (dipasang di plafon di tengah ruang)
    const projectorBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.62, 0.24, 0.5),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.3, metalness: 0.6 })
    );
    projectorBody.position.set(4.75, 3.35, -5.0);
    projectorBody.castShadow = true;
    g.add(projectorBody);
    const lens = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.12, 0.1, 16),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.8, roughness: 0.15 })
    );
    lens.rotation.x = Math.PI / 2;
    lens.position.set(4.75, 3.3, -4.62);
    g.add(lens);
    // Cahaya lense proyektor
    const projLamp = new THREE.Mesh(
      new THREE.CircleGeometry(0.08, 16),
      new THREE.MeshBasicMaterial({ color: 0xe0f2fe })
    );
    projLamp.position.set(4.75, 3.3, -4.57);
    g.add(projLamp);
    const projLight = new THREE.PointLight(0xbae6fd, 0.9, 7.0, 2);
    projLight.position.set(4.75, 3.25, -4.6);
    g.add(projLight);

    // Kebut sinar proyektor menuju whiteboard
    const beamGeo = new THREE.CylinderGeometry(1.05, 0.12, 8.1, 24, 1, true);
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.13,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.position.set(4.75, 3.1, -8.9);
    g.add(beam);

    // Layar proyeksi (gantungan di dinding utara, melewati meja rapat)
    const screenPanel = new THREE.Mesh(
      new THREE.BoxGeometry(3.0, 1.7, 0.06),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 })
    );
    screenPanel.position.set(4.75, 2.35, -12.6);
    screenPanel.castShadow = true;
    g.add(screenPanel);
    const screenFrame = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 1.9, 0.04),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.3, metalness: 0.5 })
    );
    screenFrame.position.set(4.75, 2.35, -12.64);
    g.add(screenFrame);
    // Tampilan slide di layar
    const slideCanvas = document.createElement('canvas');
    slideCanvas.width = 512;
    slideCanvas.height = 292;
    const sctx = slideCanvas.getContext('2d');
    sctx.fillStyle = '#0f172a';
    sctx.fillRect(0, 0, 512, 292);
    sctx.fillStyle = '#38bdf8';
    sctx.fillRect(0, 0, 512, 34);
    sctx.fillStyle = '#ffffff';
    sctx.font = 'bold 22px "Segoe UI", Inter, sans-serif';
    sctx.textAlign = 'left';
    sctx.fillText('NTBDev Office', 16, 24);
    sctx.textAlign = 'center';
    sctx.font = 'bold 46px "Segoe UI", Inter, sans-serif';
    sctx.fillText('DAILY SYNC', 256, 130);
    sctx.font = '22px "Segoe UI", Inter, sans-serif';
    sctx.fillStyle = '#7dd3fc';
    sctx.fillText('Rapat tim & agenda sprint', 256, 186);
    sctx.fillStyle = '#94a3b8';
    sctx.font = '16px "Segoe UI", Inter, sans-serif';
    sctx.fillText('Room: RUANG RAPAT', 256, 250);
    const slideTex = new THREE.CanvasTexture(slideCanvas);
    const slide = new THREE.Mesh(
      new THREE.PlaneGeometry(2.9, 1.6),
      new THREE.MeshBasicMaterial({ map: slideTex })
    );
    slide.position.set(4.75, 2.35, -12.56);
    slide.rotation.y = Math.PI;
    g.add(slide);

    // Whiteboard di dinding barat ruang rapat
    const wb = new THREE.Mesh(
      new THREE.BoxGeometry(1.9, 1.8, 0.08),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.2 })
    );
    wb.position.set(-0.36, 2.0, -5.0);
    wb.rotation.y = Math.PI / 2;
    wb.castShadow = true;
    g.add(wb);
    const wbFrame = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.9, 0.05), doorFrameMat);
    wbFrame.position.set(-0.42, 2.0, -5.0);
    wbFrame.rotation.y = Math.PI / 2;
    g.add(wbFrame);
    // Coretan papan tulis
    [[0.42, 0xef4444], [0.1, 0x3b82f6], [-0.22, 0x22c55e], [-0.5, 0xf59e0b]].forEach(([wy, wc]) => {
      const mark = new THREE.Mesh(
        new THREE.BoxGeometry(0.9, 0.05, 0.02),
        new THREE.MeshBasicMaterial({ color: wc })
      );
      mark.position.set(-0.3, 2.0 + wy, -5.0);
      mark.rotation.y = Math.PI / 2;
      g.add(mark);
    });
    // Penanda & penghapus papan tulis
    const markerTray = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.04, 0.7),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.7, roughness: 0.3 })
    );
    markerTray.position.set(-0.32, 1.05, -5.0);
    markerTray.rotation.y = Math.PI / 2;
    g.add(markerTray);
    [0xef4444, 0x3b82f6, 0x22c55e].forEach((mc, mi) => {
      const mk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.03, 0.03, 0.2, 8),
        new THREE.MeshStandardMaterial({ color: mc, roughness: 0.3 })
      );
      mk.position.set(-0.3, 1.15, -4.75 + mi * 0.25);
      mk.rotation.z = Math.PI / 2;
      g.add(mk);
    });

    // Jam dinding di dinding timur
    const clockFace = new THREE.Mesh(
      new THREE.CylinderGeometry(0.44, 0.44, 0.08, 32),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3 })
    );
    clockFace.rotation.x = Math.PI / 2;
    clockFace.rotation.y = Math.PI / 2;
    clockFace.position.set(9.88, 2.5, -5.0);
    g.add(clockFace);
    const clockRim = new THREE.Mesh(
      new THREE.TorusGeometry(0.46, 0.05, 8, 32),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.6, roughness: 0.3 })
    );
    clockRim.position.set(9.85, 2.5, -5.0);
    clockRim.rotation.y = Math.PI / 2;
    g.add(clockRim);
    const handMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
    const hourHand = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.22, 0.02), handMat);
    hourHand.position.set(9.81, 2.5, -5.0);
    hourHand.rotation.y = Math.PI / 2;
    hourHand.rotation.z = 1.2;
    g.add(hourHand);
    const minHand = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.34, 0.02), handMat);
    minHand.position.set(9.81, 2.5, -5.0);
    minHand.rotation.y = Math.PI / 2;
    minHand.rotation.z = 2.6;
    g.add(minHand);

    // Tanaman sudut
    const pot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.34, 0.26, 0.66, 14),
      new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.6 })
    );
    pot.position.set(9.4, 0.33, -12.6);
    pot.castShadow = true;
    g.add(pot);
    const plant = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.72),
      new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.9 })
    );
    plant.position.set(9.4, 1.15, -12.6);
    plant.castShadow = true;
    g.add(plant);

    // Rak buku / dekorasi di sudut barat-selatan
    const shelfMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.55 });
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(0.6, 2.4, 2.4), shelfMat);
    shelf.position.set(-0.2, 1.2, -12.4);
    shelf.castShadow = true;
    g.add(shelf);
    const bookColors = [0xef4444, 0x3b82f6, 0x22c55e, 0xf59e0b, 0xa855f7];
    for (let b = 0; b < 10; b++) {
      const book = new THREE.Mesh(
        new THREE.BoxGeometry(0.44, 0.4, 0.2),
        new THREE.MeshStandardMaterial({ color: bookColors[b % bookColors.length], roughness: 0.4 })
      );
      book.position.set(-0.2, 0.5 + Math.floor(b / 5) * 0.85, -13.1 + (b % 5) * 0.45);
      g.add(book);
    }

    scene.add(g);
  }
  buildMeetingRoom();

  // --- RUANG MANAGER "BOS GALAK": dekorasi pendukung (kursi tamu, lounge, dll.) ---
  // CATATAN: Kursi eksekutif + FIGUR BOS GALAK yang SATU-SATUNYA dibangun di
  // buildManagerDesk() (posisi 6.9, 0, 6.95, rotation.y = PI, menghadap utara
  // ke pintu ruangan). Fungsi ini TIDAK boleh membangun figur/kursi bos lagi —
  // sebelumnya ada figur boss kedua di (7.0, 0, 4.2) yang bikin ruangan
  // terlihat ada 2 objek 3D bos.
  function buildExecutiveChair(parent, x, z, rotY, color) {
    const chair = new THREE.Group();
    chair.position.set(x, 0, z);
    chair.rotation.y = rotY;

    const baseMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.7, roughness: 0.3 });
    const padMat = new THREE.MeshStandardMaterial({ color: color, roughness: 0.7 });

    const back = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.35, 0.18), padMat);
    back.position.set(0, 1.15, -0.62);
    back.castShadow = true;
    chair.add(back);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.18, 1.0), padMat);
    seat.position.set(0, 0.56, 0);
    seat.castShadow = true;
    chair.add(seat);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.5, 12), baseMat);
    pole.position.y = 0.28;
    chair.add(pole);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.08, 12), baseMat);
    hub.position.y = 0.05;
    chair.add(hub);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.07, 0.12), baseMat);
      arm.position.set(Math.sin(a) * 0.31, 0.05, Math.cos(a) * 0.31);
      arm.rotation.y = -a;
      chair.add(arm);
      const wheel = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), baseMat);
      wheel.position.set(Math.sin(a) * 0.6, 0.06, Math.cos(a) * 0.6);
      chair.add(wheel);
    }

    parent.add(chair);
    return chair;
  }

  function buildManagerRoomExtras() {
    const g = new THREE.Group();

    // Sayap meja (L-shape) ke arah pintu
    const wing = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 0.12, 2.6),
      new THREE.MeshStandardMaterial({ color: 0x1e1b4b, roughness: 0.35, metalness: 0.2 })
    );
    wing.position.set(8.9, 0.92, 6.9);
    wing.castShadow = true;
    g.add(wing);

    // CATATAN: TIDAK ada lagi kursi eksekutif / figur Bos Galak di sini.
    // Satu-satunya kursi eksekutif + figur boss dibangun di buildManagerDesk()
    // pada (6.9, 0, 6.95) dengan rotation.y = PI (menghadap utara ke pintu).
    // Duplikat sebelumnya menyebabkan ruangan manager tampak punya 2 objek 3D bos.

    // 2 kursi tamu di depan meja (untuk bot melapor)
    buildExecutiveChair(g, 5.5, 8.2, Math.PI, 0x312e81);
    buildExecutiveChair(g, 8.5, 8.2, Math.PI, 0x312e81);

    // Area duduk santai dekat pintu (meja kecil + 2 kursi)
    const loungeTable = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 0.09, 0.95),
      new THREE.MeshStandardMaterial({ color: 0x4c1d95, roughness: 0.4 })
    );
    loungeTable.position.set(5.0, 0.72, 2.9);
    loungeTable.castShadow = true;
    g.add(loungeTable);
    [[-0.6, -0.36], [0.6, -0.36], [-0.6, 0.36], [0.6, 0.36]].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.035, 0.68, 10),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.6, roughness: 0.4 }));
      leg.position.set(5.0 + lx, 0.34, 2.9 + lz);
      g.add(leg);
    });
    const loungeRug = new THREE.Mesh(
      new THREE.PlaneGeometry(3.2, 1.8),
      new THREE.MeshStandardMaterial({ color: 0x6d28d9, roughness: 0.9 })
    );
    loungeRug.rotation.x = -Math.PI / 2;
    loungeRug.position.set(5.6, 0.021, 2.6);
    g.add(loungeRug);
    buildExecutiveChair(g, 4.3, 3.6, Math.PI / 2, 0x5b21b6);
    buildExecutiveChair(g, 5.7, 2.3, -Math.PI / 2, 0x5b21b6);

    // Lukisan dinding (dinding selatan ruang manager)
    const artCanvas = document.createElement('canvas');
    artCanvas.width = 512;
    artCanvas.height = 288;
    const actx = artCanvas.getContext('2d');
    const ag = actx.createLinearGradient(0, 0, 512, 288);
    ag.addColorStop(0, '#4c1d95');
    ag.addColorStop(0.5, '#7c3aed');
    ag.addColorStop(1, '#a855f7');
    actx.fillStyle = ag;
    actx.fillRect(0, 0, 512, 288);
    actx.strokeStyle = '#e9d5ff';
    actx.lineWidth = 10;
    actx.strokeRect(10, 10, 492, 268);
    actx.fillStyle = '#ffffff';
    actx.font = 'bold 46px "Segoe UI", Inter, sans-serif';
    actx.textAlign = 'center';
    actx.textBaseline = 'middle';
    actx.fillText('BOS GALAK', 256, 128);
    actx.font = 'bold 26px "Segoe UI", Inter, sans-serif';
    actx.fillText('NTB DEV', 256, 186);
    const artTex = new THREE.CanvasTexture(artCanvas);
    const artFrame = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.6, 0.1), doorFrameMat);
    artFrame.position.set(7.0, 2.3, 9.4);
    artFrame.castShadow = true;
    g.add(artFrame);
    const artMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.4),
      new THREE.MeshBasicMaterial({ map: artTex }));
    artMesh.position.set(7.0, 2.3, 9.33);
    artMesh.rotation.y = Math.PI;
    g.add(artMesh);

    // Rak buku (dinding timur)
    const shelf = new THREE.Mesh(
      new THREE.BoxGeometry(0.7, 2.6, 2.6),
      new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.55 })
    );
    shelf.position.set(9.72, 1.3, 7.4);
    shelf.castShadow = true;
    g.add(shelf);
    const bookColors = [0xef4444, 0x3b82f6, 0x22c55e, 0xf59e0b, 0xa855f7];
    for (let b = 0; b < 14; b++) {
      const book = new THREE.Mesh(
        new THREE.BoxGeometry(0.5, 0.42, 0.22),
        new THREE.MeshStandardMaterial({ color: bookColors[b % bookColors.length], roughness: 0.4 })
      );
      book.position.set(9.72, 0.5 + Math.floor(b / 5) * 0.85, 6.4 + (b % 5) * 0.5);
      g.add(book);
    }

    // Tanaman hias
    [[4.6, 9.0], [9.4, 2.6]].forEach(([px, pz]) => {
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.24, 0.62, 14), doorFrameMat);
      pot.position.set(px, 0.31, pz);
      pot.castShadow = true;
      g.add(pot);
      const leaves = new THREE.Mesh(new THREE.DodecahedronGeometry(0.62),
        new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.9 }));
      leaves.position.set(px, 1.05, pz);
      leaves.castShadow = true;
      g.add(leaves);
    });

    // Papan nama di meja (pindah ke barat: tidak menabrak monitor Bos Galak)
    const np = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.14, 0.08),
      new THREE.MeshBasicMaterial({ color: 0xa855f7 }));
    np.position.set(5.6, 1.05, 6.15);
    g.add(np);

    scene.add(g);
  }
  buildManagerRoomExtras();

  // --- RUANG TAMU / RESEPSIONIS + PINTU MASUK KANTOR ---
  // Bounds: X -8..2, Z 1.5..10 ; Koridor depan Z 10..11 ; Lobi Z 11..13.5
  function buildGuestRoomAndEntrance() {
    const g = new THREE.Group();

    // Karpet ruang tamu
    const rug = new THREE.Mesh(
      new THREE.PlaneGeometry(7.4, 5.4),
      new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.9 })
    );
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(-3.0, 0.021, 5.6);
    g.add(rug);

    // Meja konferensi tamu + kursi
    const guestTable = new THREE.Mesh(
      new THREE.BoxGeometry(3.4, 0.14, 1.5),
      new THREE.MeshStandardMaterial({ color: 0x065f46, roughness: 0.3, metalness: 0.2 })
    );
    guestTable.position.set(-3.0, 0.95, 4.6);
    guestTable.castShadow = true;
    guestTable.receiveShadow = true;
    g.add(guestTable);
    [[-1.5, -0.55], [1.5, -0.55], [-1.5, 0.55], [1.5, 0.55]].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.88, 0.12),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.6, roughness: 0.4 }));
      leg.position.set(-3.0 + lx, 0.44, 4.6 + lz);
      leg.castShadow = true;
      g.add(leg);
    });

    function guestChair(x, z, rotY, color) {
      const c = new THREE.Group();
      c.position.set(x, 0, z);
      c.rotation.y = rotY;
      const cushion = new THREE.MeshStandardMaterial({ color: color, roughness: 0.6 });
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.1, 0.62), cushion);
      seat.position.y = 0.48;
      seat.castShadow = true;
      c.add(seat);
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.62, 0.1), cushion);
      back.position.set(0, 0.79, -0.26);
      back.castShadow = true;
      c.add(back);
      [[-0.26, -0.26], [0.26, -0.26], [-0.26, 0.26], [0.26, 0.26]].forEach(([lx, lz]) => {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.024, 0.44, 10),
          new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.5, roughness: 0.4 }));
        leg.position.set(lx, 0.22, lz);
        c.add(leg);
      });
      return c;
    }
    [-4.2, -3.0, -1.8].forEach(cx => g.add(guestChair(cx, 3.4, 0, 0x047857)));
    [-4.2, -3.0, -1.8].forEach(cx => g.add(guestChair(cx, 5.8, Math.PI, 0x059669)));

    // Meja kopi kecil + majalah
    const coffeeTable = new THREE.Mesh(
      new THREE.BoxGeometry(1.4, 0.09, 0.8),
      new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.3, metalness: 0.4 })
    );
    coffeeTable.position.set(-6.8, 0.62, 8.4);
    coffeeTable.castShadow = true;
    g.add(coffeeTable);
    [[-0.6, -0.3], [0.6, -0.3], [-0.6, 0.3], [0.6, 0.3]].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.03, 0.6, 10),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.6, roughness: 0.4 }));
      leg.position.set(-6.8 + lx, 0.3, 8.4 + lz);
      g.add(leg);
    });
    const magazine = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.05, 0.26),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.5 })
    );
    magazine.position.set(-6.8, 0.69, 8.4);
    magazine.rotation.y = 0.3;
    g.add(magazine);

    // Resepsionis / meja pelayanan (dekat pintu masuk dari dalam)
    const reception = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 1.05, 0.9),
      new THREE.MeshStandardMaterial({ color: 0x064e3b, roughness: 0.3, metalness: 0.3 })
    );
    reception.position.set(-3.0, 0.53, 9.1);
    reception.castShadow = true;
    reception.receiveShadow = true;
    g.add(reception);
    const receptionTop = new THREE.Mesh(
      new THREE.BoxGeometry(3.4, 0.08, 1.1),
      new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.2, metalness: 0.5 })
    );
    receptionTop.position.set(-3.0, 1.08, 9.1);
    receptionTop.castShadow = true;
    g.add(receptionTop);
    // Komputer resepsionis
    const recMonitor = new THREE.Mesh(
      new THREE.BoxGeometry(0.9, 0.6, 0.06),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.5, roughness: 0.3 })
    );
    recMonitor.position.set(-3.9, 1.55, 8.95);
    g.add(recMonitor);
    const recScreen = new THREE.Mesh(
      new THREE.BoxGeometry(0.84, 0.55, 0.02),
      new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x047857, emissiveIntensity: 0.7 })
    );
    recScreen.position.set(-3.9, 1.55, 8.92);
    g.add(recScreen);

    // Papan nama ruang tamu (dinding barat)
    const signCanvas = document.createElement('canvas');
    signCanvas.width = 512;
    signCanvas.height = 128;
    const signCtx = signCanvas.getContext('2d');
    signCtx.fillStyle = '#065f46';
    signCtx.fillRect(0, 0, 512, 128);
    signCtx.strokeStyle = '#a7f3d0';
    signCtx.lineWidth = 8;
    signCtx.strokeRect(8, 8, 496, 112);
    signCtx.fillStyle = '#ffffff';
    signCtx.font = 'bold 62px "Segoe UI", Inter, sans-serif';
    signCtx.textAlign = 'center';
    signCtx.textBaseline = 'middle';
    signCtx.fillText('RUANG TAMU', 256, 64);
    const signTex = new THREE.CanvasTexture(signCanvas);
    const signFrame = new THREE.Mesh(
      new THREE.BoxGeometry(2.2, 0.7, 0.06),
      new THREE.MeshStandardMaterial({ color: 0x064e3b, roughness: 0.4 })
    );
    signFrame.position.set(-7.86, 2.35, 5.0);
    signFrame.rotation.y = Math.PI / 2;
    signFrame.castShadow = true;
    g.add(signFrame);
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(2.0, 0.6),
      new THREE.MeshBasicMaterial({ map: signTex })
    );
    sign.position.set(-7.82, 2.35, 5.0);
    sign.rotation.y = Math.PI / 2;
    g.add(sign);

    // Tanaman & hiasan sudut
    [[-7.2, 2.2], [1.4, 2.4], [1.4, 8.8]].forEach(([px, pz]) => {
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.24, 0.6, 14),
        new THREE.MeshStandardMaterial({ color: 0x064e3b, roughness: 0.5 }));
      pot.position.set(px, 0.3, pz);
      pot.castShadow = true;
      g.add(pot);
      const leaves = new THREE.Mesh(new THREE.DodecahedronGeometry(0.6),
        new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.9 }));
      leaves.position.set(px, 1.0, pz);
      leaves.castShadow = true;
      g.add(leaves);
    });

    // Bunga / vas di meja konferensi
    const vase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.14, 0.3, 14),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.2 })
    );
    vase.position.set(-3.0, 1.17, 4.6);
    g.add(vase);
    const flowers = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.18),
      new THREE.MeshStandardMaterial({ color: 0xec4899, roughness: 0.7 })
    );
    flowers.position.set(-3.0, 1.38, 4.6);
    g.add(flowers);

    // --- KORIDOR DEPAN & PINTU MASUK KANTOR ---
    // Matras lobi
    const lobbyMat = new THREE.Mesh(
      new THREE.PlaneGeometry(6.0, 1.6),
      new THREE.MeshStandardMaterial({ color: 0x047857, roughness: 0.9 })
    );
    lobbyMat.rotation.x = -Math.PI / 2;
    lobbyMat.position.set(-2.25, 0.03, 12.1);
    g.add(lobbyMat);

    // Bunga api matras di depan pintu
    const lobbyRope = new THREE.Mesh(
      new THREE.TorusGeometry(0.5, 0.07, 8, 24),
      new THREE.MeshStandardMaterial({ color: 0xb45309, metalness: 0.7, roughness: 0.3 })
    );
    lobbyRope.position.set(-4.9, 0.09, 12.2);
    lobbyRope.rotation.x = Math.PI / 2;
    g.add(lobbyRope);
    const lobbyRope2 = lobbyRope.clone();
    lobbyRope2.position.set(0.4, 0.09, 12.2);
    g.add(lobbyRope2);

    // --- BACKDROP PINTU MASUK: "VirtualOffice NTB Dev Workspace" ---
    const doorCanvas = document.createElement('canvas');
    doorCanvas.width = 1024;
    doorCanvas.height = 256;
    const dctx = doorCanvas.getContext('2d');
    const dg = dctx.createLinearGradient(0, 0, 0, 256);
    dg.addColorStop(0, '#0f172a');
    dg.addColorStop(0.55, '#1e3a8a');
    dg.addColorStop(1, '#0ea5e9');
    dctx.fillStyle = dg;
    dctx.fillRect(0, 0, 1024, 256);
    dctx.fillStyle = '#22c55e';
    dctx.fillRect(0, 0, 1024, 10);
    dctx.fillRect(0, 246, 1024, 10);
    dctx.textAlign = 'center';
    dctx.textBaseline = 'middle';
    // Nama kantor di backdrop pintu masuk. Panel ini hanya 6.4 unit lebar pada
    // peta 36 unit dan dilihat dari kamera isometrik jauh, jadi teks WAJIB
    // mengisi ~60% lebar canvas supaya terbaca tanpa zoom.
    dctx.fillStyle = '#ffffff';
    dctx.font = 'bold 118px "Segoe UI", Inter, Arial, sans-serif';
    dctx.fillText('NTBDev Office', 512, 78);
    // Garis aksen pemisah (hijau brand NTB Dev)
    dctx.fillStyle = '#22c55e';
    dctx.fillRect(212, 152, 600, 8);
    dctx.fillStyle = '#7dd3fc';
    dctx.font = 'bold 44px "Segoe UI", Inter, Arial, sans-serif';
    dctx.fillText('WELCOME TO THE OFFICE', 512, 208);
    const doorTex = new THREE.CanvasTexture(doorCanvas);

    // Panel backdrop (MESH di dinding pintu masuk, menghadap utara ke dalam lobi)
    const backdrop = new THREE.Mesh(
      new THREE.PlaneGeometry(6.4, 1.6),
      new THREE.MeshBasicMaterial({ map: doorTex })
    );
    backdrop.position.set(-2.25, 3.1, 13.44);
    g.add(backdrop);
    const backdropFrame = new THREE.Mesh(
      new THREE.BoxGeometry(6.6, 1.8, 0.12),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.6, roughness: 0.3 })
    );
    backdropFrame.position.set(-2.25, 3.1, 13.36);
    backdropFrame.castShadow = true;
    g.add(backdropFrame);

    // Tiang & atap pendek pintu masuk (kanopi)
    const canopyMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.4 });
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.16, 1.6), canopyMat);
    canopy.position.set(-2.25, 4.1, 12.6);
    canopy.castShadow = true;
    g.add(canopy);
    [[-4.9], [0.4]].forEach(([cx]) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 4.1, 12), canopyMat);
      post.position.set(cx, 2.05, 13.3);
      post.castShadow = true;
      g.add(post);
    });

    // Logo NTB Dev di dinding depan lobi
    const logoCanvas = document.createElement('canvas');
    logoCanvas.width = 256;
    logoCanvas.height = 256;
    const lctx = logoCanvas.getContext('2d');
    lctx.fillStyle = '#22c55e';
    lctx.beginPath();
    lctx.arc(128, 128, 118, 0, Math.PI * 2);
    lctx.fill();
    lctx.fillStyle = '#0f172a';
    lctx.font = 'bold 92px "Segoe UI", Inter, sans-serif';
    lctx.textAlign = 'center';
    lctx.textBaseline = 'middle';
    lctx.fillText('NTB', 128, 122);
    lctx.font = 'bold 34px "Segoe UI", Inter, sans-serif';
    lctx.fillText('DEV', 128, 186);
    const logoTex = new THREE.CanvasTexture(logoCanvas);
    const logo = new THREE.Mesh(
      new THREE.CircleGeometry(0.6, 32),
      new THREE.MeshBasicMaterial({ map: logoTex })
    );
    logo.position.set(-8.6, 2.6, 12.2);
    logo.rotation.y = Math.PI / 2;
    g.add(logo);

    // Pohon hias di lobi
    const treePot = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.32, 0.9, 16),
      new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.6 }));
    treePot.position.set(1.6, 0.45, 12.6);
    treePot.castShadow = true;
    g.add(treePot);
    const treeTrunk = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 1.6, 12),
      new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.8 }));
    treeTrunk.position.set(1.6, 1.65, 12.6);
    treeTrunk.castShadow = true;
    g.add(treeTrunk);
    const treeTop = new THREE.Mesh(new THREE.DodecahedronGeometry(0.95),
      new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.9 }));
    treeTop.position.set(1.6, 2.85, 12.6);
    treeTop.castShadow = true;
    g.add(treeTop);

    scene.add(g);
  }
  buildGuestRoomAndEntrance();

  // --- SPOT MEJA SANTAI NGOPI RUANGAN ---
  const coffeeLoungeSpots = [
    {
      id: 'noc_draven',
      room: 'noc',
      tableName: 'Meja Santai Ngopi NOC (Spot Draven)',
      tablePos: new THREE.Vector3(-14.0, 0.46, -3.5),
      seatPos: new THREE.Vector3(-14.0, -0.22, -2.4),
      rotY: Math.PI
    },
    {
      id: 'noc_darius',
      room: 'noc',
      tableName: 'Meja Santai Ngopi NOC (Spot Darius)',
      tablePos: new THREE.Vector3(-14.0, 0.46, -3.5),
      seatPos: new THREE.Vector3(-12.3, -0.22, -3.5),
      rotY: -Math.PI / 2
    },
    {
      id: 'cs_ahri',
      room: 'cs',
      tableName: 'Meja Santai Ngopi CS (Spot Ahri)',
      tablePos: new THREE.Vector3(16.6, 0.46, -8.6),
      seatPos: new THREE.Vector3(16.6, -0.22, -7.5),
      rotY: Math.PI
    },
    {
      id: 'cs_guest',
      room: 'cs',
      tableName: 'Meja Santai Ngopi CS (Spot Tamu)',
      tablePos: new THREE.Vector3(16.6, 0.46, -8.6),
      seatPos: new THREE.Vector3(14.9, -0.22, -8.6),
      rotY: Math.PI / 2
    },
    {
      id: 'pantry_spot1',
      room: 'pantry',
      tableName: 'Meja Kopi Bar Pantry (Spot 1)',
      tablePos: new THREE.Vector3(-14.6, 0.46, 7.4),
      seatPos: new THREE.Vector3(-15.5, -0.22, 7.4),
      rotY: 0
    },
    {
      id: 'pantry_spot2',
      room: 'pantry',
      tableName: 'Meja Kopi Bar Pantry (Spot 2)',
      tablePos: new THREE.Vector3(-14.6, 0.46, 7.4),
      seatPos: new THREE.Vector3(-14.6, -0.22, 8.5),
      rotY: Math.PI / 2
    }
  ];
  window.coffeeLoungeSpots = coffeeLoungeSpots;
  window.coffeeDurationMs = 5 * 60 * 1000; // 5 menit (300.000 ms)
  window.coffeeSpeedMultiplier = 1;

  // Navigasi Pintu & Lorong Antar-Ruangan (LAYOUT BARU)
  function getRoomFromPos(pos) {
    const x = pos.x;
    const z = pos.z;

    // Zona utara: NOC (barat) | Ruang Rapat (tengah) | CS (timur)
    if (z < -0.8) {
      if (x <= -1.5) return 'noc';
      if (x >= 10.0) return 'cs';
      return 'meeting';
    }
    // Koridor tengah
    if (z <= 1.5) return 'corridor';

    // Zona selatan
    if (z < 10.0) {
      if (x >= 4.0 && x <= 10.0) return 'manager';
      if (x >= -8.0 && x <= 2.0) return 'guest';
      if (x < -10.0) return 'pantry';
      if (x >= 10.5) return 'rest';
      return 'corridor';
    }
    // Koridor depan
    if (z < 11.0) return 'corridor';
    // Lobi pintu masuk (barat) / Rest room (timur)
    if (z <= 13.5) return x < 2.0 ? 'corridor' : 'rest';
    return 'corridor';
  }

  function getNavigationPath(fromPos, toPos) {
    const fromRoom = getRoomFromPos(fromPos);
    const toRoom = getRoomFromPos(toPos);
    if (fromRoom === toRoom) {
      return [toPos.clone()];
    }

    const doorInside = {
      noc: new THREE.Vector3(-5.5, 0, -2.2),
      meeting: new THREE.Vector3(4.5, 0, -2.2),
      cs: new THREE.Vector3(11.5, 0, -2.2),
      pantry: new THREE.Vector3(-13.5, 0, 2.8),
      rest: new THREE.Vector3(15.0, 0, 2.8),
      manager: new THREE.Vector3(7.0, 0, 2.9),
      guest: new THREE.Vector3(-3.0, 0, 9.2)   // pintu BELAKANG ruang tamu (z=1.5)
    };
    const doorCorridor = {
      noc: new THREE.Vector3(-5.5, 0, 0.35),
      meeting: new THREE.Vector3(4.5, 0, 0.35),
      cs: new THREE.Vector3(11.5, 0, 0.35),
      pantry: new THREE.Vector3(-13.5, 0, 0.35),
      rest: new THREE.Vector3(15.0, 0, 0.35),
      manager: new THREE.Vector3(7.0, 0, 0.35),
      guest: new THREE.Vector3(-3.0, 0, 0.35)   // pintu BELAKANG ruang tamu ke koridor tengah
    };

    const pts = [];
    if (doorInside[fromRoom]) pts.push(doorInside[fromRoom]);
    // Titik tunggu koridor (ambang pintu) ruangan asal — hindari menembus dinding
    pts.push(doorCorridor[fromRoom] || new THREE.Vector3(0, 0, 0.35));
    if (doorCorridor[toRoom] && doorCorridor[toRoom].distanceTo(doorCorridor[fromRoom] || new THREE.Vector3()) > 0.5) {
      pts.push(doorCorridor[toRoom]);
      if (doorInside[toRoom]) pts.push(doorInside[toRoom]);
    } else if (doorInside[toRoom]) {
      pts.push(doorInside[toRoom]);
    }
    pts.push(toPos.clone());

    const result = [];
    let prev = fromPos;
    for (const pt of pts) {
      if (pt.distanceTo(prev) > 0.3) {
        result.push(pt);
        prev = pt;
      }
    }
    if (result.length === 0 || result[result.length - 1].distanceTo(toPos) > 0.1) {
      result.push(toPos.clone());
    }
    return result;
  }

  // --- PROCEDURAL ROBLOX CHARACTER RIG ---
  // State saat bot "sibuk mengikuti perintah/urusan manager": rutinitas santai
  // (ngopi, obrolan, pindah meja) WAJIB berhenti selama state ini aktif, kalau
  // tidak walkPath-nya terpotong dan objek 3D nyasar/diam di tempat.
  const BUSY_STATES = [
    'RECEIVING_TASK',
    'WALKING_TO_WORK',
    'WORKING',
    'WALKING_TO_MANAGER',
    'REPORTING_TO_MANAGER',
    'WALKING_BACK_HOME'
  ];

  class RobloxCharacter {
    constructor(id, name, handle, role, colorTheme, homePantryPos) {
      this.id = id;
      this.name = name;
      this.handle = handle;
      this.role = role;
      this.colorTheme = colorTheme;
      this.homePantryPos = homePantryPos.clone();
      this.state = 'IDLE'; // IDLE, WALKING_TO_WORK, WORKING, WALKING_TO_PANTRY, WALKING_TO_BUNK
      this.currentTask = null;
      this.bubbleText = null;
      this.actionText = ''; // Posisi pekerjaan saat ini (untuk nameplate 3D)
      this.isSleeping = false;
      this.coffeeRoutineActive = true;
      this.routinePhase = 'COFFEE_SIT'; // 'COFFEE_SIT', 'WALKING_TO_SOCIAL', 'SOCIALIZING', 'WALKING_TO_COFFEE'
      this.coffeeSpot = null;
      this.coffeeTimer = 0;
      this.socialTimer = 0;
      this.socialTarget = null;
      this.socialGreetingIndex = 0;
      this.pathQueue = [];
      this.onPathComplete = null;

      this.group = new THREE.Group();
      this.buildAvatar();
      scene.add(this.group);

      this.group.position.copy(this.homePantryPos);

      // Animation cycle parameters
      this.walkClock = 0;
      this.idleClock = Math.random() * 10;
      this.isWalking = false;
      this.walkStart = new THREE.Vector3();
      this.walkEnd = new THREE.Vector3();
      this.walkProgress = 0;
      this.walkSpeed = 0.02;
    }

    buildAvatar() {
      const skinMat = new THREE.MeshStandardMaterial({ color: 0xfce7db, roughness: 0.6 });
      const shirtMat = new THREE.MeshStandardMaterial({ color: this.colorTheme, roughness: 0.5 });
      const pantsMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 });

      // Torso
      this.torso = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.2, 0.6), shirtMat);
      this.torso.position.y = 1.4;
      this.torso.castShadow = true;
      this.group.add(this.torso);

      // Head
      const headMat = [
        new THREE.MeshStandardMaterial({ color: 0xfce7db, roughness: 0.6 }),
        new THREE.MeshStandardMaterial({ color: 0xfce7db, roughness: 0.6 }),
        new THREE.MeshStandardMaterial({ color: 0xfce7db, roughness: 0.6 }),
        new THREE.MeshStandardMaterial({ color: 0xfce7db, roughness: 0.6 }),
        new THREE.MeshStandardMaterial({ map: createFaceCanvas(this.colorTheme, this.id === 'ahri'), roughness: 0.5 }), // front
        new THREE.MeshStandardMaterial({ color: 0xfce7db, roughness: 0.6 })
      ];
      this.head = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.75, 0.75), headMat);
      this.head.position.y = 2.45;
      this.head.castShadow = true;
      this.group.add(this.head);

      // Head Accessory
      if (this.id === 'ahri') {
        // Cute CS Headset
        const hsGeo = new THREE.TorusGeometry(0.42, 0.06, 8, 16, Math.PI);
        const hsMesh = new THREE.Mesh(hsGeo, new THREE.MeshStandardMaterial({ color: 0x06b6d4 }));
        hsMesh.rotation.x = Math.PI / 2;
        hsMesh.position.y = 0.15;
        this.head.add(hsMesh);

        // Headset Mic boom
        const mic = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.4), new THREE.MeshStandardMaterial({ color: 0x0f172a }));
        mic.rotation.z = Math.PI / 3;
        mic.position.set(0.35, -0.15, 0.25);
        this.head.add(mic);
      } else {
        // NOC Cap / Hairpiece
        const cap = new THREE.Mesh(
          new THREE.BoxGeometry(0.8, 0.2, 0.82),
          new THREE.MeshStandardMaterial({ color: 0x0f172a })
        );
        cap.position.y = 0.45;
        this.head.add(cap);
      }

      // Left Arm (with shoulder pivot)
      this.leftArmPivot = new THREE.Group();
      this.leftArmPivot.position.set(-0.7, 1.9, 0);
      this.leftArm = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.1, 0.4), shirtMat);
      this.leftArm.position.y = -0.55;
      this.leftArm.castShadow = true;
      this.leftArmPivot.add(this.leftArm);
      this.group.add(this.leftArmPivot);

      // Right Arm (with shoulder pivot)
      this.rightArmPivot = new THREE.Group();
      this.rightArmPivot.position.set(0.7, 1.9, 0);
      this.rightArm = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.1, 0.4), shirtMat);
      this.rightArm.position.y = -0.55;
      this.rightArm.castShadow = true;
      this.rightArmPivot.add(this.rightArm);
      this.group.add(this.rightArmPivot);

      // Coffee Mug (attached to right arm by default)
      this.mug = new THREE.Mesh(
        new THREE.CylinderGeometry(0.12, 0.12, 0.25, 12),
        new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 })
      );
      this.mug.position.set(0, -0.55, 0.25);
      this.mug.rotation.x = Math.PI / 2;
      this.rightArm.add(this.mug);

      // Smartphone HP (attached to left arm for walking & socializing)
      const phoneGroup = new THREE.Group();
      const phoneBody = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.32, 0.03),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.2, metalness: 0.8 })
      );
      const phoneScreen = new THREE.Mesh(
        new THREE.BoxGeometry(0.15, 0.28, 0.005),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8 }) // Glowing screen
      );
      phoneScreen.position.z = 0.016;
      phoneGroup.add(phoneBody);
      phoneGroup.add(phoneScreen);
      phoneGroup.position.set(0, -0.55, 0.22);
      phoneGroup.rotation.x = Math.PI / 4;
      phoneGroup.visible = false;
      this.phone = phoneGroup;
      this.leftArm.add(this.phone);

      const shoeMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4 });

      // Left Leg (thigh with hip pivot + knee joint + shoe)
      this.leftLegPivot = new THREE.Group();
      this.leftLegPivot.position.set(-0.28, 0.8, 0);
      this.leftThigh = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.42), pantsMat);
      this.leftThigh.position.y = -0.21;
      this.leftThigh.castShadow = true;
      this.leftLegPivot.add(this.leftThigh);

      this.leftKneePivot = new THREE.Group();
      this.leftKneePivot.position.set(0, -0.42, 0);
      this.leftShin = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.42, 0.40), pantsMat);
      this.leftShin.position.y = -0.21;
      this.leftShin.castShadow = true;
      this.leftKneePivot.add(this.leftShin);

      const leftShoe = new THREE.Mesh(new THREE.BoxGeometry(0.41, 0.12, 0.46), shoeMat);
      leftShoe.position.set(0, -0.38, 0.03);
      leftShoe.castShadow = true;
      this.leftKneePivot.add(leftShoe);

      this.leftLegPivot.add(this.leftKneePivot);
      this.leftLeg = this.leftThigh;
      this.group.add(this.leftLegPivot);

      // Right Leg (thigh with hip pivot + knee joint + shoe)
      this.rightLegPivot = new THREE.Group();
      this.rightLegPivot.position.set(0.28, 0.8, 0);
      this.rightThigh = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.42), pantsMat);
      this.rightThigh.position.y = -0.21;
      this.rightThigh.castShadow = true;
      this.rightLegPivot.add(this.rightThigh);

      this.rightKneePivot = new THREE.Group();
      this.rightKneePivot.position.set(0, -0.42, 0);
      this.rightShin = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.42, 0.40), pantsMat);
      this.rightShin.position.y = -0.21;
      this.rightShin.castShadow = true;
      this.rightKneePivot.add(this.rightShin);

      const rightShoe = new THREE.Mesh(new THREE.BoxGeometry(0.41, 0.12, 0.46), shoeMat);
      rightShoe.position.set(0, -0.38, 0.03);
      rightShoe.castShadow = true;
      this.rightKneePivot.add(rightShoe);

      this.rightLegPivot.add(this.rightKneePivot);
      this.rightLeg = this.rightThigh;
      this.group.add(this.rightLegPivot);
    }

    walkTo(destPos, onComplete) {
      this.isWalking = true;
      this.walkStart.copy(this.group.position);
      this.walkEnd.copy(destPos);
      this.walkProgress = 0;
      this.onWalkComplete = onComplete;

      // Face direction of movement
      const dir = new THREE.Vector3().subVectors(destPos, this.walkStart).normalize();
      if (dir.lengthSq() > 0.0001) {
        this.group.rotation.y = Math.atan2(dir.x, dir.z);
      }
    }

    walkPath(points, onComplete) {
      if (!points || points.length === 0) {
        if (onComplete) onComplete();
        return;
      }
      this.pathQueue = points.map(p => p.clone());
      this.onPathComplete = onComplete;
      this.stepNextPath();
    }

    stepNextPath() {
      if (!this.pathQueue || this.pathQueue.length === 0) {
        if (this.onPathComplete) {
          const cb = this.onPathComplete;
          this.onPathComplete = null;
          cb();
        }
        return;
      }
      const nextTarget = this.pathQueue.shift();
      if (this.group.position.distanceTo(nextTarget) < 0.25) {
        this.stepNextPath();
        return;
      }
      this.walkTo(nextTarget, () => {
        this.stepNextPath();
      });
    }

    startSocialGreeting() {
      // Rutinitas ngopi SANTAI tidak boleh menimpa perintah atau urusan manager:
      // kalau bot sedang jalan ke meja kerja / melapor / jalan pulang, panggilan
      // ini akan memutus walkPath yang sedang berjalan — objek 3D nyasar lalu
      // berhenti di tempat yang salah (keluhan "diam di tempat").
      if (!this.coffeeRoutineActive || this.isSleeping) return;
      if (BUSY_STATES.includes(this.state)) return;

      this.leftLegPivot.rotation.x = 0;
      this.rightLegPivot.rotation.x = 0;
      this.rightArmPivot.rotation.x = 0;
      this.mug.visible = false;

      const allBots = window.bots || {};
      let targetBot = null;
      if (this.id === 'draven') {
        targetBot = (this.socialGreetingIndex % 2 === 0) ? allBots.darius : allBots.ahri;
      } else if (this.id === 'darius') {
        targetBot = (this.socialGreetingIndex % 2 === 0) ? allBots.ahri : allBots.draven;
      } else if (this.id === 'ahri') {
        targetBot = (this.socialGreetingIndex % 2 === 0) ? allBots.draven : allBots.darius;
      }
      this.socialGreetingIndex++;
      if (!targetBot) return;

      this.socialTarget = targetBot;
      this.routinePhase = 'WALKING_TO_SOCIAL';

      // Berdiri tegak, pegang kopi di tangan kanan dan HP di tangan kiri
      this.group.position.y = 0;
      this.leftLegPivot.rotation.x = 0;
      this.leftKneePivot.rotation.x = 0;
      this.rightLegPivot.rotation.x = 0;
      this.rightKneePivot.rotation.x = 0;
      this.mug.visible = true;
      this.phone.visible = true;
      this.leftArmPivot.rotation.x = -0.55;
      this.rightArmPivot.rotation.x = -0.35;

      const isSameDivision = (this.role === targetBot.role);
      const divLabel = isSameDivision ? 'rekan sesama divisi' : 'divisi lain';
      this.bubbleText = `☕📱 Keliling ke meja ${targetBot.name} bawa kopi & cek HP...`;
      updateBotHud(this.id, 'IDLE', `Keliling ke meja ${targetBot.name} (bawa kopi & HP)`);
      appendLog(`[KELILING BERSOSIAL] ${this.name} selesai 5 menit duduk ngopi, keliling ke meja ${targetBot.name} (${divLabel}) sambil pegang kopi dan HP!`, 'text-cyan');

      // Tentukan posisi berdiri dekat meja rekan kerja
      let standNear;
      if (targetBot.state === 'WORKING' && workstations[targetBot.id]) {
        standNear = workstations[targetBot.id].standPos.clone();
      } else {
        standNear = targetBot.group.position.clone();
        if (targetBot.id === 'ahri') {
          standNear.x += 1.4;
        } else if (targetBot.id === 'darius') {
          standNear.z += 1.3;
        } else {
          standNear.x -= 1.4;
        }
      }
      standNear.y = 0;

      const path = getNavigationPath(this.group.position, standNear);
      this.walkPath(path, () => {
        this.startSocializing();
      });
    }

    startSocializing() {
      if (!this.coffeeRoutineActive || this.isSleeping) return;
      if (BUSY_STATES.includes(this.state)) return;
      this.routinePhase = 'SOCIALIZING';
      this.socialTimer = 0;

      const target = this.socialTarget;
      if (!target) {
        this.moveToNextCoffeeTable();
        return;
      }

      // Hadap ke rekan kerja & pastikan kopi dan HP tetap dipegang
      const dir = new THREE.Vector3().subVectors(target.group.position, this.group.position).normalize();
      if (dir.lengthSq() > 0.001) {
        this.group.rotation.set(0, Math.atan2(dir.x, dir.z), 0);
      }
      this.mug.visible = true;
      this.phone.visible = true;
      this.leftArmPivot.rotation.x = -0.6;
      this.rightArmPivot.rotation.x = -0.35;

      let greeting = '';
      let reply = '';
      if (this.id === 'draven' && target.id === 'darius') {
        greeting = '☕📱 Halo Darius! Cek monitoring di HP semua server NOC hijau, kopinya mantap!';
        reply = '☕📱 Siap Draven! Latensi upstream aman di HP, ngobrol santai sejenak!';
      } else if (this.id === 'draven' && target.id === 'ahri') {
        greeting = '☕📱 Hai Ahri CS! Bandwidth dan jaringan NOC siap dukung tiket customer!';
        reply = '☕📱 Hai Draven! Terima kasih tim NOC, tiket customer beres semua sambil ngopi!';
      } else if (this.id === 'darius' && target.id === 'ahri') {
        greeting = '☕📱 Halo Ahri! Sistem portal stabil di HP user, gimana antrean CS pagi ini?';
        reply = '☕📱 Halo Darius! User puas banget, akses sistem super cepat!';
      } else if (this.id === 'darius' && target.id === 'draven') {
        greeting = '☕📱 Halo rekan Draven! Konfigurasi backup & switch selesai dideploy!';
        reply = '☕📱 Mantap Darius! Solid terus kolaborasi divisi NOC kita!';
      } else if (this.id === 'ahri' && target.id === 'draven') {
        greeting = '☕📱 Halo Draven NOC! Terima kasih support jaringannya, customer hepi!';
        reply = '☕📱 Sama-sama Ahri! Tim NOC selalu standby support tim CS!';
      } else if (this.id === 'ahri' && target.id === 'darius') {
        greeting = '☕📱 Hai Darius! Server stabil bikin support tiket 100% resolved!';
        reply = '☕📱 Senang mendengarnya Ahri! Semangat terus pelayanan CS!';
      } else {
        greeting = `☕📱 Halo ${target.name}! Koordinasi tugas lancar sambil ngopi ya!`;
        reply = `☕📱 Halo ${this.name}! Semua sistem aman dan terkendali!`;
      }

      this.bubbleText = greeting;
      target.bubbleText = reply;
      updateBotHud(this.id, 'IDLE', `Ngobrol santai dengan ${target.name} (bawa kopi & HP)`);
      appendLog(`[OBROLAN] ${this.name}: "${greeting}"`, 'text-emerald');
      appendLog(`[OBROLAN] ${target.name}: "${reply}"`, 'text-blue');
    }

    moveToNextCoffeeTable() {
      if (!this.coffeeRoutineActive || this.isSleeping) return;
      if (BUSY_STATES.includes(this.state)) return;
      this.routinePhase = 'WALKING_TO_COFFEE';

      this.group.position.y = 0;
      this.leftLegPivot.rotation.x = 0;
      this.leftKneePivot.rotation.x = 0;
      this.rightLegPivot.rotation.x = 0;
      this.rightKneePivot.rotation.x = 0;
      this.mug.visible = true;
      this.phone.visible = true;
      this.leftArmPivot.rotation.x = -0.55;
      this.rightArmPivot.rotation.x = -0.35;
      this.head.rotation.y = 0;

      // Cari meja kopi di ruangan lain
      const curRoom = this.coffeeSpot ? this.coffeeSpot.room : '';
      const candidateSpots = coffeeLoungeSpots.filter(s => s.room !== curRoom);
      const nextSpot = candidateSpots.length > 0
        ? candidateSpots[Math.floor(Math.random() * candidateSpots.length)]
        : coffeeLoungeSpots[Math.floor(Math.random() * coffeeLoungeSpots.length)];

      this.coffeeSpot = nextSpot;
      const cleanName = nextSpot.tableName.split('(')[0].trim();
      this.bubbleText = `☕📱 Pindah ke ${cleanName} bawa kopi & HP...`;
      updateBotHud(this.id, 'IDLE', `Pindah ke ${cleanName}`);
      appendLog(`[ROTASI NGOPI] ${this.name} berjalan pindah meja santai ngopi ke ${cleanName} (${nextSpot.room.toUpperCase()}) sambil bawa kopi & HP`, 'text-yellow');

      const path = getNavigationPath(this.group.position, nextSpot.seatPos);
      this.walkPath(path, () => {
        this.sitAtCoffeeTable(nextSpot);
      });
    }

    sitAtCoffeeTable(spot) {
      if (!this.coffeeRoutineActive || this.isSleeping) return;
      if (BUSY_STATES.includes(this.state)) return;
      if (this.isWalking) return; // jangan telepos pose selagi masih berjalan
      this.routinePhase = 'COFFEE_SIT';
      this.coffeeSpot = spot;
      this.coffeeTimer = 0;

      this.group.position.copy(spot.seatPos);
      this.group.rotation.set(0, spot.rotY, 0);
      this.leftLegPivot.rotation.x = -Math.PI / 2;
      this.leftKneePivot.rotation.x = Math.PI / 2;
      this.rightLegPivot.rotation.x = -Math.PI / 2;
      this.rightKneePivot.rotation.x = Math.PI / 2;
      this.leftArmPivot.rotation.x = -0.3;
      this.rightArmPivot.rotation.x = -0.3;
      this.mug.visible = true;
      this.phone.visible = false; // Simpan HP di meja saat duduk santai

      const cleanName = spot.tableName.split('(')[0].trim();
      this.bubbleText = `Santai ngopi di ${cleanName}...`;
      // WAJIB: state harus jadi IDLE. Tanpa ini, pemanggil yang men-set
      // state sementara (mis. WALKING_TO_COFFEE di finishTask) membuat bot
      // "nyangkut" — sudah sampai di kursi tapi HUD/blok update masih
      // menganggap dia berjalan, dan bot tampak diam di tempat.
      this.state = 'IDLE';
      updateBotHud(this.id, 'IDLE', `Duduk santai ngopi di ${cleanName}`);
    }

    goToSleep() {
      this.state = 'IDLE';
      this.isSleeping = true;
      this.coffeeRoutineActive = false;
      this.pathQueue = [];
      this.onPathComplete = null;
      this.isWalking = false;
      this.mug.visible = false;
      this.phone.visible = false;
      this.bubbleText = '🌙 Zzz... Istirahat tidur di kasur';
      this.group.position.copy(bunkPositions[this.id].layPos);
      this.group.rotation.set(0, 0, -Math.PI / 2);
      this.leftLegPivot.rotation.x = 0;
      this.leftKneePivot.rotation.x = 0;
      this.rightLegPivot.rotation.x = 0;
      this.rightKneePivot.rotation.x = 0;
      this.leftArmPivot.rotation.x = 0;
      this.rightArmPivot.rotation.x = 0;
    }

    visitManager() {
      // Simulasi: bot berjalan santai ke ruangan Manager "Bos Galak" untuk melaporkan
      // hasil tugas, berhenti 4 detik, lalu kembali ke jadwal ruang masing-masing.
      if (this.state === 'WORKING' || this.state === 'RECEIVING_TASK' || this.state === 'WALKING_TO_WORK') return;
      // Sudah dalam urusan manager (lapor atau jalan pulang) — jangan dipotong
      // agar urutan lapor -> jalan balik tidak terputus.
      if (this.state === 'WALKING_TO_MANAGER' || this.state === 'REPORTING_TO_MANAGER' || this.state === 'WALKING_BACK_HOME') return;
      if (this.reportCooldown) return;

      this.reportCooldown = true;
      setTimeout(() => { this.reportCooldown = false; }, 15000);

      const mgrReportPos = MANAGER_REPORT_SPOT.clone();
      const navPath = getNavigationPath(this.group.position, mgrReportPos);
      this.coffeeRoutineActive = false;
      // WAJIB: batalkan perjalanan biasa yang sedang berjalan (mis. WALKING_TO_COFFEE
      // yang baru dimulai finishTask). Tanpa cancel ini, guard isWalking di bawah
      // akan menolak lapor — bot diam di meja dan chat hasil tetap terkirim
      // (persis keluhan "diberi perintah tapi objek 3D tidak bergerak").
      this.pathQueue = [];
      this.onPathComplete = null;
      this.isWalking = false;
      this.walkProgress = 1;
      this.mug.visible = false;
      this.phone.visible = false;
      this.state = 'WALKING_TO_MANAGER';
      this.actionText = '🚶 Menuju ruangan Manager...';
      appendLog(`[MANAGER] ${this.name} berjalan santai ke ruangan Manager untuk melapor.`, 'text-purple');

      this.walkPath(navPath, () => {
        this.state = 'REPORTING_TO_MANAGER';
        this.group.position.copy(mgrReportPos);
        this.group.rotation.set(0, 0, 0); // Hadap meja manager (utara)
        this.leftLegPivot.rotation.x = 0;
        this.leftKneePivot.rotation.x = 0;
        this.rightLegPivot.rotation.x = 0;
        this.rightKneePivot.rotation.x = 0;
        // Jeda ~3 detik melapor di ruang manager, lalu JALAN KEMBALI ke tempat semula.
        this.state = 'REPORTING_TO_MANAGER';
        this.reportTimer = 0;
        this.reportStartedAt = performance.now();
        this.actionText = '👔 Melapor ke Bos Galak...';
        this.bubbleText = '👔 Laporan hasil tugas ke Bos Galak';
        appendLog(`[MANAGER] ${this.name} melapor ke Bos Galak di ruangan manager.`, 'text-purple');

        // Bot sudah MASUK ruangan manager: balasan hasil tugasnya boleh tampil di chat.
        if (window.flushManagerReply) window.flushManagerReply(this.id);
      });
    }

    startWorking(taskText) {
      this.currentTask = taskText;
      this.coffeeRoutineActive = false;
      this.pathQueue = [];
      this.onPathComplete = null;
      this.isWalking = false;
      this.mug.visible = false; // Simpan cangkir kopi
      this.phone.visible = false; // Simpan HP
      this.eyeWide = 0; // Reset emote mata

      // JEDA 2 DETIK: bot membaca tugas dari chat perintah, lalu tampilkan emote mata
      // (indikasi "sudah lihat tugasnya"), baru lanjut jalan ke meja kerja.
      this.state = 'RECEIVING_TASK';
      this.actionText = '👀 Membaca tugas baru...';
      appendLog(`[TRANSITION] ${this.name} membaca tugas: "${taskText}"...`, 'text-yellow');

      setTimeout(() => {
        if (this.currentTask !== taskText) return; // tugas diganti / dibatalkan
        this.eyeWide = 1.0;
        sfx.playEyesReaction();
        appendLog(`[TRANSITION] ${this.name} 👀 (emote mata muncul — siap kerja)`, 'text-yellow');

        // Tunggu sebentar untuk emote mata terlihat, lalu lanjut jalan ke meja kerja.
        setTimeout(() => {
          if (this.currentTask !== taskText) return;
          this.eyeWide = 0;
          this._beginWalkToWork(taskText);
        }, 700);
      }, 2000);
    }

    _beginWalkToWork(taskText) {
      // If sleeping in bed, WAKE UP IMMEDIATELY!
      if (this.isSleeping) {
        this.isSleeping = false;
        // Wake up! Stand up beside bed
        this.group.rotation.set(0, 0, 0);
        this.group.position.copy(bunkPositions[this.id].standPos);
        this.leftLegPivot.rotation.x = 0;
        this.leftKneePivot.rotation.x = 0;
        this.rightLegPivot.rotation.x = 0;
        this.rightKneePivot.rotation.x = 0;
        this.leftArmPivot.rotation.x = 0;
        this.rightArmPivot.rotation.x = 0;
        appendLog(`[JADWAL WITA] ${this.name} bangun dari kasur untuk laksanakan tugas!`, 'text-cyan');
      }

      // Check distance to workstation seat
      const currentDist = this.group.position.distanceTo(workstations[this.id].seatPos);
      if (currentDist < 1.6) {
        // Already at desk (e.g. 08.00-12.00 or 13.00-17.00 schedule)!
        this.state = 'WORKING';
        this.group.position.copy(workstations[this.id].seatPos);
        this.group.rotation.set(0, Math.PI, 0); // Face monitor
        this.leftLegPivot.rotation.x = -Math.PI / 2;
        this.leftKneePivot.rotation.x = Math.PI / 2;
        this.rightLegPivot.rotation.x = -Math.PI / 2;
        this.rightKneePivot.rotation.x = Math.PI / 2;
        this.leftArmPivot.rotation.x = -Math.PI / 2.3;
        this.rightArmPivot.rotation.x = -Math.PI / 2.3;
        this.actionText = `⚡ Bekerja: ${taskText.substring(0, 32)}...`;
        if (window.updateRoomLighting) window.updateRoomLighting();
      } else {
        // Walk from lounge, pantry or bedroom to workstation via navigation path
        this.state = 'WALKING_TO_WORK';
        this.bubbleText = 'Menuju meja kerja...';
        if (window.updateRoomLighting) window.updateRoomLighting();
      const targetPos = workstations[this.id].standPos;
      const navPath = getNavigationPath(this.group.position, targetPos);
      const done = () => {
        this.state = 'WORKING';
        this.group.position.copy(workstations[this.id].seatPos);
        this.group.rotation.set(0, Math.PI, 0); // Face monitor
        this.leftLegPivot.rotation.x = -Math.PI / 2;
        this.leftKneePivot.rotation.x = Math.PI / 2;
        this.rightLegPivot.rotation.x = -Math.PI / 2;
        this.rightKneePivot.rotation.x = Math.PI / 2;
        this.leftArmPivot.rotation.x = -Math.PI / 2.3;
        this.rightArmPivot.rotation.x = -Math.PI / 2.3;
        this.bubbleText = `⚡ Sibuk mengetik: ${taskText.substring(0, 24)}...`;
        this.actionText = `⚡ Bekerja: ${taskText.substring(0, 32)}...`;
        if (window.updateRoomLighting) window.updateRoomLighting();

        // FINISHED bisa sudah tiba selagi bot masih berjalan ke meja (chat
        // terkirim lebih dulu daripada jalan). Tuntaskan sekarang supaya
        // finishTask() tidak pernah dipanggil di tengah jalan (itu yang
        // membuat objek 3D loncat lalu berhenti setengah jalan).
        if (this._finishQueued) {
          this._finishQueued = false;
          setTimeout(() => {
            if (this.currentTask === taskText) {
              this.finishTask();
              setTimeout(() => this.visitManager(), 400);
            }
          }, 300);
        }
      };

      // Kalau path kosong (bot sudah dekat meja), langsung duduk bekerja.
      if (navPath.length === 0) {
        done();
      } else {
        this.walkPath(navPath, done);
      }
      }
    }

    finishTask() {
      this.currentTask = null;
      // Tuntaskan sisa perjalanan lebih dulu: kalau bot masih berjalan saat
      // finishTask() dipanggil, isWalking harus dimatikan supaya walkTo/lerp
      // tidak lagi menimpa posisi di frame berikutnya (objek 3D berhenti
      // setengah jalan walau chat hasil sudah terkirim).
      this.isWalking = false;
      this.pathQueue = [];
      this.onPathComplete = null;
      this.walkProgress = 1;
      this.leftLegPivot.rotation.x = 0;
      this.leftKneePivot.rotation.x = 0;
      this.rightLegPivot.rotation.x = 0;
      this.rightKneePivot.rotation.x = 0;

      const wita = getWitaInfo();
      const phase = wita.phase;

      if (phase === 'MORNING_DESK' || phase === 'AFTERNOON_DESK') {
        this.state = 'IDLE';
        this.coffeeRoutineActive = true;
        // JANGAN copy posisi (teleport) ke kursi lounge: bot harus terlihat
        // berjalan pulang. Kalau sudah dekat kursi, baru duduk langsung.
        const spot = this.coffeeSpot
          || coffeeLoungeSpots.find(s => s.room === workstations[this.id].room)
          || coffeeLoungeSpots[0];
        const dist = this.group.position.distanceTo(spot.seatPos);
        if (dist < 1.2) {
          this.sitAtCoffeeTable(spot);
        } else {
          this.state = 'WALKING_TO_COFFEE';
          this.bubbleText = 'Balik santai ngopi...';
          this.walkPath(getNavigationPath(this.group.position, spot.seatPos), () => {
            if (this.state === 'WALKING_TO_COFFEE') this.sitAtCoffeeTable(spot);
          });
        }
      } else if (phase === 'MORNING_WAKE') {
        // 07.30-08.00: Kembali ngobrol santai minum kopi di pantry
        this.state = 'WALKING_TO_PANTRY';
        this.bubbleText = 'Kembali ngobrol santai di pantry...';
        const target = eveningChatPositions[this.id];
        this.walkPath(getNavigationPath(this.group.position, target.pos), () => {
          this.state = 'IDLE';
          this.mug.visible = true;
          this.phone.visible = false;
          this.group.rotation.y = target.rotY;
          this.bubbleText = SCHEDULE_PHASES.MORNING_WAKE.bubble;
          updateBotHud(this.id, 'IDLE', SCHEDULE_PHASES.MORNING_WAKE.actionText);
        });
      } else if (phase === 'LUNCH_PANTRY') {
        this.state = 'WALKING_TO_PANTRY';
        this.bubbleText = 'Kembali ke pantry untuk istirahat...';
        this.walkPath(getNavigationPath(this.group.position, this.homePantryPos), () => {
          this.state = 'IDLE';
          this.mug.visible = true;
          this.phone.visible = false;
          this.group.rotation.y = 0;
          this.bubbleText = SCHEDULE_PHASES.LUNCH_PANTRY.bubble;
          updateBotHud(this.id, 'IDLE', SCHEDULE_PHASES.LUNCH_PANTRY.actionText);
        });
      } else if (phase === 'EVENING_PANTRY') {
        this.state = 'WALKING_TO_PANTRY';
        this.bubbleText = 'Kembali ngobrol santai di pantry...';
        const target = eveningChatPositions[this.id];
        this.walkPath(getNavigationPath(this.group.position, target.pos), () => {
          this.state = 'IDLE';
          this.mug.visible = true;
          this.phone.visible = false;
          this.group.rotation.y = target.rotY;
          this.bubbleText = SCHEDULE_PHASES.EVENING_PANTRY.bubble;
          updateBotHud(this.id, 'IDLE', SCHEDULE_PHASES.EVENING_PANTRY.actionText);
        });
      } else if (phase === 'NIGHT_REST') {
        this.state = 'WALKING_TO_BUNK';
        this.bubbleText = 'Tugas selesai, kembali ke tempat tidur...';
        const standPos = bunkPositions[this.id].standPos;
        this.walkPath(getNavigationPath(this.group.position, standPos), () => {
          this.goToSleep();
          updateBotHud(this.id, 'IDLE', SCHEDULE_PHASES.NIGHT_REST.actionText);
          if (window.updateRoomLighting) window.updateRoomLighting();
        });
      }
      if (window.updateRoomLighting) window.updateRoomLighting();
    }

    update(delta) {
      // --- JEDA MELAPOR ~3 DETIK, LALU JALAN KEMBALI KE TEMPAT SEMULA ---
      // Tidak boleh teleport: bot harus terlihat berjalan normal pulang.
      // Timer pakai WALL CLOCK (performance.now()), bukan akumulasi delta:
      // delta sudah di-clamp 0.1s oleh stepSimulation supaya bot tidak
      // melompat saat frame drop, dan tab hidden membuat rAF/setInterval
      // ter-throttle jadi ~1 tick/detik — kalau jeda pakai akumulasi delta,
      // 3 detik jadi 30+ detik realtime dan bot terlihat "nyangkut" di
      // ruang manager.
      if (this.state === 'REPORTING_TO_MANAGER' && !this.isWalking) {
        const now = performance.now();
        if (!this.reportStartedAt) this.reportStartedAt = now;
        if (now - this.reportStartedAt >= 3000) {
          this.reportStartedAt = 0;
          this.reportTimer = 0;
          this.state = 'WALKING_BACK_HOME';
          this.actionText = '🚶 Kembali ke ruangan...';
          this.bubbleText = 'Selesai melapor, balik kerja...';
          appendLog(`[MANAGER] ${this.name} selesai melapor, jalan kembali ke tempat semula.`, 'text-purple');

          const wita = getWitaInfo();
          const phase = wita.phase;
          let backTarget = null;
          let onBackHome = null;

          if (phase === 'MORNING_DESK' || phase === 'AFTERNOON_DESK') {
            const spot = this.coffeeSpot
              || coffeeLoungeSpots.find(s => s.room === workstations[this.id].room)
              || coffeeLoungeSpots[0];
            backTarget = spot.seatPos;
            onBackHome = () => this.sitAtCoffeeTable(spot);
          } else if (phase === 'MORNING_WAKE' || phase === 'EVENING_PANTRY') {
            const target = eveningChatPositions[this.id];
            backTarget = target.pos;
            onBackHome = () => {
              this.state = 'IDLE';
              this.mug.visible = true;
              this.phone.visible = false;
              this.group.rotation.y = target.rotY;
              this.bubbleText = SCHEDULE_PHASES[phase].bubble;
              updateBotHud(this.id, 'IDLE', SCHEDULE_PHASES[phase].actionText);
            };
          } else if (phase === 'LUNCH_PANTRY') {
            backTarget = this.homePantryPos;
            onBackHome = () => {
              this.state = 'IDLE';
              this.mug.visible = true;
              this.phone.visible = false;
              this.group.rotation.y = 0;
              this.bubbleText = SCHEDULE_PHASES.LUNCH_PANTRY.bubble;
              updateBotHud(this.id, 'IDLE', SCHEDULE_PHASES.LUNCH_PANTRY.actionText);
            };
          } else if (phase === 'NIGHT_REST') {
            const standPos = bunkPositions[this.id].standPos;
            backTarget = standPos;
            onBackHome = () => {
              this.goToSleep();
              updateBotHud(this.id, 'IDLE', SCHEDULE_PHASES.NIGHT_REST.actionText);
              if (window.updateRoomLighting) window.updateRoomLighting();
            };
          } else {
            backTarget = workstations[this.id].seatPos;
            onBackHome = () => {
              this.state = 'IDLE';
              this.mug.visible = false;
              this.phone.visible = false;
              this.bubbleText = 'Siap menerima perintah.';
            };
          }

          const backPath = getNavigationPath(this.group.position, backTarget);
          if (backPath.length === 0) {
            // Sudah dekat target: langsung pindahkan pose (tanpa teleport jauh).
            onBackHome();
          } else {
            this.walkPath(backPath, () => {
              // Finalisasi state: sitAtCoffeeTable bisa early-return bila
              // coffeeRoutineActive sudah mati (mis. rutinitas dihentikan),
              // jadi state harus dipaksa IDLE di sini supaya bot tidak
              // tertahan di WALKING_BACK_HOME selamanya.
              onBackHome();
              if (this.state === 'WALKING_BACK_HOME') {
                this.state = 'IDLE';
                this.isWalking = false;
                this.pathQueue = [];
                this.onPathComplete = null;
                this.walkProgress = 1;
                updateBotHud(this.id, 'IDLE', 'Balik di posisi');
              }
            });
          }
        }
      }

      if (this.isWalking) {
        // Kecepatan jalan berbasis WAKTU (detik), bukan per-frame, supaya
        // bot tetap bergerak wajar walau frame rate turun dan tidak
        // "tertahan" di ambang pintu saat tab direfresh / berat render.
        this.walkProgress += this.walkSpeed * delta * 60;
        if (this.walkProgress >= 1) {
          this.walkProgress = 1;
          this.isWalking = false;
          this.group.position.copy(this.walkEnd);
          // reset limbs
          this.leftLegPivot.rotation.x = 0;
          this.leftKneePivot.rotation.x = 0;
          this.rightLegPivot.rotation.x = 0;
          this.rightKneePivot.rotation.x = 0;
          this.leftArmPivot.rotation.x = 0;
          this.rightArmPivot.rotation.x = 0;
          if (this.onWalkComplete) this.onWalkComplete();
        } else {
          // Lerp position
          this.group.position.lerpVectors(this.walkStart, this.walkEnd, this.walkProgress);

          // Procedural walk animation with knee lift
          this.walkClock += delta * 12;
          const legSwing = Math.sin(this.walkClock) * 0.65;
          this.leftLegPivot.rotation.x = legSwing;
          this.leftKneePivot.rotation.x = Math.max(0, -legSwing * 0.45);
          this.rightLegPivot.rotation.x = -legSwing;
          this.rightKneePivot.rotation.x = Math.max(0, legSwing * 0.45);

          if (this.routinePhase === 'WALKING_TO_SOCIAL' || this.routinePhase === 'WALKING_TO_COFFEE') {
            this.mug.visible = true;
            this.phone.visible = true;
            this.leftArmPivot.rotation.x = -0.55 + Math.sin(this.walkClock) * 0.12;
            this.rightArmPivot.rotation.x = -0.35 - Math.sin(this.walkClock) * 0.12;
          } else {
            this.leftArmPivot.rotation.x = -legSwing * 0.8;
            this.rightArmPivot.rotation.x = legSwing * 0.8;
          }

          // Torso bounce
          this.torso.position.y = 1.4 + Math.abs(Math.sin(this.walkClock)) * 0.08;
        }
      } else if (this.state === 'WORKING') {
        // Realistic sitting posture at workstation (knees bent 90 degrees under desk)
        this.leftLegPivot.rotation.x = -Math.PI / 2;
        this.leftKneePivot.rotation.x = Math.PI / 2;
        this.rightLegPivot.rotation.x = -Math.PI / 2;
        this.rightKneePivot.rotation.x = Math.PI / 2;
        this.mug.visible = false;
        this.phone.visible = false;

        // Typing animation
        this.idleClock += delta * 14;
        this.leftArmPivot.rotation.x = -Math.PI / 2.4 + Math.sin(this.idleClock) * 0.12;
        this.rightArmPivot.rotation.x = -Math.PI / 2.4 + Math.cos(this.idleClock) * 0.12;
        this.head.rotation.x = 0.12 + Math.sin(this.idleClock * 0.5) * 0.05;

        // Occasional typing sound effect
        if (Math.random() < 0.08) {
          sfx.playKeyboardClick();
        }
      } else if (this.state === 'IDLE') {
        this.idleClock += delta * 1.5;

        if (this.isSleeping) {
          // 20.00-08.00: Sleeping in bed, breathing rhythmically
          this.torso.position.y = 1.4 + Math.sin(this.idleClock * 1.2) * 0.02;
          this.head.position.y = 2.45 + Math.sin(this.idleClock * 1.2) * 0.01;
        } else if (this.coffeeRoutineActive && !this.isWalking) {
          if (this.routinePhase === 'COFFEE_SIT') {
            this.coffeeTimer += delta * 1000 * window.coffeeSpeedMultiplier;

            // Duduk santai di kursi meja ngopi & menyeruput kopi (lutut menekuk 90 derajat ke lantai)
            this.leftLegPivot.rotation.x = -Math.PI / 2;
            this.leftKneePivot.rotation.x = Math.PI / 2;
            this.rightLegPivot.rotation.x = -Math.PI / 2;
            this.rightKneePivot.rotation.x = Math.PI / 2;
            this.mug.visible = true;
            this.phone.visible = false;

            const sipCycle = Math.sin(this.idleClock * 0.8);
            if (sipCycle > 0.6) {
              this.rightArmPivot.rotation.x = -Math.PI / 1.7; // Angkat cangkir kopi
            } else {
              this.rightArmPivot.rotation.x = -0.3; // Santai dekat meja
            }
            this.head.rotation.y = Math.sin(this.idleClock * 0.4) * 0.2;

            const isAtDesk = !this.coffeeSpot || (this.coffeeSpot.id && this.coffeeSpot.id.startsWith('desk_'));
            if (isAtDesk) {
              this.bubbleText = 'Standby di meja kerja...';
              this.actionText = 'Meja Kerja';
            } else {
              const spotName = this.coffeeSpot.tableName.split('(')[0].trim();
              this.bubbleText = `Ngopi di ${spotName}...`;
              this.actionText = spotName;
            }

            if (this.coffeeTimer >= window.coffeeDurationMs) {
              this.startSocialGreeting();
            }
          } else if (this.routinePhase === 'SOCIALIZING') {
            this.socialTimer += delta * 1000 * window.coffeeSpeedMultiplier;

            // Gestur obrolan santai sambil pegang kopi dan HP
            this.mug.visible = true;
            this.phone.visible = true;
            this.leftArmPivot.rotation.x = -0.6 + Math.sin(this.idleClock * 2.5) * 0.15; // Cek & gesture HP
            this.rightArmPivot.rotation.x = -0.35 + Math.sin(this.idleClock * 1.8) * 0.2; // Bawa cangkir kopi
            this.head.rotation.y = Math.sin(this.idleClock * 2.0) * 0.18;

            if (this.socialTimer >= 20000) { // 20 detik ngobrol
              this.moveToNextCoffeeTable();
            }
          }
        } else {
          const wita = getWitaInfo();
          if (wita.phase === 'MORNING_DESK') {
            // 08.00-12.00: Sitting relaxed at desk, head turns, no typing
            this.torso.position.y = 1.4 + Math.sin(this.idleClock * 0.8) * 0.015;
            this.head.rotation.y = Math.sin(this.idleClock * 0.5) * 0.22;
            this.head.rotation.x = 0.05 + Math.sin(this.idleClock * 0.7) * 0.04;
          } else if (wita.phase === 'AFTERNOON_DESK') {
            // 13.00-17.00: Sitting at desk with coffee mug, sipping occasionally
            this.torso.position.y = 1.4 + Math.sin(this.idleClock * 0.8) * 0.015;
            const sipPhase = Math.sin(this.idleClock * 0.7);
            if (sipPhase > 0.6) {
              this.rightArmPivot.rotation.x = -Math.PI / 1.7; // Raise coffee to mouth
            } else {
              this.rightArmPivot.rotation.x = -0.3; // Resting near desk
            }
          } else if (wita.phase === 'EVENING_PANTRY' || wita.phase === 'MORNING_WAKE') {
            // 17.00-21.00 & 07.30-08.00: Conversational gestures in pantry while chatting and sipping coffee
            this.torso.position.y = 1.4 + Math.sin(this.idleClock * 2.0) * 0.02;
            this.leftArmPivot.rotation.x = Math.sin(this.idleClock * 2.2) * 0.35;
            this.rightArmPivot.rotation.x = -0.35 - Math.cos(this.idleClock * 2.0) * 0.25; // Holding coffee mug
            this.head.rotation.x = Math.sin(this.idleClock * 2.8) * 0.12;
            this.head.rotation.y = Math.sin(this.idleClock * 1.4) * 0.18;
          } else {
            // 12.00-13.00: Lunch pantry relax
            this.torso.position.y = 1.4 + Math.sin(this.idleClock) * 0.02;
            this.head.position.y = 2.45 + Math.sin(this.idleClock) * 0.02;
            const sipPhase = Math.sin(this.idleClock * 0.8);
            if (sipPhase > 0.7) {
              this.rightArmPivot.rotation.x = -Math.PI / 1.7;
            } else {
              this.rightArmPivot.rotation.x = 0;
            }
          }
        }
      }
    }
  }

  // --- INITIALIZE ROBLOX BOTS ---
  const bots = {
    draven: new RobloxCharacter(
      'draven',
      'NOC Draven',
      '@ntbdev_dravenbot',
      'Network Operations Center',
      0xef4444, // Red
      new THREE.Vector3(-15.6, 0, 3.4) // Ruang Pantry (barat)
    ),
    ahri: new RobloxCharacter(
      'ahri',
      'CS Ahri',
      '@ntbdev_ahribot',
      'Customer Support',
      0xec4899, // Pink
      new THREE.Vector3(-12.4, 0, 8.4) // Ruang Pantry coffee counter
    ),
    darius: new RobloxCharacter(
      'darius',
      'NOC Darius',
      '@ntbdev_dariusbot',
      'System Reliability',
      0x3b82f6, // Blue
      new THREE.Vector3(-15.6, 0, 9.2) // Ruang Pantry near table
    )
  };
  window.bots = bots;
  window.workstations = workstations;

  // Tempatkan bot di meja santai ngopi ruangan masing-masing
  bots.draven.sitAtCoffeeTable(coffeeLoungeSpots[0]); // NOC Draven spot
  bots.darius.sitAtCoffeeTable(coffeeLoungeSpots[1]); // NOC Darius spot
  bots.ahri.sitAtCoffeeTable(coffeeLoungeSpots[2]);   // CS Ahri spot

  // Fungsi trigger rotasi uji coba untuk developer / testing
  window.triggerCoffeeRoutine = function(botId) {
    const targetBots = botId ? [bots[botId]] : Object.values(bots);
    targetBots.forEach(bot => {
      if (!bot) return;
      if (bot.routinePhase === 'COFFEE_SIT') {
        bot.coffeeTimer = window.coffeeDurationMs;
        bot.startSocialGreeting();
      } else if (bot.routinePhase === 'SOCIALIZING') {
        bot.moveToNextCoffeeTable();
      } else if (bot.routinePhase === 'WALKING_TO_SOCIAL' || bot.routinePhase === 'WALKING_TO_COFFEE') {
        bot.walkProgress = 0.99;
      }
    });
  };

  // --- 3D FLOATING NAMEPLATE (nama + posisi pekerjaan di atas kepala) ---
  function updateOverlays() {
    overlaysContainer.innerHTML = '';
    const container = renderer.domElement;
    const tempV = new THREE.Vector3();

    // --- NAMEPLATE MANAGER "BOS GALAK" (di meja manager) ---
    tempV.set(7.0, 2.6, 5.5);
    tempV.project(camera);
    if (tempV.z <= 1) {
      const mx = (tempV.x * 0.5 + 0.5) * container.clientWidth;
      const my = (-(tempV.y * 0.5) + 0.5) * container.clientHeight;
      const mgrEl = document.createElement('div');
      mgrEl.className = 'character-nameplate nameplate-manager';
      mgrEl.style.left = `${mx}px`;
      mgrEl.style.top = `${my}px`;
      mgrEl.innerHTML = `
        <span class="np-name">👔 Bos Galak</span>
        <span class="np-role">Manager — Penerima Laporan</span>
      `;
      overlaysContainer.appendChild(mgrEl);
    }

    Object.values(bots).forEach((bot) => {
      // --- NAME + ROLE NAMEPLATE (SELALU tampil di atas kepala) ---
      tempV.setFromMatrixPosition(bot.head.matrixWorld);
      tempV.y += 1.5;
      tempV.project(camera);

      if (tempV.z <= 1) {
        const nx = (tempV.x * 0.5 + 0.5) * container.clientWidth;
        const ny = (-(tempV.y * 0.5) + 0.5) * container.clientHeight;

        const plateEl = document.createElement('div');
        plateEl.className = `character-nameplate nameplate-${bot.id}`;
        plateEl.style.left = `${nx}px`;
        plateEl.style.top = `${ny}px`;

        const roleText = bot.currentTask
          ? `⚡ ${bot.currentTask}`
          : (bot.actionText || bot.role || '');
        const eyeEmote = bot.eyeWide > 0 ? '<span class="np-eyes">👀</span>' : '';
        plateEl.innerHTML = `
          <span class="np-name">${eyeEmote}${bot.name}</span>
          <span class="np-role">${roleText}</span>
        `;
        overlaysContainer.appendChild(plateEl);
      }
    });
  }

  function applyActiveSchedule(force = false) {
    const wita = getWitaInfo();
    const phaseCfg = SCHEDULE_PHASES[wita.phase];

    Object.values(bots).forEach(bot => {
      // Don't interrupt bots that are currently executing an urgent task or manager report!
      if (bot.state === 'WORKING' || bot.state === 'WALKING_TO_WORK' ||
          bot.state === 'WALKING_TO_MANAGER' || bot.state === 'REPORTING_TO_MANAGER' ||
          bot.state === 'RECEIVING_TASK') {
        return;
      }

      if (wita.phase === 'MORNING_WAKE') {
        // 07.30-08.00: Baru bangun tidur, berkumpul di pantry ngobrol santai sambil minum kopi
        bot.isSleeping = false;
        bot.state = 'IDLE';
        bot.coffeeRoutineActive = false;
        bot.group.rotation.set(0, 0, 0);
        bot.group.position.copy(eveningChatPositions[bot.id].pos);
        bot.group.rotation.y = eveningChatPositions[bot.id].rotY;
        bot.leftLegPivot.rotation.x = 0;
        bot.leftKneePivot.rotation.x = 0;
        bot.rightLegPivot.rotation.x = 0;
        bot.rightKneePivot.rotation.x = 0;
        bot.leftArmPivot.rotation.x = -0.2;
        bot.rightArmPivot.rotation.x = -0.4; // Pegang cangkir kopi
        bot.mug.visible = true;
        bot.phone.visible = false;
        bot.bubbleText = phaseCfg.bubble;
        updateBotHud(bot.id, 'IDLE', phaseCfg.actionText);
      } else if (wita.phase === 'MORNING_DESK' || wita.phase === 'AFTERNOON_DESK') {
        // 08.00-12.00 & 13.00-17.00: Standby duduk di meja santai ngopi ruangan (bukan di meja kerja)
        // Duduk santai minum kopi 5 menit, lalu keliling bersosial ke meja rekan kerja bawa kopi & HP
        bot.isSleeping = false;
        bot.state = 'IDLE';
        bot.group.rotation.set(0, 0, 0);
        bot.coffeeRoutineActive = true;
        bot.routinePhase = 'COFFEE_SIT';
        bot.coffeeTimer = 0;
        bot.phone.visible = false;

        const homeSpot = coffeeLoungeSpots.find(s => s.id === `noc_draven` && bot.id === 'draven')
          || coffeeLoungeSpots.find(s => s.id === `noc_darius` && bot.id === 'darius')
          || coffeeLoungeSpots.find(s => s.id === `cs_ahri` && bot.id === 'ahri')
          || coffeeLoungeSpots.find(s => s.room === workstations[bot.id].room)
          || coffeeLoungeSpots[0];
        bot.coffeeSpot = homeSpot;
        bot.group.position.copy(homeSpot.seatPos);
        bot.group.rotation.set(0, homeSpot.rotY, 0); // Menghadap meja ngopi
        bot.leftLegPivot.rotation.x = -Math.PI / 2;
        bot.leftKneePivot.rotation.x = Math.PI / 2;
        bot.rightLegPivot.rotation.x = -Math.PI / 2;
        bot.rightKneePivot.rotation.x = Math.PI / 2;
        bot.leftArmPivot.rotation.x = -0.3;
        bot.rightArmPivot.rotation.x = -0.3;
        bot.mug.visible = true;

        const cleanSpotName = homeSpot.tableName.split('(')[0].trim();
        bot.bubbleText = `Standby ngopi di ${cleanSpotName}...`;
        bot.actionText = cleanSpotName;
        updateBotHud(bot.id, 'IDLE', `Standby ngopi di ${cleanSpotName}`);
      } else if (wita.phase === 'LUNCH_PANTRY') {
        // 12.00-13.00: In pantry relaxing
        bot.isSleeping = false;
        bot.coffeeRoutineActive = false;
        bot.group.rotation.set(0, 0, 0);
        bot.group.position.copy(bot.homePantryPos);
        bot.group.rotation.y = 0;
        bot.leftLegPivot.rotation.x = 0;
        bot.leftKneePivot.rotation.x = 0;
        bot.rightLegPivot.rotation.x = 0;
        bot.rightKneePivot.rotation.x = 0;
        bot.leftArmPivot.rotation.x = 0;
        bot.rightArmPivot.rotation.x = 0;
        bot.mug.visible = true;
        bot.phone.visible = false;
        bot.bubbleText = phaseCfg.bubble;
        updateBotHud(bot.id, 'IDLE', phaseCfg.actionText);
      } else if (wita.phase === 'EVENING_PANTRY') {
        // 17.00-20.00: Conversing together in pantry
        bot.isSleeping = false;
        bot.coffeeRoutineActive = false;
        bot.group.rotation.set(0, 0, 0);
        const chatPos = eveningChatPositions[bot.id];
        bot.group.position.copy(chatPos.pos);
        bot.group.rotation.y = chatPos.rotY;
        bot.leftLegPivot.rotation.x = 0;
        bot.leftKneePivot.rotation.x = 0;
        bot.rightLegPivot.rotation.x = 0;
        bot.rightKneePivot.rotation.x = 0;
        bot.mug.visible = true;
        bot.phone.visible = false;
        bot.bubbleText = phaseCfg.bubble;
        updateBotHud(bot.id, 'IDLE', phaseCfg.actionText);
      } else if (wita.phase === 'NIGHT_REST') {
        // 20.00-08.00: Sleeping in Bunk Bed Pods!
        bot.goToSleep();
        updateBotHud(bot.id, 'IDLE', phaseCfg.actionText);
      }
    });
  }

  let lastScheduleCheck = 0;
  function updateScheduleEngine(now) {
    if (now - lastScheduleCheck < 1000) return; // run once per second
    lastScheduleCheck = now;

    const wita = getWitaInfo();
    const timeEl = document.getElementById('scheduleTimeVal');
    const titleEl = document.getElementById('schedulePhaseTitle');
    const descEl = document.getElementById('scheduleDescText');

    if (timeEl) timeEl.textContent = `${wita.timeStr} WITA`;
    if (titleEl) titleEl.textContent = SCHEDULE_PHASES[wita.phase].badge;
    if (descEl) descEl.textContent = SCHEDULE_PHASES[wita.phase].desc;

    if (currentSchedulePhase !== wita.phase) {
      currentSchedulePhase = wita.phase;
      appendLog(`[JADWAL WITA] Transisi jam kerja: ${SCHEDULE_PHASES[wita.phase].badge} - ${SCHEDULE_PHASES[wita.phase].title}`, 'text-cyan');
      applyActiveSchedule(false);
      updateRoomLighting();
    } else {
      updateRoomLighting();
    }
  }

  // Bind Schedule Simulation Dropdown
  const scheduleSelect = document.getElementById('scheduleModeSelect');
  if (scheduleSelect) {
    scheduleSelect.addEventListener('change', (e) => {
      scheduleMode = e.target.value;
      const wita = getWitaInfo();
      currentSchedulePhase = wita.phase;
      appendLog(`[SIMULASI JADWAL] Mode diganti ke: ${scheduleSelect.options[scheduleSelect.selectedIndex].text}`, 'text-yellow');
      applyActiveSchedule(true);
      updateRoomLighting();
    });
  }

  // --- TELEGRAM CHAT UI & LOGIC ---
  const chatMessagesEl = document.getElementById('chatMessages');
  const chatForm = document.getElementById('chatForm');
  const chatInput = document.getElementById('chatInput');
  const termBody = document.getElementById('termBody');

  function appendLog(text, colorClass = 'text-dim') {
    const time = new Date().toLocaleTimeString();
    const line = document.createElement('div');
    line.className = `term-line ${colorClass}`;
    line.textContent = `[${time}] ${text}`;
    termBody.appendChild(line);
    termBody.scrollTop = termBody.scrollHeight;
  }

  async function deleteSingleMessage(msgId) {
    const row = document.getElementById(`msg-${msgId}`);
    if (row) {
      row.style.transition = 'all 0.25s ease';
      row.style.opacity = '0';
      row.style.transform = 'translateX(25px)';
      setTimeout(() => row.remove(), 250);
    }
    try {
      await fetch(`/api/chat/message/${encodeURIComponent(msgId)}`, { method: 'DELETE' });
      appendLog(`Pesan ${msgId} dihapus.`);
    } catch (err) {
      console.error('Failed to delete message:', err);
    }
  }

  async function clearAllChat() {
    if (!confirm('Bersihkan semua riwayat chat & perintah?')) return;
    chatMessagesEl.innerHTML = '<div style="text-align:center;padding:24px;color:rgba(255,255,255,0.4);font-size:0.82rem;">Riwayat chat telah dibersihkan.</div>';
    try {
      await fetch('/api/chat/clear', { method: 'POST' });
      appendLog('Seluruh riwayat chat perintah dibersihkan.', 'text-yellow');
    } catch (err) {
      console.error('Failed to clear chat:', err);
    }
  }

  function renderMessage(msg) {
    // Check if already rendered
    let el = document.getElementById(`msg-${msg.id}`);
    if (!el) {
      el = document.createElement('div');
      el.id = `msg-${msg.id}`;
      el.className = `chat-message-row ${msg.role === 'user' ? 'user-msg' : msg.role === 'bot' ? 'bot-msg' : 'system-msg'}`;
      if (msg.botId) {
        el.classList.add(`bot-${msg.botId}`);
      }

      let headerHtml = '';
      if (msg.role !== 'user') {
        headerHtml = `<div class="bubble-sender">${msg.sender} <span style="font-weight:400;opacity:0.6">${msg.handle}</span></div>`;
      }

      el.innerHTML = `<div class="chat-bubble"><button class="bubble-delete-btn" data-msg-id="${msg.id}" title="Hapus pesan ini">✕</button>${headerHtml}<div class="bubble-text">${escapeHtml(msg.text)}</div><div class="bubble-time">${msg.timestamp}</div></div><div class="reaction-container" id="reactions-${msg.id}"></div>`;

      const delBtn = el.querySelector('.bubble-delete-btn');
      if (delBtn) {
        delBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          deleteSingleMessage(msg.id);
        });
      }

      chatMessagesEl.appendChild(el);
      chatMessagesEl.scrollTop = chatMessagesEl.scrollHeight;
    }

    // Update reactions
    const reactContainer = el.querySelector('.reaction-container');
    if (reactContainer && msg.reactions) {
      reactContainer.innerHTML = '';
      Object.entries(msg.reactions).forEach(([emoji, count]) => {
        if (count > 0) {
          const pill = document.createElement('span');
          pill.className = `reaction-pill ${emoji === '👀' ? 'pulse-eyes' : emoji === '✅' ? 'done-check' : ''}`;
          pill.textContent = `${emoji} ${count > 1 ? count : ''}`;
          reactContainer.appendChild(pill);
        }
      });
    }
  }

  // --- ANTREAN BALASAN BOT ---
  // Balasan hasil tugas bot 3D TIDAK langsung tampil di chat. Pesan ditahan di
  // antrean sampai objek 3D bot benar-benar masuk ruangan Manager (Bos Galak)
  // dan selesai melapor, baru balasan muncul di chat. Ini membuat urutan cerita
  // konsisten: bot kerja -> bot jalan ke manager -> balasan tampil.
  const pendingManagerReplies = {};

  function flushManagerReply(botId) {
    const queued = pendingManagerReplies[botId];
    if (!queued || queued.length === 0) return;
    delete pendingManagerReplies[botId];
    queued.forEach(msg => {
      renderMessage(msg);
      sfx.playSuccessChime();
      appendLog(`Balasan diterima dari ${msg.sender} (setelah melapor ke Bos Galak): ${msg.text.substring(0, 50)}...`, 'text-cyan');
      if (document.body.classList.contains('chat-collapsed')) {
        const botColor = (bots[msg.botId] && bots[msg.botId].data) ? bots[msg.botId].data.accentColor : '#3b82f6';
        showToast(msg.sender, msg.text, botColor);
        unreadCount++;
        updateChatBadge();
      }
    });
  }
  window.flushManagerReply = flushManagerReply;

  function escapeHtml(str) {
    return str.replace(/[&<>'"]/g, tag => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;'
    }[tag] || tag));
  }

  // --- MODE VIEW-ONLY (akun viewer) ---
  // Akun viewer hanya boleh MELIHAT aktivitas bot 3D & riwayat chat.
  // Semua kontrol tulis (kirim perintah, chip simulasi, hapus pesan,
  // clear chat) dihilangkan dari DOM supaya benar-benar tidak bisa dipakai.
  let isViewerMode = false;

  function applyViewerMode() {
    if (isViewerMode) return;
    isViewerMode = true;
    document.body.classList.add('viewer-mode');

    // Sembunyikan seluruh area penulisan perintah.
    const writeControls = [
      '#chatForm',            // form kirim perintah
      '.quick-chips-wrapper', // chip simulasi cepat
      '#chatClearBtn',        // tombol bersihkan semua chat
      '#floatingChatTrigger'  // tombol buka panel perintah
    ];
    writeControls.forEach(sel => {
      document.querySelectorAll(sel).forEach(el => { el.style.display = 'none'; });
    });

    // Sembunyikan tombol hapus per pesan (dibuat ulang tiap render).
    const hideDeleteButtons = () => {
      document.querySelectorAll('.bubble-delete-btn').forEach(btn => { btn.style.display = 'none'; });
    };
    hideDeleteButtons();
    const msgList = document.getElementById('chatMessages');
    if (msgList && window.MutationObserver) {
      new MutationObserver(hideDeleteButtons).observe(msgList, { childList: true, subtree: true });
    }

    // Tandai panel chat sebagai hanya-baca.
    const dock = document.getElementById('chatDock');
    if (dock && !document.getElementById('viewerBadge')) {
      const badge = document.createElement('div');
      badge.id = 'viewerBadge';
      badge.className = 'viewer-badge';
      badge.innerHTML = '👁️ MODE LIHAT SAJA — akun viewer tidak bisa mengirim perintah';
      dock.insertBefore(badge, dock.firstChild);
    }

    // Nonaktifkan teks placeholder input (kalau masih ter-render).
    const input = document.getElementById('chatInput');
    if (input) input.placeholder = 'Mode lihat saja — hanya admin yang bisa mengirim perintah';
  }

  // Tanyakan role sesi ke server. Viewer -> UI read-only. Admin -> tampilkan tombol User.
  // Tombol Admin sendiri selalu tampil di header; retry kalau fetch gagal sesaat.
  function loadSessionInfo(attempt) {
    fetch('/api/session', { cache: 'no-store' })
      .then(r => (r.ok ? r.json() : null))
      .then(s => {
        if (!s) {
          if (attempt < 3) setTimeout(() => loadSessionInfo(attempt + 1), 1200);
          return;
        }
        if (s.canCommand === false) {
          applyViewerMode();
        } else if (s.role === 'admin') {
          const btn = document.getElementById('userMgmtBtn');
          if (btn) btn.style.display = 'inline-flex';
        }
      })
      .catch(() => {
        if (attempt < 3) setTimeout(() => loadSessionInfo(attempt + 1), 1200);
      });
  }
  loadSessionInfo(0);

  // --- CONNECT TO BACKEND SSE (Server Sent Events) ---
  function connectEventStream() {
    const evtSource = new EventSource('/api/events');

    evtSource.addEventListener('init', (e) => {
      const data = JSON.parse(e.data);
      chatMessagesEl.innerHTML = '';
      data.history.forEach(renderMessage);
      appendLog('Sinkronisasi chat & status bot berhasil.', 'text-green');
    });

    let unreadCount = 0;
    function updateChatBadge() {
      const badge = document.getElementById('chatBadge');
      if (!badge) return;
      if (unreadCount > 0) {
        badge.textContent = unreadCount > 9 ? '9+' : unreadCount;
        badge.style.display = 'inline-block';
      } else {
        badge.style.display = 'none';
      }
    }

    function showToast(sender, text, botColor) {
      const container = document.getElementById('toastContainer');
      if (!container) return;
      const toast = document.createElement('div');
      toast.className = 'floating-toast';
      toast.style.borderColor = botColor || 'rgba(59, 130, 246, 0.5)';
      toast.innerHTML = `<span style="font-size:1.15rem;">💬</span> <div style="overflow:hidden;"><strong style="color:${botColor || '#38bdf8'}">${escapeHtml(sender)}:</strong> <span style="display:inline-block;max-width:260px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;vertical-align:bottom;margin-left:4px;">${escapeHtml(text)}</span></div>`;
      toast.onclick = () => {
        openChat();
        toast.remove();
      };
      container.appendChild(toast);
      setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateY(-12px)';
        setTimeout(() => toast.remove(), 320);
      }, 6000);
    }

    evtSource.addEventListener('chat_message', (e) => {
      const msg = JSON.parse(e.data);
      if (msg.role === 'bot') {
        // Tahan balasan bot sampai objek 3D-nya selesai melapor ke Bos Galak.
        if (!pendingManagerReplies[msg.botId]) pendingManagerReplies[msg.botId] = [];
        pendingManagerReplies[msg.botId].push(msg);
        appendLog(`[${msg.sender}] balasan diterima server, ditahan sampai bot melapor ke Manager...`, 'text-yellow');
        // Kalau bot sudah/hendak melapor (atau sudah ada di ruang manager),
        // flush segera supaya tidak ada balasan yang nyangkut.
        const bot = bots[msg.botId];
        if (bot && (bot.state === 'WALKING_TO_MANAGER' || bot.state === 'REPORTING_TO_MANAGER')) {
          flushManagerReply(msg.botId);
        }
        return;
      }
      renderMessage(msg);
      sfx.playPop();
      appendLog(`Pesan dikirim oleh ${msg.sender}: "${msg.text}"`);
    });

    evtSource.addEventListener('chat_cleared', () => {
      chatMessagesEl.innerHTML = '<div style="text-align:center;padding:24px;color:rgba(255,255,255,0.4);font-size:0.82rem;">Riwayat chat telah dibersihkan.</div>';
    });

    evtSource.addEventListener('message_deleted', (e) => {
      try {
        const { messageId } = JSON.parse(e.data);
        const row = document.getElementById(`msg-${messageId}`);
        if (row) {
          row.style.transition = 'all 0.25s ease';
          row.style.opacity = '0';
          setTimeout(() => row.remove(), 250);
        }
      } catch (err) {}
    });

    evtSource.addEventListener('message_reaction', (e) => {
      const { messageId, reactions } = JSON.parse(e.data);
      const msgRow = document.getElementById(`msg-${messageId}`);
      if (msgRow) {
        const reactContainer = msgRow.querySelector('.reaction-container');
        if (reactContainer) {
          reactContainer.innerHTML = '';
          Object.entries(reactions).forEach(([emoji, count]) => {
            const pill = document.createElement('span');
            pill.className = `reaction-pill ${emoji === '👀' ? 'pulse-eyes' : emoji === '✅' ? 'done-check' : ''}`;
            pill.textContent = `${emoji} ${count > 1 ? count : ''}`;
            reactContainer.appendChild(pill);
          });
        }
      }
      sfx.playEyesReaction();
    });

    evtSource.addEventListener('bot_state_change', (e) => {
      const { botId, state, bubbleText, currentTask, action } = JSON.parse(e.data);
      const bot = bots[botId];
      if (!bot) return;

      bot.bubbleText = bubbleText;

      if (state === 'WORKING') {
        bot.startWorking(currentTask || 'Perintah');
        updateBotHud(botId, 'WORKING', `Mengerjakan: ${(currentTask || 'Tugas').substring(0, 30)}...`);
        appendLog(`[TRANSITION] ${bot.name} menerima tugas baru dan mulai memproses: "${currentTask || 'Tugas'}"`, 'text-yellow');
        updateRoomLighting();
      } else if (state === 'FINISHED') {
        // FINISHED bisa tiba 2x (jalur /api/chat dan watcher Telegram sama-sama
        // broadcast). Juga bisa tiba saat bot MASIH jalan ke meja. Kalau
        // finishTask() dipanggil di tengah jalan, sitAtCoffeeTable() men-copy
        // posisi bot ke lounge sementara isWalking masih true — frame berikutnya
        // lerpVectors(walkStart, walkEnd) menimpa lagi: objek 3D loncat lalu
        // berhenti setengah jalan (chat tetap terkirim karena jalurnya terpisah).
        const reporting = ['WALKING_TO_MANAGER', 'REPORTING_TO_MANAGER', 'WALKING_BACK_HOME'].includes(bot.state);
        if (reporting) {
          // Sudah dalam urusan lapor/kembali — abaikan duplikat.
        } else if (bot.state === 'WORKING') {
          bot.finishTask();
          setTimeout(() => bot.visitManager(), 400);
        } else if (bot.state === 'RECEIVING_TASK' || bot.state === 'WALKING_TO_WORK') {
          if (bot.isWalking || bot.pathQueue?.length) {
            // Masih berjalan: tuntaskan SETELAH sampai meja (done() di
            // _beginWalkToWork memeriksa _finishQueued).
            bot._finishQueued = true;
          } else {
            bot.finishTask();
            setTimeout(() => bot.visitManager(), 400);
          }
        } else {
          bot.finishTask();
          setTimeout(() => bot.visitManager(), 400);
        }
        updateBotHud(botId, 'FINISHED', 'Tugas selesai, melapor ke Manager...');
        appendLog(`[TRANSITION] ${bot.name} menuntaskan tugas dan kembali ke posisi jadwal.`, 'text-green');
        updateRoomLighting();
      } else if (state === 'IDLE') {
        bot.bubbleText = null;
        updateBotHud(botId, 'IDLE', 'Standby...');
        updateRoomLighting();
      }
    });

    evtSource.onerror = () => {
      appendLog('Koneksi SSE terputus, mencoba rekoneksi dalam 3 detik...', 'text-draven');
      evtSource.close();
      setTimeout(connectEventStream, 3000);
    };
  }

  connectEventStream();

  // --- SEND CHAT ACTION & KEYBOARD LOGIC ---
  function autoResizeChatInput() {
    if (!chatInput) return;
    chatInput.style.height = 'auto';
    chatInput.style.height = `${Math.min(chatInput.scrollHeight, 120)}px`;
  }

  function sendChatMessage(text) {
    if (!text || !text.trim()) return;
    // Viewer tidak boleh mengirim perintah — server juga menolak (403),
    // ini guard sisi klien supaya UI tetap bersih.
    if (isViewerMode) {
      appendLog('Mode lihat saja: perintah hanya bisa dikirim oleh admin.', 'text-yellow');
      return;
    }

    fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: text.trim(),
        role: 'user'
      })
    })
      .then(res => res.json())
      .then(data => {
        chatInput.value = '';
        chatInput.style.height = '40px';
      })
      .catch(err => {
        appendLog(`Gagal mengirim pesan: ${err.message}`, 'text-draven');
      });
  }

  const isAndroidOrMobile = initDev.isAndroid || initDev.isMobile || ('ontouchstart' in window) || (window.innerWidth <= 768);

  if (chatInput) {
    chatInput.addEventListener('input', autoResizeChatInput);

    chatInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        // ALWAYS PREVENT AUTOMATIC SUBMISSION ON ENTER!
        // "Paksa harus gunakan button kirim/send untuk mulai kirim perintah ke bot."
        e.preventDefault();

        // Android View: Langsung tekan Enter untuk baris baru
        // Desktop View: Tekan Control+Enter / Shift+Enter / Enter untuk baris baru
        const start = chatInput.selectionStart;
        const end = chatInput.selectionEnd;
        const val = chatInput.value;
        chatInput.value = val.substring(0, start) + '\n' + val.substring(end);
        chatInput.selectionStart = chatInput.selectionEnd = start + 1;
        autoResizeChatInput();
      }
    });
  }

  // Pengiriman pesan DIPAKSA hanya melalui klik tombol Kirim (send button)
  if (chatForm) {
    chatForm.addEventListener('submit', (e) => {
      e.preventDefault();
      if (chatInput && chatInput.value.trim().length > 0) {
        sendChatMessage(chatInput.value);
        chatInput.value = '';
        chatInput.style.height = '42px';
      }
    });
  }

  // Quick Action Chips
  document.querySelectorAll('.action-chip').forEach(btn => {
    btn.addEventListener('click', () => {
      const prompt = btn.getAttribute('data-prompt');
      sendChatMessage(prompt);
    });
  });

  // Mention Tag Helpers
  document.querySelectorAll('.mention-tag').forEach(tag => {
    tag.addEventListener('click', () => {
      const mention = tag.getAttribute('data-tag');
      chatInput.value = `${mention} ${chatInput.value}`.trim() + ' ';
      chatInput.focus();
    });
  });

  // --- CAMERA PRESET CONTROLS ---
  document.querySelectorAll('.cam-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.cam-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const camKey = btn.getAttribute('data-cam');
      const preset = getCameraPreset(camKey);
      if (preset) {
        tweenCamera(preset.pos, preset.look, 1000);
        appendLog(`Kamera fokus diarahkan ke: ${btn.textContent.trim()}`);
      }
    });
  });

  // Focus bot on card click
  document.querySelectorAll('.bot-card').forEach(card => {
    card.addEventListener('click', () => {
      const botId = card.getAttribute('data-bot');
      focusCameraOnBot(botId);
    });
  });

  function focusCameraOnBot(botId) {
    // Saat Best View / Overview aktif, kamera TETAP: bot yang bergerak terlihat berjalan,
    // kamera tidak dipindah ke bot. Klik kartu bot tetap boleh fokus manual.
    if (isBestViewActive()) {
      appendLog(`Kamera terkunci di Best View — ${bot.name || botId} bergerak di layar tanpa pindah kamera.`, 'text-draven');
      return;
    }
    const preset = getCameraPreset(botId);
    if (preset) {
      document.querySelectorAll('.cam-btn').forEach(b => b.classList.remove('active'));
      const targetBtn = document.querySelector(`.cam-btn[data-cam="${botId}"]`);
      if (targetBtn) targetBtn.classList.add('active');
      tweenCamera(preset.pos, preset.look, 1000);
    }
  }
  window.focusCameraOnBot = focusCameraOnBot;

  // --- CHAT DOCK VISIBILITY / COLLAPSE CONTROLS ---
  function openChat() {
    document.body.classList.remove('chat-collapsed');
    unreadCount = 0;
    updateChatBadge();
    setTimeout(onWindowResize, 320);
  }

  function closeChat() {
    document.body.classList.add('chat-collapsed');
    setTimeout(onWindowResize, 320);
  }

  function toggleChat() {
    if (document.body.classList.contains('chat-collapsed')) {
      openChat();
    } else {
      closeChat();
    }
  }

  const chatToggle = document.getElementById('chatToggle');
  const chatCloseBtn = document.getElementById('chatCloseBtn');
  const chatClearBtn = document.getElementById('chatClearBtn');
  const floatingChatTrigger = document.getElementById('floatingChatTrigger');
  const chatBackdrop = document.getElementById('chatBackdrop');
  const hudToggleBtn = document.getElementById('hudToggleBtn');

  if (chatToggle) chatToggle.addEventListener('click', toggleChat);
  if (chatCloseBtn) chatCloseBtn.addEventListener('click', closeChat);
  if (chatClearBtn) chatClearBtn.addEventListener('click', clearAllChat);
  if (floatingChatTrigger) floatingChatTrigger.addEventListener('click', openChat);
  if (chatBackdrop) chatBackdrop.addEventListener('click', closeChat);

  if (hudToggleBtn) {
    hudToggleBtn.addEventListener('click', () => {
      document.body.classList.toggle('hud-collapsed');
      const isCollapsed = document.body.classList.contains('hud-collapsed');
      hudToggleBtn.textContent = isCollapsed ? '🤖 Tampilkan Status' : '🤖 Sembunyikan Status';
    });
  }

  // Audio Toggle
  const audioToggle = document.getElementById('audioToggle');
  if (audioToggle) {
    audioToggle.addEventListener('click', () => {
      sfx.enabled = !sfx.enabled;
      const icon = audioToggle.querySelector('.btn-icon');
      if (icon) {
        icon.textContent = sfx.enabled ? '🔊' : '🔇';
      } else {
        audioToggle.textContent = sfx.enabled ? '🔊' : '🔇';
      }
      audioToggle.style.opacity = sfx.enabled ? '1' : '0.6';
      appendLog(sfx.enabled ? 'Audio sintetis diaktifkan.' : 'Audio dinonaktifkan.');
    });
  }

  // Logout Handler
  const logoutBtn = document.getElementById('logoutBtn');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', async () => {
      if (confirm('Keluar dari sesi VirtualOffice?')) {
        try {
          await fetch('/api/logout', { method: 'POST' });
        } catch (e) {}
        window.location.href = '/login.html';
      }
    });
  }

  // User Management Modal Handlers
  const userMgmtBtn = document.getElementById('userMgmtBtn');
  const userMgmtModal = document.getElementById('userMgmtModal');
  const closeUserModalBtn = document.getElementById('closeUserModalBtn');
  const addUserForm = document.getElementById('addUserForm');
  const userTableBody = document.getElementById('userTableBody');
  const userAlertBox = document.getElementById('userAlertBox');

  function showUserAlert(msg, isError) {
    if (!userAlertBox) return;
    userAlertBox.style.display = 'block';
    userAlertBox.style.background = isError ? 'rgba(239, 68, 68, 0.2)' : 'rgba(34, 197, 94, 0.2)';
    userAlertBox.style.color = isError ? '#fca5a5' : '#86efac';
    userAlertBox.style.border = `1px solid ${isError ? '#ef4444' : '#22c55e'}`;
    userAlertBox.textContent = msg;
    setTimeout(() => { userAlertBox.style.display = 'none'; }, 4000);
  }

  async function loadUserTable() {
    if (!userTableBody) return;
    try {
      const res = await fetch('/api/admin/users');
      if (!res.ok) throw new Error('Gagal memuat data user.');
      const data = await res.json();
      userTableBody.innerHTML = '';
      (data.users || []).forEach(u => {
        const tr = document.createElement('tr');
        const isSelf = u.username === data.currentUser;
        tr.innerHTML = `
          <td><strong>${escapeHtml(u.username)}</strong> ${isSelf ? '<small style="color:#38bdf8;">(Anda)</small>' : ''}</td>
          <td><span class="badge-role ${u.role === 'admin' ? 'badge-admin' : 'badge-viewer'}">${u.role}</span></td>
          <td>${escapeHtml(u.name || '-')}</td>
          <td>${(u.createdAt || '').slice(0, 10) || '-'}</td>
          <td style="text-align: right;">
            <button class="btn-action-pwd" onclick="window.changeUserPassword('${escapeHtml(u.username)}')">Passwd</button>
            ${!isSelf ? `<button class="btn-action-del" onclick="window.deleteUser('${escapeHtml(u.username)}')">Hapus</button>` : ''}
          </td>
        `;
        userTableBody.appendChild(tr);
      });
    } catch (e) {
      showUserAlert(e.message, true);
    }
  }

  window.changeUserPassword = async (username) => {
    const newPass = prompt(`Masukkan password baru untuk user '${username}':`);
    if (!newPass || !newPass.trim()) return;
    try {
      const res = await fetch(`/api/admin/users/${encodeURIComponent(username)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: newPass.trim() })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal mengubah password');
      showUserAlert(data.message || 'Password berhasil diubah!');
    } catch (e) {
      showUserAlert(e.message, true);
    }
  };

  window.deleteUser = async (username) => {
    if (!confirm(`Hapus akses user '${username}' secara permanen?`)) return;
    try {
      const res = await fetch(`/api/admin/users/${encodeURIComponent(username)}`, {
        method: 'DELETE'
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menghapus user');
      showUserAlert(data.message || 'User berhasil dihapus!');
      loadUserTable();
    } catch (e) {
      showUserAlert(e.message, true);
    }
  };

  if (userMgmtBtn) {
    userMgmtBtn.addEventListener('click', () => {
      if (userMgmtModal) {
        userMgmtModal.style.display = 'flex';
        loadUserTable();
      }
    });
  }

  if (closeUserModalBtn) {
    closeUserModalBtn.addEventListener('click', () => {
      if (userMgmtModal) userMgmtModal.style.display = 'none';
    });
  }

  if (addUserForm) {
    addUserForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const usernameInput = document.getElementById('newUsername');
      const passwordInput = document.getElementById('newPassword');
      const nameInput = document.getElementById('newName');
      const roleSelect = document.getElementById('newRole');

      const username = usernameInput ? usernameInput.value.trim() : '';
      const password = passwordInput ? passwordInput.value.trim() : '';
      const name = nameInput ? nameInput.value.trim() : '';
      const role = roleSelect ? roleSelect.value : 'viewer';

      if (!username || !password) return;
      try {
        const res = await fetch('/api/admin/users', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username, password, name, role })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Gagal menambah user');
        showUserAlert(data.message || 'User berhasil ditambahkan!');
        addUserForm.reset();
        loadUserTable();
      } catch (err) {
        showUserAlert(err.message, true);
      }
    });
  }

  // Terminal Toggle
  const termToggle = document.getElementById('termToggle');
  const terminalDrawer = document.getElementById('terminalDrawer');
  let termMinimized = false;
  termToggle.addEventListener('click', () => {
    termMinimized = !termMinimized;
    document.getElementById('termBody').style.display = termMinimized ? 'none' : 'block';
    termToggle.textContent = termMinimized ? 'Expand +' : 'Minimize _';
  });

  // System Stats Telemetry Polling
  function fetchSystemStats() {
    fetch('/api/status')
      .then(res => res.json())
      .then(data => {
        const rawHost = data.hostname || 'server';
        const cleanHost = rawHost.replace(/-ubuntu$/i, '');
        const hostEl = document.getElementById('metricHost');
        if (hostEl) {
          hostEl.textContent = cleanHost;
          hostEl.title = rawHost;
        }

        const gwEl = document.getElementById('metricGateway');
        if (gwEl) {
          gwEl.textContent = data.aiConfigured ? 'AI Siap' : 'Atur AI';
          gwEl.title = data.aiConfigured
            ? `Model aktif: ${data.model || '-'}`
            : 'API Key & Model AI belum diatur untuk akun ini — buka halaman Admin';
        }

        const cpuEl = document.getElementById('metricCpu');
        if (cpuEl && data.loadavg) {
          cpuEl.textContent = data.loadavg[0].toFixed(2);
        }

        const ramEl = document.getElementById('metricRam');
        if (ramEl && data.memory) {
          ramEl.textContent = `${data.memory.percentage}%`;
          ramEl.title = `${(data.memory.used / 1024).toFixed(1)}G / ${(data.memory.total / 1024).toFixed(1)}G (${data.memory.percentage}%)`;
        }
      })
      .catch(() => {});
  }
  fetchSystemStats();
  setInterval(fetchSystemStats, 10000);

  // --- WINDOW RESIZE & ORIENTATION CHANGE ---
  function onWindowResize() {
    const dev = getDeviceMode();
    document.body.classList.toggle('is-mobile', dev.isMobile);
    document.body.classList.toggle('is-android', dev.isAndroid);

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  }
  window.addEventListener('resize', onWindowResize);
  window.addEventListener('orientationchange', () => {
    setTimeout(onWindowResize, 200);
  });

  // --- ANIMATION RENDER LOOP ---
  // Banyak browser (dan tab yang di-background) membuang requestAnimationFrame
  // dan membatasi setInterval sampai 1 tick/detik. Tanpa tick cadangan, logika
  // bot (jalan, jadwal, rutinitas) ikut beku dan objek 3D tampak "tertahan" di
  // ambang pintu. Di sini logika simulasi tetap di-tick walau tab hidden;
  // render diserahkan ke rAF supaya hemat resource saat tab terlihat.
  let lastTime = performance.now();
  let fallbackRunning = false;
  let lastRafAt = performance.now();

  function stepSimulation(now) {
    const delta = Math.min((now - lastTime) / 1000, 0.1);
    lastTime = now;
    Object.values(bots).forEach(bot => bot.update(delta));
    updateOverlays();
    updateScheduleEngine(now);
    updateRoomLighting();
  }

  function animate(now) {
    requestAnimationFrame(animate);
    lastRafAt = performance.now();
    if (!fallbackRunning) stepSimulation(now);
    renderer.render(scene, camera);
  }

  requestAnimationFrame(animate);

  // Deteksi rAF mati/stall (tab hidden, tab minimir, atau browser headless yang
  // tidak menjalankan rAF sama sekali). Sebelumnya ticker hanya dipicu oleh
  // event 'visibilitychange', jadi kalau rAF mati tanpa event tersebut
  // (mis. tab sudah hidden sejak load, atau CDP/headless tanpa frame), seluruh
  // logika simulasi ikut beku: bot bisa berhenti permanen di ruang manager,
  // reportTimer tidak pernah jalan, dan bot "melompat" saat rAF hidup lagi.
  // Di sini deteksi berbasis KETIADAAN frame: kalau tidak ada frame rAF baru
  // dalam 250ms, nyalakan ticker setInterval sebagai penggerak logika.
  function startFallbackTicker() {
    if (fallbackRunning) return;
    fallbackRunning = true;
    setInterval(() => {
      if (document.hidden || performance.now() - lastRafAt > 250) {
        stepSimulation(performance.now());
      }
    }, 100);
  }

  setInterval(() => {
    if (performance.now() - lastRafAt > 250) startFallbackTicker();
  }, 250);

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) startFallbackTicker();
  });

  // Cek sekali saat load: kalau tab sudah hidden dari awal, langsung nyalakan.
  if (document.hidden) startFallbackTicker();

})();
