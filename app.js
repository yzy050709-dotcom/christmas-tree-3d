/* =========================================================================
   杨光正好 董你如初 · 3D Memory Tree
   A hand-built Three.js winter scene — no build step, no external assets.
   ========================================================================= */
(function () {
  "use strict";

  /* ----------------------------- tiny helpers ---------------------------- */
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const damp = (a, b, lambda, dt) => lerp(a, b, 1 - Math.exp(-lambda * dt));
  const TAU = Math.PI * 2;
  const DEG = Math.PI / 180;
  const isMobile = () => window.innerWidth <= 900;
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function viewAspect() {
    return window.innerWidth / Math.max(1, window.innerHeight);
  }

  function baseFov() {
    const aspect = viewAspect();
    if (aspect < 0.68) return 48;
    if (aspect < 0.95) return 44;
    if (aspect < 1.2) return 42;
    return 40;
  }

  function baseRadius() {
    const aspect = viewAspect();
    if (aspect < 0.58) return 18.8;
    if (aspect < 0.77) return 19.0;
    if (aspect < 0.95) return 17.6;
    if (aspect < 1.2) return 17.0;
    return 17.2;
  }

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function markSRGB(texture) {
    if ("colorSpace" in texture) texture.colorSpace = THREE.SRGBColorSpace;
    else texture.encoding = THREE.sRGBEncoding;
    return texture;
  }

  function shade(hex, percent) {
    const c = new THREE.Color(hex);
    c.offsetHSL(0, 0, percent);
    return "#" + c.getHexString();
  }

  function hexToRgba(hex, alpha) {
    const c = new THREE.Color(hex);
    return "rgba(" + Math.round(c.r * 255) + "," + Math.round(c.g * 255) + "," + Math.round(c.b * 255) + "," + alpha + ")";
  }

  function showToast(message, duration) {
    const toast = $("#toast");
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add("is-visible");
    clearTimeout(showToast.timer);
    showToast.timer = setTimeout(() => toast.classList.remove("is-visible"), duration || 2600);
  }

  /* ------------------------------ DOM refs ------------------------------- */
  const sceneWrap = $("#scene-wrap");
  const loader = $("#loader");
  const panel = $("#panel");
  const photoPanel = $("#photoPanel");
  const textPanel = $("#textPanel");
  const frameTip = $("#frameTip");
  const fileInput = $("#fileInput");
  const previewImg = $("#previewImg");
  const photoPreview = $("#photoPreview");
  const zoomRange = $("#zoomRange");
  const zoomValue = $("#zoomValue");
  const panXRange = $("#panXRange");
  const panYRange = $("#panYRange");
  const panXValue = $("#panXValue");
  const panYValue = $("#panYValue");
  const artText = $("#artText");
  const fontSelect = $("#fontSelect");
  const textSizeRange = $("#textSizeRange");
  const colorInput = $("#colorInput");
  const glowRange = $("#glowRange");
  const wishOverlay = $("#wishOverlay");
  const introCopy = $("#introCopy");
  const sceneHint = $("#sceneHint");
  const galleryUI = $("#galleryUI");
  const memoryList = $("#memoryList");
  const bubbleField = $("#bubbleField");
  const bubbleFieldFront = $("#bubbleFieldFront");
  const memorySyncState = $("#memorySyncState");
  const memorySyncBtn = $("#memorySyncBtn");
  const syncModal = $("#syncModal");
  const syncClose = $("#syncClose");
  const ownerTokenInput = $("#ownerTokenInput");
  const syncConnectBtn = $("#syncConnectBtn");
  const syncClearBtn = $("#syncClearBtn");
  const syncMessage = $("#syncMessage");
  const giftModal = $("#giftModal");
  const giftClose = $("#giftClose");
  const giftKicker = $("#giftKicker");
  const giftTitleInput = $("#giftTitleInput");
  const giftTextInput = $("#giftTextInput");
  const giftImages = $("#giftImages");
  const giftAddImageBtn = $("#giftAddImageBtn");
  const giftFileInput = $("#giftFileInput");
  const giftSyncBtn = $("#giftSyncBtn");
  const giftSyncState = $("#giftSyncState");
  const photoViewer = $("#photoViewer");
  const viewerStage = $("#viewerStage");
  const viewerImg = $("#viewerImg");
  const galleryDockBtn = $("#galleryDockBtn");
  const restoreTreeBtn = $("#restoreTreeBtn");
  const volumeBtn = $("#volumeBtn");
  const volumeRange = $("#volumeRange");
  const volumeValue = $("#volumeValue");
  const snowIntensityRange = $("#snowIntensityRange");
  const snowIntensityValue = $("#snowIntensityValue");
  const duoOverlay = $("#duoOverlay");
  const duoClose = $("#duoClose");

  /* ------------------------------ constants ------------------------------ */
  const FRAME_COUNT = 18;
  const TREE_BASE_Y = 2.9;
  const TREE_TOP_Y = 9.95;
  const TREE_BASE_RADIUS = 3.3;
  const FRAME_W = 0.82;
  const FRAME_H = 1.06;
  const TEX_W = 600;
  const TEX_H = 800;
  const STORAGE_PHOTOS = "shiguang-xmas-photos-v1";
  const STORAGE_PREFS = "shiguang-xmas-prefs-v1";
  const EMBEDDED_PHOTOS = Array.isArray(window.EMBEDDED_PHOTOS) ? window.EMBEDDED_PHOTOS : [];

  const FRAME_ANGLES = [8, 27, 46, 66, 85, 104, 123, 142, 161, 180, 199, 218, 237, 256, 275, 294, 313, 332];
  const FRAME_HEIGHTS = [3.55, 5.0, 3.67, 5.26, 3.79, 5.52, 3.91, 5.78, 4.03, 6.04, 4.15, 6.3, 4.27, 6.56, 4.39, 6.82, 4.51, 7.08];

  const MEMORY_STORAGE = "shiguang-xmas-memories-v1";
  const OWNER_TOKEN_KEY = "shiguang-xmas-owner-token-v1";
  const SITE_OWNER = "yzy050709-dotcom";
  const SITE_REPO = "christmas-tree-3d";
  const SITE_BRANCH = "main";
  const SITE_DATA_PATH = "site-data.json";
  const GIFT_DATA_PATH = "gift-data.json";
  const GIFT_STORAGE = "shiguang-xmas-gifts-v1";
  const SITE_RAW_BASE = "https://raw.githubusercontent.com/" + SITE_OWNER + "/" + SITE_REPO + "/" + SITE_BRANCH + "/";
  const GIFT_DEFAULTS = {
    1: {
      title: "第一份礼物",
      text: "愿这个冬天的所有惊喜，都能刚好落在你手里。",
      images: []
    },
    2: {
      title: "第二份礼物",
      text: "还有一份小小的欢喜，想和你一起拆开。",
      images: []
    }
  };
  const MEMORY_DEFAULTS = {
    1: { date: "2026 · 冬", description: "把圣诞树也画在指尖，冬天就有了形状。" },
    2: { date: "2026 · 冬", description: "睡着了也没关系，冬天会替你盖好被子。" },
    4: { date: "2026 · 冬", description: "软乎乎的一团，是冬天最安稳的拥抱。" },
    5: { date: "2026 · 冬", description: "雪地里写下的名字，会被冬天记住。" },
    7: { date: "2026 · 冬", description: "画里藏着一句没有说出口的喜欢。" },
    8: { date: "2026 · 冬", description: "花会凋谢，但这个冬天不会。" },
    9: { date: "2026 · 冬", description: "把想说的话，都装进这份礼物里。" },
    10: { date: "2026 · 冬", description: "一颗画出来的心，也足够认真。" },
    11: { date: "2026 · 冬", description: "写下的愿望，都算数。" },
    12: { date: "2026 · 冬", description: "纸短情长，愿每句话都被好好收藏。" },
    13: { date: "2026 · 冬", description: "窗边的小植物，也在等一场雪。" },
    14: { date: "2026 · 冬", description: "亮着的烛光，是冬天最柔软的光。" },
    15: { date: "2026 · 冬", description: "把可爱留在身边，把冬天过慢一点。" },
    16: { date: "2026 · 冬", description: "又长大一岁，愿快乐不设期限。" },
    17: { date: "2026 · 冬", description: "奇奇怪怪，也很可爱。" },
    18: { date: "2026 · 冬", description: "认真吃饭，是冬天最踏实的幸福。" },
    19: { date: "2026 · 冬", description: "热气腾腾的，才叫冬天。" },
    20: { date: "2026 · 冬", description: "被喜欢的东西包围，就是小小的圆满。" }
  };

  const FONT_MAP = {
    script: '"Segoe Script", "Brush Script MT", "Snell Roundhand", cursive',
    xingkai: '"STXingkai", "华文行楷", "KaiTi", "STKaiti", cursive',
    kaiti: '"KaiTi", "STKaiti", "Kaiti SC", "SimSun", serif',
    yahei: '"Microsoft YaHei", "PingFang SC", "Hiragino Sans GB", sans-serif',
    songti: '"SimSun", "Songti SC", "Noto Serif CJK SC", serif',
    georgia: '"Iowan Old Style", "Palatino Linotype", Georgia, serif'
  };

  const COLOR_PRESETS = {
    gold: "#FFD27A",
    mint: "#A9F3D3",
    rose: "#FFC1BE"
  };

  const BLESSINGS = [
    "Merry Christmas\n愿所有美好 如约而至",
    "平安喜乐\n万事胜意",
    "愿你被世界\n温柔以待",
    "岁岁常欢愉\n年年皆胜意",
    "冬天快乐\n好事正在发生",
    "愿星光落在\n你的心愿上",
    "一起看雪吧\n在下一个冬天之前",
    "Christmas is here\n愿爱与好运常在",
    "喜乐长安\n顺问冬安",
    "愿你想念的人\n也在想念你"
  ];

  const WISH_LINES = [
    "愿你所愿，皆有回响",
    "愿这个冬天，有人与你立黄昏",
    "所得皆所期，所行皆坦途",
    "愿星光不负赶路人",
    "平安喜乐，万事胜意",
    "愿所有想念，都有回声"
  ];

  /* ------------------------------- state -------------------------------- */
  const state = {
    selected: -1,
    panel: null,
    started: false,
    pointerDown: false,
    pointerMoved: false,
    pointerStart: { x: 0, y: 0 },
    pointerLast: { x: 0, y: 0 },
    pointerId: null,
    hoverFrame: -1,
    snowOn: true,
    snowIntensity: 0.8,
    orbitOn: !reduceMotion,
    musicOn: false,
    volume: 0.6,
    autoRotateWait: 0,
    userZoomed: false,
    photos: new Array(FRAME_COUNT).fill(null),
    exploded: false,
    galleryVisible: false,
    galleryClosing: false,
    transitionLock: false,
    viewerIndex: -1,
    viewerZoom: 1,
    viewerX: 0,
    viewerY: 0,
    viewerDragging: false,
    art: {
      text: "Merry Christmas\n愿所有美好 如约而至",
      font: "script",
      color: "#FFD27A",
      glow: 0.65,
      size: 1
    }
  };

  /* ---------------------------- three globals ---------------------------- */
  let renderer, scene, camera, clock;
  let raycaster, pointerNdc;
  let treeGroup, starGroup, starMesh, lightsPoints, artPlane;
  let snowPoints;
  const snowLayers = [];
  let treeSnowCaps = null;
  let treeSnowCapData = [];
  let treeSnowDust = null;
  let treeSnowLegacyCaps = null;
  const groundSnowBanks = [];
  let starHalo, artTexture;
  let treeSnowPoints = null;
  let treeSparkles = null;
  const frames = [];
  const hitMeshes = [];
  const glowTextures = {};
  const fireworks = [];
  const frameSwayOffsets = [];
  let frameGlowTexture = null;

  let galleryGroup = null;
  let galleryVeil = null;
  let galleryCards = [];
  let galleryEntries = [];
  const galleryHitMeshes = [];
  let ownerToken = "";
  let remoteMemoryData = null;
  let remoteMemoryUpdatedAt = 0;
  let siteDataSha = null;
  let memoryPublishTimer = 0;
  let memoryPublishing = false;
  let memoryPublishQueued = false;
  let memoryLocalSaveTimer = 0;
  let memoryLocalUpdatedAt = 0;
  let memorySyncError = "";
  let memoryPollTimer = 0;
  let publicApiPollAt = 0;

  let giftGroup = null;
  let giftEntries = [];
  let activeGiftIndex = -1;
  const giftHitMeshes = [];
  let giftLocalSaveTimer = 0;
  let giftLocalUpdatedAt = 0;
  let remoteGiftUpdatedAt = 0;
  let giftPublishTimer = 0;
  let giftPublishing = false;
  let giftPublishQueued = false;
  let giftSyncError = "";
  let explodeParticles = null;
  let explodeFlash = null;
  let explodeVelocities = null;
  let explodeAge = 0;
  let explodeStartMs = 0;
  let explodeActive = false;
  let treePop = 0;
  let preExplodeOrbit = null;

  let duoGroup = null;
  let duoDog = null;
  let duoCloseupGroup = null;
  let duoBackdrop = null;
  let duoMode = false;
  let duoProgress = 0;
  let duoLastTime = 0;
  const duoHitMeshes = [];

  const orbit = {
    target: new THREE.Vector3(0, 5.15, 0),
    current: { theta: 0.06, phi: 1.44, radius: 18.6 },
    wanted: { theta: 0.06, phi: 1.44, radius: 17.2 },
    lookOffset: new THREE.Vector3(),
    wantedLookOffset: new THREE.Vector3()
  };

  let time = 0;
  let lastFrameTime = 0;
  let artUpdateTimer = 0;
  let introDismissed = false;
  let hintTimer = 0;
  let starPulse = 0;
  let starWishCooldown = 0;
  const activePointers = new Map();
  let pinching = false;
  let pinchStartDistance = 0;
  let pinchStartRadius = 0;
  let lastTouchTapTime = 0;
  let suppressSyntheticMouseUntil = 0;
  let lastTouchTapX = 0;
  let lastTouchTapY = 0;
  let duoEnteredAt = 0;

  /* =======================================================================
     TEXTURE FACTORIES
     ======================================================================= */
  function makeGlowTexture(size) {
    const s = size || 128;
    const c = document.createElement("canvas");
    c.width = c.height = s;
    const ctx = c.getContext("2d");
    const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.12, "rgba(255,255,255,0.95)");
    g.addColorStop(0.3, "rgba(255,255,255,0.36)");
    g.addColorStop(0.62, "rgba(255,255,255,0.08)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
    return markSRGB(new THREE.CanvasTexture(c));
  }

  function makeStarFlareTexture() {
    const s = 512;
    const c = document.createElement("canvas");
    c.width = c.height = s;
    const ctx = c.getContext("2d");
    const center = s / 2;
    ctx.translate(center, center);
    ctx.globalCompositeOperation = "lighter";

    const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, center * 0.75);
    halo.addColorStop(0, "rgba(255,252,231,0.95)");
    halo.addColorStop(0.14, "rgba(255,226,161,0.5)");
    halo.addColorStop(0.4, "rgba(255,190,96,0.14)");
    halo.addColorStop(1, "rgba(255,171,62,0)");
    ctx.fillStyle = halo;
    ctx.fillRect(-center, -center, s, s);

    for (let i = 0; i < 4; i++) {
      ctx.save();
      ctx.rotate((i / 4) * TAU);
      const ray = ctx.createLinearGradient(0, 0, 0, center);
      ray.addColorStop(0, "rgba(255,248,218,0.8)");
      ray.addColorStop(0.18, "rgba(255,219,144,0.28)");
      ray.addColorStop(1, "rgba(255,180,76,0)");
      ctx.fillStyle = ray;
      ctx.beginPath();
      ctx.moveTo(-3.2, 0);
      ctx.lineTo(0, center);
      ctx.lineTo(3.2, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    return markSRGB(new THREE.CanvasTexture(c));
  }

  function makeSnowflakeTexture() {
    const s = 128;
    const c = document.createElement("canvas");
    c.width = c.height = s;
    const ctx = c.getContext("2d");
    const g = ctx.createRadialGradient(s / 2, s / 2, 1, s / 2, s / 2, s / 2);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.24, "rgba(246,253,255,0.85)");
    g.addColorStop(0.58, "rgba(226,246,255,0.2)");
    g.addColorStop(1, "rgba(220,245,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
    return markSRGB(new THREE.CanvasTexture(c));
  }

  function getSoftGlow(color) {
    const key = color || "white";
    if (glowTextures[key]) return glowTextures[key];
    const t = makeGlowTexture(128);
    // The map is white; the SpriteMaterial color tints it. Cache by colour only
    // to keep materials cheap, while still allowing separate opacity settings.
    glowTextures[key] = t;
    return t;
  }

  function makeFrameGlowTexture() {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 640;
    const ctx = c.getContext("2d");
    ctx.clearRect(0, 0, 512, 640);
    const pad = 30;
    const r = 26;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(pad, pad, 512 - pad * 2, 640 - pad * 2, r);
    else {
      ctx.moveTo(pad + r, pad);
      ctx.lineTo(512 - pad - r, pad);
      ctx.quadraticCurveTo(512 - pad, pad, 512 - pad, pad + r);
      ctx.lineTo(512 - pad, 640 - pad - r);
      ctx.quadraticCurveTo(512 - pad, 640 - pad, 512 - pad - r, 640 - pad);
      ctx.lineTo(pad + r, 640 - pad);
      ctx.quadraticCurveTo(pad, 640 - pad, pad, 640 - pad - r);
      ctx.lineTo(pad, pad + r);
      ctx.quadraticCurveTo(pad, pad, pad + r, pad);
      ctx.closePath();
    }
    ctx.strokeStyle = "rgba(255,215,139,0.95)";
    ctx.lineWidth = 6;
    ctx.shadowColor = "rgba(255,190,92,0.95)";
    ctx.shadowBlur = 26;
    ctx.stroke();
    ctx.shadowBlur = 48;
    ctx.strokeStyle = "rgba(255,223,164,0.35)";
    ctx.lineWidth = 2;
    ctx.stroke();
    return markSRGB(new THREE.CanvasTexture(c));
  }

  function makeGroundTexture() {
    const s = 512;
    const c = document.createElement("canvas");
    c.width = c.height = s;
    const ctx = c.getContext("2d");
    const base = ctx.createLinearGradient(0, 0, s, s);
    base.addColorStop(0, "#b9ceca");
    base.addColorStop(0.5, "#adc4c1");
    base.addColorStop(1, "#c9dbd7");
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, s, s);
    const rand = mulberry32(77);
    for (let i = 0; i < 2600; i++) {
      const x = rand() * s;
      const y = rand() * s;
      const a = rand() * 0.08;
      ctx.fillStyle = rand() > 0.5 ? `rgba(255,255,255,${a})` : `rgba(54,89,88,${a * 0.55})`;
      ctx.beginPath();
      ctx.arc(x, y, rand() * 2.2 + 0.3, 0, TAU);
      ctx.fill();
    }
    for (let i = 0; i < 70; i++) {
      const x = rand() * s;
      const y = rand() * s;
      const rad = rand() * 26 + 5;
      const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
      g.addColorStop(0, "rgba(238,247,245,0.14)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, rad, 0, TAU);
      ctx.fill();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(12, 12);
    tex.anisotropy = renderer ? renderer.capabilities.getMaxAnisotropy() : 4;
    return markSRGB(tex);
  }

  function makeEnvironment() {
    const c = document.createElement("canvas");
    c.width = 1024;
    c.height = 512;
    const ctx = c.getContext("2d");
    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, "#0a2230");
    grad.addColorStop(0.32, "#12382f");
    grad.addColorStop(0.62, "#17362c");
    grad.addColorStop(1, "#071310");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1024, 512);

    function spot(x, y, r, color) {
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, color);
      g.addColorStop(0.45, color.replace(/[\d.]+\)$/, "0.24)"));
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    spot(740, 122, 230, "rgba(255,205,130,0.95)");
    spot(260, 176, 210, "rgba(123,203,227,0.48)");
    spot(510, 180, 150, "rgba(255,235,199,0.24)");
    spot(80, 420, 280, "rgba(30,92,67,0.65)");
    spot(950, 390, 210, "rgba(20,66,52,0.55)");

    const tex = markSRGB(new THREE.CanvasTexture(c));
    tex.mapping = THREE.EquirectangularReflectionMapping;
    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();
    const env = pmrem.fromEquirectangular(tex).texture;
    tex.dispose();
    pmrem.dispose();
    return env;
  }

  function makePlaceholderTexture(index) {
    const c = document.createElement("canvas");
    c.width = TEX_W;
    c.height = TEX_H;
    const ctx = c.getContext("2d");
    const palettes = [
      ["#173e31", "#061b17", "#e5c17a"],
      ["#222b3b", "#0a131b", "#e6d3a4"],
      ["#3b2921", "#170d0a", "#efc98a"],
      ["#1c3c3d", "#081b1e", "#c8e4d8"]
    ];
    const p = palettes[index % palettes.length];
    const bg = ctx.createLinearGradient(0, 0, TEX_W, TEX_H);
    bg.addColorStop(0, p[0]);
    bg.addColorStop(1, p[1]);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, TEX_W, TEX_H);

    const rand = mulberry32(120 + index * 13);
    for (let i = 0; i < 5; i++) {
      const x = rand() * TEX_W;
      const y = rand() * TEX_H;
      const rad = 120 + rand() * 260;
      const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
      g.addColorStop(0, i % 2 ? "rgba(255,219,163,0.10)" : "rgba(143,221,196,0.10)");
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g;
      ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }

    // delicate snowflakes
    ctx.strokeStyle = "rgba(230,245,237,0.075)";
    ctx.lineWidth = 1;
    for (let i = 0; i < 42; i++) {
      const x = rand() * TEX_W;
      const y = rand() * TEX_H;
      const s = 2 + rand() * 7;
      for (let a = 0; a < 6; a++) {
        const ang = (a / 6) * TAU;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + Math.cos(ang) * s, y + Math.sin(ang) * s);
        ctx.stroke();
      }
    }

    // inner gold border
    ctx.save();
    ctx.strokeStyle = "rgba(236,202,139,0.36)";
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 9]);
    ctx.strokeRect(38, 38, TEX_W - 76, TEX_H - 76);
    ctx.restore();

    // small top labels
    ctx.fillStyle = "rgba(238,246,240,0.44)";
    ctx.font = '500 20px "Segoe UI", "Microsoft YaHei", sans-serif';
    ctx.textAlign = "left";
    ctx.letterSpacing = "4px";
    ctx.fillText("MEMORY", 54, 94);
    ctx.textAlign = "right";
    ctx.fillStyle = "rgba(239,206,148,0.62)";
    ctx.fillText("NO. " + String(index + 1).padStart(2, "0"), TEX_W - 54, 94);

    // photo glyph
    const cx = TEX_W / 2;
    const cy = TEX_H / 2 - 88;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.strokeStyle = "rgba(238,218,173,0.42)";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, 76, 0, TAU);
    ctx.stroke();
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-27, 0);
    ctx.lineTo(27, 0);
    ctx.moveTo(0, -27);
    ctx.lineTo(0, 27);
    ctx.stroke();
    ctx.restore();

    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(245,234,210,0.86)";
    ctx.font = '400 51px "STKaiti", "KaiTi", "Microsoft YaHei", serif';
    ctx.fillText("点我放入照片", TEX_W / 2, TEX_H / 2 + 94);
    ctx.fillStyle = "rgba(231,243,236,0.32)";
    ctx.font = '400 19px "Segoe UI", "Microsoft YaHei", sans-serif';
    ctx.letterSpacing = "3px";
    ctx.fillText("CLICK TO ADD A MEMORY", TEX_W / 2, TEX_H / 2 + 142);

    // corner marks
    ctx.strokeStyle = "rgba(238,205,143,0.5)";
    ctx.lineWidth = 2;
    const m = 70;
    const l = 22;
    ctx.beginPath();
    ctx.moveTo(m, m + l); ctx.lineTo(m, m); ctx.lineTo(m + l, m);
    ctx.moveTo(TEX_W - m - l, m); ctx.lineTo(TEX_W - m, m); ctx.lineTo(TEX_W - m, m + l);
    ctx.moveTo(m, TEX_H - m - l); ctx.lineTo(m, TEX_H - m); ctx.lineTo(m + l, TEX_H - m);
    ctx.moveTo(TEX_W - m - l, TEX_H - m); ctx.lineTo(TEX_W - m, TEX_H - m); ctx.lineTo(TEX_W - m, TEX_H - m - l);
    ctx.stroke();

    ctx.fillStyle = "rgba(236,204,144,0.42)";
    ctx.font = '400 16px Georgia, serif';
    ctx.letterSpacing = "6px";
    ctx.fillText("杨光正好 董你如初", TEX_W / 2, TEX_H - 78);

    const tex = new THREE.CanvasTexture(c);
    tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    return markSRGB(tex);
  }

  function makeArtTexture() {
    const c = document.createElement("canvas");
    c.width = 1800;
    c.height = 520;
    const ctx = c.getContext("2d");
    ctx.clearRect(0, 0, c.width, c.height);

    const color = state.art.color;
    const family = FONT_MAP[state.art.font] || FONT_MAP.script;
    const raw = (state.art.text || "").replace(/\r/g, "").trim() || "Merry Christmas";
    let lines = raw.split("\n").map((s) => s.trim()).filter(Boolean).slice(0, 2);
    if (!lines.length) lines = ["Merry Christmas"];

    const maxWidth = 1580;
    let mainSize = (lines.length > 1 ? 112 : 148) * state.art.size;
    let subSize = 72 * state.art.size;
    const mainLine = lines[0];
    const subLine = lines[1] || "";

    ctx.font = `500 ${mainSize}px ${family}`;
    let w = ctx.measureText(mainLine).width;
    if (w > maxWidth) {
      mainSize *= maxWidth / w;
      subSize *= Math.min(1, maxWidth / Math.max(w, 1)) * 1.04;
    }
    ctx.font = `500 ${mainSize}px ${family}`;
    w = ctx.measureText(mainLine).width;
    if (subLine) {
      ctx.font = `400 ${subSize}px ${FONT_MAP[state.art.font] === FONT_MAP.script ? '"KaiTi", "STKaiti", "Microsoft YaHei", serif' : family}`;
      const sw = ctx.measureText(subLine).width;
      if (sw > maxWidth) subSize *= maxWidth / sw;
    }

    const mainY = subLine ? 208 : 265;
    const subY = mainY + Math.max(104, mainSize * 0.7);
    const glow = state.art.glow;
    const bright = shade(color, 0.26);
    const deep = shade(color, -0.21);

    // small stars around the calligraphy
    ctx.save();
    const rand = mulberry32(raw.length * 31 + 9);
    for (let i = 0; i < 16; i++) {
      const x = 100 + rand() * 1600;
      const y = 72 + rand() * 380;
      if (Math.abs(x - 900) < 620 && Math.abs(y - mainY) < 120) continue;
      const a = 0.12 + rand() * 0.32;
      ctx.fillStyle = hexToRgba(color, a);
      const r = 1 + rand() * 2.6;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.fill();
    }
    ctx.restore();

    function drawText(text, x, y, size, fillStyle, lineWidth) {
      ctx.save();
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = `500 ${size}px ${family}`;
      ctx.lineJoin = "round";
      ctx.shadowColor = hexToRgba(color, 0.58 + glow * 0.34);
      ctx.shadowBlur = 18 + glow * 54;
      ctx.fillStyle = fillStyle;
      // layered glow passes
      ctx.globalAlpha = 0.34 + glow * 0.24;
      ctx.fillText(text, x, y);
      ctx.fillText(text, x, y);
      ctx.globalAlpha = 1;
      ctx.shadowBlur = 8 + glow * 20;
      ctx.strokeStyle = hexToRgba(deep, 0.55);
      ctx.lineWidth = lineWidth || 1.6;
      ctx.strokeText(text, x, y);
      ctx.fillText(text, x, y);
      ctx.restore();
    }

    const mainGradient = ctx.createLinearGradient(0, mainY - mainSize * 0.72, 0, mainY + mainSize * 0.55);
    mainGradient.addColorStop(0, "#fffdf3");
    mainGradient.addColorStop(0.28, bright);
    mainGradient.addColorStop(0.7, color);
    mainGradient.addColorStop(1, shade(color, -0.14));

    drawText(mainLine, 900, mainY, mainSize, mainGradient, 1.8);

    if (subLine) {
      ctx.save();
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = `500 ${subSize}px ${FONT_MAP[state.art.font] === FONT_MAP.script ? '"KaiTi", "STKaiti", "Microsoft YaHei", serif' : family}`;
      ctx.lineJoin = "round";
      ctx.strokeStyle = "rgba(2,12,10,0.62)";
      ctx.lineWidth = 3.8;
      ctx.shadowColor = "rgba(0,0,0,0.5)";
      ctx.shadowBlur = 9;
      ctx.strokeText(subLine, 900, subY);
      ctx.fillStyle = "rgba(248,253,249,0.96)";
      ctx.shadowColor = hexToRgba(color, 0.44);
      ctx.shadowBlur = 15 + glow * 22;
      ctx.fillText(subLine, 900, subY);
      ctx.restore();
    }

    // flourishes
    const fy = subLine ? 406 : 364;
    const flourishW = 300;
    ctx.save();
    ctx.strokeStyle = hexToRgba(color, 0.48);
    ctx.fillStyle = hexToRgba(color, 0.68);
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(900 - flourishW, fy);
    ctx.bezierCurveTo(900 - 170, fy - 12, 900 - 110, fy + 11, 900, fy);
    ctx.bezierCurveTo(900 + 110, fy + 11, 900 + 170, fy - 12, 900 + flourishW, fy);
    ctx.stroke();
    [900 - flourishW, 900 + flourishW].forEach((x) => {
      ctx.beginPath();
      ctx.moveTo(x, fy - 4);
      ctx.lineTo(x + 4, fy);
      ctx.lineTo(x, fy + 4);
      ctx.lineTo(x - 4, fy);
      ctx.closePath();
      ctx.fill();
    });
    ctx.beginPath();
    ctx.arc(900, fy, 2.1, 0, TAU);
    ctx.fill();
    ctx.restore();

    const tex = new THREE.CanvasTexture(c);
    tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    markSRGB(tex);
    return tex;
  }

  function makeTagTexture(number) {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 96;
    const ctx = c.getContext("2d");
    ctx.clearRect(0, 0, 256, 96);
    ctx.fillStyle = "rgba(245,221,172,0.88)";
    ctx.font = '500 26px Georgia, "Times New Roman", serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("NO. " + String(number).padStart(2, "0"), 128, 50);
    const t = new THREE.CanvasTexture(c);
    return markSRGB(t);
  }

  function makeGiftTagTexture(number, opened) {
    const c = document.createElement("canvas");
    c.width = 320;
    c.height = 116;
    const ctx = c.getContext("2d");
    ctx.clearRect(0, 0, 320, 116);
    const x = 8;
    const y = 8;
    const w = 304;
    const h = 100;
    const r = 24;
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
    ctx.fillStyle = "rgba(5, 18, 15, 0.78)";
    ctx.fill();
    ctx.strokeStyle = "rgba(243, 201, 122, 0.46)";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "rgba(247, 223, 174, 0.96)";
    ctx.font = '600 27px Georgia, "Times New Roman", serif';
    ctx.fillText("GIFT " + String(number).padStart(2, "0"), 160, 40);
    ctx.fillStyle = "rgba(221, 238, 229, 0.72)";
    ctx.font = '600 21px "Microsoft YaHei", "PingFang SC", sans-serif';
    ctx.fillText(opened ? "双击查看" : "双击拆开", 160, 76);
    return markSRGB(new THREE.CanvasTexture(c));
  }

  /* =======================================================================
     SCENE SETUP
     ======================================================================= */
  function init() {
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: "high-performance",
        preserveDrawingBuffer: true
      });
    } catch (err) {
      console.error(err);
      $("#fallback").hidden = false;
      loader.classList.add("is-done");
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setClearColor(0x000000, 0);
    if ("outputColorSpace" in renderer) renderer.outputColorSpace = THREE.SRGBColorSpace;
    else renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.id = "tree-canvas";
    sceneWrap.appendChild(renderer.domElement);

    scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x0c2521, 0.034);
    scene.environment = makeEnvironment();

    camera = new THREE.PerspectiveCamera(baseFov(), window.innerWidth / window.innerHeight, 0.1, 110);
    camera.position.set(0, 5.8, 16.5);
    scene.add(camera);
    orbit.current.radius = baseRadius() + 2.2;
    orbit.wanted.radius = baseRadius();

    raycaster = new THREE.Raycaster();
    pointerNdc = new THREE.Vector2();
    clock = new THREE.Clock();

    scene.add(new THREE.HemisphereLight(0xc4e2f1, 0x17382b, 1.12));
    scene.add(new THREE.AmbientLight(0xb7dfcc, 0.38));

    const key = new THREE.DirectionalLight(0xffe0b4, 2.55);
    key.position.set(6.5, 11.5, 8);
    key.castShadow = true;
    key.shadow.mapSize.set(isMobile() ? 1024 : 2048, isMobile() ? 1024 : 2048);
    key.shadow.camera.left = -8;
    key.shadow.camera.right = 8;
    key.shadow.camera.top = 11;
    key.shadow.camera.bottom = -2;
    key.shadow.camera.near = 1;
    key.shadow.camera.far = 30;
    key.shadow.bias = -0.0012;
    key.shadow.normalBias = 0.035;
    scene.add(key);

    const rim = new THREE.DirectionalLight(0x76b8e4, 1.15);
    rim.position.set(-8, 6, -7);
    scene.add(rim);

    const warmBounce = new THREE.PointLight(0xffa15b, 1.25, 9, 2);
    warmBounce.position.set(-3.4, 1.1, 4.5);
    scene.add(warmBounce);

    const coolBounce = new THREE.PointLight(0x6fd7c9, 0.7, 8, 2);
    coolBounce.position.set(4.2, 2.5, 3.4);
    scene.add(coolBounce);

    buildGround();
    buildBackdrop();
    buildBackgroundLayer();
    buildTree();
    buildFrames();
    buildDuoScene();
    buildSnowfall();
    buildArtPlane();
    buildGallery();
    bindEvents();
    loadStoredPrefs();
    loadEmbeddedPhotos()
      .then(() => loadStoredPhotos())
      .then(() => {
        syncPhotoUI();
        refreshAllGalleryPhotos();
      });
    applyArtSettings();
    syncUIFromState();

    window.addEventListener("resize", onResize);
    window.visualViewport && window.visualViewport.addEventListener("resize", onResize);

    clock.start();
    lastFrameTime = performance.now();
    requestAnimationFrame(animate);

    setTimeout(() => {
      loader.classList.add("is-done");
      if (!state.started && !isMobile()) {
        // let the tree breathe before the visitor chooses to enter
      }
    }, 850);

    // Friendly URL for screenshots / presentations: ?view=1 skips the cover copy.
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get("view") === "1") {
        setTimeout(() => {
          dismissIntro();
          state.orbitOn = false;
          syncUIFromState();
          state.autoRotateWait = 99;
          orbit.wanted.radius = Math.max(11.5, baseRadius() - 0.2);
        }, 180);
      }
      if (params.get("debug") === "1") {
        window.__xmas = {
          scene,
          camera,
          renderer,
          frames,
          state,
          orbit,
          get tree() { return treeGroup; },
          get art() { return artPlane; },
          get duo() { return duoGroup; },
          get duoDog() { return duoDog; },
          get duoHits() { return duoHitMeshes; },
          get duoCloseup() { return duoCloseupGroup; },
          get duoBackdrop() { return duoBackdrop; },
          get galleryCards() { return galleryCards; },
          get gifts() { return giftGroup; },
          get giftEntries() { return giftEntries; },
          openGift,
          treeAtScreen,
          frameAtScreen,
          giftAtScreen,
          duoAtScreen,
          galleryAtScreen
        };
      }
    } catch (err) {
      /* ignore */
    }
  }

  function buildGround() {
    const groundGeo = new THREE.CircleGeometry(60, 96);
    const groundMat = new THREE.MeshStandardMaterial({
      map: makeGroundTexture(),
      color: 0xe1ece8,
      roughness: 0.95,
      metalness: 0.02
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.04;
    ground.receiveShadow = true;
    scene.add(ground);

    const moundGeo = new THREE.SphereGeometry(4.85, 48, 20);
    const moundMat = new THREE.MeshStandardMaterial({
      color: 0xd3e2de,
      roughness: 0.97,
      metalness: 0.0
    });
    const mound = new THREE.Mesh(moundGeo, moundMat);
    mound.scale.set(1, 0.115, 1);
    mound.position.set(0, -0.54, 0.1);
    mound.receiveShadow = true;
    scene.add(mound);

    // layered snow banks: a few near the clearing edge, more dissolving into the distance
    const rand = mulberry32(811);
    for (let i = 0; i < 24; i++) {
      const far = i > 13;
      const geo = new THREE.SphereGeometry((far ? 1.1 : 0.7) + rand() * (far ? 2.8 : 1.8), far ? 12 : 20, far ? 8 : 12);
      const mat = new THREE.MeshStandardMaterial({
        color: far ? 0xb9cbc5 : (i % 2 ? 0xe3efeb : 0xd7e6e2),
        roughness: 0.98,
        emissive: far ? 0x0b1613 : 0x000000,
        emissiveIntensity: far ? 0.2 : 0
      });
      const bank = new THREE.Mesh(geo, mat);
      const a = rand() * TAU;
      const r = far ? 9 + rand() * 8 : 3.7 + rand() * 4.6;
      bank.position.set(Math.cos(a) * r, -0.26, Math.sin(a) * r);
      bank.scale.set(1.45, far ? 0.12 : 0.18, 1);
      bank.receiveShadow = true;
      scene.add(bank);
      groundSnowBanks.push({ mesh: bank, baseScale: bank.scale.clone() });
    }
  }

  function buildBackdrop() {
    // distant evergreens
    const rand = mulberry32(449);
    const treeMats = [
      new THREE.MeshStandardMaterial({ color: 0x0c3128, roughness: 1, metalness: 0, emissive: 0x03110d, emissiveIntensity: 0.32 }),
      new THREE.MeshStandardMaterial({ color: 0x0f392e, roughness: 1, metalness: 0, emissive: 0x03120e, emissiveIntensity: 0.3 }),
      new THREE.MeshStandardMaterial({ color: 0x0a2b23, roughness: 1, metalness: 0, emissive: 0x02100c, emissiveIntensity: 0.28 })
    ];
    for (let i = 0; i < 17; i++) {
      const angle = 18 * DEG + rand() * (324 * DEG);
      const radius = 14 + rand() * 13;
      const height = 2.4 + rand() * 4.4;
      const base = 0.08 + rand() * 0.2;
      const g = new THREE.Group();
      const layers = 3;
      for (let j = 0; j < layers; j++) {
        const lr = (1 - j / layers) * (0.9 + rand() * 0.4);
        const geo = new THREE.ConeGeometry(lr, height * 0.58, 7);
        const mesh = new THREE.Mesh(geo, treeMats[(i + j) % treeMats.length]);
        mesh.position.y = base + j * height * 0.27 + height * 0.16;
        g.add(mesh);
      }
      g.position.set(Math.sin(angle) * radius, 0, Math.cos(angle) * radius);
      g.rotation.y = rand() * TAU;
      scene.add(g);
    }

    // star field
    const starGeo = new THREE.BufferGeometry();
    const positions = [];
    const colors = [];
    const starRand = mulberry32(303);
    for (let i = 0; i < 760; i++) {
      const a = starRand() * TAU;
      const r = 17 + starRand() * 22;
      const y = 2 + starRand() * 19;
      positions.push(Math.cos(a) * r, y, Math.sin(a) * r);
      const c = new THREE.Color();
      const roll = starRand();
      if (roll > 0.82) c.setHex(0xffd7a1);
      else if (roll > 0.62) c.setHex(0xbfe6ff);
      else c.setHex(0xf1fbf6);
      colors.push(c.r, c.g, c.b);
    }
    starGeo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    starGeo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    const starMat = new THREE.PointsMaterial({
      size: 0.085,
      map: makeSnowflakeTexture(),
      transparent: true,
      opacity: 0.76,
      vertexColors: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true
    });
    const stars = new THREE.Points(starGeo, starMat);
    stars.frustumCulled = false;
    scene.add(stars);

    // a soft moon glow sprite far behind the tree
    const moon = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: makeGlowTexture(256),
        color: 0xffd9a1,
        transparent: true,
        opacity: 0.11,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      })
    );
    moon.scale.set(13, 13, 1);
    moon.position.set(7.6, 11.2, -14);
    scene.add(moon);
  }

  function buildBackgroundLayer() {
    const rand = mulberry32(7013);

    // distant silhouette treeline — deliberately low contrast, kept behind the tree
    const farGeo = new THREE.ConeGeometry(1, 1, 7);
    const farMat = new THREE.MeshStandardMaterial({
      color: 0x0e382e,
      roughness: 1,
      metalness: 0,
      emissive: 0x04140f,
      emissiveIntensity: 0.42
    });
    const farCount = 54;
    const farTrees = new THREE.InstancedMesh(farGeo, farMat, farCount * 2);
    const dummy = new THREE.Object3D();
    let farIndex = 0;
    for (let i = 0; i < farCount; i++) {
      const a = rand() * TAU;
      const radius = 25 + rand() * 17;
      const x = Math.sin(a) * radius;
      const z = Math.cos(a) * radius;
      const h = 3.2 + rand() * 6.2;
      const w = 0.75 + rand() * 1.45;
      for (let j = 0; j < 2; j++) {
        dummy.position.set(x, h * (0.24 + j * 0.28), z);
        dummy.scale.set(w * (1 - j * 0.28), h * 0.55, w * (1 - j * 0.28));
        dummy.rotation.y = rand() * TAU;
        dummy.updateMatrix();
        farTrees.setMatrixAt(farIndex++, dummy.matrix);
      }
    }
    farTrees.instanceMatrix.needsUpdate = true;
    farTrees.castShadow = false;
    farTrees.receiveShadow = false;
    farTrees.frustumCulled = false;
    scene.add(farTrees);

    // midground tree clusters
    const midMats = [
      new THREE.MeshStandardMaterial({ color: 0x104035, roughness: 1, emissive: 0x03140f, emissiveIntensity: 0.32 }),
      new THREE.MeshStandardMaterial({ color: 0x0c352b, roughness: 1, emissive: 0x03110d, emissiveIntensity: 0.28 })
    ];
    for (let i = 0; i < 17; i++) {
      const a = rand() * TAU;
      const radius = 12 + rand() * 8;
      const x = Math.sin(a) * radius;
      const z = Math.cos(a) * radius;
      if (z > 4 && Math.abs(x) < 6.5) continue;
      const h = 2.2 + rand() * 3.8;
      const g = new THREE.Group();
      for (let j = 0; j < 3; j++) {
        const cone = new THREE.Mesh(
          new THREE.ConeGeometry((0.72 - j * 0.14) * (1 + rand() * 0.2), h * 0.46, 7),
          midMats[(i + j) % midMats.length]
        );
        cone.position.y = h * (0.22 + j * 0.22);
        cone.rotation.y = rand() * TAU;
        g.add(cone);
      }
      // a touch of snow caught on the midground tree
      const cap = new THREE.Mesh(
        new THREE.SphereGeometry(0.2 + rand() * 0.18, 8, 5),
        new THREE.MeshBasicMaterial({ color: 0xb9d4ca, transparent: true, opacity: 0.35, depthWrite: false })
      );
      cap.scale.y = 0.25;
      cap.position.y = h * 0.78;
      g.add(cap);
      g.position.set(x, 0, z);
      g.rotation.y = rand() * TAU;
      scene.add(g);
    }

    // low shrubs and bushes, kept to the sides
    const shrubMat = new THREE.MeshStandardMaterial({
      color: 0x0e332b,
      roughness: 1,
      emissive: 0x020d0a,
      emissiveIntensity: 0.32
    });
    const shrubSnowMat = new THREE.MeshBasicMaterial({
      color: 0xb9cfc7,
      transparent: true,
      opacity: 0.3,
      depthWrite: false
    });
    for (let i = 0; i < 24; i++) {
      const a = rand() * TAU;
      const radius = 5.5 + rand() * 8;
      const x = Math.sin(a) * radius;
      const z = Math.cos(a) * radius;
      if (z > 2.8 && Math.abs(x) < 4.8) continue;
      const s = 0.32 + rand() * 0.7;
      const bush = new THREE.Mesh(new THREE.SphereGeometry(s, 7, 5), shrubMat);
      bush.scale.set(1.2 + rand() * 0.5, 0.65, 1 + rand() * 0.4);
      bush.position.set(x, s * 0.42, z);
      scene.add(bush);
      const snow = new THREE.Mesh(new THREE.SphereGeometry(s * 0.82, 7, 4), shrubSnowMat);
      snow.scale.set(1.2, 0.2, 1);
      snow.position.set(x, s * 0.7, z);
      scene.add(snow);
    }

    // a small wooden fence to the left, low contrast
    const fence = new THREE.Group();
    const wood = new THREE.MeshStandardMaterial({ color: 0x35291f, roughness: 0.96, metalness: 0.02 });
    const woodSnow = new THREE.MeshBasicMaterial({ color: 0xaec2b9, transparent: true, opacity: 0.32, depthWrite: false });
    for (let i = 0; i < 5; i++) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.9 + (i % 2) * 0.08, 0.12), wood);
      post.position.set(i * 1.05, 0.45, 0);
      post.rotation.z = (rand() - 0.5) * 0.04;
      fence.add(post);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.04, 0.15), woodSnow);
      cap.position.set(i * 1.05, 0.92, 0);
      fence.add(cap);
    }
    for (let j = 0; j < 2; j++) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(4.35, 0.09, 0.075), wood);
      rail.position.set(2.1, 0.35 + j * 0.3, 0.02);
      fence.add(rail);
    }
    fence.position.set(-8.4, 0, -1.6);
    fence.rotation.y = 0.22;
    scene.add(fence);

    // a quiet old lamp at the edge of the clearing
    const lamp = new THREE.Group();
    const metal = new THREE.MeshStandardMaterial({ color: 0x252b27, roughness: 0.7, metalness: 0.45 });
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.07, 2.25, 6), metal);
    post.position.y = 1.12;
    lamp.add(post);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.055, 0.055), metal);
    arm.position.set(0.27, 2.12, 0);
    lamp.add(arm);
    const lantern = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.34, 0.24),
      new THREE.MeshStandardMaterial({ color: 0xb98a55, emissive: 0xffb45c, emissiveIntensity: 0.38, roughness: 0.45 })
    );
    lantern.position.set(0.57, 2.0, 0);
    lamp.add(lantern);
    const lampCap = new THREE.Mesh(new THREE.ConeGeometry(0.19, 0.16, 4), metal);
    lampCap.position.set(0.57, 2.28, 0);
    lampCap.rotation.y = Math.PI / 4;
    lamp.add(lampCap);
    const lampGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: makeGlowTexture(128),
        color: 0xffbd73,
        transparent: true,
        opacity: 0.15,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      })
    );
    lampGlow.scale.set(1.5, 1.5, 1);
    lampGlow.position.set(0.57, 2.0, 0);
    lamp.add(lampGlow);
    lamp.position.set(-6.7, 0, 0.2);
    lamp.rotation.y = -0.35;
    scene.add(lamp);
    const lampLight = new THREE.PointLight(0xffb86b, 0.32, 4.8, 2);
    lampLight.position.set(-6.1, 2.0, 0.8);
    scene.add(lampLight);

    // a very small cabin in the far left, half hidden by trees
    const cabin = new THREE.Group();
    const cabinWood = new THREE.MeshStandardMaterial({ color: 0x2c2119, roughness: 0.96, metalness: 0 });
    const cabinRoof = new THREE.MeshStandardMaterial({ color: 0x171d1a, roughness: 1, metalness: 0 });
    const cabinBody = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.6, 2.1), cabinWood);
    cabinBody.position.y = 0.8;
    cabin.add(cabinBody);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(2.05, 1.1, 4), cabinRoof);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 2.0;
    cabin.add(roof);
    const roofSnow = new THREE.Mesh(
      new THREE.ConeGeometry(2.1, 0.22, 4),
      new THREE.MeshBasicMaterial({ color: 0xb9d2c8, transparent: true, opacity: 0.42, depthWrite: false })
    );
    roofSnow.rotation.y = Math.PI / 4;
    roofSnow.position.y = 2.52;
    cabin.add(roofSnow);
    const windowMat = new THREE.MeshBasicMaterial({ color: 0xffc57b, toneMapped: false });
    const windowA = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.42), windowMat);
    windowA.position.set(-0.62, 0.9, 1.06);
    cabin.add(windowA);
    const windowB = windowA.clone();
    windowB.position.x = 0.55;
    cabin.add(windowB);
    const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.72, 0.18), cabinRoof);
    chimney.position.set(0.75, 2.3, -0.25);
    cabin.add(chimney);
    const windowGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: makeGlowTexture(128), color: 0xffb466, transparent: true, opacity: 0.16, depthWrite: false, blending: THREE.AdditiveBlending })
    );
    windowGlow.scale.set(3.2, 1.8, 1);
    windowGlow.position.set(0, 1.0, 1.35);
    cabin.add(windowGlow);
    cabin.position.set(-14, 0, -9);
    cabin.rotation.y = 0.36;
    scene.add(cabin);

    // a faint horizon haze lifts the background without touching the tree exposure
    const haze = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: makeGlowTexture(256),
        color: 0x7da79a,
        transparent: true,
        opacity: 0.13,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      })
    );
    haze.scale.set(52, 18, 1);
    haze.position.set(0, 4.8, -35);
    scene.add(haze);
  }

  function treeRadiusAt(y) {
    const t = clamp((y - TREE_BASE_Y) / (TREE_TOP_Y - TREE_BASE_Y), 0, 1);
    return TREE_BASE_RADIUS * Math.pow(1 - t, 0.89);
  }

  function makeFoliageBump() {
    const s = 512;
    const c = document.createElement("canvas");
    c.width = c.height = s;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#808080";
    ctx.fillRect(0, 0, s, s);
    const rand = mulberry32(812);
    for (let i = 0; i < 2400; i++) {
      const x = rand() * s;
      const y = rand() * s;
      const len = 2 + rand() * 11;
      const ang = -0.8 + rand() * 1.6;
      const v = 92 + Math.floor(rand() * 72);
      ctx.strokeStyle = "rgba(" + v + "," + v + "," + v + "," + (0.18 + rand() * 0.3) + ")";
      ctx.lineWidth = 0.7 + rand() * 1.8;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
      ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(4, 4);
    tex.anisotropy = renderer ? renderer.capabilities.getMaxAnisotropy() : 4;
    return tex;
  }

  function makeFoliageMap() {
    const s = 512;
    const c = document.createElement("canvas");
    c.width = c.height = s;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#efefef";
    ctx.fillRect(0, 0, s, s);
    const rand = mulberry32(291);
    ctx.lineCap = "round";
    for (let i = 0; i < 2600; i++) {
      const x = rand() * s;
      const y = rand() * s;
      const len = 3 + rand() * 13;
      const ang = -1.1 + rand() * 2.2;
      const dark = rand() > 0.34;
      const v = dark ? 95 + Math.floor(rand() * 55) : 235 + Math.floor(rand() * 20);
      ctx.strokeStyle = "rgba(" + v + "," + v + "," + v + "," + (dark ? 0.25 + rand() * 0.3 : 0.22 + rand() * 0.28) + ")";
      ctx.lineWidth = 0.6 + rand() * 1.6;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
      if (rand() > 0.55) {
        ctx.moveTo(x, y);
        ctx.lineTo(x + Math.cos(ang + 1.1) * len * 0.62, y + Math.sin(ang + 1.1) * len * 0.62);
      }
      ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(4, 3.5);
    tex.anisotropy = renderer ? renderer.capabilities.getMaxAnisotropy() : 4;
    return markSRGB(tex);
  }

  function makeTierGeometry(radius, height, seed, lightShift) {
    const segments = 84;
    const profile = [
      [0.0, 0.0],
      [0.16, 0.16],
      [0.36, 0.36],
      [0.58, 0.58],
      [0.78, 0.78],
      [0.93, 0.93],
      [1.0, 1.0],
      [1.036, 0.93]
    ];
    const rand = mulberry32(seed);
    const positions = [];
    const colors = [];
    const uvs = [];
    const indices = [];
    const cLow = new THREE.Color(0x0b3825);
    const cMid = new THREE.Color(0x1e6037);
    const cHigh = new THREE.Color(0x35864c);
    if (lightShift) {
      cLow.offsetHSL(0, 0.015, lightShift);
      cMid.offsetHSL(0, 0.02, lightShift);
      cHigh.offsetHSL(0, 0.02, lightShift);
    }

    for (let i = 0; i < profile.length; i++) {
      const t = profile[i][0];
      const rMul = profile[i][1];
      const isLip = i === profile.length - 1;
      const y = height * (1 - t) - (isLip ? height * 0.105 : 0);
      const rr = radius * (isLip ? 0.955 : rMul);
      for (let s = 0; s <= segments; s++) {
        const a = (s / segments) * TAU;
        const ripple = 1 + 0.052 * Math.sin(a * 7 + seed * 0.9) + 0.023 * Math.sin(a * 17 - seed * 1.7);
        let py = y;
        if (isLip) {
          py -= (0.05 + 0.11 * Math.pow(Math.abs(Math.sin(a * 5.5 + seed * 1.3)), 2.2)) * (0.4 + rand() * 0.6);
        }
        const px = Math.cos(a) * rr * ripple;
        const pz = Math.sin(a) * rr * ripple;
        positions.push(px, py, pz);
        uvs.push(s / segments, 1 - i / (profile.length - 1));

        let shadeMix = clamp(t * 0.62 + 0.14 * Math.sin(a * 3.2 + seed) + rand() * 0.08, 0, 1);
        if (isLip) shadeMix = Math.min(1, shadeMix + 0.1);
        const col = new THREE.Color();
        if (shadeMix < 0.5) col.lerpColors(cLow, cMid, shadeMix * 2);
        else col.lerpColors(cMid, cHigh, (shadeMix - 0.5) * 2);
        colors.push(col.r, col.g, col.b);
      }
    }

    const stride = segments + 1;
    for (let i = 0; i < profile.length - 1; i++) {
      for (let s = 0; s < segments; s++) {
        const a = i * stride + s;
        const b = a + 1;
        const c = a + stride;
        const d = c + 1;
        indices.push(a, c, b, b, c, d);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }

  function makeBarkTexture() {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 512;
    const ctx = c.getContext("2d");
    const base = ctx.createLinearGradient(0, 0, 256, 0);
    base.addColorStop(0, "#6e4728");
    base.addColorStop(0.28, "#9a6a3d");
    base.addColorStop(0.55, "#b27b46");
    base.addColorStop(0.78, "#8a5a33");
    base.addColorStop(1, "#5f3d23");
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 256, 512);
    const rand = mulberry32(6619);
    for (let i = 0; i < 150; i++) {
      const x = rand() * 256;
      const y = rand() * 512;
      const w = 1 + rand() * 5;
      const h = 22 + rand() * 120;
      const light = rand() > 0.45;
      ctx.fillStyle = light
        ? "rgba(229,179,112," + (0.05 + rand() * 0.13) + ")"
        : "rgba(43,24,13," + (0.07 + rand() * 0.18) + ")";
      ctx.beginPath();
      ctx.ellipse(x, y, w, h, 0.08 + rand() * 0.12, 0, TAU);
      ctx.fill();
    }
    for (let i = 0; i < 5; i++) {
      const x = 35 + rand() * 185;
      const y = 55 + rand() * 390;
      ctx.strokeStyle = "rgba(57,33,17,0.7)";
      ctx.lineWidth = 2 + rand() * 2;
      ctx.beginPath();
      ctx.ellipse(x, y, 7 + rand() * 8, 15 + rand() * 20, 0.15, 0, TAU);
      ctx.stroke();
      ctx.fillStyle = "rgba(30,17,9,0.55)";
      ctx.beginPath();
      ctx.ellipse(x, y, 4 + rand() * 3, 8 + rand() * 8, 0.15, 0, TAU);
      ctx.fill();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 1.6);
    tex.anisotropy = renderer ? renderer.capabilities.getMaxAnisotropy() : 4;
    return markSRGB(tex);
  }

  function buildTree() {
    treeGroup = new THREE.Group();
    scene.add(treeGroup);

    // tall exposed yellow-brown trunk
    const trunkMat = new THREE.MeshStandardMaterial({
      color: 0xe2b17a,
      map: makeBarkTexture(),
      roughness: 0.93,
      metalness: 0,
      emissive: 0x3a210e,
      emissiveIntensity: 0.08
    });
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.55, 3.0, 16), trunkMat);
    trunk.position.y = 1.5;
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    treeGroup.add(trunk);

    const rootFlare = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.86, 0.4, 16), trunkMat);
    rootFlare.position.y = 0.19;
    rootFlare.castShadow = true;
    rootFlare.receiveShadow = true;
    treeGroup.add(rootFlare);

    // dark inner cone prevents see-through gaps
    const core = new THREE.Mesh(
      new THREE.ConeGeometry(2.72, 7.0, 48, 1, true),
      new THREE.MeshStandardMaterial({
        color: 0x061d14,
        roughness: 1,
        metalness: 0,
        side: THREE.DoubleSide
      })
    );
    core.position.y = 6.4;
    treeGroup.add(core);

    const foliageBump = makeFoliageBump();
    const foliageMap = makeFoliageMap();
    const tierMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.79,
      metalness: 0.015,
      side: THREE.DoubleSide,
      map: foliageMap,
      bumpMap: foliageBump,
      bumpScale: 0.16,
      emissive: 0x03170e,
      emissiveIntensity: 0.38
    });

    const branchGeo = new THREE.ConeGeometry(0.085, 1, 6, 1);
    branchGeo.translate(0, 0.5, 0);

    const needleGeo = new THREE.ConeGeometry(0.018, 0.2, 4, 1);
    needleGeo.translate(0, 0.1, 0);

    const tierCount = 10;
    const branchData = [];
    const needleMatrices = [];
    const up = new THREE.Vector3(0, 1, 0);
    const q = new THREE.Quaternion();
    const dummy = new THREE.Object3D();
    const rand = mulberry32(1001);

    for (let i = 0; i < tierCount; i++) {
      const t = i / (tierCount - 1);
      const baseY = TREE_BASE_Y + i * 0.66 + (rand() - 0.5) * 0.035;
      const height = 1.2 - t * 0.1;
      const radius = Math.max(0.36, TREE_BASE_RADIUS * Math.pow(1 - t, 0.9) * (0.992 + rand() * 0.026));
      const seed = 41 + i * 11.7;
      const tier = new THREE.Mesh(makeTierGeometry(radius, height, seed, i % 2 ? 0.022 : -0.004), tierMat);
      tier.position.y = baseY;
      tier.rotation.y = rand() * 0.22;
      tier.castShadow = true;
      tier.receiveShadow = true;
      treeGroup.add(tier);

      const branches = 42;
      for (let j = 0; j < branches; j++) {
        const a = (j / branches) * TAU + rand() * 0.07 + i * 0.29;
        const rr = radius * (0.84 + rand() * 0.07);
        const y = baseY + 0.08 + rand() * 0.13;
        const len = 0.18 + radius * (0.18 + rand() * 0.07);
        const dir = new THREE.Vector3(Math.cos(a) * 0.97, -0.2 - rand() * 0.1, Math.sin(a) * 0.97).normalize();
        q.setFromUnitVectors(up, dir);
        dummy.position.set(Math.cos(a) * rr, y, Math.sin(a) * rr);
        dummy.quaternion.copy(q);
        dummy.scale.set(0.48 + rand() * 0.38, len, 0.48 + rand() * 0.38);
        dummy.updateMatrix();
        branchData.push({ matrix: dummy.matrix.clone(), tone: j % 5 });
      }

      // secondary short sprays add body and a softer, feathered silhouette
      for (let j = 0; j < 12; j++) {
        const a = (j / 12) * TAU + i * 0.41 + rand() * 0.14;
        const rr = radius * (0.76 + rand() * 0.1);
        const y = baseY + 0.03 + rand() * 0.08;
        const len = 0.26 + radius * (0.13 + rand() * 0.04);
        const dir = new THREE.Vector3(Math.cos(a) * 0.9, -0.36 - rand() * 0.12, Math.sin(a) * 0.9).normalize();
        q.setFromUnitVectors(up, dir);
        dummy.position.set(Math.cos(a) * rr, y, Math.sin(a) * rr);
        dummy.quaternion.copy(q);
        dummy.scale.set(1.6 + rand() * 0.6, len, 0.4 + rand() * 0.2);
        dummy.updateMatrix();
        branchData.push({ matrix: dummy.matrix.clone(), tone: (j + i) % 5 });
      }

      // soft green needles give the smooth tier surface some texture
      for (let j = 0; j < 88; j++) {
        const a = rand() * TAU;
        const u = 0.12 + rand() * 0.84;
        const y = baseY + height * (1 - u);
        const rr = radius * u * (0.94 + rand() * 0.05);
        const dir = new THREE.Vector3(Math.cos(a) * 0.88, -0.34 - rand() * 0.24, Math.sin(a) * 0.88).normalize();
        q.setFromUnitVectors(up, dir);
        dummy.position.set(Math.cos(a) * rr, y, Math.sin(a) * rr);
        dummy.quaternion.copy(q);
        const s = 0.55 + rand() * 1.15;
        dummy.scale.set(s, 0.7 + rand() * 0.9, s);
        dummy.updateMatrix();
        needleMatrices.push(dummy.matrix.clone());
      }
    }

    const branchPalette = [0x2a6d42, 0x367d4b, 0x428f58, 0x24623b, 0x317347];
    branchPalette.forEach((color, tone) => {
      const group = branchData.filter((d) => d.tone === tone);
      if (!group.length) return;
      const mat = new THREE.MeshStandardMaterial({
        color,
        roughness: 0.93,
        metalness: 0,
        map: foliageMap,
        emissive: 0x03170d,
        emissiveIntensity: 0.32
      });
      const mesh = new THREE.InstancedMesh(branchGeo, mat, group.length);
      group.forEach((d, i) => mesh.setMatrixAt(i, d.matrix));
      mesh.instanceMatrix.needsUpdate = true;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      treeGroup.add(mesh);
    });

    const needleMat = new THREE.MeshStandardMaterial({
      color: 0x1c5232,
      roughness: 0.98,
      metalness: 0,
      map: foliageMap,
      emissive: 0x03170d,
      emissiveIntensity: 0.25
    });
    const needleMesh = new THREE.InstancedMesh(needleGeo, needleMat, needleMatrices.length);
    needleMatrices.forEach((m, i) => needleMesh.setMatrixAt(i, m));
    needleMesh.instanceMatrix.needsUpdate = true;
    needleMesh.castShadow = false;
    needleMesh.receiveShadow = true;
    treeGroup.add(needleMesh);

    // star topper
    buildStar();

    // tree decorations
    buildFairyLights();
    buildLightGarland();
    buildOrnaments();
    buildGifts();
    buildInteractiveGifts();
    buildTreeDetails();
  }

  function buildStar() {
    starGroup = new THREE.Group();
    starGroup.position.set(0, 10.2, 0);
    treeGroup.add(starGroup);

    const shape = new THREE.Shape();
    const points = 5;
    for (let i = 0; i < points * 2; i++) {
      const rad = i % 2 === 0 ? 0.58 : 0.235;
      const a = (i / (points * 2)) * TAU - Math.PI / 2;
      const x = Math.cos(a) * rad;
      const y = Math.sin(a) * rad;
      if (i === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    }
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.1,
      bevelEnabled: true,
      bevelSegments: 2,
      steps: 1,
      bevelSize: 0.022,
      bevelThickness: 0.022
    });
    geo.center();

    const mat = new THREE.MeshStandardMaterial({
      color: 0xf6c763,
      emissive: 0xffaa2d,
      emissiveIntensity: 0.72,
      metalness: 0.82,
      roughness: 0.24,
      envMapIntensity: 1.6
    });
    starMesh = new THREE.Mesh(geo, mat);
    starMesh.castShadow = true;
    starGroup.add(starMesh);

    starHalo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: getSoftGlow("star"),
        color: 0xffcf75,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
        depthTest: true,
        blending: THREE.AdditiveBlending
      })
    );
    starHalo.scale.set(3.7, 3.7, 1);
    starHalo.position.z = -0.08;
    starGroup.add(starHalo);

    const starFlare = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: makeStarFlareTexture(),
        color: 0xffe1a1,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
        depthTest: true,
        blending: THREE.AdditiveBlending
      })
    );
    starFlare.scale.set(7.4, 7.4, 1);
    starFlare.position.z = -0.14;
    starFlare.material.rotation = 0.18;
    starFlare.material.opacity = 0.46;
    starGroup.add(starFlare);
    starGroup.userData.flare = starFlare;

    const starLight = new THREE.PointLight(0xffc465, 1.75, 7, 2);
    starLight.position.y = 0.15;
    starGroup.add(starLight);

    // small sparkles orbiting the star
    const sparkGeo = new THREE.BufferGeometry();
    const pos = [];
    for (let i = 0; i < 28; i++) {
      const a = Math.random() * TAU;
      const r = 0.45 + Math.random() * 0.65;
      pos.push(Math.cos(a) * r, Math.sin(a) * r * 0.8, (Math.random() - 0.5) * 0.4);
    }
    sparkGeo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    const sparkMat = new THREE.PointsMaterial({
      color: 0xffe1a4,
      size: 0.045,
      map: makeSnowflakeTexture(),
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    const sparks = new THREE.Points(sparkGeo, sparkMat);
    starGroup.add(sparks);
    starGroup.userData.sparks = sparks;
  }

  function makePointsMaterial(base, fragmentType) {
    return new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) }
      },
      vertexShader: `
        attribute float aSize;
        attribute float aPhase;
        attribute vec3 aColor;
        varying vec3 vColor;
        varying float vTwinkle;
        uniform float uTime;
        uniform float uPixelRatio;
        void main() {
          vColor = aColor;
          vTwinkle = 0.62 + 0.38 * sin(uTime * 2.15 + aPhase);
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mvPosition;
          gl_PointSize = aSize * uPixelRatio * (232.0 / max(1.0, -mvPosition.z)) * (0.78 + 0.22 * vTwinkle);
        }
      `,
      fragmentShader: fragmentType === "snow"
        ? `
        varying vec3 vColor;
        varying float vTwinkle;
        void main() {
          vec2 uv = gl_PointCoord - 0.5;
          float d = length(uv);
          float alpha = smoothstep(0.5, 0.08, d);
          alpha *= alpha;
          gl_FragColor = vec4(vec3(0.93, 0.98, 1.0), alpha * 0.92);
        }
      `
        : `
        varying vec3 vColor;
        varying float vTwinkle;
        void main() {
          vec2 uv = gl_PointCoord - 0.5;
          float d = length(uv);
          float core = smoothstep(0.16, 0.0, d);
          float halo = smoothstep(0.5, 0.05, d);
          float alpha = (halo * 0.62 + core * 0.85) * vTwinkle;
          gl_FragColor = vec4(vColor * (1.25 + core * 0.9), alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      blending: fragmentType === "snow" ? THREE.NormalBlending : THREE.AdditiveBlending,
      toneMapped: false
    });
  }

  function buildFairyLights() {
    const count = 320;
    const positions = [];
    const colors = [];
    const sizes = [];
    const phases = [];
    const palette = [0xffe0a1, 0xffb85c, 0xff7b68, 0xa8f0cd, 0xcfe9ff, 0xfff6df];
    const rand = mulberry32(505);
    for (let i = 0; i < count; i++) {
      const u = i / (count - 1);
      const y = TREE_BASE_Y + 0.25 + u * (TREE_TOP_Y - TREE_BASE_Y - 0.65);
      const angle = u * 31.6 + Math.sin(u * 11) * 0.38;
      const r = treeRadiusAt(y) * 0.99 + 0.055;
      positions.push(Math.cos(angle) * r, y + Math.sin(i * 8.3) * 0.03, Math.sin(angle) * r);
      const c = new THREE.Color(palette[i % palette.length]);
      colors.push(c.r, c.g, c.b);
      sizes.push(0.46 + rand() * 0.54);
      phases.push(rand() * TAU);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute("aColor", new THREE.Float32BufferAttribute(colors, 3));
    geo.setAttribute("aSize", new THREE.Float32BufferAttribute(sizes, 1));
    geo.setAttribute("aPhase", new THREE.Float32BufferAttribute(phases, 1));
    const mat = makePointsMaterial("lights", "lights");
    lightsPoints = new THREE.Points(geo, mat);
    lightsPoints.frustumCulled = false;
    treeGroup.add(lightsPoints);
  }

  function buildLightGarland() {
    const turns = 6.1;
    const steps = 560;
    const pts = [];
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const y = TREE_BASE_Y + 0.28 + u * (TREE_TOP_Y - TREE_BASE_Y - 0.52);
      const angle = u * TAU * turns + 0.35;
      const r = treeRadiusAt(y) * 0.95 + 0.16;
      pts.push(new THREE.Vector3(Math.cos(angle) * r, y, Math.sin(angle) * r));
    }
    const curve = new THREE.CatmullRomCurve3(pts, false, "catmullrom", 0.2);
    const coreGeo = new THREE.TubeGeometry(curve, 700, 0.018, 5, false);
    const coreMat = new THREE.MeshBasicMaterial({
      color: 0xffdc99,
      toneMapped: false
    });
    const core = new THREE.Mesh(coreGeo, coreMat);
    core.frustumCulled = false;
    treeGroup.add(core);

    const glowGeo = new THREE.TubeGeometry(curve, 320, 0.062, 4, false);
    const glowMat = new THREE.MeshBasicMaterial({
      color: 0xffb353,
      transparent: true,
      opacity: 0.17,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false
    });
    const glow = new THREE.Mesh(glowGeo, glowMat);
    glow.frustumCulled = false;
    treeGroup.add(glow);

    const bulbCount = 115;
    const bulbGeo = new THREE.SphereGeometry(0.036, 7, 5);
    const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffe5b0, toneMapped: false });
    const bulbs = new THREE.InstancedMesh(bulbGeo, bulbMat, bulbCount);
    const dummy = new THREE.Object3D();
    const bulbPalette = [0xffe4ad, 0xffc36b, 0xff8c72, 0xb8f0d0];
    for (let i = 0; i < bulbCount; i++) {
      const p = curve.getPoint(i / (bulbCount - 1));
      dummy.position.copy(p);
      const s = 0.8 + (i % 4) * 0.08;
      dummy.scale.setScalar(s);
      dummy.updateMatrix();
      bulbs.setMatrixAt(i, dummy.matrix);
      bulbs.setColorAt(i, new THREE.Color(bulbPalette[i % bulbPalette.length]));
    }
    bulbs.instanceMatrix.needsUpdate = true;
    if (bulbs.instanceColor) bulbs.instanceColor.needsUpdate = true;
    bulbs.frustumCulled = false;
    treeGroup.add(bulbs);
  }

  function buildOrnaments() {
    const rand = mulberry32(733);
    const palette = [0xd94e4a, 0xf2c15d, 0xf0e4c9, 0x8fd3b0, 0xb84c45, 0xe8b04f];
    const sphereGeo = new THREE.SphereGeometry(1, 18, 14);
    const ringGeo = new THREE.TorusGeometry(0.055, 0.014, 5, 10);
    const ringMat = new THREE.MeshStandardMaterial({ color: 0xd8b66b, metalness: 0.7, roughness: 0.3 });
    const count = 38;
    for (let i = 0; i < count; i++) {
      const y = TREE_BASE_Y + 0.8 + rand() * (TREE_TOP_Y - TREE_BASE_Y - 2.1);
      const a = rand() * TAU;
      const r = treeRadiusAt(y) * (0.9 + rand() * 0.1) + 0.075;
      const size = 0.095 + rand() * 0.075;
      const mat = new THREE.MeshStandardMaterial({
        color: palette[i % palette.length],
        metalness: 0.58,
        roughness: 0.19,
        emissive: palette[i % palette.length],
        emissiveIntensity: 0.055,
        envMapIntensity: 1.25
      });
      const ball = new THREE.Mesh(sphereGeo, mat);
      ball.scale.setScalar(size);
      ball.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
      ball.castShadow = true;
      treeGroup.add(ball);

      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.scale.setScalar(0.9 + size);
      ring.position.set(ball.position.x, ball.position.y + size + 0.035, ball.position.z);
      ring.rotation.x = Math.PI / 2;
      treeGroup.add(ring);
    }

    // a few larger statement baubles, plus tiny golden caps
    const bigPalette = [0xc63e3f, 0xf1c35f, 0x80c9a8, 0xf1dfc2, 0xd26050];
    for (let i = 0; i < 8; i++) {
      const y = TREE_BASE_Y + 1.0 + rand() * (TREE_TOP_Y - TREE_BASE_Y - 2.8);
      const a = (i / 8) * TAU + 0.4 + rand() * 0.35;
      const r = treeRadiusAt(y) * (0.93 + rand() * 0.06) + 0.13;
      const size = 0.14 + rand() * 0.08;
      const mat = new THREE.MeshStandardMaterial({
        color: bigPalette[i % bigPalette.length],
        metalness: 0.72,
        roughness: 0.12,
        envMapIntensity: 1.5,
        emissive: bigPalette[i % bigPalette.length],
        emissiveIntensity: 0.07
      });
      const ball = new THREE.Mesh(sphereGeo, mat);
      ball.scale.setScalar(size);
      ball.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
      ball.castShadow = true;
      treeGroup.add(ball);
      const cap = new THREE.Mesh(ringGeo, ringMat);
      cap.scale.setScalar(1.2 + size);
      cap.position.set(ball.position.x, y + size + 0.035, ball.position.z);
      cap.rotation.x = Math.PI / 2;
      treeGroup.add(cap);
    }
  }

  function buildGifts() {
    const rand = mulberry32(2026);
    const specs = [
      { p: [-2.95, 0.46, 2.35], s: [1.05, 0.92, 1.05], c: 0x8e2b2c, ribbon: 0xe7c57f, ry: -0.22 },
      { p: [2.82, 0.36, 2.62], s: [0.9, 0.72, 0.9], c: 0x1e4f42, ribbon: 0xe8cf9a, ry: 0.32 },
      { p: [-3.72, 0.29, 0.86], s: [0.78, 0.58, 0.74], c: 0x2b3a54, ribbon: 0xd9b87a, ry: 0.2 },
      { p: [3.42, 0.28, 0.74], s: [0.72, 0.56, 0.72], c: 0x9a6a2f, ribbon: 0xf1dfb1, ry: -0.38 }
    ];
    specs.forEach((spec, index) => {
      const g = new THREE.Group();
      const [w, h, d] = spec.s;
      const boxMat = new THREE.MeshStandardMaterial({
        color: spec.c,
        roughness: 0.46,
        metalness: 0.1,
        envMapIntensity: 1.1
      });
      const ribbonMat = new THREE.MeshStandardMaterial({
        color: spec.ribbon,
        metalness: 0.42,
        roughness: 0.3,
        envMapIntensity: 1.2
      });
      const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), boxMat);
      box.castShadow = true;
      box.receiveShadow = true;
      g.add(box);

      const rw = w * 0.115;
      const topRibbonA = new THREE.Mesh(new THREE.BoxGeometry(rw, 0.018, d + 0.014), ribbonMat);
      topRibbonA.position.y = h / 2 + 0.011;
      g.add(topRibbonA);
      const topRibbonB = new THREE.Mesh(new THREE.BoxGeometry(w + 0.014, 0.018, rw), ribbonMat);
      topRibbonB.position.y = h / 2 + 0.012;
      g.add(topRibbonB);

      const sideRibbon = new THREE.Mesh(new THREE.BoxGeometry(rw, h + 0.01, 0.015), ribbonMat);
      sideRibbon.position.set(0, 0, d / 2 + 0.009);
      g.add(sideRibbon);
      const sideRibbonBack = sideRibbon.clone();
      sideRibbonBack.position.z = -d / 2 - 0.009;
      g.add(sideRibbonBack);

      const bow = new THREE.Group();
      const bowMat = ribbonMat;
      const lobeGeo = new THREE.TorusGeometry(0.11, 0.035, 6, 12);
      const lobeA = new THREE.Mesh(lobeGeo, bowMat);
      lobeA.scale.set(1.35, 0.72, 1);
      lobeA.rotation.set(Math.PI / 2, 0, 0.45);
      lobeA.position.set(-0.1, 0.09, 0);
      bow.add(lobeA);
      const lobeB = lobeA.clone();
      lobeB.position.x = 0.1;
      lobeB.rotation.z = -0.45;
      bow.add(lobeB);
      const knot = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), bowMat);
      knot.position.y = 0.09;
      bow.add(knot);
      bow.position.y = h / 2 + 0.02;
      bow.rotation.y = index * 0.8;
      g.add(bow);

      g.position.set(spec.p[0], spec.p[1], spec.p[2]);
      g.rotation.y = spec.ry;
      scene.add(g);
    });
    // set deterministic near-gift snow smudges
    const snowMat = new THREE.MeshStandardMaterial({ color: 0xf2fbf8, roughness: 0.96 });
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.25 + rand() * 0.5, 12, 8), snowMat);
      m.scale.y = 0.18;
      m.position.set((rand() - 0.5) * 7.2, -0.02, 1.4 + rand() * 2.7);
      m.receiveShadow = true;
      scene.add(m);
    }
  }

  function buildInteractiveGifts() {
    giftGroup = new THREE.Group();
    giftGroup.name = "interactive-gifts";
    scene.add(giftGroup);
    const specs = [
      { id: 1, p: [-1.18, -1.55], s: [1.16, 0.94, 1.08], c: 0x7d252a, ribbon: 0xe8bf71, ry: 0.18 },
      { id: 2, p: [1.05, -1.45], s: [0.88, 0.72, 0.84], c: 0x1b4d40, ribbon: 0xead39b, ry: -0.28 }
    ];

    giftEntries = specs.map((spec, index) => {
      const [w, h, d] = spec.s;
      const group = new THREE.Group();
      group.position.set(spec.p[0], 0, spec.p[1]);
      group.rotation.y = spec.ry;
      giftGroup.add(group);

      const boxMat = new THREE.MeshStandardMaterial({
        color: spec.c,
        roughness: 0.46,
        metalness: 0.1,
        envMapIntensity: 1.1
      });
      const ribbonMat = new THREE.MeshStandardMaterial({
        color: spec.ribbon,
        metalness: 0.42,
        roughness: 0.3,
        envMapIntensity: 1.2
      });

      const base = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), boxMat);
      base.position.y = h / 2;
      base.castShadow = true;
      base.receiveShadow = true;
      base.userData.giftIndex = index;
      group.add(base);
      giftHitMeshes.push(base);

      const rw = Math.max(0.1, w * 0.115);
      const strip = (pw, ph, pd, x, y, z) => {
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(pw, ph, pd), ribbonMat);
        mesh.position.set(x, y, z);
        mesh.castShadow = true;
        group.add(mesh);
        return mesh;
      };
      strip(rw, h + 0.01, 0.018, 0, h / 2, d / 2 + 0.011);
      strip(rw, h + 0.01, 0.018, 0, h / 2, -d / 2 - 0.011);
      strip(0.018, h + 0.01, rw, w / 2 + 0.011, h / 2, 0);
      strip(0.018, h + 0.01, rw, -w / 2 - 0.011, h / 2, 0);

      const lid = new THREE.Group();
      lid.position.set(0, h + 0.085, 0);
      const lidBox = new THREE.Mesh(new THREE.BoxGeometry(w * 1.04, 0.17, d * 1.04), boxMat);
      lidBox.castShadow = true;
      lidBox.receiveShadow = true;
      lidBox.userData.giftIndex = index;
      lid.add(lidBox);
      giftHitMeshes.push(lidBox);

      const lidRibbonA = new THREE.Mesh(new THREE.BoxGeometry(rw * 1.04, 0.022, d * 1.05), ribbonMat);
      lidRibbonA.position.y = 0.096;
      lid.add(lidRibbonA);
      const lidRibbonB = new THREE.Mesh(new THREE.BoxGeometry(w * 1.05, 0.022, rw * 1.04), ribbonMat);
      lidRibbonB.position.y = 0.096;
      lid.add(lidRibbonB);

      const bow = new THREE.Group();
      const lobeGeo = new THREE.TorusGeometry(0.11, 0.035, 6, 12);
      const lobeA = new THREE.Mesh(lobeGeo, ribbonMat);
      lobeA.scale.set(1.35, 0.72, 1);
      lobeA.rotation.set(Math.PI / 2, 0, 0.45);
      lobeA.position.set(-0.1, 0.1, 0);
      bow.add(lobeA);
      const lobeB = lobeA.clone();
      lobeB.position.x = 0.1;
      lobeB.rotation.z = -0.45;
      bow.add(lobeB);
      const knot = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), ribbonMat);
      knot.position.y = 0.1;
      bow.add(knot);
      bow.position.y = 0.14;
      bow.scale.setScalar(Math.min(1, w / 1.12));
      lid.add(bow);
      group.add(lid);

      const glowPlane = new THREE.Mesh(
        new THREE.PlaneGeometry(w * 0.86, d * 0.86),
        new THREE.MeshBasicMaterial({
          map: makeGlowTexture(128),
          color: 0xffc36a,
          transparent: true,
          opacity: 0,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
          toneMapped: false
        })
      );
      glowPlane.rotation.x = -Math.PI / 2;
      glowPlane.position.y = h + 0.03;
      glowPlane.renderOrder = 2;
      group.add(glowPlane);

      const glowLight = new THREE.PointLight(0xffbf6b, 0, 5, 2);
      glowLight.position.set(0, h + 0.35, 0);
      group.add(glowLight);

      const tag = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: makeGiftTagTexture(spec.id, false),
          transparent: true,
          opacity: 0.94,
          depthWrite: false
        })
      );
      tag.scale.set(0.92, 0.333, 1);
      tag.position.set(0, h + 0.98, 0);
      group.add(tag);

      const meta = GIFT_DEFAULTS[spec.id] || { title: "礼物 " + (index + 1), text: "", images: [] };
      return {
        index,
        id: spec.id,
        title: meta.title,
        text: meta.text,
        images: [],
        imagePath: null,
        imageVersion: null,
        group,
        base,
        lid,
        lidBox,
        tag,
        glowLight,
        glowPlane,
        opened: false,
        openProgress: 0,
        size: [w, h, d]
      };
    });

    loadLocalGiftContent();
    updateGiftSyncUI();
  }

  function buildTreeDetails() {
    const rand = mulberry32(8801);

    // fine snow dust caught on the branch tips
    const dustCount = 520;
    const dustPos = [];
    const dustColors = [];
    for (let i = 0; i < dustCount; i++) {
      const y = TREE_BASE_Y + 0.35 + rand() * (TREE_TOP_Y - TREE_BASE_Y - 0.6);
      const a = rand() * TAU;
      const r = treeRadiusAt(y) * (0.88 + rand() * 0.12);
      dustPos.push(Math.cos(a) * r, y + (rand() - 0.5) * 0.16, Math.sin(a) * r);
      const c = new THREE.Color().setHSL(0.48 + rand() * 0.06, 0.2 + rand() * 0.2, 0.82 + rand() * 0.14);
      dustColors.push(c.r, c.g, c.b);
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute("position", new THREE.Float32BufferAttribute(dustPos, 3));
    dustGeo.setAttribute("color", new THREE.Float32BufferAttribute(dustColors, 3));
    treeSnowPoints = new THREE.Points(
      dustGeo,
      new THREE.PointsMaterial({
        size: 0.075,
        map: makeSnowflakeTexture(),
        transparent: true,
        opacity: 0.85,
        vertexColors: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        sizeAttenuation: true
      })
    );
    treeSnowPoints.frustumCulled = false;
    treeSnowDust = treeSnowPoints;
    treeGroup.add(treeSnowPoints);

    // a little extra snow lying on the outer branches
    const caps = 58;
    const capGeo = new THREE.SphereGeometry(1, 6, 4);
    const capMat = new THREE.MeshStandardMaterial({
      color: 0xf1fbf6,
      roughness: 0.9,
      metalness: 0,
      emissive: 0x7d9489,
      emissiveIntensity: 0.32
    });
    const capMesh = new THREE.InstancedMesh(capGeo, capMat, caps);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < caps; i++) {
      const y = TREE_BASE_Y + 0.55 + rand() * (TREE_TOP_Y - TREE_BASE_Y - 1.15);
      const a = rand() * TAU;
      const r = treeRadiusAt(y) * (0.92 + rand() * 0.07);
      dummy.position.set(Math.cos(a) * r, y + 0.04, Math.sin(a) * r);
      const s = 0.035 + rand() * 0.07;
      dummy.scale.set(s * (1.4 + rand()), s * 0.32, s * (1.2 + rand()));
      dummy.rotation.set(0, rand() * TAU, 0);
      dummy.updateMatrix();
      capMesh.setMatrixAt(i, dummy.matrix);
    }
    capMesh.instanceMatrix.needsUpdate = true;
    capMesh.castShadow = false;
    capMesh.receiveShadow = true;
    treeSnowLegacyCaps = capMesh;
    treeGroup.add(capMesh);

    // a few suspended crystal drops catch the light between the branches
    const icicleMat = new THREE.MeshStandardMaterial({
      color: 0xd6f3ea,
      metalness: 0.18,
      roughness: 0.16,
      transparent: true,
      opacity: 0.8,
      emissive: 0x1b4b3b,
      emissiveIntensity: 0.26
    });
    for (let i = 0; i < 9; i++) {
      const y = TREE_BASE_Y + 1.0 + rand() * (TREE_TOP_Y - TREE_BASE_Y - 2.0);
      const a = rand() * TAU;
      const r = treeRadiusAt(y) * (0.9 + rand() * 0.06);
      const drop = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.42 + rand() * 0.22, 5), icicleMat);
      drop.rotation.x = Math.PI;
      drop.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
      drop.castShadow = true;
      treeGroup.add(drop);
    }

    // tiny gold motes floating around the tree
    const sparkCount = 120;
    const sparkPos = [];
    const sparkCol = [];
    const sparkSize = [];
    const sparkPhase = [];
    for (let i = 0; i < sparkCount; i++) {
      const y = TREE_BASE_Y + 0.15 + rand() * (TREE_TOP_Y - TREE_BASE_Y - 0.3);
      const a = rand() * TAU;
      const r = treeRadiusAt(y) + 0.15 + rand() * 0.8;
      sparkPos.push(Math.cos(a) * r, y, Math.sin(a) * r);
      const warm = rand() > 0.4;
      const c = warm
        ? new THREE.Color().setHSL(0.12 + rand() * 0.03, 0.75, 0.62 + rand() * 0.16)
        : new THREE.Color().setHSL(0.45 + rand() * 0.05, 0.6, 0.74);
      sparkCol.push(c.r, c.g, c.b);
      sparkSize.push(0.28 + rand() * 0.5);
      sparkPhase.push(rand() * TAU);
    }
    const sparkGeo = new THREE.BufferGeometry();
    sparkGeo.setAttribute("position", new THREE.Float32BufferAttribute(sparkPos, 3));
    sparkGeo.setAttribute("aColor", new THREE.Float32BufferAttribute(sparkCol, 3));
    sparkGeo.setAttribute("aSize", new THREE.Float32BufferAttribute(sparkSize, 1));
    sparkGeo.setAttribute("aPhase", new THREE.Float32BufferAttribute(sparkPhase, 1));
    treeSparkles = new THREE.Points(sparkGeo, makePointsMaterial("treeSparkles", "lights"));
    treeSparkles.frustumCulled = false;
    treeGroup.add(treeSparkles);

    // little teddy bears hanging from the branches
    const bearSpots = [
      [4.15, 24, 0x9d6d48, 0xc95e56],
      [5.35, 96, 0xd7b28a, 0x7fb99c],
      [4.6, 168, 0x8a6044, 0xd8a85a],
      [6.2, 238, 0xe0c3a2, 0xb85e58],
      [5.1, 304, 0xa77855, 0x87b99d]
    ];
    bearSpots.forEach(([y, deg, fur, accent], i) => {
      const a = deg * DEG + (i % 2) * 0.06;
      const r = treeRadiusAt(y) * 0.94 + 0.16;
      const bear = createTeddyBear(fur, accent);
      bear.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
      bear.rotation.y = a;
      bear.scale.setScalar(1.12);
      treeGroup.add(bear);

      const thread = new THREE.Mesh(
        new THREE.CylinderGeometry(0.006, 0.006, 0.28, 4),
        new THREE.MeshStandardMaterial({ color: 0xc9a25d, metalness: 0.5, roughness: 0.4 })
      );
      thread.position.set(bear.position.x, y + 0.39, bear.position.z);
      treeGroup.add(thread);
    });

    buildTreeSnowAccumulation();
  }

  function buildTreeSnowAccumulation() {
    const rand = mulberry32(4417);
    const capGeo = new THREE.SphereGeometry(1, 8, 5);
    const capMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.94,
      metalness: 0,
      emissive: 0xdfece5,
      emissiveIntensity: 0.52,
      transparent: true,
      opacity: 0.9,
      depthWrite: false
    });
    const baseCount = 160;
    const edgeCount = 120;
    const frontCount = 100;
    const count = baseCount + edgeCount + frontCount + 38 + 7;
    treeSnowCaps = new THREE.InstancedMesh(capGeo, capMat, count);
    treeSnowCapData = [];
    const dummy = new THREE.Object3D();
    for (let i = 0; i < baseCount; i++) {
      const tier = Math.floor(rand() * 10);
      const tierBase = TREE_BASE_Y + tier * 0.66;
      const tierHeight = 1.1;
      const baseRadius = treeRadiusAt(tierBase);
      const local = 0.06 + rand() * 0.72;
      const surfaceRadius = baseRadius * (1 - local / tierHeight);
      const frac = 0.72 + rand() * 0.25;
      const angle = rand() * TAU;
      const size = 0.035 + rand() * 0.065;
      treeSnowCapData.push({
        x: Math.cos(angle) * surfaceRadius * frac,
        y: tierBase + local,
        z: Math.sin(angle) * surfaceRadius * frac,
        sx: size * (1.5 + rand() * 0.8),
        sy: 0.012 + rand() * 0.022,
        sz: size * (0.7 + rand() * 0.5),
        ry: angle + Math.PI / 2 + (rand() - 0.5) * 0.5
      });
    }
    // snow rims along the visible outer edges of each tier
    for (let i = 0; i < edgeCount; i++) {
      const tier = i % 10;
      const tierBase = TREE_BASE_Y + tier * 0.66;
      const baseRadius = treeRadiusAt(tierBase);
      const angle = rand() * TAU;
      const local = 0.025 + rand() * 0.2;
      const radius = baseRadius * (1.005 + rand() * 0.045);
      const size = 0.06 + rand() * 0.085;
      treeSnowCapData.push({
        x: Math.cos(angle) * radius,
        y: tierBase + local + 0.025,
        z: Math.sin(angle) * radius,
        sx: size * (1.55 + rand() * 0.7),
        sy: 0.014 + rand() * 0.026,
        sz: size * (0.6 + rand() * 0.4),
        ry: angle + Math.PI / 2 + (rand() - 0.5) * 0.4
      });
    }
    // a dusting on the camera-facing upper slopes so the lower branches read too
    for (let i = 0; i < frontCount; i++) {
      const tier = i % 10;
      const tierBase = TREE_BASE_Y + tier * 0.66;
      const baseRadius = treeRadiusAt(tierBase);
      const angle = -1.15 + rand() * 2.3;
      const local = 0.1 + rand() * 0.34;
      const radius = baseRadius * (1 - local / 1.1) * (1.015 + rand() * 0.035);
      const size = 0.065 + rand() * 0.085;
      treeSnowCapData.push({
        x: Math.cos(angle) * radius,
        y: tierBase + local + 0.025,
        z: Math.sin(angle) * radius,
        sx: size * (1.5 + rand() * 0.6),
        sy: 0.014 + rand() * 0.026,
        sz: size * (0.65 + rand() * 0.35),
        ry: angle + Math.PI / 2 + (rand() - 0.5) * 0.35
      });
    }
    // a few thicker caps at the outer branch tips
    for (let i = 0; i < 38; i++) {
      const tier = Math.floor(rand() * 10);
      const tierBase = TREE_BASE_Y + tier * 0.66;
      const baseRadius = treeRadiusAt(tierBase);
      const angle = rand() * TAU;
      const radius = baseRadius * (0.9 + rand() * 0.08);
      const size = 0.055 + rand() * 0.07;
      treeSnowCapData.push({
        x: Math.cos(angle) * radius,
        y: tierBase + 0.08 + rand() * 0.22,
        z: Math.sin(angle) * radius,
        sx: size * 1.7,
        sy: 0.016 + rand() * 0.028,
        sz: size * 0.65,
        ry: angle + Math.PI / 2 + (rand() - 0.5) * 0.4
      });
    }
    // snow resting along the exposed trunk and root flare
    for (let i = 0; i < 7; i++) {
      const y = 0.18 + rand() * 1.1;
      const angle = rand() * TAU;
      const radius = 0.34 + (1.1 - y) * 0.14;
      treeSnowCapData.push({
        x: Math.cos(angle) * radius,
        y,
        z: Math.sin(angle) * radius,
        sx: 0.06 + rand() * 0.08,
        sy: 0.014 + rand() * 0.022,
        sz: 0.045 + rand() * 0.055,
        ry: rand() * TAU
      });
    }
    updateTreeSnowAccumulation(state.snowIntensity);
    treeSnowCaps.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    treeSnowCaps.frustumCulled = false;
    treeGroup.add(treeSnowCaps);
    void dummy;
  }

  function updateTreeSnowAccumulation(intensity) {
    if (!treeSnowCaps) return;
    const thickness = 0.28 + intensity * 1.15;
    const spread = 0.72 + intensity * 0.35;
    const dummy = new THREE.Object3D();
    treeSnowCapData.forEach((d, i) => {
      dummy.position.set(d.x, d.y, d.z);
      dummy.rotation.set(0, d.ry, 0);
      dummy.scale.set(d.sx * spread, d.sy * thickness, d.sz * spread);
      dummy.updateMatrix();
      treeSnowCaps.setMatrixAt(i, dummy.matrix);
    });
    treeSnowCaps.instanceMatrix.needsUpdate = true;
    treeSnowCaps.material.opacity = 0.04 + intensity * 0.86;
    treeSnowCaps.visible = intensity > 0.02;
    if (treeSnowDust) {
      treeSnowDust.visible = intensity > 0.02;
      treeSnowDust.material.opacity = 0.18 + intensity * 0.68;
    }
    if (treeSnowLegacyCaps) {
      treeSnowLegacyCaps.visible = intensity > 0.02;
      treeSnowLegacyCaps.material.transparent = true;
      treeSnowLegacyCaps.material.opacity = 0.25 + intensity * 0.6;
    }
    groundSnowBanks.forEach((bank) => {
      bank.mesh.scale.set(bank.baseScale.x, bank.baseScale.y * (0.55 + intensity * 0.8), bank.baseScale.z);
    });
  }

  function createTeddyBear(furColor, accentColor) {
    const bear = new THREE.Group();
    const fur = new THREE.MeshStandardMaterial({
      color: furColor,
      roughness: 0.92,
      metalness: 0,
      emissive: furColor,
      emissiveIntensity: 0.035
    });
    const cream = new THREE.MeshStandardMaterial({
      color: 0xf2dfc6,
      roughness: 0.95,
      metalness: 0
    });
    const dark = new THREE.MeshBasicMaterial({ color: 0x211a15 });
    const accent = new THREE.MeshStandardMaterial({
      color: accentColor,
      roughness: 0.55,
      metalness: 0.08
    });

    const body = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10), fur);
    body.scale.set(1, 1.1, 0.85);
    bear.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.125, 12, 10), fur);
    head.position.set(0, 0.215, 0.01);
    bear.add(head);

    [-1, 1].forEach((s) => {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), fur);
      ear.position.set(s * 0.09, 0.315, 0);
      bear.add(ear);
      const arm = new THREE.Mesh(new THREE.SphereGeometry(0.062, 10, 8), fur);
      arm.scale.set(0.8, 1.35, 0.8);
      arm.position.set(s * 0.175, 0.015, 0.02);
      arm.rotation.z = s * 0.3;
      bear.add(arm);
      const foot = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 8), fur);
      foot.scale.set(1, 0.68, 1.1);
      foot.position.set(s * 0.075, -0.175, 0.055);
      bear.add(foot);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.014, 6, 5), dark);
      eye.position.set(s * 0.045, 0.235, 0.115);
      bear.add(eye);
    });

    const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 8), cream);
    muzzle.scale.set(1.15, 0.85, 0.65);
    muzzle.position.set(0, 0.185, 0.105);
    bear.add(muzzle);
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 5), dark);
    nose.position.set(0, 0.196, 0.146);
    bear.add(nose);

    const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.018, 5, 14), accent);
    scarf.scale.set(1.05, 0.72, 1);
    scarf.rotation.x = Math.PI / 2;
    scarf.position.y = 0.11;
    bear.add(scarf);

    const loop = new THREE.Mesh(
      new THREE.TorusGeometry(0.032, 0.008, 5, 10),
      new THREE.MeshStandardMaterial({ color: 0xd8b56a, metalness: 0.65, roughness: 0.3 })
    );
    loop.position.y = 0.39;
    bear.add(loop);
    return bear;
  }

  function createTeddyBear(furColor, accentColor) {
    const bear = new THREE.Group();
    const fur = new THREE.MeshStandardMaterial({
      color: furColor,
      roughness: 0.92,
      metalness: 0,
      emissive: furColor,
      emissiveIntensity: 0.035
    });
    const cream = new THREE.MeshStandardMaterial({
      color: 0xf2dfc6,
      roughness: 0.95,
      metalness: 0
    });
    const dark = new THREE.MeshBasicMaterial({ color: 0x211a15 });
    const accent = new THREE.MeshStandardMaterial({
      color: accentColor,
      roughness: 0.55,
      metalness: 0.08
    });

    const body = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10), fur);
    body.scale.set(1, 1.1, 0.85);
    bear.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.125, 12, 10), fur);
    head.position.set(0, 0.215, 0.01);
    bear.add(head);

    [-1, 1].forEach((s) => {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), fur);
      ear.position.set(s * 0.09, 0.315, 0);
      bear.add(ear);
      const arm = new THREE.Mesh(new THREE.SphereGeometry(0.062, 10, 8), fur);
      arm.scale.set(0.8, 1.35, 0.8);
      arm.position.set(s * 0.175, 0.015, 0.02);
      arm.rotation.z = s * 0.3;
      bear.add(arm);
      const foot = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 8), fur);
      foot.scale.set(1, 0.68, 1.1);
      foot.position.set(s * 0.075, -0.175, 0.055);
      bear.add(foot);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.014, 6, 5), dark);
      eye.position.set(s * 0.045, 0.235, 0.115);
      bear.add(eye);
    });

    const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 8), cream);
    muzzle.scale.set(1.15, 0.85, 0.65);
    muzzle.position.set(0, 0.185, 0.105);
    bear.add(muzzle);
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 5), dark);
    nose.position.set(0, 0.196, 0.146);
    bear.add(nose);

    const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.018, 5, 14), accent);
    scarf.scale.set(1.05, 0.72, 1);
    scarf.rotation.x = Math.PI / 2;
    scarf.position.y = 0.11;
    bear.add(scarf);

    const loop = new THREE.Mesh(
      new THREE.TorusGeometry(0.032, 0.008, 5, 10),
      new THREE.MeshStandardMaterial({ color: 0xd8b56a, metalness: 0.65, roughness: 0.3 })
    );
    loop.position.y = 0.39;
    bear.add(loop);
    return bear;
  }

  /* =======================================================================
     THE TWO OF THEM
     ======================================================================= */
  const DUO_MAIN_PALETTE = {
    body: 0x1a2321,
    bodyAlt: 0x222d2a,
    hair: 0x0d1412,
    accent: 0x35413d,
    skin: 0x1a2321
  };
  const DUO_GRAY_PALETTE = {
    body: 0x56615d,
    bodyAlt: 0x4b5652,
    hair: 0x394440,
    accent: 0x69746f,
    skin: 0x56615d
  };

  function makeLimb(start, end, radius, material) {
    const dir = end.clone().sub(start);
    const len = Math.max(0.04, dir.length());
    const geo = new THREE.CylinderGeometry(radius, radius * 0.86, len, 6);
    const mesh = new THREE.Mesh(geo, material);
    mesh.position.copy(start).add(end).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    return mesh;
  }

  function createSeatedPerson(palette, female, flat) {
    const person = new THREE.Group();
    const silhouetted = (color) => flat
      ? new THREE.MeshBasicMaterial({ color })
      : new THREE.MeshStandardMaterial({
          color,
          roughness: 0.88,
          metalness: 0.02,
          emissive: color,
          emissiveIntensity: 0.04
        });
    const bodyMat = silhouetted(female ? palette.bodyAlt : palette.body);
    const coatMat = silhouetted(palette.body);
    const hairMat = silhouetted(palette.hair);
    const accentMat = silhouetted(palette.accent);
    const skinMat = silhouetted(palette.skin);

    const torso = makeLimb(new THREE.Vector3(0, 0.18, 0), new THREE.Vector3(0, 0.7, 0.02), 0.17, coatMat);
    person.add(torso);
    const hips = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), coatMat);
    hips.scale.set(1.15, 0.66, 0.9);
    hips.position.y = 0.18;
    person.add(hips);
    const shoulders = new THREE.Mesh(new THREE.SphereGeometry(0.19, 10, 8), bodyMat);
    shoulders.scale.set(1.05, 0.6, 0.78);
    shoulders.position.set(0, 0.7, 0.02);
    person.add(shoulders);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.07, 0.1, 8), skinMat);
    neck.position.set(0, 0.78, 0.015);
    person.add(neck);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 10), skinMat);
    head.scale.set(0.92, 1.02, 0.94);
    head.position.set(0, 0.91, 0.025);
    head.rotation.x = female ? -0.05 : 0.03;
    person.add(head);

    if (female) {
      const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.158, 12, 10), hairMat);
      hairCap.scale.set(1.03, 0.9, 1.02);
      hairCap.position.set(0, 0.935, -0.012);
      person.add(hairCap);
      const hairBack = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), hairMat);
      hairBack.scale.set(0.9, 1.8, 0.62);
      hairBack.position.set(0, 0.73, -0.105);
      person.add(hairBack);
      const pony = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 6), hairMat);
      pony.scale.set(0.7, 2.5, 0.7);
      pony.position.set(0.03, 0.64, -0.18);
      person.add(pony);
    } else {
      const beanie = new THREE.Mesh(new THREE.SphereGeometry(0.158, 12, 10), hairMat);
      beanie.scale.set(1.03, 0.78, 1.02);
      beanie.position.set(0, 0.975, -0.005);
      person.add(beanie);
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.06, 12), accentMat);
      brim.position.set(0, 0.865, 0);
      person.add(brim);
    }

    [-1, 1].forEach((s) => {
      const shoulder = new THREE.Vector3(s * 0.18, 0.68, 0.01);
      const elbow = new THREE.Vector3(s * 0.25, 0.48, 0.2);
      const hand = new THREE.Vector3(s * 0.23, 0.25, 0.42);
      person.add(makeLimb(shoulder, elbow, 0.055, bodyMat));
      person.add(makeLimb(elbow, hand, 0.047, bodyMat));
      const elbowBall = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), bodyMat);
      elbowBall.position.copy(elbow);
      person.add(elbowBall);
      const handBall = new THREE.Mesh(new THREE.SphereGeometry(0.052, 8, 6), skinMat);
      handBall.scale.set(1, 0.8, 1.1);
      handBall.position.copy(hand);
      person.add(handBall);

      const hip = new THREE.Vector3(s * 0.08, 0.18, 0);
      const knee = new THREE.Vector3(s * 0.24, 0.2, 0.31);
      const ankle = new THREE.Vector3(s * 0.26, 0.055, 0.53);
      person.add(makeLimb(hip, knee, 0.075, coatMat));
      person.add(makeLimb(knee, ankle, 0.06, coatMat));
      const kneeBall = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 6), coatMat);
      kneeBall.position.copy(knee);
      person.add(kneeBall);
      const foot = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 6), hairMat);
      foot.scale.set(1, 0.6, 1.35);
      foot.position.set(ankle.x, ankle.y, ankle.z + 0.045);
      person.add(foot);
    });

    const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.022, 5, 12), accentMat);
    scarf.scale.set(1.05, 0.65, 1);
    scarf.rotation.x = Math.PI / 2;
    scarf.position.set(0, 0.78, 0.02);
    person.add(scarf);

    if (female) {
      const ponytailTail = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.015, 0.28, 6), hairMat);
      ponytailTail.position.set(0.02, 0.53, -0.22);
      ponytailTail.rotation.x = -0.35;
      person.add(ponytailTail);
    } else {
      const hood = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 0.14, 10), accentMat);
      hood.position.set(0, 0.73, -0.06);
      person.add(hood);
    }

    person.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = false;
      }
    });
    return person;
  }

  function createDuoDog(palette) {
    const dog = new THREE.Group();
    const furMat = new THREE.MeshBasicMaterial({ color: palette.body });
    const darkMat = new THREE.MeshBasicMaterial({ color: palette.hair });
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 8), furMat);
    body.scale.set(0.95, 0.42, 1.7);
    body.position.set(0, 0.1, 0);
    dog.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), furMat);
    head.position.set(0, 0.1, 0.44);
    dog.add(head);
    const snout = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), furMat);
    snout.scale.set(1, 0.62, 1.3);
    snout.position.set(0, 0.06, 0.55);
    dog.add(snout);
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 5), darkMat);
    nose.position.set(0, 0.07, 0.61);
    dog.add(nose);
    [-1, 1].forEach((s) => {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.12, 5), furMat);
      ear.position.set(s * 0.085, 0.19, 0.43);
      ear.rotation.z = s * 0.3;
      dog.add(ear);
      const frontPaw = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), furMat);
      frontPaw.scale.set(0.9, 0.45, 1.55);
      frontPaw.position.set(s * 0.1, 0.035, 0.32);
      dog.add(frontPaw);
      const backPaw = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), furMat);
      backPaw.scale.set(0.9, 0.45, 1.4);
      backPaw.position.set(s * 0.11, 0.035, -0.27);
      dog.add(backPaw);
    });
    const tailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.1, -0.34),
      new THREE.Vector3(0.16, 0.14, -0.52),
      new THREE.Vector3(0.27, 0.06, -0.46)
    ]);
    const tail = new THREE.Mesh(new THREE.TubeGeometry(tailCurve, 8, 0.023, 4, false), furMat);
    dog.add(tail);
    dog.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    return dog;
  }

  function buildDuoScene() {
    duoGroup = new THREE.Group();
    duoGroup.position.set(0, 0.03, 0.78);
    duoGroup.scale.setScalar(1.3);

    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(2.9, 1.25),
      new THREE.MeshBasicMaterial({
        map: makeGalleryShadowTexture(),
        transparent: true,
        opacity: 0.66,
        depthWrite: false,
        toneMapped: false
      })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.set(0, 0.025, 0.02);
    duoGroup.add(shadow);

    const male = createSeatedPerson(DUO_MAIN_PALETTE, false);
    male.position.set(-0.24, 0, 0.03);
    male.rotation.y = 0.05;
    male.rotation.z = -0.02;
    male.traverse((o) => {
      if (o.isMesh) {
        o.userData.duoHit = true;
        duoHitMeshes.push(o);
      }
    });
    duoGroup.add(male);

    const female = createSeatedPerson(DUO_MAIN_PALETTE, true);
    female.position.set(0.18, -0.055, 0.01);
    female.rotation.y = -0.04;
    female.rotation.z = 0.16;
    female.scale.setScalar(0.96);
    female.traverse((o) => {
      if (o.isMesh) {
        o.userData.duoHit = true;
        duoHitMeshes.push(o);
      }
    });
    duoGroup.add(female);

    duoDog = createDuoDog(DUO_MAIN_PALETTE);
    duoDog.position.set(1.28, 0.01, 0.18);
    duoDog.rotation.y = 0.45;
    duoGroup.add(duoDog);

    const trunkGlow = new THREE.PointLight(0xffc98c, 1.15, 4.4, 2);
    trunkGlow.position.set(0, 1.45, 1.65);
    scene.add(trunkGlow);

    scene.add(duoGroup);
    buildDuoCloseup();
  }

  function buildDuoCloseup() {
    duoCloseupGroup = new THREE.Group();
    duoCloseupGroup.visible = false;
    duoCloseupGroup.position.set(0, -0.68, -6.2);
    camera.add(duoCloseupGroup);

    const male = createSeatedPerson(DUO_GRAY_PALETTE, false, true);
    male.position.set(-0.24, 0, 0);
    male.rotation.y = 0.46;
    male.rotation.z = -0.015;
    duoCloseupGroup.add(male);
    const female = createSeatedPerson(DUO_GRAY_PALETTE, true, true);
    female.position.set(0.18, -0.045, 0.02);
    female.rotation.y = 0.38;
    female.rotation.z = 0.16;
    female.scale.setScalar(0.96);
    duoCloseupGroup.add(female);

    const floorShadow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: makeGalleryShadowTexture(),
        color: 0x000000,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
        blending: THREE.NormalBlending
      })
    );
    floorShadow.scale.set(5.2, 1.7, 1);
    floorShadow.position.set(0, -0.02, -0.12);
    duoCloseupGroup.add(floorShadow);

    const groundTex = makeDuoGroundTexture();
    const ground = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: groundTex,
        color: 0x8e9a94,
        transparent: true,
        opacity: 0.56,
        depthWrite: false,
        blending: THREE.NormalBlending,
        toneMapped: false
      })
    );
    ground.scale.set(6.4, 1.9, 1);
    ground.position.set(0, 0.02, -0.16);
    duoCloseupGroup.add(ground);

    duoBackdrop = new THREE.Mesh(
      new THREE.PlaneGeometry(42, 26),
      new THREE.MeshBasicMaterial({
        map: makeDuoBackdropTexture(),
        transparent: true,
        opacity: 0,
        depthWrite: true,
        depthTest: true,
        side: THREE.DoubleSide,
        toneMapped: false
      })
    );
    duoBackdrop.position.set(0, 0, -10.2);
    duoBackdrop.visible = false;
    camera.add(duoBackdrop);

    layoutDuoCloseup();
  }

  function makeDuoGroundTexture() {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 256;
    const ctx = c.getContext("2d");
    const g = ctx.createRadialGradient(256, 150, 18, 256, 150, 250);
    g.addColorStop(0, "rgba(230,242,235,0.42)");
    g.addColorStop(0.35, "rgba(187,204,195,0.18)");
    g.addColorStop(0.7, "rgba(128,151,140,0.05)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 256);
    return markSRGB(new THREE.CanvasTexture(c));
  }

  function makeDuoBackdropTexture() {
    const c = document.createElement("canvas");
    c.width = 1024;
    c.height = 640;
    const ctx = c.getContext("2d");
    const bg = ctx.createLinearGradient(0, 0, 0, 640);
    bg.addColorStop(0, "#020807");
    bg.addColorStop(0.45, "#071310");
    bg.addColorStop(0.72, "#16241f");
    bg.addColorStop(1, "#07110e");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 1024, 640);
    const glow = ctx.createRadialGradient(512, 390, 20, 512, 390, 390);
    glow.addColorStop(0, "rgba(137,158,146,0.22)");
    glow.addColorStop(0.5, "rgba(70,102,89,0.08)");
    glow.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 1024, 640);
    const rand = mulberry32(4117);
    for (let i = 0; i < 70; i++) {
      ctx.fillStyle = "rgba(225,241,231," + (0.03 + rand() * 0.12) + ")";
      ctx.beginPath();
      ctx.arc(rand() * 1024, rand() * 400, 0.5 + rand() * 1.3, 0, TAU);
      ctx.fill();
    }
    // a distant horizon placed at the couple's feet, plus a soft dark ground
    ctx.beginPath();
    ctx.moveTo(0, 350);
    ctx.bezierCurveTo(180, 336, 340, 362, 512, 346);
    ctx.bezierCurveTo(700, 330, 840, 358, 1024, 342);
    ctx.lineTo(1024, 640);
    ctx.lineTo(0, 640);
    ctx.closePath();
    ctx.fillStyle = "rgba(5,14,11,0.68)";
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(0, 350);
    ctx.bezierCurveTo(180, 336, 340, 362, 512, 346);
    ctx.bezierCurveTo(700, 330, 840, 358, 1024, 342);
    ctx.strokeStyle = "rgba(173,196,183,0.15)";
    ctx.lineWidth = 1.4;
    ctx.stroke();
    const vignette = ctx.createRadialGradient(512, 340, 120, 512, 340, 600);
    vignette.addColorStop(0, "rgba(0,0,0,0)");
    vignette.addColorStop(1, "rgba(0,0,0,0.55)");
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, 1024, 640);
    return markSRGB(new THREE.CanvasTexture(c));
  }

  function layoutDuoCloseup() {
    if (!duoCloseupGroup) return;
    const mobile = window.innerWidth <= 900;
    duoCloseupGroup.position.set(0, mobile ? -0.52 : -0.56, -6.2);
    duoCloseupGroup.userData.baseScale = mobile ? 1.55 : 2.05;
    duoCloseupGroup.scale.setScalar(duoCloseupGroup.userData.baseScale * (0.9 + duoProgress * 0.1));
  }

  function duoAtScreen(x, y) {
    if (!duoGroup || !duoGroup.visible) return false;
    setPointerNdc(x, y);
    raycaster.setFromCamera(pointerNdc, camera);
    return raycaster.intersectObjects(duoHitMeshes, false).length > 0;
  }

  function enterDuoMode() {
    if (duoMode || state.exploded) return;
    dismissIntro();
    if (state.panel) closePanel();
    closeGiftModal();
    closeViewer();
    if (giftGroup) giftGroup.visible = false;
    duoMode = true;
    duoEnteredAt = performance.now();
    $("#app").classList.add("is-duo");
    $("#duoOverlay").classList.add("is-visible");
    $("#duoOverlay").setAttribute("aria-hidden", "false");
    duoBackdrop.visible = true;
    duoCloseupGroup.visible = true;
    duoProgress = 0;
    duoLastTime = performance.now();
    layoutDuoCloseup();
    setTimeout(() => {
      if (!duoMode) return;
      duoProgress = 1;
      if (duoBackdrop) duoBackdrop.material.opacity = 1;
    }, 900);
    state.autoRotateWait = 999;
    showToast("双击空白处，回到圣诞树", 2200);
  }

  function exitDuoMode() {
    if (!duoMode) return;
    duoMode = false;
    if (giftGroup && !state.exploded) giftGroup.visible = true;
    $("#app").classList.remove("is-duo");
    $("#duoOverlay").classList.remove("is-visible");
    $("#duoOverlay").setAttribute("aria-hidden", "true");
    state.autoRotateWait = 3;
  }

  /* =======================================================================
     PHOTO FRAMES
     ======================================================================= */
  function createFrame(index) {
    const angle = FRAME_ANGLES[index] * DEG;
    const centerY = FRAME_HEIGHTS[index];
    const stringLen = 0.55;
    const anchorY = centerY + FRAME_H / 2 + stringLen;
    const anchorRadius = treeRadiusAt(anchorY) + 0.15;
    const frameRadius = anchorRadius + 0.52;

    const root = new THREE.Group();
    root.position.set(Math.sin(angle) * anchorRadius, anchorY, Math.cos(angle) * anchorRadius);
    root.rotation.y = angle;
    root.userData.frameIndex = index;

    const swing = new THREE.Group();
    swing.userData.phase = index * 1.37 + 0.4;
    root.add(swing);
    scene.add(root);

    const stringDir = new THREE.Vector3(0, -stringLen, 0.52);
    const stringLength = stringDir.length();
    const stringGeo = new THREE.CylinderGeometry(0.006, 0.006, stringLength, 5);
    const stringMat = new THREE.MeshStandardMaterial({
      color: 0xc6a76c,
      metalness: 0.5,
      roughness: 0.38
    });
    const string = new THREE.Mesh(stringGeo, stringMat);
    string.position.copy(stringDir).multiplyScalar(0.5);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), stringDir.clone().normalize());
    string.quaternion.copy(q);
    swing.add(string);

    const knot = new THREE.Mesh(
      new THREE.SphereGeometry(0.026, 8, 6),
      new THREE.MeshStandardMaterial({ color: 0xe0bd79, metalness: 0.65, roughness: 0.28 })
    );
    swing.add(knot);

    const group = new THREE.Group();
    group.position.set(0, -(stringLen + FRAME_H / 2), 0.52);
    swing.add(group);

    const goldFrameMat = new THREE.MeshStandardMaterial({
      color: 0xc9a463,
      metalness: 0.62,
      roughness: 0.31,
      emissive: 0x372108,
      emissiveIntensity: 0.19,
      envMapIntensity: 1.25
    });
    const walnutMat = new THREE.MeshStandardMaterial({
      color: 0x543621,
      metalness: 0.12,
      roughness: 0.52,
      emissive: 0x120700,
      emissiveIntensity: 0.1,
      envMapIntensity: 0.9
    });
    const outerMat = index % 3 === 1 ? walnutMat : goldFrameMat;
    const linerMat = goldFrameMat;
    const backMat = new THREE.MeshStandardMaterial({
      color: 0x0a201a,
      roughness: 0.72,
      metalness: 0.1
    });

    const back = new THREE.Mesh(new THREE.BoxGeometry(FRAME_W + 0.12, FRAME_H + 0.12, 0.055), backMat);
    back.position.z = -0.005;
    back.castShadow = true;
    group.add(back);

    const bar = 0.075;
    const depth = 0.088;
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(FRAME_W + 0.14, bar, depth), outerMat);
    topBar.position.set(0, FRAME_H / 2 + 0.006, 0.035);
    group.add(topBar);
    const bottomBar = topBar.clone();
    bottomBar.position.y = -FRAME_H / 2 - 0.006;
    group.add(bottomBar);
    const leftBar = new THREE.Mesh(new THREE.BoxGeometry(bar, FRAME_H, depth), outerMat);
    leftBar.position.set(-FRAME_W / 2 - 0.004, 0, 0.035);
    group.add(leftBar);
    const rightBar = leftBar.clone();
    rightBar.position.x = FRAME_W / 2 + 0.004;
    group.add(rightBar);

    const linerBar = 0.018;
    const linerDepth = 0.092;
    const linerTop = new THREE.Mesh(new THREE.BoxGeometry(FRAME_W + 0.02, linerBar, linerDepth), linerMat);
    linerTop.position.set(0, FRAME_H / 2 - 0.026, 0.04);
    group.add(linerTop);
    const linerBottom = linerTop.clone();
    linerBottom.position.y = -FRAME_H / 2 + 0.026;
    group.add(linerBottom);
    const linerLeft = new THREE.Mesh(new THREE.BoxGeometry(linerBar, FRAME_H + 0.02, linerDepth), linerMat);
    linerLeft.position.set(-FRAME_W / 2 + 0.026, 0, 0.04);
    group.add(linerLeft);
    const linerRight = linerLeft.clone();
    linerRight.position.x = FRAME_W / 2 - 0.026;
    group.add(linerRight);

    const photoMat = new THREE.MeshBasicMaterial({
      map: makePlaceholderTexture(index),
      toneMapped: true
    });
    const photoMesh = new THREE.Mesh(new THREE.PlaneGeometry(FRAME_W - 0.105, FRAME_H - 0.105), photoMat);
    photoMesh.position.z = 0.09;
    photoMesh.userData.frameIndex = index;
    group.add(photoMesh);

    const halo = new THREE.Mesh(
      new THREE.PlaneGeometry(FRAME_W + 0.34, FRAME_H + 0.34),
      new THREE.MeshBasicMaterial({
        map: frameGlowTexture,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        toneMapped: false
      })
    );
    halo.position.z = -0.065;
    halo.visible = false;
    group.add(halo);

    // a small brass star charm at the bottom of every frame
    const charm = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.035, 0),
      new THREE.MeshStandardMaterial({
        color: 0xdfbd78,
        metalness: 0.7,
        roughness: 0.26,
        emissive: 0x49300e,
        emissiveIntensity: 0.35
      })
    );
    charm.position.set(0, -FRAME_H / 2 - 0.065, 0.065);
    group.add(charm);

    const tag = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: makeTagTexture(index + 1),
        transparent: true,
        opacity: 0.44,
        depthWrite: false
      })
    );
    tag.scale.set(0.36, 0.135, 1);
    tag.position.set(0.33, -FRAME_H / 2 - 0.08, 0.08);
    group.add(tag);

    const frame = {
      index,
      root,
      swing,
      group,
      photoMesh,
      photoMat,
      halo,
      charm,
      tag,
      texture: photoMat.map,
      hasImage: false,
      dataUrl: null,
      fullDataUrl: null,
      embeddedData: null,
      embeddedFull: null,
      embeddedId: null,
      zoom: 1,
      panX: 0,
      panY: 0,
      angle,
      anchorY,
      centerY
    };

    // register clickable meshes
    [back, topBar, bottomBar, leftBar, rightBar, photoMesh].forEach((mesh) => {
      mesh.userData.frameIndex = index;
      hitMeshes.push(mesh);
    });

    frames.push(frame);
    frameSwayOffsets.push(index);
  }

  function buildFrames() {
    frameGlowTexture = makeFrameGlowTexture();
    for (let i = 0; i < FRAME_COUNT; i++) createFrame(i);
  }

  function updateFrameTexture(frame) {
    if (!frame || !frame.texture) return;
    const tex = frame.texture;
    const repeat = 1 / frame.zoom;
    tex.repeat.set(repeat, repeat);
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    const shiftX = frame.panX * (1 - repeat) * 0.5;
    const shiftY = frame.panY * (1 - repeat) * 0.5;
    tex.offset.set(0.5 - repeat / 2 - shiftX, 0.5 - repeat / 2 + shiftY);
    tex.needsUpdate = true;
  }

  function setFrameTexture(frame, texture, hasImage) {
    if (frame.texture && frame.texture !== texture) frame.texture.dispose();
    frame.texture = texture;
    frame.hasImage = !!hasImage;
    frame.photoMat.map = texture;
    frame.photoMat.needsUpdate = true;
    updateFrameTexture(frame);
  }

  function loadPhotoFromDataURL(index, dataUrl, persist, options) {
    const frame = frames[index];
    if (!frame) return Promise.resolve();
    const opts = options || {};
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = function () {
        const c = document.createElement("canvas");
        c.width = TEX_W;
        c.height = TEX_H;
        const ctx = c.getContext("2d");
        ctx.fillStyle = "#071714";
        ctx.fillRect(0, 0, TEX_W, TEX_H);

        // cover crop
        const scale = Math.max(TEX_W / img.naturalWidth, TEX_H / img.naturalHeight);
        const dw = img.naturalWidth * scale;
        const dh = img.naturalHeight * scale;
        ctx.drawImage(img, (TEX_W - dw) / 2, (TEX_H - dh) / 2, dw, dh);

        // gentle inner shadow so the photo sits inside the frame
        const vg = ctx.createRadialGradient(TEX_W / 2, TEX_H / 2, TEX_H * 0.3, TEX_W / 2, TEX_H / 2, TEX_H * 0.76);
        vg.addColorStop(0, "rgba(0,0,0,0)");
        vg.addColorStop(1, "rgba(0,0,0,0.19)");
        ctx.fillStyle = vg;
        ctx.fillRect(0, 0, TEX_W, TEX_H);

        const tex = new THREE.CanvasTexture(c);
        tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
        markSRGB(tex);
        frame.zoom = 1;
        frame.panX = 0;
        frame.panY = 0;
        setFrameTexture(frame, tex, true);
        frame.dataUrl = dataUrl;
        frame.fullDataUrl = opts.full || dataUrl;

        if (opts.embedded) {
          frame.embeddedData = dataUrl;
          frame.embeddedFull = opts.full || dataUrl;
        } else if (persist) {
          const stored = c.toDataURL("image/jpeg", 0.86);
          frame.dataUrl = stored;
          frame.fullDataUrl = stored;
          state.photos[index] = stored;
          savePhotos();
        } else if (!opts.stored) {
          state.photos[index] = dataUrl;
        }

        updateGalleryPhotoForFrame(index, frame.dataUrl, frame.fullDataUrl);
        syncPhotoUI();
        if (!opts.silent && state.selected === index) {
          showToast("照片已挂上 " + String(index + 1).padStart(2, "0") + " 号相框");
        }
        resolve();
      };
      img.onerror = function () {
        if (!opts.silent) showToast("这张图片没有读取成功，换一张试试");
        resolve();
      };
      if (/^https?:\/\//i.test(dataUrl)) img.crossOrigin = "anonymous";
      img.src = dataUrl;
    });
  }

  function loadEmbeddedPhotos() {
    const jobs = [];
    EMBEDDED_PHOTOS.forEach((photo, i) => {
      if (!photo || !photo.thumb) return;
      const index = i;
      const frame = frames[index];
      if (!frame) return;
      frame.embeddedData = photo.thumb;
      frame.embeddedFull = photo.full || photo.thumb;
      frame.embeddedId = photo.id;
      jobs.push(loadPhotoFromDataURL(index, photo.thumb, false, {
        embedded: true,
        full: photo.full || photo.thumb,
        silent: true
      }));
    });
    return Promise.all(jobs);
  }

  function compressAndStoreImage(index, dataUrl) {
    loadPhotoFromDataURL(index, dataUrl, true);
  }

  function savePhotos() {
    try {
      localStorage.setItem(STORAGE_PHOTOS, JSON.stringify(state.photos));
    } catch (err) {
      showToast("照片较大，只在本次浏览中保留");
    }
  }

  function loadStoredPhotos() {
    let stored = null;
    try {
      stored = JSON.parse(localStorage.getItem(STORAGE_PHOTOS) || "null");
    } catch (err) {
      stored = null;
    }
    if (!Array.isArray(stored)) return Promise.resolve();
    const jobs = [];
    stored.slice(0, FRAME_COUNT).forEach((data, i) => {
      if (typeof data === "string" && data.startsWith("data:image")) {
        state.photos[i] = data;
        jobs.push(loadPhotoFromDataURL(i, data, false, { stored: true, silent: true }));
      }
    });
    return Promise.all(jobs);
  }

  function removePhoto(index) {
    const frame = frames[index];
    if (!frame) return;
    state.photos[index] = null;
    savePhotos();
    if (frame.embeddedData) {
      loadPhotoFromDataURL(index, frame.embeddedData, false, {
        embedded: true,
        full: frame.embeddedFull || frame.embeddedData,
        silent: true
      });
      showToast("已恢复为内置照片");
    } else {
      setFrameTexture(frame, makePlaceholderTexture(index), false);
      frame.dataUrl = null;
      frame.fullDataUrl = null;
      updateGalleryPhotoForFrame(index, null, null);
      syncPhotoUI();
      showToast("已移除相框中的照片");
    }
  }

  /* =======================================================================
     ART PLANE
     ======================================================================= */
  function buildArtPlane() {
    const geo = new THREE.PlaneGeometry(6.05, 1.75, 44, 8);
    // subtle curved-paper shape
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const bend = -(x * x) * 0.012;
      pos.setZ(i, bend + Math.sin(y * 1.5) * 0.008);
    }
    geo.computeVertexNormals();
    artTexture = makeArtTexture();
    const mat = new THREE.MeshBasicMaterial({
      map: artTexture,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false
    });
    artPlane = new THREE.Mesh(geo, mat);
    artPlane.position.set(0, 1.93, 3.92);
    artPlane.rotation.x = -0.16;
    artPlane.renderOrder = 4;
    artPlane.userData.baseY = 1.93;
    artPlane.userData.baseZ = 3.92;
    scene.add(artPlane);

    // a soft dark veil keeps the glowing calligraphy legible over the needles
    const veilCanvas = document.createElement("canvas");
    veilCanvas.width = 1024;
    veilCanvas.height = 360;
    const vctx = veilCanvas.getContext("2d");
    const vg = vctx.createRadialGradient(512, 180, 30, 512, 180, 500);
    vg.addColorStop(0, "rgba(2,11,10,0.72)");
    vg.addColorStop(0.42, "rgba(2,11,10,0.48)");
    vg.addColorStop(0.76, "rgba(2,11,10,0.13)");
    vg.addColorStop(1, "rgba(2,11,10,0)");
    vctx.fillStyle = vg;
    vctx.fillRect(0, 0, 1024, 360);

    // feather all four edges so the veil never reads as a rectangle
    vctx.globalCompositeOperation = "destination-in";
    const fadeY = vctx.createLinearGradient(0, 0, 0, 360);
    fadeY.addColorStop(0, "rgba(0,0,0,0)");
    fadeY.addColorStop(0.2, "rgba(0,0,0,1)");
    fadeY.addColorStop(0.8, "rgba(0,0,0,1)");
    fadeY.addColorStop(1, "rgba(0,0,0,0)");
    vctx.fillStyle = fadeY;
    vctx.fillRect(0, 0, 1024, 360);
    const fadeX = vctx.createLinearGradient(0, 0, 1024, 0);
    fadeX.addColorStop(0, "rgba(0,0,0,0)");
    fadeX.addColorStop(0.14, "rgba(0,0,0,1)");
    fadeX.addColorStop(0.86, "rgba(0,0,0,1)");
    fadeX.addColorStop(1, "rgba(0,0,0,0)");
    vctx.fillStyle = fadeX;
    vctx.fillRect(0, 0, 1024, 360);
    vctx.globalCompositeOperation = "source-over";
    const veilTex = markSRGB(new THREE.CanvasTexture(veilCanvas));
    const veil = new THREE.Mesh(
      new THREE.PlaneGeometry(7.5, 2.55),
      new THREE.MeshBasicMaterial({
        map: veilTex,
        transparent: true,
        opacity: 0.64,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false
      })
    );
    veil.position.set(0, 1.9, 3.8);
    veil.rotation.x = -0.16;
    veil.renderOrder = 3;
    veil.userData.baseY = 1.9;
    veil.userData.baseZ = 3.8;
    scene.add(veil);
    artPlane.userData.veil = veil;

    // tiny floating gold dust above the calligraphy
    const rand = mulberry32(816);
    const dustGeo = new THREE.BufferGeometry();
    const positions = [];
    for (let i = 0; i < 46; i++) {
      positions.push((rand() - 0.5) * 6.1, 1.52 + rand() * 1.7, 3.8 + (rand() - 0.5) * 0.7);
    }
    dustGeo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    const dust = new THREE.Points(
      dustGeo,
      new THREE.PointsMaterial({
        color: 0xffdd9f,
        size: 0.032,
        map: makeSnowflakeTexture(),
        transparent: true,
        opacity: 0.38,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      })
    );
    dust.frustumCulled = false;
    artPlane.userData.dust = dust;
    scene.add(dust);

    layoutArtForViewport();
  }

  function layoutArtForViewport() {
    if (!artPlane) return;
    const mobile = window.innerWidth <= 900;
    const veil = artPlane.userData.veil;
    const dust = artPlane.userData.dust;
    artPlane.scale.setScalar(mobile ? 0.9 : 0.98);
    artPlane.position.x = 0;
    artPlane.position.y = mobile ? 3.5 : 3.8;
    artPlane.position.z = mobile ? 5.4 : 4.05;
    artPlane.rotation.x = mobile ? -0.07 : -0.16;
    artPlane.userData.baseY = artPlane.position.y;
    artPlane.userData.baseZ = artPlane.position.z;
    if (veil) {
      veil.scale.setScalar(mobile ? 0.91 : 0.99);
      veil.position.set(0, mobile ? 3.44 : 3.77, mobile ? 5.3 : 3.93);
      veil.rotation.x = artPlane.rotation.x;
      veil.userData.baseY = veil.position.y;
      veil.userData.baseZ = veil.position.z;
      veil.material.opacity = mobile ? 0.84 : 0.3;
    }
    if (dust) dust.visible = !mobile;
    syncArtVisibility();
  }

  function syncArtVisibility() {
    if (!artPlane) return;
    const hideForIntro = isMobile() && !introDismissed;
    artPlane.visible = !hideForIntro;
    const veil = artPlane.userData.veil;
    if (veil) veil.visible = !hideForIntro;
  }

  function scheduleArtUpdate() {
    clearTimeout(artUpdateTimer);
    artUpdateTimer = setTimeout(() => applyArtSettings(), 90);
  }

  function applyArtSettings() {
    if (!artPlane) return;
    if (artTexture) artTexture.dispose();
    artTexture = makeArtTexture();
    artPlane.material.map = artTexture;
    artPlane.material.needsUpdate = true;
    savePrefs();
  }

  function resetArtDefaults() {
    state.art.text = "Merry Christmas\n愿所有美好 如约而至";
    state.art.font = "script";
    state.art.color = "#FFD27A";
    state.art.glow = 0.65;
    state.art.size = 1;
    artText.value = state.art.text;
    fontSelect.value = "script";
    colorInput.value = "#FFD27A";
    glowRange.value = "65";
    textSizeRange.value = "100";
    updateColorUI();
    syncTextOutputs();
    applyArtSettings();
  }

  /* =======================================================================
     MEMORY COLLAGE / EXPLOSION
     ======================================================================= */
  function makeGalleryShadowTexture() {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 640;
    const ctx = c.getContext("2d");
    const g = ctx.createRadialGradient(256, 320, 40, 256, 320, 330);
    g.addColorStop(0, "rgba(0,0,0,0.62)");
    g.addColorStop(0.5, "rgba(0,0,0,0.3)");
    g.addColorStop(0.8, "rgba(0,0,0,0.07)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 640);
    return markSRGB(new THREE.CanvasTexture(c));
  }

  function buildGallery() {
    if (!EMBEDDED_PHOTOS.length) return;
    galleryEntries = EMBEDDED_PHOTOS.map((photo, i) => {
      const contentId = photo.id;
      const meta = MEMORY_DEFAULTS[contentId] || { date: "2026 · 冬", description: "" };
      return {
        index: i,
        id: i + 1,
        contentId,
        frameIndex: i,
        thumb: photo.thumb,
        full: photo.full || photo.thumb,
        title: "回忆 " + String(i + 1).padStart(2, "0"),
        date: meta.date,
        description: meta.description,
        imagePath: null,
        imageVersion: null,
        localImageData: null,
        card: null
      };
    });
    buildBubbles();
    loadOwnerToken();
    loadLocalMemoryContent();
    updateGiftSyncUI();
    renderMemoryList();
    updateMemorySyncUI();
    loadRemoteMemoryData({ silent: true });
    loadRemoteGiftData({ silent: true });
    startMemoryPolling();
    const memoryCountEl = $("#galleryCount");
    if (memoryCountEl) memoryCountEl.textContent = galleryEntries.length + " 张回忆";
    return;

    galleryGroup = new THREE.Group();
    galleryGroup.visible = false;
    camera.add(galleryGroup);

    galleryVeil = new THREE.Mesh(
      new THREE.PlaneGeometry(80, 50),
      new THREE.MeshBasicMaterial({
        color: 0x03110e,
        transparent: true,
        opacity: 0.56,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false
      })
    );
    galleryVeil.position.z = -18;
    galleryVeil.visible = false;
    galleryVeil.renderOrder = -2;
    camera.add(galleryVeil);

    const goldMat = new THREE.MeshBasicMaterial({ color: 0xc9a15d, toneMapped: false });
    const goldLineMat = new THREE.MeshBasicMaterial({ color: 0xefd197, toneMapped: false });
    const backMat = new THREE.MeshBasicMaterial({ color: 0x081714, toneMapped: false });
    const shadowMat = new THREE.MeshBasicMaterial({
      map: makeGalleryShadowTexture(),
      transparent: true,
      opacity: 0.83,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false
    });

    galleryEntries.forEach((entry, index) => {
      const card = new THREE.Group();
      const rand = mulberry32(1700 + index * 19);
      card.userData = {
        entry,
        jitter: {
          x: (rand() - 0.5) * 0.4,
          y: (rand() - 0.5) * 0.22,
          z: (rand() - 0.5) * 0.85,
          r: (rand() - 0.5) * 0.16,
          s: rand()
        },
        t: 0,
        startPos: new THREE.Vector3(),
        targetPos: new THREE.Vector3(0, 0, -12),
        startQuat: new THREE.Quaternion(),
        targetQuat: new THREE.Quaternion(),
        startScale: 0.7,
        targetScale: 1.1,
        texToken: 0,
        phase: rand() * TAU
      };

      const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.55, 1.95), shadowMat);
      shadow.position.z = -0.08;
      card.add(shadow);

      const back = new THREE.Mesh(new THREE.BoxGeometry(1.04, 1.38, 0.045), backMat);
      back.position.z = -0.02;
      card.add(back);

      const bar = 0.045;
      const frameDepth = 0.055;
      const top = new THREE.Mesh(new THREE.BoxGeometry(1.08, bar, frameDepth), goldMat);
      top.position.set(0, 0.6875, 0.035);
      card.add(top);
      const bottom = top.clone();
      bottom.position.y = -0.6875;
      card.add(bottom);
      const left = new THREE.Mesh(new THREE.BoxGeometry(bar, 1.4, frameDepth), goldMat);
      left.position.set(-0.5175, 0, 0.035);
      card.add(left);
      const right = left.clone();
      right.position.x = 0.5175;
      card.add(right);

      const innerLine = 0.012;
      const lineTop = new THREE.Mesh(new THREE.BoxGeometry(0.92, innerLine, 0.06), goldLineMat);
      lineTop.position.set(0, 0.644, 0.044);
      card.add(lineTop);
      const lineBottom = lineTop.clone();
      lineBottom.position.y = -0.644;
      card.add(lineBottom);

      const photoMat = new THREE.MeshBasicMaterial({
        color: 0x0b1a16,
        toneMapped: false
      });
      const photo = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.2), photoMat);
      photo.position.z = 0.052;
      photo.userData.galleryIndex = index;
      card.add(photo);
      galleryHitMeshes.push(photo);

      const tag = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: makeTagTexture(entry.id),
          transparent: true,
          opacity: 0.62,
          depthWrite: false
        })
      );
      tag.scale.set(0.29, 0.109, 1);
      tag.position.set(0.33, -0.61, 0.08);
      card.add(tag);

      card.userData.photo = photo;
      card.userData.photoMat = photoMat;
      card.userData.tag = tag;
      card.userData.shadow = shadow;
      galleryGroup.add(card);
      galleryCards.push(card);
      entry.card = card;

      loadGalleryCardTexture(entry, entry.thumb);
    });

    layoutGalleryTargets();

    const countEl = $("#galleryCount");
    if (countEl) countEl.textContent = galleryEntries.length + " 张回忆";
  }

  function memoryImageSource(entry, full) {
    if (entry.localImageData) return entry.localImageData;
    if (entry.imagePath) {
      return SITE_RAW_BASE + entry.imagePath + (entry.imageVersion ? "?v=" + encodeURIComponent(entry.imageVersion) : "");
    }
    return full ? (entry.full || entry.thumb) : (entry.thumb || entry.full);
  }

  function buildBubbles() {
    const make = (field, count, alphaMin, alphaMax, seed, minSize, maxSize) => {
      if (!field || field.childElementCount) return;
      const rand = mulberry32(seed);
      for (let i = 0; i < count; i++) {
        const bubble = document.createElement("span");
        bubble.className = "bubble";
        const size = minSize + rand() * (maxSize - minSize);
        bubble.style.setProperty("--left", (rand() * 100).toFixed(1) + "%");
        bubble.style.setProperty("--size", size.toFixed(1) + "px");
        bubble.style.setProperty("--dur", (15 + rand() * 19).toFixed(1) + "s");
        bubble.style.setProperty("--delay", (-(rand() * 26)).toFixed(1) + "s");
        bubble.style.setProperty("--drift", ((rand() - 0.5) * 24).toFixed(1) + "vw");
        bubble.style.setProperty("--alpha", (alphaMin + rand() * (alphaMax - alphaMin)).toFixed(2));
        field.appendChild(bubble);
      }
    };
    make(bubbleField, 34, 0.28, 0.62, 771, 10, 48);
    make(bubbleFieldFront, 34, 0.16, 0.38, 991, 12, 58);
  }

  function renderMemoryList(force) {
    if (!memoryList) return;
    if (!force && document.activeElement && memoryList.contains(document.activeElement)) return;
    const scrollTop = memoryList.scrollTop;
    memoryList.replaceChildren();
    galleryEntries.forEach((entry, index) => {
      memoryList.appendChild(createMemoryRow(entry, index));
    });
    memoryList.scrollTop = scrollTop;
  }

  function createMemoryRow(entry, index) {
    const row = document.createElement("article");
    row.className = "memory-row";
    row.dataset.index = String(index);
    row.dataset.contentId = String(entry.contentId);
    row.style.setProperty("--i", String(index));

    const photo = document.createElement("button");
    photo.className = "memory-photo";
    photo.type = "button";
    photo.setAttribute("aria-label", "放大查看第 " + (index + 1) + " 张照片");
    const img = document.createElement("img");
    img.src = memoryImageSource(entry, false);
    img.alt = entry.title;
    img.loading = "lazy";
    if (entry.imagePath && !entry.localImageData) img.crossOrigin = "anonymous";
    photo.appendChild(img);
    const tag = document.createElement("span");
    tag.className = "memory-photo-tag";
    tag.textContent = "NO. " + String(index + 1).padStart(2, "0");
    photo.appendChild(tag);
    const hint = document.createElement("span");
    hint.className = "memory-photo-hint";
    hint.textContent = "点击放大";
    photo.appendChild(hint);
    row.appendChild(photo);

    const copy = document.createElement("div");
    copy.className = "memory-copy";

    const kicker = document.createElement("div");
    kicker.className = "memory-kicker";
    const kickerLeft = document.createElement("span");
    kickerLeft.textContent = "MEMORY " + String(index + 1).padStart(2, "0");
    const kickerRight = document.createElement("span");
    kickerRight.textContent = "拍摄日期 · 介绍";
    kicker.appendChild(kickerLeft);
    kicker.appendChild(kickerRight);
    copy.appendChild(kicker);

    const dateLabel = document.createElement("label");
    dateLabel.className = "memory-field";
    const dateCaption = document.createElement("span");
    dateCaption.textContent = "拍摄日期";
    const dateInput = document.createElement("input");
    dateInput.className = "memory-date";
    dateInput.type = "text";
    dateInput.value = entry.date || "";
    dateInput.placeholder = "例如 2026.12.10";
    dateInput.setAttribute("aria-label", "拍摄日期");
    dateLabel.appendChild(dateCaption);
    dateLabel.appendChild(dateInput);
    copy.appendChild(dateLabel);

    const descLabel = document.createElement("label");
    descLabel.className = "memory-field";
    const descCaption = document.createElement("span");
    descCaption.textContent = "介绍";
    const descInput = document.createElement("textarea");
    descInput.className = "memory-desc";
    descInput.value = entry.description || "";
    descInput.placeholder = "写一句关于这张照片的话…";
    descInput.rows = 2;
    descInput.setAttribute("aria-label", "照片介绍");
    descLabel.appendChild(descCaption);
    descLabel.appendChild(descInput);
    copy.appendChild(descLabel);

    const actions = document.createElement("div");
    actions.className = "memory-actions";
    const replace = document.createElement("button");
    replace.className = "memory-replace";
    replace.type = "button";
    replace.textContent = "更换图片";
    actions.appendChild(replace);
    const file = document.createElement("input");
    file.className = "memory-file";
    file.type = "file";
    file.accept = "image/*";
    file.hidden = true;
    actions.appendChild(file);
    const localState = document.createElement("span");
    localState.className = "memory-local-state";
    localState.textContent = entry.imagePath ? "公网图片" : "本机编辑";
    actions.appendChild(localState);
    copy.appendChild(actions);

    row.appendChild(copy);
    return row;
  }

  function updateMemoryRowImage(entry) {
    if (!memoryList) return;
    const row = memoryList.querySelector('.memory-row[data-index="' + entry.index + '"]');
    if (!row) return;
    const img = row.querySelector(".memory-photo img");
    if (img) img.src = memoryImageSource(entry, false);
    if (state.viewerIndex === entry.index) {
      viewerImg.src = memoryImageSource(entry, true);
    }
  }

  function updateMemoryRowValues(entry) {
    if (!memoryList) return;
    const row = memoryList.querySelector('.memory-row[data-index="' + entry.index + '"]');
    if (!row) return;
    const dateInput = row.querySelector(".memory-date");
    const descInput = row.querySelector(".memory-desc");
    if (dateInput && document.activeElement !== dateInput) dateInput.value = entry.date || "";
    if (descInput && document.activeElement !== descInput) descInput.value = entry.description || "";
  }

  function serializeMemoryEntries(includeLocalImages) {
    return galleryEntries.map((entry) => {
      const item = {
        id: entry.contentId,
        date: entry.date || "",
        description: entry.description || ""
      };
      if (entry.imagePath) {
        item.image = entry.imagePath;
        item.imageVersion = entry.imageVersion || null;
      }
      if (includeLocalImages && entry.localImageData && !entry.imagePath) {
        item.imageData = entry.localImageData;
      }
      return item;
    });
  }

  function saveLocalMemoryContent(timestamp) {
    if (timestamp) memoryLocalUpdatedAt = timestamp;
    memoryLocalUpdatedAt = Math.max(memoryLocalUpdatedAt, Date.now());
    const payload = {
      updatedAt: new Date(memoryLocalUpdatedAt).toISOString(),
      entries: serializeMemoryEntries(true)
    };
    try {
      localStorage.setItem(MEMORY_STORAGE, JSON.stringify(payload));
    } catch (err) {
      // Fall back to text-only local data if large edited images exceed the quota.
      try {
        payload.entries = serializeMemoryEntries(false);
        localStorage.setItem(MEMORY_STORAGE, JSON.stringify(payload));
      } catch (err2) {
        /* local storage is optional */
      }
    }
  }

  function scheduleLocalMemorySave() {
    if (memoryLocalSaveTimer) clearTimeout(memoryLocalSaveTimer);
    memoryLocalSaveTimer = setTimeout(() => {
      memoryLocalSaveTimer = 0;
      saveLocalMemoryContent();
    }, 180);
  }

  function loadLocalMemoryContent() {
    let data = null;
    try {
      data = JSON.parse(localStorage.getItem(MEMORY_STORAGE) || "null");
    } catch (err) {
      data = null;
    }
    if (!data || !Array.isArray(data.entries)) return;
    memoryLocalUpdatedAt = Date.parse(data.updatedAt) || 0;
    applyMemoryData(data, { remote: false });
  }

  function applyMemoryImageToFrame(entry) {
    if (!entry || entry.frameIndex === null) return;
    if (!entry.imagePath && !entry.localImageData) return;
    const source = memoryImageSource(entry, true);
    if (!source) return;
    const key = entry.localImageData
      ? "local:" + entry.localImageData.length + ":" + entry.localImageData.slice(-36)
      : "path:" + entry.imagePath + ":" + (entry.imageVersion || "");
    if (entry.frameAppliedKey === key) return;
    entry.frameAppliedKey = key;
    loadPhotoFromDataURL(entry.frameIndex, source, false, {
      silent: true,
      full: source,
      memory: true
    });
  }

  function applyMemoryImagesToFrames() {
    galleryEntries.forEach(applyMemoryImageToFrame);
  }

  function applyMemoryData(data, opts) {
    if (!data || !Array.isArray(data.entries)) return;
    const remote = !!(opts && opts.remote);
    const byId = new Map();
    data.entries.forEach((item) => {
      if (item && item.id !== undefined) byId.set(String(item.id), item);
    });
    galleryEntries.forEach((entry) => {
      const item = byId.get(String(entry.contentId));
      if (!item) return;
      if (typeof item.date === "string") entry.date = item.date;
      if (typeof item.description === "string") entry.description = item.description;
      if (Object.prototype.hasOwnProperty.call(item, "image")) {
        entry.imagePath = typeof item.image === "string" && item.image ? item.image : null;
        entry.imageVersion = item.imageVersion || null;
      }
      if (remote) {
        entry.localImageData = null;
      } else if (typeof item.imageData === "string" && item.imageData.startsWith("data:image/")) {
        entry.localImageData = item.imageData;
      }
      entry.frameAppliedKey = null;
    });
    applyMemoryImagesToFrames();
  }

  function decodeBase64Utf8(text) {
    const binary = atob(String(text || "").replace(/\s/g, ""));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return new TextDecoder("utf-8").decode(bytes);
  }

  async function fetchRemoteMemoryData(useApi) {
    if (useApi) {
      try {
        const res = await githubRequest("/repos/" + SITE_OWNER + "/" + SITE_REPO + "/contents/" + SITE_DATA_PATH + "?ref=" + SITE_BRANCH + "&cb=" + Date.now());
        if (res.ok) {
          const meta = await res.json();
          if (meta && meta.content) {
            siteDataSha = meta.sha || siteDataSha;
            const data = JSON.parse(decodeBase64Utf8(meta.content));
            if (data && Array.isArray(data.entries)) return data;
          }
        }
      } catch (err) {
        /* fall back to the public raw copy */
      }
    }
    const res = await fetch(SITE_RAW_BASE + SITE_DATA_PATH + "?t=" + Date.now(), { cache: "no-store" });
    if (!res.ok) return null;
    return res.json();
  }

  async function loadRemoteMemoryData(opts) {
    const options = opts || {};
    const useApi = options.useApi !== undefined ? options.useApi : true;
    try {
      const data = await fetchRemoteMemoryData(useApi);
      if (!data || !Array.isArray(data.entries)) return false;
      const remoteTime = Date.parse(data.updatedAt) || 0;
      if (remoteTime <= remoteMemoryUpdatedAt) return false;
      if (memoryLocalUpdatedAt > remoteTime) return false;
      remoteMemoryUpdatedAt = remoteTime;
      remoteMemoryData = data;
      applyMemoryData(data, { remote: true });
      const editing = document.activeElement && (document.activeElement.matches("input, textarea") || syncModal.classList.contains("is-visible"));
      if (!editing) renderMemoryList();
      if (state.viewerIndex >= 0) {
        const entry = galleryEntries[state.viewerIndex];
        if (entry) viewerImg.src = memoryImageSource(entry, true);
      }
      return true;
    } catch (err) {
      if (!options.silent) console.warn("memory data unavailable", err);
      return false;
    }
  }

  function startMemoryPolling() {
    if (memoryPollTimer) clearInterval(memoryPollTimer);
    if (!publicApiPollAt) publicApiPollAt = Date.now();
    memoryPollTimer = setInterval(() => {
      const now = Date.now();
      const publicApiDue = !!ownerToken || now - publicApiPollAt >= 180000;
      if (!ownerToken && publicApiDue) publicApiPollAt = now;
      const active = document.activeElement;
      const syncOpen = syncModal && syncModal.classList.contains("is-visible");
      const giftOpen = giftModal && giftModal.classList.contains("is-visible");
      if (!giftOpen && !giftPublishing && !syncOpen) {
        loadRemoteGiftData({ silent: true, useApi: publicApiDue });
      }
      if (!state.exploded || memoryPublishing || syncOpen) return;
      if (active && memoryList && memoryList.contains(active)) return;
      loadRemoteMemoryData({ silent: true, useApi: publicApiDue });
    }, 18000);
  }

  function loadOwnerToken() {
    try {
      ownerToken = localStorage.getItem(OWNER_TOKEN_KEY) || "";
    } catch (err) {
      ownerToken = "";
    }
    updateMemorySyncUI();
  }

  function updateMemorySyncUI(customState) {
    if (!memorySyncState) return;
    let text = "仅保存在本机";
    let cls = "";
    if (memoryPublishing) {
      text = "正在同步到公网…";
      cls = "is-busy";
    } else if (memorySyncError) {
      text = "同步失败，请检查令牌";
      cls = "is-busy";
    } else if (ownerToken) {
      text = customState || "已连接公网 · 自动同步";
      cls = "is-synced";
    } else if (customState) {
      text = customState;
    }
    memorySyncState.textContent = text;
    memorySyncState.classList.remove("is-synced", "is-busy");
    if (cls) memorySyncState.classList.add(cls);
    if (memorySyncBtn) memorySyncBtn.classList.toggle("is-connected", !!ownerToken);
  }

  function base64Utf8(text) {
    const bytes = new TextEncoder().encode(text);
    let binary = "";
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return btoa(binary);
  }

  function githubHeaders(token) {
    const headers = { Accept: "application/vnd.github+json" };
    if (token) headers.Authorization = "Bearer " + token;
    return headers;
  }

  async function githubRequest(path, options) {
    const opts = options || {};
    const headers = githubHeaders(opts.token !== undefined ? opts.token : ownerToken);
    if (opts.body) headers["Content-Type"] = "application/json";
    return fetch("https://api.github.com" + path, {
      method: opts.method || "GET",
      headers,
      body: opts.body ? JSON.stringify(opts.body) : undefined,
      cache: "no-store"
    });
  }

  async function putGitHubFile(path, contentBase64, message) {
    const filePath = "/repos/" + SITE_OWNER + "/" + SITE_REPO + "/contents/" + path;
    let sha = null;
    const existing = await githubRequest(filePath + "?ref=" + SITE_BRANCH + "&cb=" + Date.now());
    if (existing.ok) {
      const meta = await existing.json();
      sha = meta.sha;
    } else if (existing.status !== 404) {
      throw new Error("读取 GitHub 文件失败（" + existing.status + "）");
    }
    const body = {
      message,
      content: contentBase64,
      branch: SITE_BRANCH
    };
    if (sha) body.sha = sha;
    const res = await githubRequest(filePath, { method: "PUT", body });
    if (!res.ok) {
      const detail = await res.text();
      throw new Error("GitHub 写入失败（" + res.status + "）" + (detail ? "：" + detail.slice(0, 180) : ""));
    }
    return res.json();
  }

  function scheduleMemoryPublish(delay) {
    if (!ownerToken) return;
    if (memoryPublishTimer) clearTimeout(memoryPublishTimer);
    memoryPublishTimer = setTimeout(() => {
      memoryPublishTimer = 0;
      publishMemoryData();
    }, delay === undefined ? 900 : delay);
  }

  async function publishMemoryData() {
    if (!ownerToken) return;
    if (memoryPublishing) {
      memoryPublishQueued = true;
      return;
    }
    memoryPublishing = true;
    memoryPublishQueued = false;
    memorySyncError = "";
    updateMemorySyncUI();
    try {
      const payload = {
        updatedAt: new Date().toISOString(),
        entries: serializeMemoryEntries(false)
      };
      const result = await putGitHubFile(
        SITE_DATA_PATH,
        base64Utf8(JSON.stringify(payload, null, 2)),
        "Update memory list"
      );
      siteDataSha = result && result.content ? result.content.sha : siteDataSha;
      remoteMemoryData = payload;
      remoteMemoryUpdatedAt = Date.parse(payload.updatedAt);
      updateMemorySyncUI("已同步到公网");
    } catch (err) {
      memorySyncError = err && err.message ? err.message : "同步失败";
      updateMemorySyncUI();
      showToast("公网同步失败：" + memorySyncError, 3600);
    } finally {
      memoryPublishing = false;
      updateMemorySyncUI();
      if (memoryPublishQueued) {
        memoryPublishQueued = false;
        scheduleMemoryPublish(200);
      }
    }
  }

  function processMemoryImageFile(file) {
    return new Promise((resolve, reject) => {
      if (!file || !file.type.startsWith("image/")) {
        reject(new Error("请选择图片文件"));
        return;
      }
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("图片读取失败"));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error("图片解析失败"));
        img.onload = () => {
          const max = 1500;
          const scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
          const w = Math.max(1, Math.round(img.naturalWidth * scale));
          const h = Math.max(1, Math.round(img.naturalHeight * scale));
          const canvas = document.createElement("canvas");
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext("2d");
          ctx.fillStyle = "#071714";
          ctx.fillRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL("image/jpeg", 0.84));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  async function replaceMemoryImage(entry, file) {
    try {
      const dataUrl = await processMemoryImageFile(file);
      entry.localImageData = dataUrl;
      entry.imagePath = null;
      entry.imageVersion = null;
      entry.frameAppliedKey = null;
      memoryLocalUpdatedAt = Date.now();
      applyMemoryImageToFrame(entry);
      updateMemoryRowImage(entry);
      updateMemoryRowValues(entry);
      saveLocalMemoryContent();
      if (ownerToken) {
        memorySyncError = "";
        updateMemorySyncUI("正在上传图片…");
        const imageBase64 = dataUrl.split(",", 2)[1];
        const path = "photos/memory-" + entry.contentId + ".jpg";
        try {
          await putGitHubFile(path, imageBase64, "Update memory photo " + entry.contentId);
          entry.imagePath = path;
          entry.imageVersion = String(Date.now());
          memoryLocalUpdatedAt = Date.now();
          saveLocalMemoryContent();
          updateMemoryRowImage(entry);
          scheduleMemoryPublish();
        } catch (err) {
          memorySyncError = err && err.message ? err.message : "图片上传失败";
          updateMemorySyncUI();
          showToast("图片上传失败：" + memorySyncError, 3600);
        }
      } else {
        updateMemorySyncUI("图片已保存在本机");
      }
    } catch (err) {
      showToast(err && err.message ? err.message : "图片更换失败", 2600);
    }
  }

  async function connectOwnerToken(token) {
    const value = (token || "").trim();
    if (!value) {
      syncMessage.textContent = "请先粘贴 GitHub 令牌";
      syncMessage.classList.add("is-error");
      return false;
    }
    syncMessage.classList.remove("is-error");
    syncMessage.textContent = "正在验证权限…";
    try {
      const res = await githubRequest("/repos/" + SITE_OWNER + "/" + SITE_REPO, { token: value });
      if (!res.ok) throw new Error("令牌无效或没有该仓库权限（" + res.status + "）");
      const repo = await res.json();
      if (repo.permissions && repo.permissions.push === false) {
        throw new Error("这个令牌没有写入权限，请把 Contents 设置为 Read and write");
      }
      ownerToken = value;
      localStorage.setItem(OWNER_TOKEN_KEY, ownerToken);
      memorySyncError = "";
      giftSyncError = "";
      syncMessage.textContent = "连接成功。现在编辑回忆、礼物内容或图片，会自动同步到公网。";
      ownerTokenInput.value = "";
      updateMemorySyncUI();
      updateGiftSyncUI();
      const hadLocal = memoryLocalUpdatedAt > remoteMemoryUpdatedAt;
      await loadRemoteMemoryData({ silent: true });
      if (hadLocal) scheduleMemoryPublish(100);
      const hadLocalGift = giftLocalUpdatedAt > remoteGiftUpdatedAt;
      await loadRemoteGiftData({ silent: true });
      if (hadLocalGift) scheduleGiftPublish(100);
      return true;
    } catch (err) {
      ownerToken = "";
      memorySyncError = err && err.message ? err.message : "验证失败";
      syncMessage.textContent = memorySyncError;
      syncMessage.classList.add("is-error");
      updateMemorySyncUI();
      updateGiftSyncUI();
      return false;
    }
  }

  function disconnectOwnerToken() {
    ownerToken = "";
    memorySyncError = "";
    giftSyncError = "";
    try {
      localStorage.removeItem(OWNER_TOKEN_KEY);
    } catch (err) {
      /* ignore */
    }
    ownerTokenInput.value = "";
    syncMessage.classList.remove("is-error");
    syncMessage.textContent = "已清除本机令牌。现在的修改只保存在当前浏览器。";
    updateMemorySyncUI();
    updateGiftSyncUI();
  }

  function openSyncModal() {
    if (!syncModal) return;
    syncModal.classList.add("is-visible");
    syncModal.setAttribute("aria-hidden", "false");
    ownerTokenInput.value = "";
    syncMessage.classList.remove("is-error");
    syncMessage.textContent = ownerToken
      ? "已连接 GitHub 发布。输入新令牌可以替换当前连接。"
      : "连接后，回忆列表、礼物内容和图片会自动同步给所有访问者。";
  }

  function closeSyncModal() {
    if (!syncModal) return;
    syncModal.classList.remove("is-visible");
    syncModal.setAttribute("aria-hidden", "true");
  }

  function markMemoryEdited() {
    memoryLocalUpdatedAt = Date.now();
    memorySyncError = "";
    scheduleLocalMemorySave();
    updateMemorySyncUI(ownerToken ? "修改已保存，正在同步…" : "已保存在本机");
    if (ownerToken) scheduleMemoryPublish();
  }

  function giftImageSource(image) {
    if (!image) return "";
    if (image.localImageData) return image.localImageData;
    if (image.path) return SITE_RAW_BASE + image.path + (image.version ? "?v=" + encodeURIComponent(image.version) : "");
    return "";
  }

  function serializeGiftEntries(includeLocalImages) {
    return giftEntries.map((entry) => {
      const images = [];
      (entry.images || []).forEach((image) => {
        if (!image) return;
        if (image.path) {
          images.push({ path: image.path, version: image.version || null });
        } else if (includeLocalImages && image.localImageData) {
          images.push({ imageData: image.localImageData });
        }
      });
      return {
        id: entry.id,
        title: entry.title || "",
        text: entry.text || "",
        images
      };
    });
  }

  function saveLocalGiftContent(timestamp) {
    if (timestamp) giftLocalUpdatedAt = timestamp;
    else if (!giftLocalUpdatedAt) giftLocalUpdatedAt = Date.now();
    const payload = {
      updatedAt: new Date(giftLocalUpdatedAt).toISOString(),
      gifts: serializeGiftEntries(true)
    };
    try {
      localStorage.setItem(GIFT_STORAGE, JSON.stringify(payload));
    } catch (err) {
      try {
        payload.gifts = serializeGiftEntries(false);
        localStorage.setItem(GIFT_STORAGE, JSON.stringify(payload));
      } catch (err2) {
        /* local storage is optional */
      }
    }
  }

  function scheduleLocalGiftSave() {
    if (giftLocalSaveTimer) clearTimeout(giftLocalSaveTimer);
    giftLocalSaveTimer = setTimeout(() => {
      giftLocalSaveTimer = 0;
      saveLocalGiftContent();
    }, 180);
  }

  function loadLocalGiftContent() {
    let data = null;
    try {
      data = JSON.parse(localStorage.getItem(GIFT_STORAGE) || "null");
    } catch (err) {
      data = null;
    }
    if (!data || !Array.isArray(data.gifts)) return;
    giftLocalUpdatedAt = Date.parse(data.updatedAt) || 0;
    applyGiftData(data, { remote: false });
  }

  function applyGiftData(data, opts) {
    if (!data || !Array.isArray(data.gifts)) return;
    const remote = !!(opts && opts.remote);
    const byId = new Map();
    data.gifts.forEach((item) => {
      if (item && item.id !== undefined) byId.set(String(item.id), item);
    });
    giftEntries.forEach((entry) => {
      const item = byId.get(String(entry.id));
      if (!item) return;
      if (typeof item.title === "string") entry.title = item.title;
      if (typeof item.text === "string") entry.text = item.text;
      if (Array.isArray(item.images)) {
        entry.images = item.images.map((image) => {
          if (!image || typeof image !== "object") return null;
          if (remote) {
            if (typeof image.path !== "string" || !image.path) return null;
            return { path: image.path, version: image.version || null, localImageData: null };
          }
          return {
            path: typeof image.path === "string" && image.path ? image.path : null,
            version: image.version || null,
            localImageData:
              typeof image.imageData === "string" && image.imageData.startsWith("data:image/")
                ? image.imageData
                : null
          };
        }).filter(Boolean);
      }
    });
    if (activeGiftIndex >= 0) syncGiftModal();
  }

  function renderGiftImages(entry) {
    if (!giftImages || !entry) return;
    giftImages.replaceChildren();
    const images = entry.images || [];
    if (!images.length) {
      const empty = document.createElement("div");
      empty.className = "gift-empty";
      empty.textContent = "还没有图片，点击“插入图片”放进礼物里";
      giftImages.appendChild(empty);
      return;
    }
    images.forEach((image, index) => {
      const item = document.createElement("div");
      item.className = "gift-image-item";
      item.dataset.imageIndex = String(index);
      const img = document.createElement("img");
      img.src = giftImageSource(image);
      img.alt = (entry.title || "礼物") + " 图片 " + (index + 1);
      img.loading = "lazy";
      if (image.path && !image.localImageData) img.crossOrigin = "anonymous";
      item.appendChild(img);
      const remove = document.createElement("button");
      remove.className = "gift-image-remove";
      remove.type = "button";
      remove.setAttribute("aria-label", "移除这张图片");
      remove.textContent = "×";
      item.appendChild(remove);
      giftImages.appendChild(item);
    });
  }

  function syncGiftModal() {
    const entry = giftEntries[activeGiftIndex];
    if (!entry) return;
    if (giftTitleInput && document.activeElement !== giftTitleInput) giftTitleInput.value = entry.title || "";
    if (giftTextInput && document.activeElement !== giftTextInput) giftTextInput.value = entry.text || "";
    if (giftKicker) giftKicker.textContent = "GIFT " + String(entry.id).padStart(2, "0") + " · A LITTLE SURPRISE";
    renderGiftImages(entry);
    updateGiftSyncUI();
  }

  function updateGiftSyncUI(customState) {
    if (!giftSyncState) return;
    let text = "仅保存在本机";
    let cls = "";
    if (giftPublishing) {
      text = "正在同步到公网…";
      cls = "is-busy";
    } else if (giftSyncError) {
      text = "同步失败，请检查令牌";
      cls = "is-busy";
    } else if (ownerToken) {
      text = customState || "已连接公网 · 自动同步";
      cls = "is-synced";
    } else if (customState) {
      text = customState;
    }
    giftSyncState.textContent = text;
    giftSyncState.classList.remove("is-synced", "is-busy");
    if (cls) giftSyncState.classList.add(cls);
    if (giftSyncBtn) giftSyncBtn.classList.toggle("is-connected", !!ownerToken);
  }

  async function fetchRemoteGiftData(useApi) {
    if (useApi) {
      try {
        const res = await githubRequest(
          "/repos/" + SITE_OWNER + "/" + SITE_REPO + "/contents/" + GIFT_DATA_PATH + "?ref=" + SITE_BRANCH + "&cb=" + Date.now()
        );
        if (res.ok) {
          const meta = await res.json();
          if (meta && meta.content) {
            const data = JSON.parse(decodeBase64Utf8(meta.content));
            if (data && Array.isArray(data.gifts)) return data;
          }
        }
      } catch (err) {
        /* fall back to the public raw copy */
      }
    }
    const res = await fetch(SITE_RAW_BASE + GIFT_DATA_PATH + "?t=" + Date.now(), { cache: "no-store" });
    if (!res.ok) return null;
    return res.json();
  }

  async function loadRemoteGiftData(opts) {
    const options = opts || {};
    const useApi = options.useApi !== undefined ? options.useApi : true;
    try {
      const data = await fetchRemoteGiftData(useApi);
      if (!data || !Array.isArray(data.gifts)) return false;
      const remoteTime = Date.parse(data.updatedAt) || 0;
      if (remoteTime <= remoteGiftUpdatedAt) return false;
      if (giftLocalUpdatedAt > remoteTime) return false;
      remoteGiftUpdatedAt = remoteTime;
      applyGiftData(data, { remote: true });
      return true;
    } catch (err) {
      if (!options.silent) console.warn("gift data unavailable", err);
      return false;
    }
  }

  function scheduleGiftPublish(delay) {
    if (!ownerToken) return;
    if (giftPublishTimer) clearTimeout(giftPublishTimer);
    giftPublishTimer = setTimeout(() => {
      giftPublishTimer = 0;
      publishGiftData();
    }, delay === undefined ? 900 : delay);
  }

  async function ensureAllGiftImagesUploaded() {
    if (!ownerToken) return;
    let changed = false;
    for (const entry of giftEntries) {
      const images = entry.images || [];
      for (let i = 0; i < images.length; i++) {
        const image = images[i];
        if (!image || image.path || !image.localImageData) continue;
        const imageBase64 = image.localImageData.split(",", 2)[1];
        if (!imageBase64) continue;
        const path = "photos/gift-" + entry.id + "-" + Date.now() + "-" + i + ".jpg";
        await putGitHubFile(path, imageBase64, "Update gift photo " + entry.id);
        image.path = path;
        image.version = String(Date.now() + i);
        image.localImageData = null;
        changed = true;
      }
    }
    if (changed) {
      saveLocalGiftContent(giftLocalUpdatedAt || Date.now());
      if (activeGiftIndex >= 0) {
        const entry = giftEntries[activeGiftIndex];
        if (entry) renderGiftImages(entry);
      }
    }
  }

  async function publishGiftData() {
    if (!ownerToken) return;
    if (giftPublishing) {
      giftPublishQueued = true;
      return;
    }
    giftPublishing = true;
    giftPublishQueued = false;
    giftSyncError = "";
    updateGiftSyncUI();
    try {
      await ensureAllGiftImagesUploaded();
      const payload = {
        updatedAt: new Date().toISOString(),
        gifts: serializeGiftEntries(false)
      };
      await putGitHubFile(GIFT_DATA_PATH, base64Utf8(JSON.stringify(payload, null, 2)), "Update gift boxes");
      remoteGiftUpdatedAt = Date.parse(payload.updatedAt);
      updateGiftSyncUI("已同步到公网");
    } catch (err) {
      giftSyncError = err && err.message ? err.message : "同步失败";
      updateGiftSyncUI();
      showToast("礼物同步失败：" + giftSyncError, 3600);
    } finally {
      giftPublishing = false;
      updateGiftSyncUI();
      if (giftPublishQueued) {
        giftPublishQueued = false;
        scheduleGiftPublish(200);
      }
    }
  }

  function markGiftEdited() {
    giftLocalUpdatedAt = Date.now();
    giftSyncError = "";
    scheduleLocalGiftSave();
    updateGiftSyncUI(ownerToken ? "修改已保存，正在同步…" : "已保存在本机");
    if (ownerToken) scheduleGiftPublish();
  }

  async function addGiftImages(entry, files) {
    if (!entry || !files || !files.length) return;
    const room = Math.max(0, 10 - (entry.images || []).length);
    const accepted = Array.from(files).filter((file) => file && file.type && file.type.startsWith("image/")).slice(0, room);
    if (!accepted.length) {
      showToast(room ? "请选择图片文件" : "一份礼物最多放入 10 张图片", 2600);
      return;
    }
    const dataUrls = [];
    for (const file of accepted) {
      try {
        dataUrls.push(await processMemoryImageFile(file));
      } catch (err) {
        showToast(err && err.message ? err.message : "图片读取失败", 2600);
      }
    }
    if (!dataUrls.length) return;
    dataUrls.forEach((dataUrl) => {
      entry.images.push({ path: null, version: null, localImageData: dataUrl });
    });
    renderGiftImages(entry);
    markGiftEdited();
    showToast(ownerToken ? "图片已放入礼物，正在同步…" : "图片已放进礼物 · 目前只保存在本机", 2400);
  }

  function setGiftTag(entry, opened) {
    if (!entry || !entry.tag) return;
    const previous = entry.tag.material.map;
    entry.tag.material.map = makeGiftTagTexture(entry.id, opened);
    entry.tag.material.needsUpdate = true;
    if (previous) previous.dispose();
  }

  function openGift(index) {
    const entry = giftEntries[index];
    if (!entry) return;
    if (entry.opened) {
      openGiftModal(index);
      return;
    }
    entry.opened = true;
    entry.openProgress = 0.001;
    setGiftTag(entry, true);
    if (state.panel) closePanel();
    dismissIntro();
    const world = new THREE.Vector3();
    entry.group.getWorldPosition(world);
    world.y += entry.size[1] + 0.85;
    spawnFirework(world.x, world.y, world.z, 0xffc04d, 0);
    spawnFirework(world.x - 0.42, world.y + 0.16, world.z, 0xff7388, 120);
    spawnFirework(world.x + 0.42, world.y + 0.12, world.z, 0x7fe7bf, 260);
    showToast("礼物打开啦 · 礼花为你绽放", 2300);
    setTimeout(() => {
      if (entry.opened) openGiftModal(index);
    }, 620);
  }

  function openGiftModal(index) {
    const entry = giftEntries[index];
    if (!entry) return;
    activeGiftIndex = index;
    if (state.panel) closePanel();
    dismissIntro();
    if (giftModal) {
      giftModal.classList.add("is-visible");
      giftModal.setAttribute("aria-hidden", "false");
    }
    syncGiftModal();
  }

  function closeGiftModal() {
    if (!giftModal) return;
    giftModal.classList.remove("is-visible");
    giftModal.setAttribute("aria-hidden", "true");
    activeGiftIndex = -1;
    if (giftFileInput) giftFileInput.value = "";
  }

  function loadGalleryCardTexture(entry, dataUrl) {
    if (!entry) return;
    if (dataUrl) entry.thumb = dataUrl;
    updateMemoryRowImage(entry);
  }

  function updateGalleryPhotoForFrame(frameIndex, dataUrl, fullDataUrl) {
    const entry = galleryEntries.find((e) => e.frameIndex === frameIndex);
    if (!entry) return;
    if (dataUrl) {
      entry.thumb = dataUrl;
      entry.full = fullDataUrl || dataUrl;
    }
    updateMemoryRowImage(entry);
    if (state.viewerIndex === entry.index) {
      viewerImg.src = memoryImageSource(entry, true);
    }
  }

  function refreshAllGalleryPhotos() {
    galleryEntries.forEach((entry) => {
      if (entry.frameIndex === null) return;
      const frame = frames[entry.frameIndex];
      if (frame && frame.dataUrl) {
        entry.thumb = frame.dataUrl;
        entry.full = frame.fullDataUrl || frame.dataUrl;
        updateMemoryRowImage(entry);
      }
      entry.frameAppliedKey = null;
    });
    applyMemoryImagesToFrames();
  }

  function layoutGalleryTargets() {
    if (!galleryCards.length) return;
    const aspect = viewAspect();
    let cols, spacingX, spacingY, scale, topY;
    if (aspect < 0.85) {
      cols = 4;
      spacingX = 1.15;
      spacingY = 1.5;
      scale = 0.9;
      topY = 2.35;
    } else {
      cols = 7;
      spacingX = 2.0;
      spacingY = 1.7;
      scale = 1.08;
      topY = 1.7;
    }
    const count = galleryCards.length;
    galleryCards.forEach((card, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const itemsInRow = Math.min(cols, count - row * cols);
      const startX = -((itemsInRow - 1) * spacingX) / 2;
      const j = card.userData.jitter;
      card.userData.targetPos.set(
        startX + col * spacingX + j.x,
        topY - row * spacingY + j.y,
        -12 + j.z
      );
      card.userData.targetScale = scale * (0.92 + j.s * 0.16);
      card.userData.targetQuat.setFromEuler(new THREE.Euler(0, 0, j.r));
    });
  }

  function prepareGalleryStarts() {
    if (!galleryGroup) return;
    camera.updateMatrixWorld(true);
    galleryGroup.updateWorldMatrix(true, true);
    const world = new THREE.Vector3();
    galleryCards.forEach((card, i) => {
      const entry = card.userData.entry;
      if (entry.frameIndex !== null && frames[entry.frameIndex]) {
        frames[entry.frameIndex].group.getWorldPosition(world);
      } else {
        world.set((Math.random() - 0.5) * 0.9, 4.1 + Math.random() * 1.8, 0);
      }
      world.x += (Math.random() - 0.5) * 0.18;
      world.z += (Math.random() - 0.5) * 0.18;
      const local = galleryGroup.worldToLocal(world.clone());
      card.userData.startPos.copy(local);
      card.userData.startScale = 0.55 + Math.random() * 0.16;
      card.userData.startQuat.setFromEuler(new THREE.Euler(0, 0, (Math.random() - 0.5) * 0.35));
      card.userData.t = 0;
      card.position.copy(card.userData.startPos);
      card.scale.setScalar(card.userData.startScale);
      card.quaternion.copy(card.userData.startQuat);
      card.userData.phase = i * 1.31 + 0.4;
    });
  }

  function enterExplode() {
    if (state.exploded || duoMode) return;
    if (!galleryEntries.length) {
      showToast("还没有可以铺开的照片");
      return;
    }
    dismissIntro();
    if (state.panel) closePanel();
    closeGiftModal();
    closeViewer();
    state.exploded = true;
    state.autoRotateWait = 999;
    $("#app").classList.add("is-exploded");
    galleryUI.classList.add("is-visible");
    galleryUI.setAttribute("aria-hidden", "false");
    if (memoryList) memoryList.scrollTop = 0;
    // Keep the tree visible underneath while the dark list surface fades in.
    setTimeout(() => {
      if (!state.exploded) return;
      treeGroup.visible = false;
      if (giftGroup) giftGroup.visible = false;
      if (duoGroup) duoGroup.visible = false;
      if (duoDog) duoDog.visible = false;
      frames.forEach((frame) => { frame.root.visible = false; });
      if (artPlane) artPlane.visible = false;
      if (artPlane && artPlane.userData.veil) artPlane.userData.veil.visible = false;
    }, 640);
    loadRemoteMemoryData({ silent: true });
    if (state.orbitOn) state.autoRotateWait = 999;
  }

  function exitExplode() {
    if (!state.exploded) return;
    closeViewer();
    closeSyncModal();
    state.exploded = false;
    $("#app").classList.remove("is-exploded");
    galleryUI.classList.remove("is-visible");
    galleryUI.setAttribute("aria-hidden", "true");
    treeGroup.visible = true;
    if (giftGroup) giftGroup.visible = true;
    if (duoGroup) duoGroup.visible = true;
    if (duoDog) duoDog.visible = true;
    treeGroup.scale.setScalar(0.84);
    treePop = 1;
    frames.forEach((frame) => { frame.root.visible = true; });
    syncArtVisibility();
    state.autoRotateWait = 3.5;
  }

  function buildExplosionParticles() {
    const count = 3400;
    const positions = new Float32Array(count * 3);
    const homes = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const phases = new Float32Array(count);
    const rand = mulberry32(4040);
    for (let i = 0; i < count; i++) {
      const y = 1.0 + rand() * 6.85;
      const r = treeRadiusAt(y) * (0.18 + rand() * 0.82);
      const a = rand() * TAU;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      homes[i * 3] = x;
      homes[i * 3 + 1] = y;
      homes[i * 3 + 2] = z;
      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;
      const gold = rand() > 0.925;
      const c = gold
        ? new THREE.Color().setHSL(0.12 + rand() * 0.03, 0.75, 0.6 + rand() * 0.16)
        : new THREE.Color().setHSL(0.33 + rand() * 0.04, 0.48 + rand() * 0.2, 0.28 + rand() * 0.28);
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
      sizes[i] = 0.12 + rand() * 0.42;
      phases[i] = rand() * TAU;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geo.setAttribute("aColor", new THREE.BufferAttribute(colors, 3));
    geo.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
    geo.setAttribute("aPhase", new THREE.BufferAttribute(phases, 1));
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uOpacity: { value: 1 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
        uTime: { value: 0 }
      },
      vertexShader: `
        attribute vec3 aColor;
        attribute float aSize;
        attribute float aPhase;
        varying vec3 vColor;
        varying float vFade;
        uniform float uPixelRatio;
        uniform float uTime;
        void main() {
          vColor = aColor;
          vFade = 0.74 + 0.26 * sin(uTime * 7.0 + aPhase);
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = aSize * uPixelRatio * (245.0 / max(1.0, -mv.z)) * vFade;
        }
      `,
      fragmentShader: `
        varying vec3 vColor;
        varying float vFade;
        uniform float uOpacity;
        void main() {
          vec2 uv = gl_PointCoord - 0.5;
          float d = length(uv);
          float a = smoothstep(0.5, 0.04, d);
          a = pow(a, 1.5);
          gl_FragColor = vec4(vColor * (1.1 + vFade * 0.4), a * uOpacity);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false
    });
    explodeParticles = new THREE.Points(geo, mat);
    explodeParticles.frustumCulled = false;
    explodeParticles.visible = false;
    explodeParticles.userData.homes = homes;
    scene.add(explodeParticles);

    explodeFlash = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: getSoftGlow("explode"),
        color: 0xffd58a,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        depthTest: true,
        blending: THREE.AdditiveBlending
      })
    );
    explodeFlash.position.set(0, 4.4, 0);
    explodeFlash.scale.set(2, 2, 1);
    explodeFlash.visible = false;
    scene.add(explodeFlash);
  }

  function startExplosion() {
    if (!explodeParticles) buildExplosionParticles();
    const pos = explodeParticles.geometry.attributes.position.array;
    const homes = explodeParticles.userData.homes;
    explodeVelocities = new Float32Array(homes.length);
    for (let i = 0; i < homes.length / 3; i++) {
      const k = i * 3;
      pos[k] = homes[k];
      pos[k + 1] = homes[k + 1];
      pos[k + 2] = homes[k + 2];
      const a = Math.random() * TAU;
      const outward = 1.0 + Math.random() * 3.7;
      explodeVelocities[k] = Math.cos(a) * outward;
      explodeVelocities[k + 1] = 0.7 + Math.random() * 2.8;
      explodeVelocities[k + 2] = Math.sin(a) * outward;
    }
    explodeParticles.geometry.attributes.position.needsUpdate = true;
    explodeParticles.material.uniforms.uOpacity.value = 1;
    explodeParticles.visible = true;
    explodeAge = 0;
    explodeStartMs = performance.now();
    explodeActive = true;

    if (explodeFlash) {
      explodeFlash.visible = true;
      explodeFlash.material.opacity = 0.9;
      explodeFlash.scale.set(1.6, 1.6, 1);
    }
  }

  function updateExplosion(dt) {
    if (!explodeActive || !explodeParticles) return;
    explodeAge = Math.max(explodeAge, (performance.now() - explodeStartMs) / 1000);
    const pos = explodeParticles.geometry.attributes.position.array;
    const vel = explodeVelocities;
    const drag = Math.max(0, 1 - 0.8 * dt);
    for (let i = 0; i < pos.length / 3; i++) {
      const k = i * 3;
      vel[k] *= drag;
      vel[k + 1] -= 1.8 * dt;
      vel[k + 2] *= drag;
      pos[k] += vel[k] * dt;
      pos[k + 1] += vel[k + 1] * dt;
      pos[k + 2] += vel[k + 2] * dt;
    }
    explodeParticles.geometry.attributes.position.needsUpdate = true;
    explodeParticles.material.uniforms.uTime.value = time;
    explodeParticles.material.uniforms.uOpacity.value = clamp(1 - explodeAge / 2.7, 0, 1);
    if (explodeFlash.visible) {
      explodeFlash.scale.setScalar(1.6 + explodeAge * 7.5);
      explodeFlash.material.opacity = clamp(0.9 * (1 - explodeAge / 0.7), 0, 1);
      if (explodeAge > 0.7) explodeFlash.visible = false;
    }
    if (explodeAge > 2.7) {
      explodeParticles.visible = false;
      explodeActive = false;
    }
  }

  function updateGalleryAnimation(dt) {
    if (!galleryGroup || !galleryGroup.visible) return;
    let allClosed = true;
    galleryCards.forEach((card, i) => {
      const target = state.exploded ? 1 : 0;
      card.userData.t = damp(card.userData.t, target, 4.1, dt);
      const t = clamp(card.userData.t, 0, 1);
      const e = t * t * (3 - 2 * t);
      card.position.lerpVectors(card.userData.startPos, card.userData.targetPos, e);
      if (state.exploded) {
        card.position.y += Math.sin(time * 0.62 + card.userData.phase) * 0.035 * e;
      }
      card.scale.setScalar(lerp(card.userData.startScale, card.userData.targetScale, e));
      card.quaternion.slerpQuaternions(card.userData.startQuat, card.userData.targetQuat, e);
      if (!state.exploded && t > 0.01) allClosed = false;
    });
    if (!state.exploded && allClosed) {
      galleryGroup.visible = false;
    }
  }

  function updateDuoMode() {
    const now = performance.now();
    const elapsed = clamp((now - duoLastTime) / 1000, 0, 0.5);
    duoLastTime = now;
    if (duoMode) duoProgress = clamp(duoProgress + elapsed / 0.85, 0, 1);
    else duoProgress = clamp(duoProgress - elapsed / 0.65, 0, 1);
    if (duoBackdrop) {
      duoBackdrop.material.opacity = duoProgress;
      duoBackdrop.visible = duoProgress > 0.001;
    }
    if (duoCloseupGroup) {
      const base = duoCloseupGroup.userData.baseScale || 2;
      duoCloseupGroup.scale.setScalar(base * (0.88 + duoProgress * 0.12));
      duoCloseupGroup.visible = duoProgress > 0.001;
    }
  }

  function galleryAtScreen(x, y) {
    if (!galleryGroup || !galleryGroup.visible) return -1;
    setPointerNdc(x, y);
    raycaster.setFromCamera(pointerNdc, camera);
    const hits = raycaster.intersectObjects(galleryHitMeshes, false);
    for (let i = 0; i < hits.length; i++) {
      const idx = hits[i].object.userData.galleryIndex;
      if (idx !== undefined) return idx;
    }
    return -1;
  }

  /* ------------------------------ photo viewer ---------------------------- */
  function viewerTransform() {
    viewerImg.style.transform = "translate(" + state.viewerX + "px," + state.viewerY + "px) scale(" + state.viewerZoom + ")";
    $("#viewerZoomValue").textContent = Math.round(state.viewerZoom * 100) + "%";
  }

  function resetViewerTransform() {
    state.viewerZoom = 1;
    state.viewerX = 0;
    state.viewerY = 0;
    viewerImg.style.transition = "transform 0.24s cubic-bezier(0.22,1,0.36,1)";
    viewerTransform();
    setTimeout(() => { viewerImg.style.transition = ""; }, 260);
  }

  function openViewer(index) {
    const entry = galleryEntries[index];
    if (!entry) return;
    state.viewerIndex = index;
    viewerImg.src = memoryImageSource(entry, true);
    viewerImg.alt = entry.title;
    $("#viewerKicker").textContent = "MEMORY " + String(index + 1).padStart(2, "0") + " / " + galleryEntries.length;
    $("#viewerTitle").textContent = entry.title;
    photoViewer.classList.add("is-open");
    photoViewer.setAttribute("aria-hidden", "false");
    resetViewerTransform();
  }

  function closeViewer() {
    if (!photoViewer.classList.contains("is-open")) return;
    photoViewer.classList.remove("is-open");
    photoViewer.setAttribute("aria-hidden", "true");
    state.viewerIndex = -1;
    state.viewerDragging = false;
  }

  function stepViewer(delta) {
    if (state.viewerIndex < 0) return;
    const next = (state.viewerIndex + delta + galleryEntries.length) % galleryEntries.length;
    openViewer(next);
  }

  function setViewerZoom(next) {
    state.viewerZoom = clamp(next, 1, 3.2);
    viewerTransform();
  }

  /* =======================================================================
     SNOWFALL
     ======================================================================= */
  function makeSnowMaterial(baseOpacity, streak) {
    return new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
        uSizeScale: { value: 1 },
        uOpacity: { value: baseOpacity },
        uStreak: { value: streak || 0 }
      },
      vertexShader: `
        attribute float aSize;
        attribute float aPhase;
        varying float vTwinkle;
        varying float vDepth;
        uniform float uTime;
        uniform float uPixelRatio;
        uniform float uSizeScale;
        void main() {
          vTwinkle = 0.84 + 0.16 * sin(uTime * 1.7 + aPhase);
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vDepth = -mv.z;
          gl_Position = projectionMatrix * mv;
          gl_PointSize = aSize * uSizeScale * uPixelRatio * (238.0 / max(1.0, -mv.z)) * vTwinkle;
        }
      `,
      fragmentShader: `
        varying float vTwinkle;
        varying float vDepth;
        uniform float uOpacity;
        uniform float uStreak;
        void main() {
          vec2 uv = gl_PointCoord - 0.5;
          float ca = cos(0.4);
          float sa = sin(0.4);
          vec2 p = mat2(ca, -sa, sa, ca) * uv;
          p.y *= 1.0 + uStreak * 1.15;
          float d = length(p);
          float soft = smoothstep(0.5, 0.04, d);
          float core = smoothstep(0.18, 0.0, d);
          float depthFade = 1.0 - 0.45 * smoothstep(17.0, 34.0, vDepth);
          float alpha = (soft * 0.72 + core * 0.34) * uOpacity * depthFade;
          gl_FragColor = vec4(vec3(0.92, 0.975, 1.0), alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      blending: THREE.NormalBlending,
      toneMapped: false
    });
  }

  function buildSnowfall() {
    const configs = [
      {
        name: "near",
        count: 1100,
        zMin: 6.0,
        zMax: 14.5,
        spreadX: 13,
        yMax: 13,
        sizeMin: 0.34,
        sizeMax: 0.78,
        speedMin: 2.3,
        speedMax: 3.7,
        drift: 0.16,
        opacity: 1.0,
        streak: 0.9,
        windScale: 1.0
      },
      {
        name: "mid",
        count: 3300,
        zMin: -2.0,
        zMax: 7.0,
        spreadX: 19,
        yMax: 16,
        sizeMin: 0.18,
        sizeMax: 0.44,
        speedMin: 1.35,
        speedMax: 2.7,
        drift: 0.3,
        opacity: 0.82,
        streak: 0.52,
        windScale: 0.68
      },
      {
        name: "far",
        count: 4600,
        zMin: -21.0,
        zMax: -2.0,
        spreadX: 30,
        yMax: 21,
        sizeMin: 0.055,
        sizeMax: 0.19,
        speedMin: 0.55,
        speedMax: 1.5,
        drift: 0.42,
        opacity: 0.4,
        streak: 0.12,
        windScale: 0.4
      }
    ];
    configs.forEach((cfg, layerIndex) => {
      const rand = mulberry32(930 + layerIndex * 71);
      const positions = new Float32Array(cfg.count * 3);
      const sizes = new Float32Array(cfg.count);
      const phases = new Float32Array(cfg.count);
      const speeds = new Float32Array(cfg.count);
      const drifts = new Float32Array(cfg.count);
      for (let i = 0; i < cfg.count; i++) {
        positions[i * 3] = (rand() - 0.5) * cfg.spreadX * 2;
        positions[i * 3 + 1] = rand() * cfg.yMax;
        positions[i * 3 + 2] = cfg.zMin + rand() * (cfg.zMax - cfg.zMin);
        sizes[i] = cfg.sizeMin + rand() * (cfg.sizeMax - cfg.sizeMin);
        phases[i] = rand() * TAU;
        speeds[i] = cfg.speedMin + rand() * (cfg.speedMax - cfg.speedMin);
        drifts[i] = 0.5 + rand() * cfg.drift;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
      geo.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
      geo.setAttribute("aPhase", new THREE.BufferAttribute(phases, 1));
      const mat = makeSnowMaterial(cfg.opacity, cfg.streak);
      const points = new THREE.Points(geo, mat);
      points.frustumCulled = false;
      points.userData = {
        maxCount: cfg.count,
        speeds,
        drifts,
        config: cfg,
        activeCount: cfg.count
      };
      scene.add(points);
      snowLayers.push({ points, material: mat, maxCount: cfg.count, baseOpacity: cfg.opacity, baseStreak: cfg.streak, config: cfg });
    });
    applySnowIntensity(state.snowIntensity);
  }

  function applySnowIntensity(value) {
    const v = clamp(value, 0, 1);
    state.snowIntensity = v;
    const sizeScale = 0.7 + v * 0.62;
    const opacityScale = 0.3 + v * 0.7;
    snowLayers.forEach((layer) => {
      const active = Math.round(layer.maxCount * v);
      layer.points.userData.activeCount = active;
      layer.points.geometry.setDrawRange(0, active);
      layer.points.visible = state.snowOn && active > 0;
      layer.material.uniforms.uSizeScale.value = sizeScale;
      layer.material.uniforms.uOpacity.value = layer.baseOpacity * opacityScale;
      layer.material.uniforms.uStreak.value = layer.baseStreak * (0.35 + v * 0.65);
    });
    updateTreeSnowAccumulation(v);
    if (snowIntensityValue) snowIntensityValue.textContent = Math.round(v * 100) + "%";
    if (snowIntensityRange && String(Math.round(v * 100)) !== snowIntensityRange.value) {
      snowIntensityRange.value = String(Math.round(v * 100));
    }
  }

  function updateSnow(dt) {
    if (!state.snowOn || state.snowIntensity <= 0.01) return;
    const intensity = state.snowIntensity;
    const gust = 0.78 + Math.sin(time * 0.23) * 0.22 + Math.sin(time * 0.89 + 0.8) * 0.1;
    const speedFactor = 0.62 + intensity * 0.95;
    const wind = (0.58 + intensity * 0.92) * gust;
    const windZ = wind * 0.11;
    snowLayers.forEach((layer) => {
      const count = layer.points.userData.activeCount;
      if (!count) return;
      const arr = layer.points.geometry.attributes.position.array;
      const speeds = layer.points.userData.speeds;
      const drifts = layer.points.userData.drifts;
      const cfg = layer.config;
      const layerWind = wind * cfg.windScale;
      const layerWindZ = windZ * cfg.windScale;
      for (let i = 0; i < count; i++) {
        const k = i * 3;
        arr[k + 1] -= speeds[i] * speedFactor * dt;
        arr[k] += (layerWind + Math.sin(time * 0.85 + i * 0.71) * drifts[i] * 0.42) * dt;
        arr[k + 2] += (layerWindZ + Math.cos(time * 0.61 + i * 0.37) * drifts[i] * 0.18) * dt;
        if (arr[k] > cfg.spreadX) arr[k] -= cfg.spreadX * 2;
        if (arr[k] < -cfg.spreadX) arr[k] += cfg.spreadX * 2;
        const zSpan = cfg.zMax - cfg.zMin;
        if (arr[k + 2] > cfg.zMax + 1) arr[k + 2] -= zSpan + 2;
        if (arr[k + 2] < cfg.zMin - 1) arr[k + 2] += zSpan + 2;
        if (arr[k + 1] < 0.02) {
          arr[k + 1] = cfg.yMax + Math.random() * 0.9;
          arr[k] = (Math.random() - 0.5) * cfg.spreadX * 2;
          arr[k + 2] = cfg.zMin + Math.random() * (cfg.zMax - cfg.zMin);
        }
      }
      layer.points.geometry.attributes.position.needsUpdate = true;
    });
  }

  /* =======================================================================
     FIREWORKS
     ======================================================================= */
  function spawnFirework(x, y, z, hue, delay) {
    setTimeout(() => {
      const count = reduceMotion ? 55 : 120;
      const positions = new Float32Array(count * 3);
      const colors = new Float32Array(count * 3);
      const sizes = new Float32Array(count);
      const velocities = [];
      const base = new THREE.Color(hue);
      for (let i = 0; i < count; i++) {
        positions[i * 3] = x;
        positions[i * 3 + 1] = y;
        positions[i * 3 + 2] = z;
        const theta = Math.random() * TAU;
        const phi = Math.acos(2 * Math.random() - 1);
        const speed = 1.5 + Math.random() * 4.2;
        velocities.push(
          new THREE.Vector3(
            Math.sin(phi) * Math.cos(theta) * speed,
            Math.cos(phi) * speed + 1.6,
            Math.sin(phi) * Math.sin(theta) * speed
          )
        );
        const c = base.clone().offsetHSL((Math.random() - 0.5) * 0.09, 0, (Math.random() - 0.3) * 0.18);
        colors[i * 3] = c.r;
        colors[i * 3 + 1] = c.g;
        colors[i * 3 + 2] = c.b;
        sizes[i] = 0.5 + Math.random() * 0.7;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
      geo.setAttribute("aColor", new THREE.BufferAttribute(colors, 3));
      geo.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
      const mat = new THREE.ShaderMaterial({
        uniforms: {
          uOpacity: { value: 1 },
          uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) }
        },
        vertexShader: `
          attribute vec3 aColor;
          attribute float aSize;
          varying vec3 vColor;
          uniform float uPixelRatio;
          void main() {
            vColor = aColor;
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            gl_Position = projectionMatrix * mv;
            gl_PointSize = aSize * uPixelRatio * (250.0 / max(1.0, -mv.z));
          }
        `,
        fragmentShader: `
          varying vec3 vColor;
          uniform float uOpacity;
          void main() {
            vec2 uv = gl_PointCoord - 0.5;
            float d = length(uv);
            float a = smoothstep(0.5, 0.0, d);
            a = pow(a, 1.8);
            gl_FragColor = vec4(vColor * 1.5, a * uOpacity);
          }
        `,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false
      });
      const points = new THREE.Points(geo, mat);
      points.frustumCulled = false;
      scene.add(points);
      fireworks.push({ points, velocities, age: 0, life: 2.5, gravity: 1.35 });
    }, delay || 0);
  }

  function updateFireworks(dt) {
    for (let i = fireworks.length - 1; i >= 0; i--) {
      const fw = fireworks[i];
      fw.age += dt;
      const pos = fw.points.geometry.attributes.position.array;
      for (let j = 0; j < fw.velocities.length; j++) {
        const v = fw.velocities[j];
        const k = j * 3;
        v.y -= fw.gravity * dt;
        v.multiplyScalar(1 - 0.62 * dt);
        pos[k] += v.x * dt;
        pos[k + 1] += v.y * dt;
        pos[k + 2] += v.z * dt;
      }
      fw.points.geometry.attributes.position.needsUpdate = true;
      fw.points.material.uniforms.uOpacity.value = clamp(1 - fw.age / fw.life, 0, 1);
      if (fw.age > fw.life) {
        scene.remove(fw.points);
        fw.points.geometry.dispose();
        fw.points.material.dispose();
        fireworks.splice(i, 1);
      }
    }
  }

  function updateGiftAnimations(dt) {
    giftEntries.forEach((entry) => {
      const target = entry.opened ? 1 : 0;
      entry.openProgress = damp(entry.openProgress, target, 6, dt);
      const p = entry.openProgress;
      const ease = p * p * (3 - 2 * p);
      entry.lid.position.y = entry.size[1] + 0.085 + ease * 0.62;
      entry.lid.position.z = -ease * 0.42;
      entry.lid.rotation.x = -ease * 0.82;
      entry.lid.rotation.z = ease * 0.07;
      entry.glowPlane.material.opacity = ease * 0.9;
      entry.glowLight.intensity = ease * 2.4;
      if (entry.opened) {
        entry.tag.position.y = entry.size[1] + 0.98 + Math.sin(performance.now() * 0.0015 + entry.index) * 0.03;
      }
    });
  }

  function triggerWish() {
    if (starWishCooldown > 0) return;
    if (state.panel) closePanel();
    starWishCooldown = 1.8;
    starPulse = 1;
    const line = WISH_LINES[Math.floor(Math.random() * WISH_LINES.length)];
    $("#wishLine").textContent = line;
    wishOverlay.classList.add("is-visible");
    wishOverlay.setAttribute("aria-hidden", "false");
    clearTimeout(triggerWish.timer);
    triggerWish.timer = setTimeout(() => {
      wishOverlay.classList.remove("is-visible");
      wishOverlay.setAttribute("aria-hidden", "true");
    }, 4600);

    spawnFirework(0, 8.15, 0, 0xffc04d, 0);
    spawnFirework(-1.8, 6.8, 1.1, 0x9fe7c6, 300);
    spawnFirework(1.9, 5.7, 0.8, 0xff8b7c, 620);
    chime();
    showToast("愿望已经挂上树梢 ✦", 2200);
  }

  /* =======================================================================
     MUSIC (Web Audio, synthesized — no external file)
     ======================================================================= */
  const music = {
    ctx: null,
    master: null,
    filter: null,
    delay: null,
    playing: false,
    timer: 0,
    beat: 0.5,
    ensure() {
      if (this.ctx) return;
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) throw new Error("Web Audio unavailable");
      this.ctx = new Ctx();
      this.master = this.ctx.createGain();
      this.master.gain.value = state.volume;
      this.filter = this.ctx.createBiquadFilter();
      this.filter.type = "lowpass";
      this.filter.frequency.value = 3400;
      this.filter.Q.value = 0.35;
      this.master.connect(this.filter);
      this.filter.connect(this.ctx.destination);

      this.delay = this.ctx.createDelay(1.0);
      this.delay.delayTime.value = 0.34;
      const fb = this.ctx.createGain();
      fb.gain.value = 0.2;
      const wet = this.ctx.createGain();
      wet.gain.value = 0.16;
      this.delay.connect(fb);
      fb.connect(this.delay);
      this.delay.connect(wet);
      wet.connect(this.master);
    },
    note(name) {
      const table = {
        G2: 98.0, A2: 110.0, C3: 130.81, D3: 146.83, E3: 164.81, F3: 174.61,
        G3: 196.0, A3: 220.0, B3: 246.94, C4: 261.63, D4: 293.66, E4: 329.63,
        F4: 349.23, G4: 392.0, A4: 440.0, B4: 493.88, C5: 523.25, D5: 587.33,
        E5: 659.25, F5: 698.46, G5: 783.99, A5: 880.0, C6: 1046.5, E6: 1318.5, G6: 1568.0
      };
      return table[name] || 0;
    },
    playTone(freq, when, dur, gainValue, type) {
      if (!freq) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = type || "sine";
      osc.frequency.setValueAtTime(freq, when);
      g.gain.setValueAtTime(0.0001, when);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gainValue), when + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, when + Math.max(0.08, dur));
      osc.connect(g);
      g.connect(this.master);
      g.connect(this.delay);
      osc.start(when);
      osc.stop(when + Math.max(0.1, dur) + 0.06);
    },
    playPiano(freq, when, dur, gainValue) {
      if (!freq) return;
      const partials = [
        [1, 1.0, 1.0],
        [2, 0.42, 0.72],
        [3, 0.18, 0.55],
        [4, 0.085, 0.4],
        [5, 0.035, 0.3]
      ];
      partials.forEach(([ratio, amp, decay], i) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq * ratio * (1 + (i === 0 ? 0 : (Math.random() - 0.5) * 0.0018)), when);
        const peak = Math.max(0.0002, gainValue * amp);
        g.gain.setValueAtTime(0.0001, when);
        g.gain.exponentialRampToValueAtTime(peak, when + 0.006 + i * 0.002);
        g.gain.exponentialRampToValueAtTime(0.0001, when + Math.max(0.18, dur * decay));
        osc.connect(g);
        g.connect(this.master);
        g.connect(this.delay);
        osc.start(when);
        osc.stop(when + Math.max(0.24, dur * decay) + 0.08);
      });
    },
    scheduleLoop() {
      if (!this.playing) return;
      // Silent Night — a soft, felt-piano arrangement.
      const melody = [
        ["G4", 1], ["A4", 1], ["G4", 2], ["E4", 3],
        ["G4", 1], ["A4", 1], ["G4", 2], ["E4", 3],
        ["D5", 1], ["D5", 1], ["B4", 2], ["C5", 3],
        ["C5", 1], ["G4", 1], ["A4", 2], ["G4", 2], ["E4", 3],
        ["A4", 1], ["A4", 1], ["C5", 2], ["B4", 2], ["A4", 2], ["G4", 2], ["A4", 1], ["G4", 1], ["E4", 3],
        ["A4", 1], ["A4", 1], ["C5", 2], ["B4", 2], ["A4", 2], ["G4", 2], ["A4", 1], ["G4", 1], ["E4", 3],
        ["D5", 1], ["D5", 1], ["F5", 2], ["D5", 3],
        ["B4", 1], ["B4", 1], ["C5", 2], ["E5", 2], ["E5", 2], ["C5", 2], ["G4", 2], ["G4", 2], ["F4", 2], ["D4", 2],
        ["C5", 4]
      ];
      let t = this.ctx.currentTime + 0.12;
      const start = t;
      let beatPos = 0;
      melody.forEach(([n, beats]) => {
        const dur = beats * this.beat * 0.92;
        this.playPiano(this.note(n), t, dur, 0.04);
        t += beats * this.beat;
        beatPos += beats;
      });
      const progression = ["C3", "C3", "G2", "C3", "F3", "C3", "G2", "C3"];
      const chordMap = {
        C3: ["C3", "E3", "G3"],
        G2: ["G2", "B3", "D4"],
        F3: ["F3", "A3", "C4"]
      };
      for (let b = 0, k = 0; b < beatPos - 1; b += 4, k++) {
        const rootName = progression[k % progression.length];
        const chord = chordMap[rootName] || [rootName];
        chord.forEach((n, i) => {
          this.playPiano(this.note(n), start + b * this.beat, this.beat * 3.8, i === 0 ? 0.014 : 0.009);
        });
      }
      const loopMs = Math.max(1400, (t - start) * 1000 - 160);
      this.timer = setTimeout(() => this.scheduleLoop(), loopMs);
    },
    async toggle() {
      this.ensure();
      if (this.playing) {
        this.playing = false;
        clearTimeout(this.timer);
        this.master.gain.cancelScheduledValues(this.ctx.currentTime);
        this.master.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.22);
        return false;
      }
      await this.ctx.resume();
      this.master.gain.cancelScheduledValues(this.ctx.currentTime);
      this.master.gain.setTargetAtTime(Math.max(0.0001, state.volume), this.ctx.currentTime, 0.55);
      this.playing = true;
      this.scheduleLoop();
      return true;
    }
  };

  function chime() {
    try {
      music.ensure();
      const now = music.ctx.currentTime + 0.02;
      const level = Math.max(0.0001, state.volume);
      if (!music.playing) {
        music.master.gain.cancelScheduledValues(now);
        music.master.gain.setTargetAtTime(level, now, 0.04);
      }
      [1046.5, 1318.5, 1568.0, 2093.0].forEach((f, i) => {
        music.playTone(f, now + i * 0.095, 1.2 - i * 0.14, 0.045, "sine");
      });
      clearTimeout(chime.restoreTimer);
      chime.restoreTimer = setTimeout(() => {
        if (!music.playing && music.master) {
          music.master.gain.setTargetAtTime(0.0001, music.ctx.currentTime, 0.35);
        }
      }, 2300);
    } catch (err) {
      /* audio is optional */
    }
  }

  /* =======================================================================
     UI / STATE
     ======================================================================= */
  function syncUIFromState() {
    $("#musicBtn").classList.toggle("is-on", state.musicOn);
    $("#musicBtn").setAttribute("aria-pressed", String(state.musicOn));
    $("#snowBtn").classList.toggle("is-on", state.snowOn);
    $("#snowBtn").setAttribute("aria-pressed", String(state.snowOn));
    $("#orbitBtn").classList.toggle("is-on", state.orbitOn);
    $("#orbitBtn").setAttribute("aria-pressed", String(state.orbitOn));
  }

  function updateColorUI() {
    $$(".color-dot").forEach((d) => d.classList.toggle("is-active", d.dataset.color.toUpperCase() === state.art.color.toUpperCase()));
    colorInput.value = state.art.color;
    $("#colorValue").textContent = state.art.color.toUpperCase();
  }

  function syncTextOutputs() {
    $("#textSizeValue").textContent = Math.round(state.art.size * 100) + "%";
    $("#glowValue").textContent = Math.round(state.art.glow * 100) + "%";
    updateColorUI();
  }

  function updatePanelHeader(kind) {
    if (kind === "text") {
      $("#panelKicker").textContent = "CALLIGRAPHY";
      $("#panelTitle").textContent = "写下树下的祝福";
    } else {
      $("#panelKicker").textContent = state.selected >= 0 ? "PHOTO FRAME " + String(state.selected + 1).padStart(2, "0") : "PHOTO FRAMES";
      $("#panelTitle").textContent = state.selected >= 0 ? "放入一张照片" : "选择一枚相框";
    }
  }

  function openPanel(kind, options) {
    const opts = options || {};
    if (kind === "photo") {
      photoPanel.hidden = false;
      textPanel.hidden = true;
      if (state.selected < 0) {
        // pick a front-facing frame so the user immediately sees the result
        const front = pickFrontFrame();
        selectFrame(front, { open: false, silent: true });
      }
      syncPhotoUI();
    } else {
      photoPanel.hidden = true;
      textPanel.hidden = false;
      syncTextOutputs();
    }
    state.panel = kind;
    panel.classList.add("is-open");
    panel.setAttribute("aria-hidden", "false");
    updatePanelHeader(kind);
    if (!isMobile()) orbit.wantedLookOffset.x = 0.78;
    else orbit.wantedLookOffset.y = -0.42;
    state.autoRotateWait = 8;
    if (!opts.keepIntro) dismissIntro();
    hideFrameTip();
  }

  function closePanel() {
    panel.classList.remove("is-open");
    panel.setAttribute("aria-hidden", "true");
    state.panel = null;
    orbit.wantedLookOffset.set(0, 0, 0);
    if (state.selected >= 0) {
      const frame = frames[state.selected];
      if (frame) frame.halo.visible = false;
    }
    state.selected = -1;
  }

  function pickFrontFrame() {
    let best = 0;
    let bestScore = -Infinity;
    frames.forEach((f) => {
      const p = new THREE.Vector3();
      f.photoMesh.getWorldPosition(p);
      const toCam = camera.position.clone().sub(p).normalize();
      const normal = new THREE.Vector3(0, 0, 1).applyQuaternion(f.photoMesh.getWorldQuaternion(new THREE.Quaternion()));
      const score = normal.dot(toCam) - Math.abs(f.angle) * 0.02;
      if (score > bestScore) {
        bestScore = score;
        best = f.index;
      }
    });
    return best;
  }

  function selectFrame(index, opts) {
    const options = opts || {};
    if (index < 0) index = 0;
    state.selected = index;
    frames.forEach((frame) => {
      frame.halo.visible = frame.index === index;
    });
    syncPhotoUI();
    updatePanelHeader(state.panel || "photo");
    if (options.open !== false) openPanel("photo", { keepIntro: true });
    if (!options.silent) dismissIntro();
  }

  function syncPhotoUI() {
    const frame = frames[state.selected] || null;
    $("#frameIndexLabel").textContent = String(state.selected >= 0 ? state.selected + 1 : 1).padStart(2, "0");
    $("#zoomRange").value = frame ? frame.zoom : 1;
    $("#zoomValue").textContent = Math.round((frame ? frame.zoom : 1) * 100) + "%";
    $("#panXRange").value = frame ? frame.panX : 0;
    $("#panYRange").value = frame ? frame.panY : 0;
    $("#panXValue").textContent = frame ? Math.round(frame.panX * 100) : 0;
    $("#panYValue").textContent = frame ? Math.round(frame.panY * 100) : 0;
    $("#uploadLabel").textContent = frame && frame.hasImage ? "更换这张照片" : "选择照片";
    $("#removePhotoBtn").style.opacity = frame && frame.hasImage ? "" : "0.38";

    if (frame && frame.hasImage && frame.dataUrl) {
      previewImg.src = frame.dataUrl;
      previewImg.style.transform = previewTransform(frame);
      photoPreview.classList.add("has-image");
    } else {
      previewImg.removeAttribute("src");
      previewImg.style.transform = "";
      photoPreview.classList.remove("has-image");
    }
    const captions = [
      "这一格，留给今年最想珍藏的瞬间。",
      "把笑声和拥抱，一起挂上树梢。",
      "有些冬天，因为一张照片而变得很暖。",
      "给远方的人，留一个看得见的位置。",
      "愿你每次抬头，都能看见喜欢的人。"
    ];
    $("#metaCaption").textContent = captions[state.selected >= 0 ? state.selected % captions.length : 0];
    $("#zoomRange").disabled = !frame || !frame.hasImage;
    $("#panXRange").disabled = !frame || !frame.hasImage;
    $("#panYRange").disabled = !frame || !frame.hasImage;
  }

  function previewTransform(frame) {
    const tx = frame.panX * 26;
    const ty = frame.panY * 26;
    return "translate(" + tx + "%, " + ty + "%) scale(" + frame.zoom + ")";
  }

  function updateSelectedPhotoTransform() {
    const frame = frames[state.selected];
    if (!frame) return;
    frame.zoom = parseFloat(zoomRange.value);
    frame.panX = parseFloat(panXRange.value);
    frame.panY = parseFloat(panYRange.value);
    zoomValue.textContent = Math.round(frame.zoom * 100) + "%";
    panXValue.textContent = Math.round(frame.panX * 100);
    panYValue.textContent = Math.round(frame.panY * 100);
    previewImg.style.transform = previewTransform(frame);
    updateFrameTexture(frame);
  }

  function dismissIntro() {
    if (introDismissed) return;
    introDismissed = true;
    introCopy.classList.add("is-hidden");
    setTimeout(() => {
      if (introDismissed) introCopy.style.display = "none";
    }, 950);
    if (!isMobile()) {
      sceneHint.classList.add("is-visible");
      clearTimeout(hintTimer);
      hintTimer = setTimeout(() => sceneHint.classList.remove("is-visible"), 9000);
    }
    state.started = true;
    syncArtVisibility();
    orbit.wanted.radius = Math.max(11.6, baseRadius() - 0.2);
  }

  function selectAdjacentFrame(delta) {
    let next = state.selected < 0 ? 0 : state.selected + delta;
    next = (next + FRAME_COUNT) % FRAME_COUNT;
    selectFrame(next, { open: true, silent: true });
  }

  /* =======================================================================
     EVENTS
     ======================================================================= */
  function bindEvents() {
    const canvas = renderer.domElement;

    canvas.addEventListener("pointerdown", onPointerDown);
    canvas.addEventListener("pointermove", onPointerMove);
    canvas.addEventListener("pointerup", onPointerUp);
    canvas.addEventListener("pointercancel", onPointerCancel);
    canvas.addEventListener("pointerleave", onPointerLeave);
    canvas.addEventListener("wheel", onWheel, { passive: false });
    canvas.addEventListener("dblclick", onDoubleClick);
    canvas.addEventListener("click", (e) => {
      if (e.timeStamp < suppressSyntheticMouseUntil) return;
      if (duoMode || state.exploded || state.pointerMoved) return;
      if (window.matchMedia("(hover: none)").matches && duoAtScreen(e.clientX, e.clientY)) {
        enterDuoMode();
      }
    });
    canvas.addEventListener("contextmenu", (e) => e.preventDefault());

    $("#startBtn").addEventListener("click", () => {
      dismissIntro();
      state.autoRotateWait = 0;
      orbit.wanted.radius = Math.max(11.2, baseRadius() - 0.15);
      showToast("点击任意相框，放入你的照片");
    });

    $("#hintClose").addEventListener("click", () => sceneHint.classList.remove("is-visible"));

    $("#panelClose").addEventListener("click", closePanel);
    $("#photoDockBtn").addEventListener("click", () => openPanel("photo"));
    $("#textDockBtn").addEventListener("click", () => openPanel("text"));
    $("#wishBtn").addEventListener("click", triggerWish);
    $("#shotBtn").addEventListener("click", savePostcard);
    galleryDockBtn.addEventListener("click", enterExplode);
    restoreTreeBtn.addEventListener("click", exitExplode);

    if (memoryList) {
      memoryList.addEventListener("click", (e) => {
        const photo = e.target.closest(".memory-photo");
        if (photo) {
          const row = photo.closest(".memory-row");
          if (row) openViewer(Number(row.dataset.index));
          return;
        }
        const replace = e.target.closest(".memory-replace");
        if (replace) {
          const row = replace.closest(".memory-row");
          const file = row && row.querySelector(".memory-file");
          if (file) file.click();
        }
      });
      memoryList.addEventListener("input", (e) => {
        const row = e.target.closest(".memory-row");
        if (!row) return;
        const entry = galleryEntries[Number(row.dataset.index)];
        if (!entry) return;
        if (e.target.classList.contains("memory-date")) entry.date = e.target.value;
        else if (e.target.classList.contains("memory-desc")) entry.description = e.target.value;
        else return;
        markMemoryEdited();
      });
      memoryList.addEventListener("change", (e) => {
        if (!e.target.classList.contains("memory-file")) return;
        const row = e.target.closest(".memory-row");
        const entry = row && galleryEntries[Number(row.dataset.index)];
        const file = e.target.files && e.target.files[0];
        if (entry && file) replaceMemoryImage(entry, file);
        e.target.value = "";
      });
      memoryList.addEventListener("dblclick", (e) => {
        if (e.timeStamp < suppressSyntheticMouseUntil) return;
        if (e.target.closest("input, textarea, button")) return;
        exitExplode();
      });
    }

    if (memorySyncBtn) memorySyncBtn.addEventListener("click", openSyncModal);
    if (syncClose) syncClose.addEventListener("click", closeSyncModal);
    if (syncModal) {
      syncModal.addEventListener("click", (e) => {
        if (e.target === syncModal) closeSyncModal();
      });
    }
    if (syncConnectBtn) {
      syncConnectBtn.addEventListener("click", async () => {
        syncConnectBtn.disabled = true;
        const ok = await connectOwnerToken(ownerTokenInput.value);
        syncConnectBtn.disabled = false;
        if (ok) showToast("已连接 GitHub 发布", 2200);
      });
    }
    if (syncClearBtn) syncClearBtn.addEventListener("click", disconnectOwnerToken);

    if (giftClose) giftClose.addEventListener("click", closeGiftModal);
    if (giftModal) {
      giftModal.addEventListener("click", (e) => {
        if (e.target === giftModal) closeGiftModal();
      });
    }
    if (giftTitleInput) {
      giftTitleInput.addEventListener("input", () => {
        const entry = giftEntries[activeGiftIndex];
        if (!entry) return;
        entry.title = giftTitleInput.value;
        markGiftEdited();
      });
    }
    if (giftTextInput) {
      giftTextInput.addEventListener("input", () => {
        const entry = giftEntries[activeGiftIndex];
        if (!entry) return;
        entry.text = giftTextInput.value;
        markGiftEdited();
      });
    }
    if (giftAddImageBtn && giftFileInput) {
      giftAddImageBtn.addEventListener("click", () => giftFileInput.click());
    }
    if (giftFileInput) {
      giftFileInput.addEventListener("change", async (e) => {
        const entry = giftEntries[activeGiftIndex];
        const files = Array.from(e.target.files || []);
        e.target.value = "";
        if (entry && files.length) await addGiftImages(entry, files);
      });
    }
    if (giftImages) {
      giftImages.addEventListener("click", (e) => {
        const remove = e.target.closest(".gift-image-remove");
        if (!remove) return;
        const item = remove.closest(".gift-image-item");
        const entry = giftEntries[activeGiftIndex];
        const index = item ? Number(item.dataset.imageIndex) : -1;
        if (!entry || index < 0 || !entry.images[index]) return;
        entry.images.splice(index, 1);
        renderGiftImages(entry);
        markGiftEdited();
        showToast("图片已从礼物里取出", 1800);
      });
    }
    if (giftSyncBtn) giftSyncBtn.addEventListener("click", openSyncModal);

    $("#viewerClose").addEventListener("click", closeViewer);
    $("#viewerPrev").addEventListener("click", () => stepViewer(-1));
    $("#viewerNext").addEventListener("click", () => stepViewer(1));
    $("#viewerZoomIn").addEventListener("click", () => setViewerZoom(state.viewerZoom + 0.25));
    $("#viewerZoomOut").addEventListener("click", () => setViewerZoom(state.viewerZoom - 0.25));
    $("#viewerReset").addEventListener("click", resetViewerTransform);
    duoClose.addEventListener("click", exitDuoMode);
    photoViewer.addEventListener("pointerdown", (e) => {
      if (e.target === photoViewer) closeViewer();
    });
    viewerStage.addEventListener("wheel", (e) => {
      if (!photoViewer.classList.contains("is-open")) return;
      e.preventDefault();
      setViewerZoom(state.viewerZoom * Math.exp(-e.deltaY * 0.0012));
    }, { passive: false });
    let viewerDrag = null;
    viewerStage.addEventListener("pointerdown", (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      state.viewerDragging = true;
      viewerDrag = { x: e.clientX, y: e.clientY, sx: state.viewerX, sy: state.viewerY };
      viewerStage.classList.add("is-dragging");
      viewerStage.setPointerCapture && viewerStage.setPointerCapture(e.pointerId);
    });
    viewerStage.addEventListener("pointermove", (e) => {
      if (!state.viewerDragging || !viewerDrag) return;
      state.viewerX = viewerDrag.sx + (e.clientX - viewerDrag.x);
      state.viewerY = viewerDrag.sy + (e.clientY - viewerDrag.y);
      viewerImg.style.transition = "";
      viewerTransform();
    });
    const endViewerDrag = () => {
      state.viewerDragging = false;
      viewerDrag = null;
      viewerStage.classList.remove("is-dragging");
    };
    viewerStage.addEventListener("pointerup", endViewerDrag);
    viewerStage.addEventListener("pointercancel", endViewerDrag);

    $("#musicBtn").addEventListener("click", async () => {
      try {
        state.musicOn = await music.toggle();
      } catch (err) {
        state.musicOn = false;
        showToast("当前浏览器无法播放音乐");
      }
      syncUIFromState();
      showToast(state.musicOn ? "轻音乐已开启 ♪" : "轻音乐已暂停");
    });

    const volumeWrap = volumeBtn.closest(".volume-wrap");
    function syncVolumeUI() {
      volumeRange.value = String(Math.round(state.volume * 100));
      volumeValue.textContent = Math.round(state.volume * 100) + "%";
    }
    syncVolumeUI();
    volumeBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      const open = !volumeWrap.classList.contains("is-open");
      volumeWrap.classList.toggle("is-open", open);
      volumeBtn.setAttribute("aria-expanded", String(open));
      $("#volumePopover").setAttribute("aria-hidden", String(!open));
    });
    volumeRange.addEventListener("input", () => {
      state.volume = clamp(parseInt(volumeRange.value, 10) / 100, 0, 1);
      volumeValue.textContent = Math.round(state.volume * 100) + "%";
      if (music.ctx && music.master) {
        music.master.gain.cancelScheduledValues(music.ctx.currentTime);
        music.master.gain.setTargetAtTime(Math.max(0.0001, state.volume), music.ctx.currentTime, 0.06);
      }
    });
    document.addEventListener("pointerdown", (e) => {
      if (!volumeWrap.contains(e.target)) {
        volumeWrap.classList.remove("is-open");
        volumeBtn.setAttribute("aria-expanded", "false");
        $("#volumePopover").setAttribute("aria-hidden", "true");
      }
    });

    $("#snowBtn").addEventListener("click", () => {
      state.snowOn = !state.snowOn;
      snowLayers.forEach((layer) => {
        layer.points.visible = state.snowOn && layer.points.userData.activeCount > 0;
      });
      syncUIFromState();
      showToast(state.snowOn ? "雪又落下来了" : "雪暂时停了");
    });

    if (snowIntensityRange) {
      snowIntensityRange.addEventListener("input", () => {
        const value = parseInt(snowIntensityRange.value, 10) / 100;
        if (!state.snowOn && value > 0) {
          state.snowOn = true;
          syncUIFromState();
        }
        applySnowIntensity(value);
      });
    }

    $("#orbitBtn").addEventListener("click", () => {
      state.orbitOn = !state.orbitOn;
      syncUIFromState();
      showToast(state.orbitOn ? "镜头开始慢慢环绕" : "镜头已停在你喜欢的角度");
    });

    $("#uploadBtn").addEventListener("click", () => {
      if (state.selected < 0) selectFrame(pickFrontFrame(), { open: false, silent: true });
      fileInput.click();
    });

    fileInput.addEventListener("change", () => {
      const file = fileInput.files && fileInput.files[0];
      if (!file) return;
      readImageFile(file, state.selected);
      fileInput.value = "";
    });

    $("#prevFrame").addEventListener("click", () => selectAdjacentFrame(-1));
    $("#nextFrame").addEventListener("click", () => selectAdjacentFrame(1));

    zoomRange.addEventListener("input", updateSelectedPhotoTransform);
    panXRange.addEventListener("input", updateSelectedPhotoTransform);
    panYRange.addEventListener("input", updateSelectedPhotoTransform);

    $("#resetPhotoBtn").addEventListener("click", () => {
      const frame = frames[state.selected];
      if (!frame || !frame.hasImage) return;
      frame.zoom = 1;
      frame.panX = 0;
      frame.panY = 0;
      syncPhotoUI();
      updateFrameTexture(frame);
      showToast("已恢复照片原始构图");
    });

    $("#removePhotoBtn").addEventListener("click", () => {
      const frame = frames[state.selected];
      if (!frame || !frame.hasImage) return;
      removePhoto(state.selected);
    });

    artText.addEventListener("input", () => {
      state.art.text = artText.value;
      scheduleArtUpdate();
    });
    fontSelect.addEventListener("change", () => {
      state.art.font = fontSelect.value;
      scheduleArtUpdate();
    });
    textSizeRange.addEventListener("input", () => {
      state.art.size = parseInt(textSizeRange.value, 10) / 100;
      syncTextOutputs();
      scheduleArtUpdate();
    });
    glowRange.addEventListener("input", () => {
      state.art.glow = parseInt(glowRange.value, 10) / 100;
      syncTextOutputs();
      scheduleArtUpdate();
    });
    colorInput.addEventListener("input", () => {
      state.art.color = colorInput.value.toUpperCase();
      updateColorUI();
      scheduleArtUpdate();
    });
    $$(".color-dot").forEach((dot) => {
      dot.addEventListener("click", () => {
        state.art.color = dot.dataset.color.toUpperCase();
        updateColorUI();
        scheduleArtUpdate();
      });
    });
    $$(".preset").forEach((btn) => {
      btn.addEventListener("click", () => {
        const preset = btn.dataset.preset;
        state.art.color = COLOR_PRESETS[preset] || COLOR_PRESETS.gold;
        state.art.glow = preset === "mint" ? 0.82 : preset === "rose" ? 0.55 : 0.68;
        state.art.font = preset === "rose" ? "kaiti" : preset === "mint" ? "yahei" : "script";
        colorInput.value = state.art.color;
        glowRange.value = String(Math.round(state.art.glow * 100));
        fontSelect.value = state.art.font;
        $$(".preset").forEach((p) => p.classList.toggle("is-active", p === btn));
        syncTextOutputs();
        applyArtSettings();
      });
    });
    $("#resetTextBtn").addEventListener("click", resetArtDefaults);
    $("#surpriseTextBtn").addEventListener("click", () => {
      let next = artText.value;
      for (let i = 0; i < 8 && next === artText.value; i++) {
        next = BLESSINGS[Math.floor(Math.random() * BLESSINGS.length)];
      }
      artText.value = next;
      state.art.text = next;
      applyArtSettings();
      showToast("换了一句祝福给你");
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        if (syncModal && syncModal.classList.contains("is-visible")) closeSyncModal();
        else if (giftModal && giftModal.classList.contains("is-visible")) closeGiftModal();
        else if (photoViewer.classList.contains("is-open")) closeViewer();
        else if (duoMode) exitDuoMode();
        else if (state.panel) closePanel();
        else if (state.exploded) exitExplode();
        else if (!introDismissed) dismissIntro();
      }
      if (photoViewer.classList.contains("is-open")) {
        if (e.key === "ArrowLeft") stepViewer(-1);
        if (e.key === "ArrowRight") stepViewer(1);
        if (e.key === "+" || e.key === "=") setViewerZoom(state.viewerZoom + 0.25);
        if (e.key === "-") setViewerZoom(state.viewerZoom - 0.25);
        return;
      }
      if (e.key === "ArrowLeft" && state.panel === "photo" && document.activeElement === document.body) selectAdjacentFrame(-1);
      if (e.key === "ArrowRight" && state.panel === "photo" && document.activeElement === document.body) selectAdjacentFrame(1);
    });

    // Drag-and-drop a photo directly onto a frame
    window.addEventListener("dragover", (e) => {
      if (!e.dataTransfer || !Array.from(e.dataTransfer.types || []).includes("Files")) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = "copy";
      document.body.classList.add("is-photo-drag");
    });
    window.addEventListener("dragleave", (e) => {
      if (!e.relatedTarget) document.body.classList.remove("is-photo-drag");
    });
    window.addEventListener("drop", (e) => {
      document.body.classList.remove("is-photo-drag");
      if (!e.dataTransfer || !e.dataTransfer.files || !e.dataTransfer.files.length) return;
      e.preventDefault();
      const file = e.dataTransfer.files[0];
      const idx = frameAtScreen(e.clientX, e.clientY);
      if (idx >= 0) {
        selectFrame(idx, { open: true, silent: true });
      }
      readImageFile(file, idx >= 0 ? idx : Math.max(0, state.selected));
    });

    window.addEventListener("resize", onResize);
    document.addEventListener("visibilitychange", () => {
      if (document.hidden && music.playing) {
        // keep the audio context alive; the music is quiet enough to continue
      }
    });
  }

  function readImageFile(file, index) {
    if (!file || !file.type || !file.type.startsWith("image/")) {
      showToast("请选择一张图片文件");
      return;
    }
    if (file.size > 30 * 1024 * 1024) {
      showToast("这张图太大啦，试试 30MB 以内的照片");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (index < 0) index = pickFrontFrame();
      selectFrame(index, { open: true, silent: true });
      openPanel("photo", { keepIntro: true });
      compressAndStoreImage(index, reader.result);
      dismissIntro();
      showToast("正在把照片放进相框…", 1200);
    };
    reader.onerror = () => showToast("图片读取失败，请重试");
    reader.readAsDataURL(file);
  }

  function setPointerNdc(x, y) {
    const rect = renderer.domElement.getBoundingClientRect();
    pointerNdc.x = ((x - rect.left) / rect.width) * 2 - 1;
    pointerNdc.y = -((y - rect.top) / rect.height) * 2 + 1;
  }

  function giftAtScreen(x, y) {
    if (!giftGroup || !giftGroup.visible || state.exploded || duoMode) return -1;
    setPointerNdc(x, y);
    raycaster.setFromCamera(pointerNdc, camera);
    const hits = raycaster.intersectObjects(giftHitMeshes, false);
    const hit = hits.find((item) => item.object && item.object.userData.giftIndex !== undefined);
    if (!hit) return -1;
    if (treeGroup && treeGroup.visible) {
      const treeHits = raycaster.intersectObject(treeGroup, true);
      if (treeHits.length && treeHits[0].distance < hit.distance - 0.04) return -1;
    }
    return hit.object.userData.giftIndex;
  }

  function showGiftTip(index, x, y) {
    if (index < 0) {
      hideFrameTip();
      return;
    }
    const entry = giftEntries[index];
    if (!entry) return;
    state.hoverFrame = -1;
    frameTip.textContent =
      (entry.opened ? "双击 · 查看或编辑礼物 " : "双击 · 拆开礼物 ") +
      String(entry.id).padStart(2, "0");
    frameTip.style.left = x + "px";
    frameTip.style.top = y + "px";
    frameTip.classList.add("is-visible");
    frameTip.setAttribute("aria-hidden", "false");
  }

  function frameAtScreen(x, y) {
    setPointerNdc(x, y);
    raycaster.setFromCamera(pointerNdc, camera);
    const hits = raycaster.intersectObjects(hitMeshes, false);
    for (let i = 0; i < hits.length; i++) {
      const obj = hits[i].object;
      const idx = obj.userData.frameIndex;
      if (idx === undefined || !frames[idx]) continue;
      if (!frameFacingCamera(frames[idx])) continue;
      return idx;
    }
    return -1;
  }

  function frameFacingCamera(frame) {
    const p = new THREE.Vector3();
    frame.photoMesh.getWorldPosition(p);
    const normal = new THREE.Vector3(0, 0, 1).applyQuaternion(frame.photoMesh.getWorldQuaternion(new THREE.Quaternion()));
    const toCam = camera.position.clone().sub(p).normalize();
    return normal.dot(toCam) > 0.12;
  }

  function starAtScreen(x, y) {
    if (!starMesh) return false;
    setPointerNdc(x, y);
    raycaster.setFromCamera(pointerNdc, camera);
    return raycaster.intersectObject(starMesh, false).length > 0;
  }

  function showFrameTip(index, x, y) {
    if (index < 0) {
      hideFrameTip();
      return;
    }
    state.hoverFrame = index;
    frameTip.textContent = "点击 · 把照片放进 " + String(index + 1).padStart(2, "0") + " 号相框";
    frameTip.style.left = x + "px";
    frameTip.style.top = y + "px";
    frameTip.classList.add("is-visible");
    frameTip.setAttribute("aria-hidden", "false");
  }

  function hideFrameTip() {
    state.hoverFrame = -1;
    frameTip.classList.remove("is-visible");
    frameTip.setAttribute("aria-hidden", "true");
  }

  function registerTouchTap(x, y, eventTime) {
    const now = eventTime || performance.now();
    const double = now - lastTouchTapTime < 600 && Math.hypot(x - lastTouchTapX, y - lastTouchTapY) < 52;
    if (double) {
      lastTouchTapTime = 0;
    } else {
      lastTouchTapTime = now;
      lastTouchTapX = x;
      lastTouchTapY = y;
    }
    return double;
  }

  function onPointerDown(e) {
    if (e.button !== undefined && e.button !== 0) return;
    if (duoMode) {
      if (
        e.pointerType === "touch" &&
        performance.now() - duoEnteredAt > 800 &&
        registerTouchTap(e.clientX, e.clientY, e.timeStamp)
      ) {
        suppressSyntheticMouseUntil = e.timeStamp + 800;
        exitDuoMode();
      }
      return;
    }
    dismissIntro();
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    state.autoRotateWait = 2.4;
    renderer.domElement.setPointerCapture && renderer.domElement.setPointerCapture(e.pointerId);
    hideFrameTip();

    if (e.pointerType === "touch" && activePointers.size === 1 && registerTouchTap(e.clientX, e.clientY, e.timeStamp)) {
      const giftIdx = giftAtScreen(e.clientX, e.clientY);
      if (giftIdx >= 0) {
        suppressSyntheticMouseUntil = e.timeStamp + 800;
        openGift(giftIdx);
        return;
      }
      if (duoAtScreen(e.clientX, e.clientY)) {
        suppressSyntheticMouseUntil = e.timeStamp + 800;
        enterDuoMode();
        return;
      }
      if (frameAtScreen(e.clientX, e.clientY) < 0 && treeAtScreen(e.clientX, e.clientY)) {
        suppressSyntheticMouseUntil = e.timeStamp + 800;
        enterExplode();
        return;
      }
    }

    if (state.exploded) {
      if (activePointers.size > 1) return;
      state.pointerDown = true;
      state.pointerMoved = false;
      state.pointerId = e.pointerId;
      state.pointerStart.x = e.clientX;
      state.pointerStart.y = e.clientY;
      state.pointerLast.x = e.clientX;
      state.pointerLast.y = e.clientY;
      return;
    }

    if (activePointers.size === 2) {
      const pts = Array.from(activePointers.values());
      pinchStartDistance = Math.max(1, Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y));
      pinchStartRadius = orbit.wanted.radius;
      pinching = true;
      state.pointerMoved = true;
      state.pointerDown = false;
      return;
    }
    if (activePointers.size > 2) return;

    state.pointerDown = true;
    state.pointerMoved = false;
    state.pointerId = e.pointerId;
    state.pointerStart.x = e.clientX;
    state.pointerStart.y = e.clientY;
    state.pointerLast.x = e.clientX;
    state.pointerLast.y = e.clientY;
  }

  function onPointerMove(e) {
    if (duoMode) return;
    if (activePointers.has(e.pointerId)) {
      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }

    if (state.exploded) {
      if (state.pointerDown && state.pointerId === e.pointerId) {
        const total = Math.hypot(e.clientX - state.pointerStart.x, e.clientY - state.pointerStart.y);
        if (total > 5) state.pointerMoved = true;
        return;
      }
      if (e.pointerType === "mouse") {
        const idx = galleryAtScreen(e.clientX, e.clientY);
        renderer.domElement.style.cursor = idx >= 0 ? "pointer" : "default";
      }
      return;
    }

    if (pinching && activePointers.size >= 2) {
      const pts = Array.from(activePointers.values());
      const dist = Math.max(1, Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y));
      orbit.wanted.radius = clamp(pinchStartRadius * (pinchStartDistance / dist), 6.3, 27);
      state.userZoomed = true;
      state.pointerMoved = true;
      return;
    }
    if (state.pointerDown && state.pointerId === e.pointerId) {
      const dx = e.clientX - state.pointerLast.x;
      const dy = e.clientY - state.pointerLast.y;
      const total = Math.hypot(e.clientX - state.pointerStart.x, e.clientY - state.pointerStart.y);
      if (total > 4) state.pointerMoved = true;
      if (state.pointerMoved) {
        orbit.wanted.theta -= dx * 0.0046;
        orbit.wanted.phi = clamp(orbit.wanted.phi - dy * 0.0042, 1.05, 1.64);
        state.pointerLast.x = e.clientX;
        state.pointerLast.y = e.clientY;
      }
      return;
    }
    if (e.pointerType === "mouse") {
      const giftIdx = giftAtScreen(e.clientX, e.clientY);
      if (giftIdx >= 0) {
        showGiftTip(giftIdx, e.clientX, e.clientY);
        renderer.domElement.style.cursor = "pointer";
        return;
      }
      const idx = frameAtScreen(e.clientX, e.clientY);
      if (idx >= 0) {
        showFrameTip(idx, e.clientX, e.clientY);
        renderer.domElement.style.cursor = "pointer";
      } else if (duoAtScreen(e.clientX, e.clientY)) {
        frameTip.textContent = "双击 · 看看他们的故事";
        frameTip.style.left = e.clientX + "px";
        frameTip.style.top = e.clientY + "px";
        frameTip.classList.add("is-visible");
        frameTip.setAttribute("aria-hidden", "false");
        renderer.domElement.style.cursor = "pointer";
      } else {
        hideFrameTip();
        renderer.domElement.style.cursor = starAtScreen(e.clientX, e.clientY) ? "pointer" : "grab";
      }
    }
  }

  function onPointerUp(e) {
    if (duoMode) return;
    activePointers.delete(e.pointerId);
    if (state.exploded) {
      if (!state.pointerDown) return;
      state.pointerDown = false;
      renderer.domElement.releasePointerCapture && renderer.domElement.releasePointerCapture(e.pointerId);
      if (!state.pointerMoved) {
        const idx = galleryAtScreen(e.clientX, e.clientY);
        if (idx >= 0) openViewer(idx);
      }
      return;
    }
    if (pinching) {
      if (activePointers.size < 2) {
        pinching = false;
        pinchStartDistance = 0;
      }
      state.pointerDown = false;
      state.autoRotateWait = 3.6;
      renderer.domElement.releasePointerCapture && renderer.domElement.releasePointerCapture(e.pointerId);
      return;
    }
    if (!state.pointerDown) return;
    state.pointerDown = false;
    renderer.domElement.releasePointerCapture && renderer.domElement.releasePointerCapture(e.pointerId);
    if (state.pointerMoved) {
      state.autoRotateWait = 3.6;
      return;
    }
    if (giftAtScreen(e.clientX, e.clientY) >= 0) return;
    if (duoAtScreen(e.clientX, e.clientY)) {
      if (e.pointerType === "touch") enterDuoMode();
      return;
    }
    const idx = frameAtScreen(e.clientX, e.clientY);
    if (idx >= 0) {
      selectFrame(idx, { open: true });
    } else if (starAtScreen(e.clientX, e.clientY)) {
      triggerWish();
    }
  }

  function onPointerCancel(e) {
    if (e && e.pointerId !== undefined) activePointers.delete(e.pointerId);
    if (activePointers.size < 2) pinching = false;
    state.pointerDown = false;
    state.pointerMoved = false;
  }

  function onPointerLeave() {
    if (!state.pointerDown) hideFrameTip();
  }

  function onWheel(e) {
    if (state.exploded || duoMode) return;
    e.preventDefault();
    dismissIntro();
    state.userZoomed = true;
    orbit.wanted.radius = clamp(orbit.wanted.radius * Math.exp(e.deltaY * 0.0009), 6.4, 27);
    state.autoRotateWait = 4.2;
  }

  function treeAtScreen(x, y) {
    if (!treeGroup || !treeGroup.visible) return false;
    setPointerNdc(x, y);
    raycaster.setFromCamera(pointerNdc, camera);
    return raycaster.intersectObject(treeGroup, true).length > 0;
  }

  function onDoubleClick(e) {
    if (e.timeStamp < suppressSyntheticMouseUntil) {
      suppressSyntheticMouseUntil = 0;
      return;
    }
    if (duoMode) {
      if (performance.now() - duoEnteredAt < 750) return;
      exitDuoMode();
      return;
    }
    if (state.exploded) {
      const idx = galleryAtScreen(e.clientX, e.clientY);
      if (idx >= 0) return;
      exitExplode();
      return;
    }
    if (duoAtScreen(e.clientX, e.clientY)) {
      enterDuoMode();
      return;
    }
    const giftIdx = giftAtScreen(e.clientX, e.clientY);
    if (giftIdx >= 0) {
      openGift(giftIdx);
      return;
    }
    const idx = frameAtScreen(e.clientX, e.clientY);
    if (idx >= 0) {
      selectFrame(idx, { open: true, silent: true });
      fileInput.click();
      return;
    }
    if (treeAtScreen(e.clientX, e.clientY)) {
      enterExplode();
    }
  }

  function onResize() {
    if (!renderer || !camera) return;
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.fov = baseFov();
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    if (!state.userZoomed) {
      orbit.wanted.radius = Math.max(11.2, baseRadius() - (state.started ? 0.2 : 0));
    }
    layoutArtForViewport();
    if (galleryGroup && state.exploded) layoutGalleryTargets();
    layoutDuoCloseup();
    if (explodeParticles) explodeParticles.material.uniforms.uPixelRatio.value = Math.min(window.devicePixelRatio || 1, 2);
    if (lightsPoints) lightsPoints.material.uniforms.uPixelRatio.value = Math.min(window.devicePixelRatio || 1, 2);
    snowLayers.forEach((layer) => {
      layer.material.uniforms.uPixelRatio.value = Math.min(window.devicePixelRatio || 1, 2);
    });
    fireworks.forEach((f) => {
      if (f.points.material.uniforms) f.points.material.uniforms.uPixelRatio.value = Math.min(window.devicePixelRatio || 1, 2);
    });
  }

  /* =======================================================================
     POSTCARD EXPORT
     ======================================================================= */
  function savePostcard() {
    try {
      renderer.render(scene, camera);
      const w = renderer.domElement.width;
      const h = renderer.domElement.height;
      const out = document.createElement("canvas");
      out.width = w;
      out.height = h;
      const ctx = out.getContext("2d");

      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, "#071b1d");
      bg.addColorStop(0.46, "#071713");
      bg.addColorStop(1, "#020909");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      const glow = ctx.createRadialGradient(w * 0.5, h * 0.45, 0, w * 0.5, h * 0.45, w * 0.55);
      glow.addColorStop(0, "rgba(51,117,92,0.19)");
      glow.addColorStop(0.5, "rgba(21,55,46,0.08)");
      glow.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);

      ctx.drawImage(renderer.domElement, 0, 0, w, h);

      const vig = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.18, w / 2, h / 2, Math.max(w, h) * 0.66);
      vig.addColorStop(0, "rgba(0,0,0,0)");
      vig.addColorStop(1, "rgba(0,5,6,0.42)");
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, w, h);

      const pad = Math.round(Math.min(w, h) * 0.037);
      ctx.strokeStyle = "rgba(243,201,122,0.34)";
      ctx.lineWidth = Math.max(1, Math.round(w / 1440));
      ctx.strokeRect(pad, pad, w - pad * 2, h - pad * 2);

      ctx.fillStyle = "rgba(243,201,122,0.82)";
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
      ctx.font = `500 ${Math.round(w / 95)}px Georgia, serif`;
      ctx.fillText("杨光正好 董你如初  ·  MEMORY TREE", pad + w * 0.016, h - pad - w * 0.022);
      ctx.textAlign = "right";
      ctx.fillStyle = "rgba(235,243,237,0.4)";
      ctx.font = `400 ${Math.round(w / 140)}px "Segoe UI", sans-serif`;
      ctx.fillText("WINTER 2026", w - pad - w * 0.016, h - pad - w * 0.022);

      const link = document.createElement("a");
      link.download = "杨光正好 董你如初-明信片-" + Date.now() + ".png";
      link.href = out.toDataURL("image/png");
      link.click();
      showToast("明信片已保存到下载文件夹");
    } catch (err) {
      console.error(err);
      showToast("保存失败，请用最新版 Chrome / Edge 再试");
    }
  }

  /* =======================================================================
     PERSISTENCE
     ======================================================================= */
  function savePrefs() {
    try {
      localStorage.setItem(STORAGE_PREFS, JSON.stringify(state.art));
    } catch (err) {
      /* ignore */
    }
  }

  function loadStoredPrefs() {
    let prefs = null;
    try {
      prefs = JSON.parse(localStorage.getItem(STORAGE_PREFS) || "null");
    } catch (err) {
      prefs = null;
    }
    if (prefs && typeof prefs === "object") {
      if (typeof prefs.text === "string") state.art.text = prefs.text.slice(0, 44);
      if (FONT_MAP[prefs.font]) state.art.font = prefs.font;
      if (typeof prefs.color === "string" && /^#[0-9a-fA-F]{6}$/.test(prefs.color)) state.art.color = prefs.color.toUpperCase();
      if (typeof prefs.glow === "number") state.art.glow = clamp(prefs.glow, 0, 1);
      if (typeof prefs.size === "number") state.art.size = clamp(prefs.size, 0.7, 1.4);
    }
    artText.value = state.art.text;
    fontSelect.value = state.art.font;
    colorInput.value = state.art.color;
    glowRange.value = String(Math.round(state.art.glow * 100));
    textSizeRange.value = String(Math.round(state.art.size * 100));
    $$(".preset").forEach((p) => {
      const c = COLOR_PRESETS[p.dataset.preset];
      p.classList.toggle("is-active", c && c.toUpperCase() === state.art.color);
    });
    syncTextOutputs();
  }

  /* =======================================================================
     ANIMATION
     ======================================================================= */
  function updateCamera(dt) {
    if (state.orbitOn && !state.pointerDown && !state.panel && !state.exploded && !duoMode && state.autoRotateWait <= 0 && !reduceMotion) {
      orbit.wanted.theta += dt * 0.043;
    }
    if (state.autoRotateWait > 0) state.autoRotateWait -= dt;

    orbit.wanted.phi = clamp(orbit.wanted.phi, 1.04, 1.64);
    orbit.wanted.radius = clamp(orbit.wanted.radius, 6.3, 27);

    orbit.current.theta = damp(orbit.current.theta, orbit.wanted.theta, 4.2, dt);
    orbit.current.phi = damp(orbit.current.phi, orbit.wanted.phi, 4.2, dt);
    orbit.current.radius = damp(orbit.current.radius, orbit.wanted.radius, 3.2, dt);

    orbit.lookOffset.x = damp(orbit.lookOffset.x, orbit.wantedLookOffset.x, 2.7, dt);
    orbit.lookOffset.y = damp(orbit.lookOffset.y, orbit.wantedLookOffset.y, 2.7, dt);

    const r = orbit.current.radius;
    const phi = orbit.current.phi;
    const theta = orbit.current.theta;
    camera.position.set(
      orbit.target.x + r * Math.sin(phi) * Math.sin(theta),
      orbit.target.y + r * Math.cos(phi),
      orbit.target.z + r * Math.sin(phi) * Math.cos(theta)
    );
    camera.lookAt(
      orbit.target.x + orbit.lookOffset.x,
      orbit.target.y + orbit.lookOffset.y,
      orbit.target.z
    );
  }

  function animate(now) {
    requestAnimationFrame(animate);
    const rawDt = Math.max(0.001, (now - lastFrameTime) / 1000);
    const dt = Math.min(0.05, rawDt);
    const animDt = Math.min(0.4, rawDt);
    lastFrameTime = now;
    time += dt;

    updateCamera(dt);

    if (lightsPoints) lightsPoints.material.uniforms.uTime.value = time;
    if (treeSparkles) treeSparkles.material.uniforms.uTime.value = time;
    snowLayers.forEach((layer) => {
      layer.material.uniforms.uTime.value = time;
    });
    updateSnow(dt);

    if (starGroup) {
      starGroup.rotation.y = Math.sin(time * 0.28) * 0.18 + time * 0.08;
      starGroup.rotation.z = Math.sin(time * 0.4) * 0.035;
      if (starHalo) {
        const breathe = 0.72 + Math.sin(time * 1.5) * 0.07;
        starHalo.material.opacity = breathe;
        starHalo.scale.setScalar(3.7 + Math.sin(time * 1.2) * 0.12);
      }
      if (starPulse > 0) {
        starPulse = Math.max(0, starPulse - dt * 0.75);
        const s = 1 + starPulse * 0.24;
        starGroup.scale.setScalar(s);
        if (starHalo) starHalo.material.opacity = clamp(0.72 + starPulse * 0.6, 0, 1.4);
      } else {
        starGroup.scale.setScalar(1);
      }
      const sparks = starGroup.userData.sparks;
      if (sparks) sparks.rotation.z = time * 0.12;
      const flare = starGroup.userData.flare;
      if (flare) flare.material.rotation = 0.18 + Math.sin(time * 0.12) * 0.08;
    }

    if (starWishCooldown > 0) starWishCooldown -= dt;

    // frame pendulum motion
    frames.forEach((frame, i) => {
      const phase = frame.swing.userData.phase;
      frame.swing.rotation.z = Math.sin(time * 0.68 + phase) * 0.026;
      frame.swing.rotation.x = Math.cos(time * 0.52 + phase * 1.3) * 0.018;
      frame.charm.rotation.z = Math.sin(time * 1.1 + i) * 0.5;
      if (frame.halo.visible) {
        frame.halo.material.opacity = 0.56 + Math.sin(time * 2.1) * 0.15;
      }
    });

    if (artPlane) {
      artPlane.position.y = artPlane.userData.baseY + Math.sin(time * 0.72) * 0.018;
      const dust = artPlane.userData.dust;
      if (dust && dust.visible) {
        dust.position.y = Math.sin(time * 0.5) * 0.03;
        dust.rotation.y = Math.sin(time * 0.12) * 0.04;
      }
    }

    if (treePop > 0) {
      treePop = Math.max(0, treePop - dt * 2.6);
      const grow = 0.84 + (1 - 0.84) * (1 - treePop);
      treeGroup.scale.setScalar(grow);
    } else if (treeGroup && treeGroup.visible) {
      treeGroup.scale.setScalar(1);
    }

    updateGalleryAnimation(animDt);
    updateDuoMode(animDt);
    updateExplosion(animDt);
    updateGiftAnimations(animDt);
    updateFireworks(dt);
    renderer.render(scene, camera);
  }

  /* =======================================================================
     GO
     ======================================================================= */
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
