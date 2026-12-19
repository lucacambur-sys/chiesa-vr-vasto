// Cattura eventuali errori e li mostra a schermo (solo in caso di errore)
window.addEventListener('error', (event) => {
  let box = document.getElementById('errBox');
  if (!box) {
    box = document.createElement('div');
    box.id = 'errBox';
    box.style.cssText =
      'position:fixed;top:14px;right:14px;z-index:50;max-width:420px;' +
      'background:rgba(120,20,20,0.92);color:#fff;padding:12px 14px;' +
      'border-radius:8px;font-family:monospace;font-size:12px;line-height:1.4;';
    document.body.appendChild(box);
  }
  box.textContent = 'Errore JS: ' + event.message + ' (' + (event.filename || 'app.js') + ':' + event.lineno + ')';
});

// Rimuove/nasconde eventuali didascalie o info box in alto a sinistra
function removeTopLeftCaptions() {
  const candidates = document.querySelectorAll(
    'body > div, body > section, body > aside, body > header, .hud, .info, .caption, .overlay, .controls-info, #info, #hud, #caption, #didascalia'
  );
  candidates.forEach((el) => {
    if (el.id === 'errBox' || el.tagName === 'CANVAS') return;
    if (el.querySelector && el.querySelector('canvas')) return;
    if (el.querySelector && (el.querySelector('#btnVR') || el.querySelector('#btnWalk') || el.querySelector('#btnFestive'))) return;

    const rect = el.getBoundingClientRect ? el.getBoundingClientRect() : null;
    const style = window.getComputedStyle ? window.getComputedStyle(el) : null;
    const isTopLeft = rect && rect.left < window.innerWidth * 0.45 && rect.top < window.innerHeight * 0.45;
    const isFloating = style && (style.position === 'fixed' || style.position === 'absolute');

    if (isTopLeft || isFloating || el.textContent.trim().length > 0) {
      el.style.display = 'none';
      el.remove();
    }
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', removeTopLeftCaptions);
} else {
  removeTopLeftCaptions();
}
window.addEventListener('load', removeTopLeftCaptions);

// =========================================================================
// 1. SCENA, CAMERA E RENDERER WEBVR (ILLUMINAZIONE BILANCIATA E RACCOLTA)
// =========================================================================
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xb8aa94);
scene.fog = new THREE.FogExp2(0xb8aa94, 0.0085);

const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 220);
camera.position.set(0, 1.75, 14.5);

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);

const stereoEffect = typeof THREE.StereoEffect !== 'undefined'
  ? new THREE.StereoEffect(renderer)
  : null;
if (stereoEffect) stereoEffect.setSize(window.innerWidth, window.innerHeight);

let vrMode = false;

// Illuminazione calda naturale ma contenuta
scene.add(new THREE.HemisphereLight(0xe6d6bc, 0x4f3b2b, 0.56));

const keyLight = new THREE.DirectionalLight(0xffdfb0, 0.48);
keyLight.position.set(6, 16, 10);
keyLight.castShadow = true;
keyLight.shadow.mapSize.width = 1024;
keyLight.shadow.mapSize.height = 1024;
scene.add(keyLight);

const altarLight = new THREE.PointLight(0xffc670, 1.15, 24, 1.6);
altarLight.position.set(0, 6.2, -15.5);
scene.add(altarLight);

const cornerLight = new THREE.PointLight(0xffc978, 0.95, 20, 1.65);
cornerLight.position.set(8.2, 5.2, 10.5);
scene.add(cornerLight);

const naveLightA = new THREE.PointLight(0xffd296, 0.55, 22, 1.7);
naveLightA.position.set(0, 7.2, 6);
scene.add(naveLightA);

const naveLightB = new THREE.PointLight(0xffd296, 0.55, 22, 1.7);
naveLightB.position.set(0, 7.2, -5.5);
scene.add(naveLightB);

// =========================================================================
// 2. MATERIALI E TEXTURE PROCEDURALI A COLORI NATURALI
// =========================================================================
function makeStoneTexture(r, g, b, variation = 14, grid = false, repeatX = 4, repeatY = 4) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');

  ctx.fillStyle = `rgb(${r},${g},${b})`;
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 12000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const delta = (Math.random() - 0.5) * variation * 2;
    const cr = Math.max(0, Math.min(255, r + delta));
    const cg = Math.max(0, Math.min(255, g + delta * 0.92));
    const cb = Math.max(0, Math.min(255, b + delta * 0.82));
    ctx.fillStyle = `rgba(${cr},${cg},${cb},0.34)`;
    ctx.fillRect(x, y, 2, 2);
  }

  if (grid) {
    ctx.strokeStyle = 'rgba(76, 58, 42, 0.36)';
    ctx.lineWidth = 2;
    const step = 64;
    for (let p = 0; p <= 512; p += step) {
      ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, 512); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(512, p); ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  return tex;
}

function makeCofferColorTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#d4be98';
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = '#876742';
  ctx.lineWidth = 8;
  ctx.strokeRect(16, 16, 224, 224);

  ctx.fillStyle = '#bfa479';
  ctx.fillRect(42, 42, 172, 172);

  ctx.strokeStyle = '#a1762d';
  ctx.lineWidth = 5;
  ctx.strokeRect(58, 58, 140, 140);

  ctx.fillStyle = '#dbc6a2';
  ctx.beginPath();
  ctx.arc(128, 128, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  return tex;
}

function makeSacredPortraitTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 320;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#3b2820';
  ctx.fillRect(0, 0, 256, 320);

  ctx.strokeStyle = '#d4a64a';
  ctx.lineWidth = 8;
  ctx.strokeRect(12, 12, 232, 296);

  ctx.strokeStyle = '#e8c468';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(128, 95, 34, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#7a332d';
  ctx.beginPath();
  ctx.moveTo(76, 280);
  ctx.quadraticCurveTo(128, 125, 180, 280);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#d9b594';
  ctx.beginPath();
  ctx.arc(128, 102, 20, 0, Math.PI * 2);
  ctx.fill();

  return new THREE.CanvasTexture(c);
}

function makeCopeEmbroideryTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#6f2328';
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = '#d8ad48';
  ctx.lineWidth = 14;
  ctx.strokeRect(10, 10, 236, 236);

  ctx.strokeStyle = '#e8c76e';
  ctx.lineWidth = 3;
  for (let y = 44; y <= 212; y += 42) {
    for (let x = 44; x <= 212; x += 42) {
      ctx.beginPath();
      ctx.moveTo(x, y - 12);
      ctx.lineTo(x + 9, y);
      ctx.lineTo(x, y + 12);
      ctx.lineTo(x - 9, y);
      ctx.closePath();
      ctx.stroke();
    }
  }

  return new THREE.CanvasTexture(c);
}

function makeInriTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 96;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#e8e0cf';
  ctx.fillRect(0, 0, 256, 96);
  ctx.strokeStyle = '#b8892e';
  ctx.lineWidth = 8;
  ctx.strokeRect(6, 6, 244, 84);

  ctx.fillStyle = '#241d19';
  ctx.font = 'bold 48px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('INRI', 128, 51);

  return new THREE.CanvasTexture(c);
}

const matPlaster = new THREE.MeshStandardMaterial({
  map: makeStoneTexture(202, 185, 158, 11, false, 4, 3),
  roughness: 0.88,
  metalness: 0.02,
  side: THREE.DoubleSide
});

const matStone = new THREE.MeshStandardMaterial({
  map: makeStoneTexture(178, 159, 134, 13, false, 3, 3),
  roughness: 0.8,
  metalness: 0.04
});

const matRoof = new THREE.MeshStandardMaterial({
  map: makeStoneTexture(156, 136, 112, 12, false, 6, 12),
  roughness: 0.86,
  metalness: 0.03,
  side: THREE.DoubleSide
});

const matCoffer = new THREE.MeshStandardMaterial({
  map: makeCofferColorTexture(),
  roughness: 0.78,
  metalness: 0.06,
  side: THREE.DoubleSide
});

const matFloor = new THREE.MeshStandardMaterial({
  map: makeStoneTexture(166, 147, 122, 15, true, 8, 22),
  roughness: 0.76,
  metalness: 0.05
});

const matDarkMarble = new THREE.MeshStandardMaterial({
  map: makeStoneTexture(52, 47, 43, 10, false, 2, 2),
  roughness: 0.45,
  metalness: 0.14
});

const matLightMarble = new THREE.MeshStandardMaterial({
  color: 0xc9beac,
  roughness: 0.58,
  metalness: 0.06
});

const matGold = new THREE.MeshStandardMaterial({
  color: 0xb8892e,
  roughness: 0.38,
  metalness: 0.6
});

const matBronze = new THREE.MeshStandardMaterial({
  color: 0x3b3128,
  roughness: 0.52,
  metalness: 0.52
});

const matWood = new THREE.MeshStandardMaterial({
  color: 0x633e22,
  roughness: 0.76,
  metalness: 0.05
});

const matDoorWood = new THREE.MeshStandardMaterial({
  color: 0x452814,
  roughness: 0.7,
  metalness: 0.08
});

const matPewWood = new THREE.MeshStandardMaterial({
  color: 0x54331b,
  roughness: 0.7,
  metalness: 0.06
});

const matChairFabric = new THREE.MeshStandardMaterial({
  color: 0x572222,
  roughness: 0.88,
  metalness: 0.02
});

const matIron = new THREE.MeshStandardMaterial({
  color: 0x2c2e30,
  roughness: 0.5,
  metalness: 0.65
});

const matCarpet = new THREE.MeshStandardMaterial({
  color: 0x472121,
  roughness: 0.9,
  metalness: 0.02
});

const matBackdropDark = new THREE.MeshStandardMaterial({
  color: 0x382822,
  roughness: 0.88,
  metalness: 0.04,
  side: THREE.DoubleSide
});

const matPortrait = new THREE.MeshStandardMaterial({
  map: makeSacredPortraitTexture(),
  roughness: 0.62,
  metalness: 0.05
});

const matDrapery = new THREE.MeshStandardMaterial({
  color: 0x852525,
  roughness: 0.86,
  metalness: 0.02,
  side: THREE.DoubleSide
});

const matDraperyTrim = new THREE.MeshStandardMaterial({
  color: 0xc79f48,
  roughness: 0.46,
  metalness: 0.45,
  side: THREE.DoubleSide
});

const matGarlandLeaf = new THREE.MeshStandardMaterial({
  color: 0x35522e,
  roughness: 0.85,
  metalness: 0.02
});

const matGarlandFlower = new THREE.MeshStandardMaterial({
  color: 0xd9cebc,
  roughness: 0.75,
  metalness: 0.02
});

const matWindow = new THREE.MeshBasicMaterial({
  color: 0xebd6ab
});

const matSkin = new THREE.MeshStandardMaterial({
  color: 0xdab292,
  roughness: 0.72,
  metalness: 0.02
});

const matBeard = new THREE.MeshStandardMaterial({
  color: 0xc9c3ba,
  roughness: 0.88,
  metalness: 0.02
});

const matVestmentWhite = new THREE.MeshStandardMaterial({
  color: 0xe6dfd0,
  roughness: 0.82,
  metalness: 0.04
});

const matCopeBrooch = new THREE.MeshStandardMaterial({
  map: makeCopeEmbroideryTexture(),
  roughness: 0.62,
  metalness: 0.25,
  side: THREE.DoubleSide
});

const matMourningBlack = new THREE.MeshStandardMaterial({
  color: 0x1d1b1c,
  roughness: 0.88,
  metalness: 0.04,
  side: THREE.DoubleSide
});

const matInriSign = new THREE.MeshStandardMaterial({
  map: makeInriTexture(),
  roughness: 0.65,
  metalness: 0.1
});

// =========================================================================
// 3. ELEMENTI RIUTILIZZABILI COSTRUITI PEZZO PER PEZZO
// =========================================================================
function createTurnedBaluster(height = 0.52) {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, height * 0.18, 12), matLightMarble);
  base.position.y = height * 0.09;
  g.add(base);

  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.095, 12, 10), matLightMarble);
  belly.scale.set(1, 1.35, 1);
  belly.position.y = height * 0.45;
  g.add(belly);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, height * 0.25, 12), matLightMarble);
  neck.position.y = height * 0.82;
  g.add(neck);

  return g;
}

function createBalusterRow(length, height = 0.74) {
  const row = new THREE.Group();

  const plinth = new THREE.Mesh(new THREE.BoxGeometry(length, 0.16, 0.28), matDarkMarble);
  plinth.position.y = 0.08;
  row.add(plinth);

  const capRail = new THREE.Mesh(new THREE.BoxGeometry(length, 0.12, 0.26), matLightMarble);
  capRail.position.y = height;
  row.add(capRail);

  const count = Math.max(2, Math.floor(length / 0.46));
  for (let i = 0; i <= count; i++) {
    const x = -length / 2 + (i / count) * length;
    const bal = createTurnedBaluster(height - 0.22);
    bal.position.set(x, 0.16, 0);
    row.add(bal);
  }

  [-1, 1].forEach((endSide) => {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(0.28, height + 0.12, 0.34), matLightMarble);
    pier.position.set(endSide * (length / 2 + 0.12), (height + 0.12) / 2, 0);
    row.add(pier);

    const pierCap = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.08, 0.4), matDarkMarble);
    pierCap.position.set(endSide * (length / 2 + 0.12), height + 0.1, 0);
    row.add(pierCap);
  });

  return row;
}

function createIronGrille(width, height = 0.64) {
  const grille = new THREE.Group();
  const top = new THREE.Mesh(new THREE.BoxGeometry(width, 0.045, 0.045), matIron);
  top.position.y = height;
  grille.add(top);

  const bot = new THREE.Mesh(new THREE.BoxGeometry(width, 0.045, 0.045), matIron);
  bot.position.y = 0.06;
  grille.add(bot);

  const bars = 5;
  for (let i = 0; i <= bars; i++) {
    const x = -width / 2 + (i / bars) * width;
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, height - 0.06, 8), matIron);
    bar.position.set(x, height / 2 + 0.02, 0);
    grille.add(bar);
  }
  return grille;
}

function createCandelabrum(arms = 3, scale = 1.0) {
  const cand = new THREE.Group();
  cand.scale.setScalar(scale);

  const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 0.12, 12), matGold);
  foot.position.y = 0.06;
  cand.add(foot);

  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.055, 0.42, 10), matGold);
  stem.position.y = 0.32;
  cand.add(stem);

  for (let a = 0; a < arms; a++) {
    const angle = (a / arms) * Math.PI * 2;
    const r = arms === 1 ? 0 : 0.14;
    const cx = Math.cos(angle) * r;
    const cz = Math.sin(angle) * r;

    const bobeche = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.03, 0.04, 10), matGold);
    bobeche.position.set(cx, 0.54, cz);
    cand.add(bobeche);

    const wax = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.24, 8), matWindow);
    wax.position.set(cx, 0.67, cz);
    cand.add(wax);

    const flame = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 8), matGold);
    flame.position.set(cx, 0.81, cz);
    cand.add(flame);
  }

  return cand;
}

function createFestoon(width, sag = 0.35, dense = 14) {
  const fest = new THREE.Group();
  for (let i = 0; i <= dense; i++) {
    const t = i / dense;
    const x = (t - 0.5) * width;
    const arch = Math.sin(t * Math.PI) * sag;
    const y = -arch;

    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), matGarlandLeaf);
    leaf.scale.set(1.4, 0.75, 0.85);
    leaf.position.set(x, y, 0);
    leaf.rotation.z = (0.5 - t) * 0.7;
    fest.add(leaf);

    if (i % 2 === 0) {
      const flower = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), matGarlandFlower);
      flower.position.set(x, y + 0.02, 0.05);
      fest.add(flower);
    }
  }
  return fest;
}

function createFloorBronzeCandelabrum(scale = 1.0) {
  const g = new THREE.Group();
  g.scale.setScalar(scale);

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 0.22, 6), matDarkMarble);
  base.position.y = 0.11;
  base.castShadow = true;
  g.add(base);

  const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.16, 12), matBronze);
  foot.position.y = 0.3;
  g.add(foot);

  const stemHeights = [
    { y: 0.56, rTop: 0.15, rBot: 0.19, h: 0.36 },
    { y: 0.96, rTop: 0.09, rBot: 0.13, h: 0.48 },
    { y: 1.38, rTop: 0.17, rBot: 0.11, h: 0.38 },
    { y: 1.72, rTop: 0.08, rBot: 0.12, h: 0.34 }
  ];
  stemHeights.forEach((s) => {
    const part = new THREE.Mesh(new THREE.CylinderGeometry(s.rTop, s.rBot, s.h, 14), matBronze);
    part.position.y = s.y;
    part.castShadow = true;
    g.add(part);
  });

  const pan = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.18, 0.14, 16), matBronze);
  pan.position.y = 1.94;
  g.add(pan);

  const candleSpecs = [
    { x: -0.22, z: 0.08, h: 0.68 },
    { x: 0.0, z: -0.1, h: 0.88 },
    { x: 0.22, z: 0.08, h: 0.72 }
  ];
  candleSpecs.forEach((c) => {
    const holder = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.04, 0.06, 10), matGold);
    holder.position.set(c.x, 2.02, c.z);
    g.add(holder);

    const wax = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.035, c.h, 10), matVestmentWhite);
    wax.position.set(c.x, 2.05 + c.h / 2, c.z);
    g.add(wax);

    const flame = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), matGold);
    flame.position.set(c.x, 2.09 + c.h, c.z);
    g.add(flame);
  });

  return g;
}

function createPapalStatueColumnMonument() {
  const mon = new THREE.Group();

  const plinthBase = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.22, 1.38), matLightMarble);
  plinthBase.position.set(0, 0.11, 0.15);
  plinthBase.castShadow = true;
  plinthBase.receiveShadow = true;
  mon.add(plinthBase);

  const plinthBody = new THREE.Mesh(new THREE.BoxGeometry(1.68, 1.06, 1.18), matLightMarble);
  plinthBody.position.set(0, 0.75, 0.15);
  plinthBody.castShadow = true;
  mon.add(plinthBody);

  const plinthPanel = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.82, 0.08), matDarkMarble);
  plinthPanel.position.set(0, 0.75, 0.73);
  mon.add(plinthPanel);

  const crestShield = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.18, 0.09, 8), matLightMarble);
  crestShield.rotation.x = Math.PI / 2;
  crestShield.scale.set(1, 1, 1.15);
  crestShield.position.set(0, 0.76, 0.79);
  mon.add(crestShield);

  const crestCrown = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.1, 0.09), matGold);
  crestCrown.position.set(0, 1.01, 0.79);
  mon.add(crestCrown);

  [-0.08, 0.08].forEach((kx) => {
    const keyShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.46, 8), matGold);
    keyShaft.position.set(0, 0.74, 0.81);
    keyShaft.rotation.z = kx < 0 ? 0.65 : -0.65;
    mon.add(keyShaft);
  });

  const plinthCap = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.16, 1.44), matLightMarble);
  plinthCap.position.set(0, 1.35, 0.15);
  plinthCap.castShadow = true;
  mon.add(plinthCap);

  const backSlab = new THREE.Mesh(new THREE.BoxGeometry(2.38, 4.55, 0.14), matLightMarble);
  backSlab.position.set(0, 3.65, -0.36);
  mon.add(backSlab);

  const innerMarble = new THREE.Mesh(new THREE.BoxGeometry(1.92, 4.02, 0.06), matStone);
  innerMarble.position.set(0, 3.65, -0.28);
  mon.add(innerMarble);

  const canopyBeam = new THREE.Mesh(new THREE.BoxGeometry(2.68, 0.34, 1.42), matLightMarble);
  canopyBeam.position.set(0, 5.95, 0.18);
  canopyBeam.castShadow = true;
  mon.add(canopyBeam);

  const dentilCount = 17;
  for (let i = 0; i < dentilCount; i++) {
    const dx = -1.24 + (i / (dentilCount - 1)) * 2.48;
    const dentFront = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.24, 4), matStone);
    dentFront.rotation.x = Math.PI;
    dentFront.position.set(dx, 5.66, 0.82);
    mon.add(dentFront);
  }
  for (let j = 0; j < 8; j++) {
    const dz = -0.32 + (j / 7) * 1.05;
    [-1, 1].forEach((s) => {
      const dentSide = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.22, 4), matStone);
      dentSide.rotation.x = Math.PI;
      dentSide.position.set(s * 1.26, 5.68, dz);
      mon.add(dentSide);
    });
  }

  const throneSeat = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.14, 0.88), matWood);
  throneSeat.position.set(0, 1.98, 0.08);
  mon.add(throneSeat);

  const throneBack = new THREE.Mesh(new THREE.BoxGeometry(1.02, 1.95, 0.14), matWood);
  throneBack.position.set(0, 2.95, -0.22);
  mon.add(throneBack);

  [-0.48, 0.48].forEach((tx) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.15, 10), matWood);
    post.position.set(tx, 3.05, -0.18);
    mon.add(post);

    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 10), matGold);
    finial.position.set(tx, 4.16, -0.18);
    mon.add(finial);
  });

  const statue = new THREE.Group();
  statue.position.set(0, 1.43, 0.12);

  const alb = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.56, 1.22, 18), matVestmentWhite);
  alb.position.set(0, 0.61, 0);
  alb.castShadow = true;
  statue.add(alb);

  const hemGold = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.055, 8, 24), matGold);
  hemGold.rotation.x = Math.PI / 2;
  hemGold.position.set(0, 0.08, 0);
  statue.add(hemGold);

  const cope = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.68, 1.18, 20, 1, true, Math.PI * 0.18, Math.PI * 1.64), matCopeBrooch);
  cope.position.set(0, 0.72, 0.02);
  cope.castShadow = true;
  statue.add(cope);

  [-1, 1].forEach((side) => {
    const border = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.18, 0.09), matGold);
    border.position.set(side * 0.42, 0.72, 0.46);
    border.rotation.y = side * -0.45;
    statue.add(border);
  });

  const stole = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.92, 0.12), matDarkMarble);
  stole.position.set(0, 0.84, 0.34);
  statue.add(stole);

  const rightArm = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.1, 0.56, 10), matCopeBrooch);
  rightArm.position.set(0.42, 1.02, 0.26);
  rightArm.rotation.z = -0.35;
  rightArm.rotation.x = 0.42;
  statue.add(rightArm);

  const rightHand = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 10), matSkin);
  rightHand.position.set(0.54, 1.28, 0.42);
  statue.add(rightHand);

  const leftHand = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 10), matSkin);
  leftHand.position.set(-0.18, 1.04, 0.44);
  statue.add(leftHand);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 14, 14), matSkin);
  head.position.set(0, 1.54, 0.1);
  head.castShadow = true;
  statue.add(head);

  const beard = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.22, 10), matBeard);
  beard.rotation.x = Math.PI;
  beard.position.set(0, 1.41, 0.2);
  statue.add(beard);

  [-1, 1].forEach((s) => {
    const infula = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.46, 0.03), matVestmentWhite);
    infula.position.set(s * 0.24, 1.38, -0.04);
    infula.rotation.z = s * 0.12;
    statue.add(infula);
  });

  const tiara = new THREE.Group();
  tiara.position.set(0, 1.66, 0.1);

  const tiaraCore = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.21, 0.56, 16), matVestmentWhite);
  tiaraCore.position.y = 0.28;
  tiara.add(tiaraCore);

  [0.12, 0.28, 0.44].forEach((ry, idx) => {
    const crown = new THREE.Mesh(new THREE.TorusGeometry(0.2 - idx * 0.024, 0.026, 8, 20), matGold);
    crown.rotation.x = Math.PI / 2;
    crown.position.y = ry;
    tiara.add(crown);
  });

  const orb = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 10), matGold);
  orb.position.y = 0.61;
  tiara.add(orb);

  const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.18, 0.028), matGold);
  crossV.position.y = 0.72;
  tiara.add(crossV);

  const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.028, 0.028), matGold);
  crossH.position.y = 0.75;
  tiara.add(crossH);

  statue.add(tiara);
  mon.add(statue);

  [-1, 1].forEach((side) => {
    const cand = createFloorBronzeCandelabrum(1.02);
    cand.position.set(side * 1.52, 0, 0.55);
    mon.add(cand);
  });

  const statueLight = new THREE.PointLight(0xffd28a, 0.85, 10, 1.7);
  statueLight.position.set(0, 3.6, 1.45);
  mon.add(statueLight);

  return mon;
}

function createProcessionalLantern(scale = 1.0) {
  const g = new THREE.Group();
  g.scale.setScalar(scale);

  const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 0.14, 10), matBronze);
  foot.position.y = 0.07;
  g.add(foot);

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.045, 2.38, 10), matBronze);
  pole.position.y = 1.24;
  pole.castShadow = true;
  g.add(pole);

  const cage = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.2, 0.52, 6, 1, true), matGold);
  cage.position.y = 2.66;
  g.add(cage);

  const core = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.14, 0.42, 8), matWindow);
  core.position.y = 2.66;
  g.add(core);

  const roof = new THREE.Mesh(new THREE.ConeGeometry(0.35, 0.26, 6), matBronze);
  roof.position.y = 3.04;
  g.add(roof);

  const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.28, 0.035), matGold);
  crossV.position.y = 3.28;
  g.add(crossV);

  const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.035, 0.035), matGold);
  crossH.position.y = 3.31;
  g.add(crossH);

  return g;
}

function createHolySepulchreMonument() {
  const mon = new THREE.Group();

  const backWall = new THREE.Mesh(new THREE.BoxGeometry(5.2, 4.9, 0.22), matBackdropDark);
  backWall.position.set(0, 2.45, -1.25);
  mon.add(backWall);

  [-1.78, 1.78].forEach((cx) => {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.21, 4.4, 14), matDarkMarble);
    col.position.set(cx, 2.25, -0.98);
    mon.add(col);

    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.28, 0.52), matGold);
    cap.position.set(cx, 4.45, -0.98);
    mon.add(cap);
  });

  const altarMens = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.02, 0.96), matDarkMarble);
  altarMens.position.set(0, 0.51, -0.65);
  mon.add(altarMens);

  const altarFest = createFestoon(2.9, 0.22, 12);
  altarFest.position.set(0, 0.85, -0.14);
  mon.add(altarFest);

  const crossGroup = new THREE.Group();
  crossGroup.position.set(0, 1.02, -0.52);

  const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.35, 0.14), matWood);
  crossV.position.y = 1.18;
  crossGroup.add(crossV);

  const crossH = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.16, 0.14), matWood);
  crossH.position.y = 1.88;
  crossGroup.add(crossH);

  const inri = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.22, 0.18), matInriSign);
  inri.position.set(0, 2.18, 0.02);
  crossGroup.add(inri);

  [-1, 1].forEach((s) => {
    const shroudDrop = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.92, 0.06), matVestmentWhite);
    shroudDrop.position.set(s * 0.44, 1.38, 0.08);
    shroudDrop.rotation.z = s * 0.08;
    crossGroup.add(shroudDrop);
  });

  const shroudCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.44, 1.38, 0.12),
    new THREE.Vector3(0, 0.96, 0.16),
    new THREE.Vector3(0.44, 1.38, 0.12)
  ]);
  const shroudArc = new THREE.Mesh(new THREE.TubeGeometry(shroudCurve, 16, 0.085, 8, false), matVestmentWhite);
  crossGroup.add(shroudArc);

  [-1.12, -0.62, 0.62, 1.12].forEach((cx) => {
    const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.07, 0.28, 10), matGold);
    stand.position.set(cx, 0.14, 0.24);
    crossGroup.add(stand);

    const candle = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 1.48, 8), matVestmentWhite);
    candle.position.set(cx, 1.0, 0.24);
    crossGroup.add(candle);

    const flame = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), matGold);
    flame.position.set(cx, 1.78, 0.24);
    crossGroup.add(flame);
  });

  mon.add(crossGroup);

  const catafalque = new THREE.Group();
  catafalque.position.set(0, 0, 0.72);

  const cataBase = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.88, 2.18), matMourningBlack);
  cataBase.position.y = 0.44;
  cataBase.castShadow = true;
  catafalque.add(cataBase);

  const goldTrim = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.08, 2.24), matGold);
  goldTrim.position.y = 0.82;
  catafalque.add(goldTrim);

  const laceCloth = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.14, 2.08), matVestmentWhite);
  laceCloth.position.y = 0.94;
  catafalque.add(laceCloth);

  const canopyRoof = new THREE.Mesh(new THREE.ConeGeometry(1.18, 0.62, 4), matVestmentWhite);
  canopyRoof.rotation.y = Math.PI / 4;
  canopyRoof.scale.set(0.88, 1, 1.48);
  canopyRoof.position.y = 1.28;
  catafalque.add(canopyRoof);

  const bodyVelato = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 1.48, 14), matVestmentWhite);

  bodyVelato.rotation.x = Math.PI / 2;
  bodyVelato.position.y = 1.12;
  catafalque.add(bodyVelato);

  mon.add(catafalque);

  const dolorosaGroup = new THREE.Group();
  dolorosaGroup.position.set(-2.05, 0, -0.15);

  const pedDraped = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.88, 1.12, 16), matDrapery);
  pedDraped.position.y = 0.56;
  dolorosaGroup.add(pedDraped);

  const gown = new THREE.Mesh(new THREE.ConeGeometry(0.58, 1.62, 16), matCopeBrooch);
  gown.position.y = 1.93;
  gown.castShadow = true;
  dolorosaGroup.add(gown);

  const mantle = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.54, 1.32, 14, 1, true), matMourningBlack);
  mantle.position.y = 2.05;
  dolorosaGroup.add(mantle);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 12), matSkin);
  head.position.y = 2.86;
  dolorosaGroup.add(head);

  const veil = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 12, 0, Math.PI * 2, 0, Math.PI * 0.72), matMourningBlack);
  veil.position.set(0, 2.88, -0.04);
  dolorosaGroup.add(veil);

  const hanky = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.04), matVestmentWhite);
  hanky.position.set(0.12, 2.32, 0.34);
  dolorosaGroup.add(hanky);

  mon.add(dolorosaGroup);

  const lanternCoords = [
    [-1.12, 0.18],
    [1.12, 0.18],
    [-1.25, 1.55],
    [1.25, 1.55]
  ];
  lanternCoords.forEach(([lx, lz]) => {
    const lantern = createProcessionalLantern(0.95);
    lantern.position.set(lx, 0, lz);
    mon.add(lantern);
  });

  const frontBal = createBalusterRow(4.2, 0.76);
  frontBal.position.set(0, 0, 2.48);
  mon.add(frontBal);

  const sepLight = new THREE.PointLight(0xffcf87, 1.05, 12, 1.65);
  sepLight.position.set(0, 3.2, 1.55);
  mon.add(sepLight);

  return mon;
}

function createStatue(height = 1.65) {
  const st = new THREE.Group();
  const ped = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.45, 0.68), matDarkMarble);
  ped.position.y = 0.225;
  st.add(ped);

  const robe = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.34, height * 0.72, 14), matLightMarble);
  robe.position.y = 0.45 + (height * 0.72) / 2;
  st.add(robe);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 14), matLightMarble);
  head.position.y = 0.45 + height * 0.72 + 0.14;
  st.add(head);

  return st;
}

function createChandelier() {
  const ch = new THREE.Group();
  const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 2.2, 8), matGold);
  chain.position.y = 1.1;
  ch.add(chain);

  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.04, 10, 24), matGold);
  ring.rotation.x = Math.PI / 2;
  ch.add(ring);

  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2;
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 10), matWindow);
    bulb.position.set(Math.cos(ang) * 0.55, 0.08, Math.sin(ang) * 0.55);
    ch.add(bulb);
  }
  return ch;
}

function createWallEmbroidery(width = 2.6, height = 4.2) {
  const g = new THREE.Group();

  const outerFrame = new THREE.Mesh(new THREE.BoxGeometry(0.08, height, width), matStone);
  g.add(outerFrame);

  const innerGoldTop = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.07, width - 0.35), matGold);
  innerGoldTop.position.set(0, height / 2 - 0.25, 0);
  g.add(innerGoldTop);

  const innerGoldBot = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.07, width - 0.35), matGold);
  innerGoldBot.position.set(0, -height / 2 + 0.25, 0);
  g.add(innerGoldBot);

  [-1, 1].forEach((s) => {
    const sideBar = new THREE.Mesh(new THREE.BoxGeometry(0.1, height - 0.5, 0.07), matGold);
    sideBar.position.set(0, 0, s * (width / 2 - 0.2));
    g.add(sideBar);
  });

  const medallion = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.035, 8, 24), matGold);
  medallion.rotation.y = Math.PI / 2;
  medallion.position.set(0.055, 0.4, 0);
  g.add(medallion);

  const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.56, 0.06), matGold);
  crossV.position.set(0.055, 0.4, 0);
  g.add(crossV);

  const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.36), matGold);
  crossH.position.set(0.055, 0.48, 0);
  g.add(crossH);

  return g;
}

function createEntranceDoor() {
  const door = new THREE.Group();

  const surround = new THREE.Mesh(new THREE.BoxGeometry(4.2, 5.2, 0.4), matStone);
  surround.position.set(0, 2.6, 0);
  door.add(surround);

  const lintel = new THREE.Mesh(new THREE.BoxGeometry(4.7, 0.36, 0.58), matLightMarble);
  lintel.position.set(0, 5.25, -0.05);
  door.add(lintel);

  const pediment = new THREE.Mesh(new THREE.ConeGeometry(2.55, 1.05, 4), matStone);
  pediment.rotation.y = Math.PI / 4;
  pediment.scale.set(1, 1, 0.22);
  pediment.position.set(0, 5.9, -0.05);
  door.add(pediment);

  [-1, 1].forEach((side) => {
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(1.56, 4.6, 0.14), matDoorWood);
    leaf.position.set(side * 0.8, 2.3, -0.18);
    door.add(leaf);

    [1.2, 2.6, 3.8].forEach((py) => {
      const panel = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.85, 0.05), matWood);
      panel.position.set(side * 0.8, py, -0.26);
      door.add(panel);
    });

    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.42, 10), matGold);
    handle.position.set(side * 0.18, 1.35, -0.31);
    door.add(handle);
  });

  const roseFrame = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.16, 12, 32), matStone);
  roseFrame.position.set(0, 8.8, -0.22);
  door.add(roseFrame);

  const roseGlass = new THREE.Mesh(new THREE.CircleGeometry(1.36, 32), matWindow);
  roseGlass.rotation.y = Math.PI;
  roseGlass.position.set(0, 8.8, -0.22);
  door.add(roseGlass);

  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2;
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.7, 0.06), matStone);
    spoke.position.set(0, 8.8, -0.24);
    spoke.rotation.z = ang;
    door.add(spoke);
  }

  return door;
}

function createSeatedPerson(coatHex = 0x364459, hairHex = 0x2b1d14) {
  const person = new THREE.Group();

  const matCoat = new THREE.MeshStandardMaterial({ color: coatHex, roughness: 0.82, metalness: 0.04 });
  const matHair = new THREE.MeshStandardMaterial({ color: hairHex, roughness: 0.9, metalness: 0.02 });
  const matPants = new THREE.MeshStandardMaterial({ color: 0x262930, roughness: 0.85, metalness: 0.03 });

  [-0.09, 0.09].forEach((lx) => {
    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.13, 0.38), matPants);
    thigh.position.set(lx, 0.52, -0.02);
    person.add(thigh);

    const shin = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.42, 0.12), matPants);
    shin.position.set(lx, 0.25, -0.18);
    person.add(shin);
  });

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.58, 12), matCoat);
  torso.position.set(0, 0.84, 0.07);
  torso.rotation.x = -0.06;
  torso.castShadow = true;
  person.add(torso);

  [-0.2, 0.2].forEach((ax) => {
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.044, 0.42, 8), matCoat);
    arm.position.set(ax, 0.78, -0.04);
    arm.rotation.x = 0.62;
    arm.rotation.z = ax < 0 ? 0.18 : -0.18;
    person.add(arm);
  });

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.125, 12, 12), matSkin);
  head.position.set(0, 1.24, 0.06);
  head.castShadow = true;
  person.add(head);

  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.132, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.58), matHair);
  hair.position.set(0, 1.255, 0.07);
  hair.rotation.x = -0.25;
  person.add(hair);

  return person;
}

function createPriest() {
  const priest = new THREE.Group();

  const robe = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.36, 1.38, 16), matVestmentWhite);
  robe.position.set(0, 0.69, 0);
  robe.castShadow = true;
  priest.add(robe);

  const stole = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.08, 0.42), matGold);
  stole.position.set(0, 0.8, 0.05);
  priest.add(stole);

  [-1, 1].forEach((side) => {
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.085, 0.48, 10), matVestmentWhite);
    sleeve.position.set(side * 0.32, 1.12, 0.18);
    sleeve.rotation.z = side * 0.52;
    sleeve.rotation.x = 0.72;
    priest.add(sleeve);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 10), matSkin);
    hand.position.set(side * 0.46, 1.18, 0.34);
    priest.add(hand);
  });

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.135, 14, 14), matSkin);
  head.position.set(0, 1.52, 0);
  head.castShadow = true;
  priest.add(head);

  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.52), matDarkMarble);
  hair.position.set(0, 1.54, -0.02);
  priest.add(hair);

  return priest;
}

function createChurchPew(width = 2.65) {
  const pew = new THREE.Group();

  const seat = new THREE.Mesh(new THREE.BoxGeometry(width, 0.06, 0.38), matPewWood);
  seat.position.set(0, 0.46, 0.06);
  seat.castShadow = true;
  seat.receiveShadow = true;
  pew.add(seat);

  const backrest = new THREE.Mesh(new THREE.BoxGeometry(width, 0.44, 0.06), matPewWood);
  backrest.position.set(0, 0.72, -0.11);
  backrest.rotation.x = -0.08;
  backrest.castShadow = true;
  pew.add(backrest);

  const backTopRail = new THREE.Mesh(new THREE.BoxGeometry(width + 0.04, 0.045, 0.08), matGold);
  backTopRail.position.set(0, 0.95, -0.13);
  pew.add(backTopRail);

  const kneeler = new THREE.Mesh(new THREE.BoxGeometry(width - 0.12, 0.045, 0.16), matPewWood);
  kneeler.position.set(0, 0.14, 0.34);
  pew.add(kneeler);

  const kneelerPad = new THREE.Mesh(new THREE.BoxGeometry(width - 0.18, 0.025, 0.12), matChairFabric);
  kneelerPad.position.set(0, 0.17, 0.34);
  pew.add(kneelerPad);

  [-1, 1].forEach((side) => {
    const sidePanel = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.94, 0.62), matPewWood);
    sidePanel.position.set(side * (width / 2 - 0.03), 0.47, 0.12);
    sidePanel.castShadow = true;
    pew.add(sidePanel);

    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 10), matGold);
    knob.position.set(side * (width / 2 - 0.03), 0.96, 0.38);
    pew.add(knob);
  });

  return pew;
}

function createChurchChair() {
  const chair = new THREE.Group();

  const seatFrame = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.045, 0.48), matPewWood);
  seatFrame.position.set(0, 0.45, 0);
  seatFrame.castShadow = true;
  chair.add(seatFrame);

  const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.04, 0.43), matChairFabric);
  cushion.position.set(0, 0.485, 0.01);
  chair.add(cushion);

  const backPostLeft = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.52, 8), matPewWood);
  backPostLeft.position.set(-0.21, 0.72, -0.21);
  chair.add(backPostLeft);

  const backPostRight = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.52, 8), matPewWood);
  backPostRight.position.set(0.21, 0.72, -0.21);
  chair.add(backPostRight);

  const backRail = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.16, 0.035), matPewWood);
  backRail.position.set(0, 0.86, -0.21);
  chair.add(backRail);

  const legOffsets = [
    [-0.21, -0.2],
    [0.21, -0.2],
    [-0.21, 0.2],
    [0.21, 0.2]
  ];
  legOffsets.forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.016, 0.45, 8), matPewWood);
    leg.position.set(lx, 0.225, lz);
    leg.castShadow = true;
    chair.add(leg);
  });

  return chair;
}

// =========================================================================
// MONUMENTO CON LA SCHIENA APPICCICATA AL MURO DESTRO
// =========================================================================
function createCornerAltarMonument() {
  const mon = new THREE.Group();

  for (let s = 0; s < 3; s++) {
    const radiusX = 3.25 - s * 0.22;
    const radiusZ = 1.25 - s * 0.16;
    const stepGeo = new THREE.CylinderGeometry(radiusX, radiusX + 0.04, 0.18, 28, 1, false, 0, Math.PI);
    stepGeo.scale(1, 1, radiusZ / radiusX);
    const stepMesh = new THREE.Mesh(stepGeo, matLightMarble);
    stepMesh.position.set(0, 0.09 + s * 0.18, 1.85 - s * 0.2);
    stepMesh.castShadow = true;
    stepMesh.receiveShadow = true;
    mon.add(stepMesh);

    const carpetGeo = new THREE.CylinderGeometry(1.05 - s * 0.08, 1.08 - s * 0.08, 0.02, 20, 1, false, 0, Math.PI);
    carpetGeo.scale(1, 1, (0.95 - s * 0.1) / (1.05 - s * 0.08));
    const carpetStep = new THREE.Mesh(carpetGeo, matCarpet);
    carpetStep.position.set(0, 0.185 + s * 0.18, 1.85 - s * 0.2);
    mon.add(carpetStep);
  }

  const platform = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.54, 3.6), matLightMarble);
  platform.position.set(0, 0.27, 0.15);
  platform.receiveShadow = true;
  mon.add(platform);

  const runner = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 3.1), matCarpet);
  runner.rotation.x = -Math.PI / 2;
  runner.position.set(0, 0.548, 0.25);
  mon.add(runner);

  [-1, 1].forEach((side) => {
    const bal = createBalusterRow(1.95, 0.72);
    bal.position.set(side * 1.95, 0.54, 1.65);
    mon.add(bal);

    const darkPanel = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.42, 0.22), matDarkMarble);
    darkPanel.position.set(side * 1.95, 0.9, 1.65);
    mon.add(darkPanel);

    const grille = createIronGrille(0.68, 0.62);
    grille.position.set(side * 1.02, 0.54, 1.65);
    mon.add(grille);
  });

  const altarBaseY = 0.54;
  const altarTable = new THREE.Mesh(new THREE.BoxGeometry(2.9, 1.0, 1.15), matLightMarble);
  altarTable.position.set(0, altarBaseY + 0.5, -0.55);
  altarTable.castShadow = true;
  mon.add(altarTable);

  const altarCloth = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.2, 1.24), matLightMarble);
  altarCloth.position.set(0, altarBaseY + 0.9, -0.55);
  mon.add(altarCloth);

  const paliottoScuro = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.62, 1.18), matDarkMarble);
  paliottoScuro.position.set(0, altarBaseY + 0.5, -0.55);
  mon.add(paliottoScuro);

  const scrollRing = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.06, 10, 24), matLightMarble);
  scrollRing.scale.set(1.45, 0.75, 0.7);
  scrollRing.position.set(0, altarBaseY + 0.5, 0.06);
  mon.add(scrollRing);

  const darkBack = new THREE.Mesh(new THREE.BoxGeometry(4.3, 5.4, 0.2), matBackdropDark);
  darkBack.position.set(0, altarBaseY + 2.7, -1.25);
  mon.add(darkBack);

  const candleLevels = [
    { x: 0.38, h: 1.35 },
    { x: 0.64, h: 1.7 },
    { x: 0.9, h: 2.05 },
    { x: 1.16, h: 2.4 },
    { x: 1.42, h: 2.75 }
  ];

  [-1, 1].forEach((side) => {
    candleLevels.forEach((lvl) => {
      const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.072, 0.4, 10), matGold);
      stand.position.set(side * lvl.x, altarBaseY + 1.2, -0.92);
      mon.add(stand);

      const taper = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.024, lvl.h, 8), matWindow);
      taper.position.set(side * lvl.x, altarBaseY + 1.4 + lvl.h / 2, -0.92);
      mon.add(taper);

      const flame = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), matGold);
      flame.position.set(side * lvl.x, altarBaseY + 1.43 + lvl.h, -0.92);
      mon.add(flame);
    });

    const sideFest = createFestoon(1.4, 0.3, 12);
    sideFest.rotation.z = side > 0 ? Math.PI / 2.6 : -Math.PI / 2.6;
    sideFest.position.set(side * 1.28, altarBaseY + 3.0, -0.82);
    mon.add(sideFest);
  });

  const lowerFest = createFestoon(3.0, 0.25, 16);
  lowerFest.position.set(0, altarBaseY + 1.95, -0.78);
  mon.add(lowerFest);

  const frameOuter = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.65, 0.14), matLightMarble);
  frameOuter.position.set(0, altarBaseY + 3.85, -0.98);
  mon.add(frameOuter);

  const portraitMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.04, 1.38), matPortrait);
  portraitMesh.position.set(0, altarBaseY + 3.85, -0.9);
  mon.add(portraitMesh);

  const canopyArch = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 0.85, 0.32, 20, 1, false, 0, Math.PI), matLightMarble);
  canopyArch.rotation.y = Math.PI / 2;
  canopyArch.position.set(0, altarBaseY + 4.82, -0.9);
  mon.add(canopyArch);

  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.2, 0.24, 14), matGold);
  crown.position.set(0, altarBaseY + 5.15, -0.9);
  mon.add(crown);

  for (let b = -5; b <= 5; b++) {
    const bx = b * 0.2;
    const by = altarBaseY + 4.65 - Math.abs(b) * 0.035;
    const starLight = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), matWindow);
    starLight.position.set(bx, by, -0.82);
    mon.add(starLight);
  }

  const bannerGroup = new THREE.Group();
  bannerGroup.position.set(2.95, 0.54, 0.75);

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 2.8, 10), matWood);
  pole.position.y = 1.4;
  bannerGroup.add(pole);

  const crossBar = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.04, 0.04), matGold);
  crossBar.position.y = 2.4;
  bannerGroup.add(crossBar);

  const clothBanner = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 1.02), matBackdropDark);
  clothBanner.position.set(0, 1.82, 0.02);
  bannerGroup.add(clothBanner);

  const bannerBorder = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.06, 0.02), matGold);
  bannerBorder.position.set(0, 1.82, 0.0);
  bannerGroup.add(bannerBorder);

  mon.add(bannerGroup);

  return mon;
}

// =========================================================================
// CAPPELLA STORICA RICOSTRUITA A COLORI (NAVATA SINISTRA)
// =========================================================================
function createLeftChapelMonument() {
  const chapel = new THREE.Group();

  const stepFront = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.24, 1.35), matLightMarble);
  stepFront.position.set(0, 0.12, 2.35);
  stepFront.receiveShadow = true;
  chapel.add(stepFront);

  const platform = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.34, 3.8), matStone);
  platform.position.set(0, 0.17, 0.25);
  platform.receiveShadow = true;
  chapel.add(platform);

  const runner = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 4.4), matCarpet);
  runner.rotation.x = -Math.PI / 2;
  runner.position.set(0, 0.348, 0.55);
  chapel.add(runner);

  [-1, 1].forEach((side) => {
    const railGroup = new THREE.Group();
    railGroup.position.set(side * 1.68, 0.24, 2.35);

    const topBar = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.06, 0.08), matIron);
    topBar.position.y = 0.86;
    railGroup.add(topBar);

    const botBar = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.06, 0.08), matIron);
    botBar.position.y = 0.12;
    railGroup.add(botBar);

    const ovals = 5;
    for (let i = 0; i < ovals; i++) {
      const ox = -0.7 + (i / (ovals - 1)) * 1.4;
      const oval = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.022, 8, 18), matIron);
      oval.scale.set(0.85, 1.65, 1);
      oval.position.set(ox, 0.49, 0);
      railGroup.add(oval);
    }

    [-0.42, 0.42].forEach((cx) => {
      const cushion = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.3, 0.13, 14), matChairFabric);
      cushion.position.set(cx, 0.065, 0.18);
      railGroup.add(cushion);
    });

    chapel.add(railGroup);
  });

  [-1, 1].forEach((side) => {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(0.68, 5.8, 0.72), matDarkMarble);
    pier.position.set(side * 2.48, 3.1, 1.35);
    chapel.add(pier);

    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.34, 0.92), matStone);
    cap.position.set(side * 2.48, 5.95, 1.35);
    chapel.add(cap);

    const emblem = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.85, 0.56), matLightMarble);
    emblem.position.set(side * 2.16, 4.75, 1.35);
    chapel.add(emblem);

    const nicheFrame = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.5, 1.05), matStone);
    nicheFrame.position.set(side * 2.28, 2.35, 0.55);
    chapel.add(nicheFrame);

    const st = createStatue(1.35);
    st.scale.setScalar(0.75);
    st.position.set(side * 2.02, 0.34, 0.55);
    chapel.add(st);
  });

  const frontArch = new THREE.Mesh(new THREE.TorusGeometry(2.42, 0.24, 12, 36, Math.PI), matStone);
  frontArch.position.set(0, 5.85, 1.35);
  chapel.add(frontArch);

  const backDome = new THREE.Mesh(
    new THREE.SphereGeometry(2.45, 28, 16, 0, Math.PI * 2, 0, Math.PI / 2),
    matCoffer
  );
  backDome.position.set(0, 5.75, -0.55);
  chapel.add(backDome);

  const canopyGroup = new THREE.Group();
  canopyGroup.position.set(0, 6.55, 0.65);

  const crownRing = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.09, 12, 28), matGold);
  crownRing.rotation.x = Math.PI / 2;
  canopyGroup.add(crownRing);

  const crownTop = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.06, 10, 20), matGold);
  crownTop.rotation.x = Math.PI / 2;
  crownTop.position.y = 0.55;
  canopyGroup.add(crownTop);

  for (let d = 0; d < 8; d++) {
    const ang = (d / 8) * Math.PI * 2;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(Math.cos(ang) * 0.68, 0, Math.sin(ang) * 0.68),
      new THREE.Vector3(Math.cos(ang) * 1.45, -1.25, Math.sin(ang) * 1.45),
      new THREE.Vector3(Math.cos(ang) * 2.05, -2.85, Math.sin(ang) * 2.05)
    ]);
    const veil = new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.14, 8, false), matVestmentWhite);
    canopyGroup.add(veil);
  }

  const canopyFest = createFestoon(3.4, 0.35, 16);
  canopyFest.position.set(0, -0.95, 0.95);
  canopyGroup.add(canopyFest);

  chapel.add(canopyGroup);

  const altarBaseY = 0.34;
  const altarTable = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.96, 1.05), matLightMarble);
  altarTable.position.set(0, altarBaseY + 0.48, -0.45);
  altarTable.castShadow = true;
  chapel.add(altarTable);

  const frontal = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.66, 1.1), matGold);
  frontal.position.set(0, altarBaseY + 0.5, -0.45);
  chapel.add(frontal);

  const frontalInner = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.46, 1.13), matVestmentWhite);
  frontalInner.position.set(0, altarBaseY + 0.5, -0.45);
  chapel.add(frontalInner);

  const reredos = new THREE.Mesh(new THREE.BoxGeometry(2.9, 3.2, 0.28), matLightMarble);
  reredos.position.set(0, altarBaseY + 2.4, -1.15);
  chapel.add(reredos);

  [-1.05, 1.05].forEach((cx) => {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 2.7, 14), matStone);
    col.position.set(cx, altarBaseY + 2.35, -0.95);
    chapel.add(col);
  });

  const sunburst = new THREE.Group();
  sunburst.position.set(0, altarBaseY + 2.65, -0.94);

  const rays = 18;
  for (let r = 0; r < rays; r++) {
    const ang = (r / rays) * Math.PI * 2;
    const ray = new THREE.Mesh(new THREE.ConeGeometry(0.055, 1.05, 6), matGold);
    ray.position.set(Math.cos(ang) * 0.45, Math.sin(ang) * 0.45, 0);
    ray.rotation.z = ang - Math.PI / 2;
    sunburst.add(ray);
  }

  const tabernacle = new THREE.Mesh(new THREE.SphereGeometry(0.36, 14, 12), matVestmentWhite);
  tabernacle.scale.set(1.1, 1.25, 0.85);
  tabernacle.position.set(0, -0.35, 0.18);
  sunburst.add(tabernacle);

  chapel.add(sunburst);

  [-1.05, -0.58, 0.58, 1.05].forEach((cx, i) => {
    const cand = createCandelabrum(i % 2 === 0 ? 3 : 1, 0.92);
    cand.position.set(cx, altarBaseY + 0.96, -0.18);
    chapel.add(cand);
  });

  const altarFest = createFestoon(2.7, 0.22, 14);
  altarFest.position.set(0, altarBaseY + 1.08, 0.05);
  chapel.add(altarFest);

  const chapelLight = new THREE.PointLight(0xffcf87, 0.9, 14, 1.6);
  chapelLight.position.set(0, 4.4, 0.8);
  chapel.add(chapelLight);

  return chapel;
}

// =========================================================================
// 4. STRUTTURA ORGANICA UNIFORME CON RICAMI SULLE PARETI
// =========================================================================
const church = new THREE.Group();
scene.add(church);

const naveWidth = 11.4;
const naveLength = 34;
const wallHeight = 9.2;
const vaultRadius = naveWidth / 2;
const zStart = 17;
const zCenter = zStart - naveLength / 2;
const sideBayWidth = 6.2;
const totalHalfSpan = naveWidth / 2 + sideBayWidth;

const floor = new THREE.Mesh(new THREE.PlaneGeometry(totalHalfSpan * 2, naveLength), matFloor);
floor.rotation.x = -Math.PI / 2;
floor.position.set(0, 0, zCenter);
floor.receiveShadow = true;
church.add(floor);

const centerStrip = new THREE.Mesh(new THREE.PlaneGeometry(2.6, naveLength - 2), matLightMarble);
centerStrip.rotation.x = -Math.PI / 2;
centerStrip.position.set(0, 0.008, zCenter);
centerStrip.receiveShadow = true;
church.add(centerStrip);

const barrelVaultGeo = new THREE.CylinderGeometry(vaultRadius, vaultRadius, naveLength, 44, 1, true, 0, Math.PI);
barrelVaultGeo.rotateZ(Math.PI / 2);
barrelVaultGeo.rotateY(Math.PI / 2);
const vaultIdx = barrelVaultGeo.index;
if (vaultIdx) {
  for (let i = 0; i < vaultIdx.count; i += 3) {
    const tmp = vaultIdx.getX(i + 1);
    vaultIdx.setX(i + 1, vaultIdx.getX(i + 2));
    vaultIdx.setX(i + 2, tmp);
  }
  barrelVaultGeo.computeVertexNormals();
}
const barrelVault = new THREE.Mesh(barrelVaultGeo, matPlaster);
barrelVault.position.set(0, wallHeight, zCenter);
church.add(barrelVault);

const roofTopY = wallHeight + vaultRadius + 0.35;
const uniformRoof = new THREE.Mesh(
  new THREE.BoxGeometry(totalHalfSpan * 2 + 0.4, 0.32, naveLength + 0.4),
  matRoof
);
uniformRoof.position.set(0, roofTopY, zCenter);
uniformRoof.castShadow = true;
uniformRoof.receiveShadow = true;
church.add(uniformRoof);

[-1, 1].forEach((side) => {
  const outerWall = new THREE.Mesh(
    new THREE.BoxGeometry(0.45, roofTopY, naveLength),
    matPlaster
  );
  outerWall.position.set(side * totalHalfSpan, roofTopY / 2, zCenter);
  outerWall.receiveShadow = true;
  church.add(outerWall);

  const dado = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.35, naveLength - 0.6), matDarkMarble);
  dado.position.set(side * (totalHalfSpan - 0.25), 0.675, zCenter);
  church.add(dado);

  const goldStripe = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, naveLength - 0.6), matGold);
  goldStripe.position.set(side * (totalHalfSpan - 0.25), 1.38, zCenter);
  church.add(goldStripe);

  const cornice = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.36, naveLength), matStone);
  cornice.position.set(side * (naveWidth / 2 - 0.1), wallHeight - 0.18, zCenter);
  church.add(cornice);
});

const bays = 5;
const bayStep = (naveLength - 6) / bays;

for (let i = 0; i <= bays; i++) {
  const z = zStart - 3 - i * bayStep;

  const rib = new THREE.Mesh(new THREE.TorusGeometry(vaultRadius - 0.08, 0.15, 12, 40, Math.PI), matStone);
  rib.position.set(0, wallHeight, z);
  church.add(rib);

  if (i < bays) {
    const wreath = new THREE.Mesh(new THREE.TorusGeometry(1.12, 0.08, 10, 28), matGold);
    wreath.rotation.x = Math.PI / 2.35;
    wreath.position.set(0, wallHeight + vaultRadius - 0.18, z - bayStep / 2);
    church.add(wreath);
  }

  [-1, 1].forEach((side) => {
    const xWall = side * (naveWidth / 2);

    const pilaster = new THREE.Mesh(new THREE.BoxGeometry(0.7, wallHeight, 0.7), matPlaster);
    pilaster.position.set(xWall - side * 0.15, wallHeight / 2, z);
    pilaster.castShadow = true;
    pilaster.receiveShadow = true;
    church.add(pilaster);

    for (let f = -1; f <= 1; f++) {
      const flute = new THREE.Mesh(new THREE.BoxGeometry(0.055, wallHeight - 1.5, 0.055), matStone);
      flute.position.set(xWall - side * 0.51, wallHeight / 2, z + f * 0.19);
      church.add(flute);
    }

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.9, 0.8), matDarkMarble);
    plinth.position.set(xWall - side * 0.15, 0.45, z);
    church.add(plinth);

    const capital = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.4, 0.9), matStone);
    capital.position.set(xWall - side * 0.15, wallHeight - 0.25, z);
    church.add(capital);

    const goldBand = new THREE.Mesh(new THREE.BoxGeometry(0.93, 0.065, 0.93), matGold);
    goldBand.position.set(xWall - side * 0.15, wallHeight - 0.47, z);
    church.add(goldBand);

    if (i < bays) {
      const zMid = z - bayStep / 2;
      const xSideCenter = side * (naveWidth / 2 + sideBayWidth / 2);

      const sideArch = new THREE.Mesh(
        new THREE.TorusGeometry(bayStep * 0.44, 0.16, 10, 28, Math.PI),
        matStone
      );
      sideArch.rotation.y = Math.PI / 2;
      sideArch.position.set(xSideCenter, wallHeight - 3.6, z);
      church.add(sideArch);

      const sideVault = new THREE.Mesh(
        new THREE.CylinderGeometry(bayStep * 0.46, bayStep * 0.46, sideBayWidth, 24, 1, true, 0, Math.PI),
        matCoffer
      );
      sideVault.rotation.z = Math.PI / 2;
      sideVault.rotation.y = Math.PI / 2;
      sideVault.position.set(xSideCenter, wallHeight - 3.6, zMid);
      church.add(sideVault);

      const embroidery = createWallEmbroidery(bayStep * 0.72, 4.1);
      embroidery.position.set(side * (totalHalfSpan - 0.24), 3.75, zMid);
      if (side > 0) embroidery.rotation.y = Math.PI;
      church.add(embroidery);

      if (i === 2 && side < 0) {
        const statue = createStatue(1.55);
        statue.position.set(side * (totalHalfSpan - 0.72), 0, zMid);
        church.add(statue);
      }

      if (i === 2 && side > 0) {
        const sepulchre = createHolySepulchreMonument();
        sepulchre.position.set(totalHalfSpan - 2.65, 0, zMid);
        sepulchre.rotation.y = -Math.PI / 2;
        church.add(sepulchre);
      }

      if (i === 1 || i === 3) {
        const sideBal = createBalusterRow(bayStep * 0.78, 0.74);
        sideBal.rotation.y = Math.PI / 2;
        sideBal.position.set(side * (naveWidth / 2 + 1.15), 0, zMid);
        church.add(sideBal);
      }
    }
  });
}

// BANCHI E FEDELI SEDUTI NELLA NAVATA
const pewRows = 11;
const pewStartZ = 11.2;
const pewSpacing = 1.55;
const coatPalette = [0x2e3b4e, 0x4f2e2b, 0x3a4a3a, 0x5c4632, 0x47384d, 0x33363d, 0x6b3a3a];
const hairPalette = [0x1f1814, 0x3b281c, 0x5e442c, 0x7a7672, 0x292320];

for (let r = 0; r < pewRows; r++) {
  const pz = pewStartZ - r * pewSpacing;

  [-1, 1].forEach((side) => {
    const pew = createChurchPew(2.65);
    pew.position.set(side * 3.15, 0, pz);
    church.add(pew);

    [-0.75, 0.0, 0.75].forEach((seatOffset, idx) => {
      if ((r + idx + (side > 0 ? 1 : 0)) % 2 === 0 || (r === 1 && idx === 1)) {
        const coat = coatPalette[(r * 3 + idx * 2 + (side > 0 ? 1 : 0)) % coatPalette.length];
        const hair = hairPalette[(r * 2 + idx + (side > 0 ? 3 : 0)) % hairPalette.length];
        const person = createSeatedPerson(coat, hair);
        person.position.set(side * 3.15 + seatOffset, 0, pz + 0.04);
        church.add(person);
      }
    });
  });
}

for (let cBay = 1; cBay <= 3; cBay++) {
  const baseZ = zStart - 3 - (cBay + 0.5) * bayStep;

  [-1, 1].forEach((side) => {
    for (let sIdx = -1; sIdx <= 1; sIdx++) {
      if (side > 0 && cBay === 2) continue;
      const ch = createChurchChair();
      ch.position.set(
        side * (naveWidth / 2 + 2.35),
        0,
        baseZ + sIdx * 0.95
      );
      ch.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2;
      church.add(ch);
    }
  });
}

const rightChandelier = createChandelier();
rightChandelier.position.set(naveWidth / 2 - 1.4, 5.2, zStart - 3 - bayStep * 3.5);
church.add(rightChandelier);

const papalColumnMonument = createPapalStatueColumnMonument();
papalColumnMonument.position.set(naveWidth / 2 - 0.15, 0, zStart - 3 - bayStep * 3.0);
papalColumnMonument.rotation.y = -Math.PI / 2;
church.add(papalColumnMonument);

const leftChapel = createLeftChapelMonument();
leftChapel.position.set(-(totalHalfSpan - 1.55), 0, zStart - 3 - bayStep * 1.5);
leftChapel.rotation.y = Math.PI / 2;
church.add(leftChapel);

const cornerMonument = createCornerAltarMonument();
cornerMonument.position.set(totalHalfSpan - 1.45, 0, zStart - 3 - bayStep * 0.5);
cornerMonument.rotation.y = -Math.PI / 2;
church.add(cornerMonument);

const pulpitGroup = new THREE.Group();
const pulpitZ = zStart - 3 - bayStep * 2.5;
pulpitGroup.position.set(naveWidth / 2 - 0.65, 3.3, pulpitZ);

const pulpitBody = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 0.85, 1.25, 16), matWood);
pulpitBody.castShadow = true;
pulpitGroup.add(pulpitBody);

const pulpitGold = new THREE.Mesh(new THREE.TorusGeometry(1.04, 0.04, 8, 24), matGold);
pulpitGold.rotation.x = Math.PI / 2;
pulpitGold.position.y = 0.55;
pulpitGroup.add(pulpitGold);

const canopy = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 0.35, 0.65, 16), matWood);
canopy.position.y = 2.65;
pulpitGroup.add(canopy);
church.add(pulpitGroup);

// =========================================================================
// 5. PRESBITERIO, ALTARE, PRETE CHE CELEBRA LA MESSA, ANCONA E ABSIDE
// =========================================================================
const presbyteryZ = zStart - 3 - bays * bayStep;
const presbyteryHeight = 0.54;

for (let s = 0; s < 3; s++) {
  const step = new THREE.Mesh(
    new THREE.BoxGeometry(totalHalfSpan * 2 - 0.4 - s * 0.3, 0.18, 6.2 - s * 0.45),
    matLightMarble
  );
  step.position.set(0, 0.09 + s * 0.18, presbyteryZ - 1.4 - s * 0.22);
  step.receiveShadow = true;
  church.add(step);
}

for (let k = 0; k < 3; k++) {
  const centralStep = new THREE.Mesh(
    new THREE.BoxGeometry(2.55, 0.18, 0.42),
    matStone
  );
  centralStep.position.set(0, 0.09 + k * 0.18, presbyteryZ + 1.15 - k * 0.34);
  centralStep.castShadow = true;
  centralStep.receiveShadow = true;
  church.add(centralStep);
}

for (let gx = -2; gx <= 2; gx++) {
  for (let gz = -2; gz <= 0; gz++) {
    const tile = new THREE.Mesh(
      new THREE.PlaneGeometry(1.1, 1.1),
      (Math.abs(gx + gz) % 2 === 0) ? matDarkMarble : matStone
    );
    tile.rotation.x = -Math.PI / 2;
    tile.position.set(gx * 1.15, presbyteryHeight + 0.006, presbyteryZ + gz * 1.15);
    church.add(tile);
  }
}

[-1, 1].forEach((side) => {
  const bal = createBalusterRow(3.4, 0.76);
  bal.position.set(side * 3.1, presbyteryHeight, presbyteryZ + 0.85);
  church.add(bal);

  const c1 = createCandelabrum(3, 0.85);
  c1.position.set(side * 1.45, presbyteryHeight + 0.88, presbyteryZ + 0.85);
  church.add(c1);

  const c2 = createCandelabrum(3, 0.85);
  c2.position.set(side * 4.75, presbyteryHeight + 0.88, presbyteryZ + 0.85);
  church.add(c2);

  for (let p = 0; p < 2; p++) {
    const presChair = createChurchChair();
    presChair.position.set(side * 5.3, presbyteryHeight, presbyteryZ - 0.8 - p * 0.85);
    presChair.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
    church.add(presChair);
  }
});

const altarGroup = new THREE.Group();
altarGroup.position.set(0, presbyteryHeight, presbyteryZ - 4.0);

for (let u = 0; u < 2; u++) {
  const upperStep = new THREE.Mesh(
    new THREE.BoxGeometry(4.4 - u * 0.3, 0.15, 2.2 - u * 0.25),
    matLightMarble
  );
  upperStep.position.set(0, 0.075 + u * 0.15, 0.2 - u * 0.15);
  altarGroup.add(upperStep);
}

const altarY = 0.3;

const mensaBody = new THREE.Mesh(new THREE.BoxGeometry(3.5, 1.05, 1.35), matLightMarble);
mensaBody.position.set(0, altarY + 0.525, 0);
mensaBody.castShadow = true;
altarGroup.add(mensaBody);

const mensaTop = new THREE.Mesh(new THREE.BoxGeometry(3.72, 0.11, 1.52), matStone);
mensaTop.position.set(0, altarY + 1.08, 0.04);
altarGroup.add(mensaTop);

const mensaBase = new THREE.Mesh(new THREE.BoxGeometry(3.66, 0.14, 1.48), matDarkMarble);
mensaBase.position.set(0, altarY + 0.07, 0.02);
altarGroup.add(mensaBase);

const paliotto = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.72, 1.39), matDarkMarble);
paliotto.position.set(0, altarY + 0.56, 0.01);
altarGroup.add(paliotto);

const paliottoBorder = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.46, 1.42), matGold);
paliottoBorder.position.set(0, altarY + 0.56, 0.01);
altarGroup.add(paliottoBorder);

const paliottoInner = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.34, 1.44), matDarkMarble);
paliottoInner.position.set(0, altarY + 0.56, 0.01);
altarGroup.add(paliottoInner);

const missalStand = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.04, 0.28), matDrapery);
missalStand.position.set(0, altarY + 1.16, 0.2);
missalStand.rotation.x = 0.25;
altarGroup.add(missalStand);

const missalPages = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.025, 0.24), matVestmentWhite);
missalPages.position.set(0, altarY + 1.18, 0.2);
missalPages.rotation.x = 0.25;
altarGroup.add(missalPages);

const priest = createPriest();
priest.position.set(0, altarY, -0.95);
altarGroup.add(priest);

for (let k = -3; k <= 3; k++) {
  const c = createCandelabrum(1, k === 0 ? 1.15 : 0.9);
  c.position.set(k * 0.45, altarY + 1.13, 0.35);
  altarGroup.add(c);
}

const ancona = new THREE.Group();
ancona.position.set(0, altarY + 1.13, -1.65);

const anconaBase = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.55, 0.55), matStone);
anconaBase.position.set(0, 0.275, 0);
ancona.add(anconaBase);

const anconaPanel = new THREE.Mesh(new THREE.BoxGeometry(3.9, 3.8, 0.36), matLightMarble);
anconaPanel.position.set(0, 2.45, -0.05);
ancona.add(anconaPanel);

[-1.75, -0.92, 0.92, 1.75].forEach((colX) => {
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 2.2, 14), matLightMarble);
  shaft.position.set(colX, 1.65, 0.16);
  ancona.add(shaft);

  const cap = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.32), matGold);
  cap.position.set(colX, 2.8, 0.16);
  ancona.add(cap);

  const upperShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.11, 1.15, 12), matLightMarble);
  upperShaft.position.set(colX, 3.55, 0.16);
  ancona.add(upperShaft);
});

const centerNicheBack = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.85, 0.12), matStone);
centerNicheBack.position.set(0, 1.55, 0.14);
ancona.add(centerNicheBack);

const centerNicheArch = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.08, 10, 24, Math.PI), matLightMarble);
centerNicheArch.position.set(0, 2.1, 0.2);
ancona.add(centerNicheArch);

const centralCrossV = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.35, 0.08), matDarkMarble);
centralCrossV.position.set(0, 1.55, 0.22);
ancona.add(centralCrossV);

const centralCrossH = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.1, 0.08), matDarkMarble);
centralCrossH.position.set(0, 1.88, 0.22);
ancona.add(centralCrossH);

const midCornice = new THREE.Mesh(new THREE.BoxGeometry(4.3, 0.22, 0.48), matStone);
midCornice.position.set(0, 2.95, 0.12);
ancona.add(midCornice);

const inscriptionTablet = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.65, 0.08), matLightMarble);
inscriptionTablet.position.set(0, 3.55, 0.18);
ancona.add(inscriptionTablet);

[-1.35, 1.35].forEach((rx) => {
  const relief = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.62, 0.08), matStone);
  relief.position.set(rx, 3.55, 0.18);
  ancona.add(relief);
});

const topCornice = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.24, 0.52), matStone);
topCornice.position.set(0, 4.22, 0.12);
ancona.add(topCornice);

const pediment = new THREE.Mesh(new THREE.ConeGeometry(2.35, 0.78, 4), matLightMarble);
pediment.rotation.y = Math.PI / 4;
pediment.scale.set(1, 1, 0.22);
pediment.position.set(0, 4.72, 0.12);
ancona.add(pediment);

altarGroup.add(ancona);

const festiveDecorGroup = new THREE.Group();

[-2.35, 2.35].forEach((dx) => {
  const drape = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.44, 5.4, 14, 1, true), matDrapery);
  drape.position.set(dx, 2.8, -0.85);
  drape.rotation.z = dx < 0 ? -0.12 : 0.12;
  festiveDecorGroup.add(drape);

  const goldBorder = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.45, 0.16, 14, 1, true), matDraperyTrim);
  goldBorder.position.set(dx, 0.2, -0.85);
  goldBorder.rotation.z = dx < 0 ? -0.12 : 0.12;
  festiveDecorGroup.add(goldBorder);
});

const topFestoonLeft = createFestoon(2.2, 0.32, 12);
topFestoonLeft.position.set(-1.15, 5.25, -0.75);
festiveDecorGroup.add(topFestoonLeft);

const topFestoonRight = createFestoon(2.2, 0.32, 12);
topFestoonRight.position.set(1.15, 5.25, -0.75);
festiveDecorGroup.add(topFestoonRight);

const sideFestoonRight = createFestoon(1.5, 0.38, 10);
sideFestoonRight.position.set(2.55, 2.1, -0.75);
festiveDecorGroup.add(sideFestoonRight);

const bannerCurve = new THREE.CatmullRomCurve3([
  new THREE.Vector3(-1.35, 6.35, -0.85),
  new THREE.Vector3(-0.55, 6.65, -0.78),
  new THREE.Vector3(0.55, 6.65, -0.78),
  new THREE.Vector3(1.35, 6.35, -0.85)
]);
const bannerTube = new THREE.Mesh(new THREE.TubeGeometry(bannerCurve, 24, 0.16, 10, false), matLightMarble);
bannerTube.scale.set(1, 1.35, 0.35);
festiveDecorGroup.add(bannerTube);

[-1.25, 1.25].forEach((ax) => {
  const angelBody = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.55, 10), matLightMarble);
  angelBody.position.set(ax, 6.05, -0.75);
  angelBody.rotation.z = ax < 0 ? -0.45 : 0.45;
  festiveDecorGroup.add(angelBody);

  const angelHead = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 10), matLightMarble);
  angelHead.position.set(ax + (ax < 0 ? 0.1 : -0.1), 6.35, -0.74);
  festiveDecorGroup.add(angelHead);
});

altarGroup.add(festiveDecorGroup);
church.add(altarGroup);

const apseZ = presbyteryZ - 5.2;

const apseBackWall = new THREE.Mesh(
  new THREE.BoxGeometry(totalHalfSpan * 2, roofTopY, 0.6),
  matPlaster
);
apseBackWall.position.set(0, roofTopY / 2, apseZ - vaultRadius - 0.25);
church.add(apseBackWall);

const apseCornice = new THREE.Mesh(
  new THREE.TorusGeometry(vaultRadius - 0.12, 0.2, 12, 36, Math.PI),
  matStone
);
apseCornice.rotation.x = Math.PI / 2;
apseCornice.position.set(0, wallHeight - 1.4, apseZ);
church.add(apseCornice);

[-2.6, 0, 2.6].forEach((nx) => {
  const angle = Math.atan2(nx, vaultRadius);
  const posX = Math.sin(angle) * (vaultRadius - 0.35);
  const posZ = apseZ - Math.cos(angle) * (vaultRadius - 0.35);

  const niche = new THREE.Mesh(new THREE.BoxGeometry(1.15, 2.5, 0.25), matStone);
  niche.position.set(posX, 3.6, posZ);
  niche.lookAt(0, 3.6, apseZ);
  church.add(niche);

  const st = createStatue(1.55);
  st.position.set(posX * 0.96, presbyteryHeight, posZ * 0.96);
  st.lookAt(0, presbyteryHeight, apseZ);
  church.add(st);
});

const apseDome = new THREE.Mesh(
  new THREE.SphereGeometry(vaultRadius, 36, 18, 0, Math.PI * 2, 0, Math.PI / 2),
  matCoffer
);
apseDome.position.set(0, wallHeight - 0.2, apseZ);
church.add(apseDome);

const backWall = new THREE.Mesh(new THREE.BoxGeometry(totalHalfSpan * 2, roofTopY, 0.6), matPlaster);
backWall.position.set(0, roofTopY / 2, zStart + 0.25);
church.add(backWall);

const entranceDoor = createEntranceDoor();
entranceDoor.position.set(0, 0, zStart - 0.05);
church.add(entranceDoor);

const choirLoft = new THREE.Mesh(new THREE.BoxGeometry(naveWidth - 1.2, 0.45, 2.6), matWood);
choirLoft.position.set(0, 4.2, zStart - 1.1);
church.add(choirLoft);

// =========================================================================
// 6. CAMMINATA LIBERA + GIROSCOPIO VR + RILEVAMENTO PASSI FISICI (PODOMETRO)
// =========================================================================
let freeWalkEnabled = true;
let festiveVisible = true;
let gyroEnabled = false;
let motionEnabled = false;
let deviceOrientation = { alpha: 0, beta: 0, gamma: 0 };

let lastStepTime = 0;
let stepImpulse = 0;
const STEP_THRESHOLD = 1.65;
const STEP_COOLDOWN = 420;
const STEP_DISTANCE = 0.65;

const btnWalk = document.getElementById('btnWalk');
const btnFestive = document.getElementById('btnFestive');
const btnVR = document.getElementById('btnVR');

if (btnWalk) {
  btnWalk.addEventListener('click', (e) => {
    e.stopPropagation();
    freeWalkEnabled = !freeWalkEnabled;
    btnWalk.textContent = freeWalkEnabled ? 'Camminata: ON' : 'Camminata: OFF';
    btnWalk.classList.toggle('active', freeWalkEnabled);
  });
}

if (btnFestive) {
  btnFestive.addEventListener('click', (e) => {
    e.stopPropagation();
    festiveVisible = !festiveVisible;
    festiveDecorGroup.visible = festiveVisible;
    btnFestive.textContent = festiveVisible ? 'Apparato Solenne: ON' : 'Apparato Solenne: OFF';
    btnFestive.classList.toggle('active', festiveVisible);
  });
}

const zee = new THREE.Vector3(0, 0, 1);
const euler = new THREE.Euler();
const q0 = new THREE.Quaternion();
const q1 = new THREE.Quaternion(-Math.sqrt(0.5), 0, 0, Math.sqrt(0.5));

function updateCameraFromGyro() {
  const screenAngle = (window.screen && window.screen.orientation)
    ? THREE.MathUtils.degToRad(window.screen.orientation.angle || 0)
    : THREE.MathUtils.degToRad(window.orientation || 0);

  const alpha = THREE.MathUtils.degToRad(deviceOrientation.alpha || 0);
  const beta = THREE.MathUtils.degToRad(deviceOrientation.beta || 0);
  const gamma = THREE.MathUtils.degToRad(deviceOrientation.gamma || 0);

  euler.set(beta, alpha, -gamma, 'YXZ');
  camera.quaternion.setFromEuler(euler);
  camera.quaternion.multiply(q1);
  camera.quaternion.multiply(q0.setFromAxisAngle(zee, -screenAngle));
}

window.addEventListener('deviceorientation', (event) => {
  if (event.alpha !== null) {
    deviceOrientation.alpha = event.alpha;
    deviceOrientation.beta = event.beta;
    deviceOrientation.gamma = event.gamma;
  }
}, true);

window.addEventListener('devicemotion', (event) => {
  if (!vrMode || !motionEnabled || !freeWalkEnabled) return;
  const acc = event.acceleration || event.accelerationIncludingGravity;
  if (!acc) return;

  const mag = Math.sqrt(
    (acc.x || 0) * (acc.x || 0) +
    (acc.y || 0) * (acc.y || 0) +
    (acc.z || 0) * (acc.z || 0)
  );

  const dynamicAcc = event.acceleration ? mag : Math.abs(mag - 9.81);
  const now = performance.now();

  if (dynamicAcc > STEP_THRESHOLD && (now - lastStepTime) > STEP_COOLDOWN) {
    stepImpulse += STEP_DISTANCE;
    lastStepTime = now;
  }
}, true);

if (btnVR) {
  btnVR.addEventListener('click', async (e) => {
    e.stopPropagation();

    if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
      try {
        const perm = await DeviceOrientationEvent.requestPermission();
        if (perm === 'granted') gyroEnabled = true;
      } catch (_) {}
    } else {
      gyroEnabled = true;
    }

    if (typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function') {
      try {
        const permM = await DeviceMotionEvent.requestPermission();
        if (permM === 'granted') motionEnabled = true;
      } catch (_) {}
    } else {
      motionEnabled = true;
    }

    vrMode = !vrMode;
    btnVR.classList.toggle('active', vrMode);
    btnVR.textContent = vrMode ? 'Esci da VR' : 'Entra in VR';

    if (vrMode && document.documentElement.requestFullscreen) {
      document.documentElement.requestFullscreen().catch(() => {});
    } else if (!vrMode && document.fullscreenElement && document.exitFullscreen) {
      document.exitFullscreen().catch(() => {});
    }
  });
}

let yaw = 0, pitch = 0, dragging = false, prevX = 0, prevY = 0;
let touchMoveDir = 0;
let lastTapTime = 0;
const keys = {};

window.addEventListener('pointerdown', (e) => {
  if (e.target.tagName === 'BUTTON') return;
  dragging = true;
  prevX = e.clientX;
  prevY = e.clientY;

  if (e.pointerType === 'touch') {
    const now = Date.now();
    if (now - lastTapTime < 320) {
      touchMoveDir = touchMoveDir === -1 ? 1 : -1;
    } else {
      touchMoveDir = 1;
    }
    lastTapTime = now;
  }
});

window.addEventListener('pointerup', (e) => {
  dragging = false;
  if (e.pointerType === 'touch') {
    touchMoveDir = 0;
  }
});

window.addEventListener('pointermove', (e) => {
  if (!dragging || vrMode) return;
  yaw -= (e.clientX - prevX) * 0.004;
  pitch = Math.max(-1.25, Math.min(1.25, pitch - (e.clientY - prevY) * 0.004));
  prevX = e.clientX;
  prevY = e.clientY;
});

window.addEventListener('keydown', (e) => { keys[e.code] = true; });
window.addEventListener('keyup', (e) => { keys[e.code] = false; });

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  if (stereoEffect) stereoEffect.setSize(window.innerWidth, window.innerHeight);
});

const clock = new THREE.Clock();
const forwardVec = new THREE.Vector3();
const rightVec = new THREE.Vector3();

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);

  if (vrMode && gyroEnabled) {
    updateCameraFromGyro();
  } else {
    camera.rotation.order = 'YXZ';
    camera.rotation.y = yaw;
    camera.rotation.x = pitch;
  }

  if (freeWalkEnabled) {
    const moveSpeed = 4.2 * dt;

    camera.getWorldDirection(forwardVec);
    forwardVec.y = 0;
    if (forwardVec.lengthSq() > 0.0001) forwardVec.normalize();
    rightVec.crossVectors(forwardVec, camera.up).normalize();

    let stepForward = 0;
    let stepRight = 0;

    if (keys['KeyW'] || keys['ArrowUp']) stepForward += 1;
    if (keys['KeyS'] || keys['ArrowDown']) stepForward -= 1;
    if (keys['KeyD'] || keys['ArrowRight']) stepRight += 1;
    if (keys['KeyA'] || keys['ArrowLeft']) stepRight -= 1;

    if (touchMoveDir !== 0) stepForward += touchMoveDir;

    if (stepForward !== 0) camera.position.addScaledVector(forwardVec, stepForward * moveSpeed);
    if (stepRight !== 0) camera.position.addScaledVector(rightVec, stepRight * moveSpeed);

    if (stepImpulse > 0.005) {
      const moveNow = stepImpulse * Math.min(1, dt * 8);
      camera.position.addScaledVector(forwardVec, moveNow);
      stepImpulse -= moveNow;
    }

    const maxX = naveWidth / 2 + sideBayWidth - 0.8;
    const minZ = apseZ + 1.2;
    const maxZ = zStart - 0.9;
    camera.position.x = Math.max(-maxX, Math.min(maxX, camera.position.x));
    camera.position.z = Math.max(minZ, Math.min(maxZ, camera.position.z));

    const targetEyeY = camera.position.z < presbyteryZ + 0.8 ? 1.75 + presbyteryHeight : 1.75;
    camera.position.y += (targetEyeY - camera.position.y) * 0.15;
  }

  if (vrMode && stereoEffect) {
    stereoEffect.render(scene, camera);
  } else {
    renderer.render(scene, camera);
  }
}

animate();
