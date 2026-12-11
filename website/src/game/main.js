/* ============================================================
   Web RIVALS — Game Entry Point
   Phase 2-6: 地形・マップ・衝突システム統合
   ============================================================ */

import * as THREE from 'three';
import './style.css';
import { Player } from './Player.js';
import { WeaponState } from './WeaponState.js';
import { Weapons } from './Weapons.js';
import { Target } from './Target.js';
import { WeaponViewModel } from './WeaponViewModel.js';
import { Map as GameMap } from './Map.js';
import { PLAYER, WEAPON_SLOTS } from './constants.js';

// ---------- レンダラー ----------
const canvas = document.getElementById('game-canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

// ---------- シーン ----------
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0a0e1a);
scene.fog = new THREE.Fog(0x0a0e1a, 35, 90);

// ---------- カメラ ----------
const camera = new THREE.PerspectiveCamera(
  75,
  window.innerWidth / window.innerHeight,
  0.1,
  200
);
scene.add(camera);

// ---------- ライト ----------
scene.add(new THREE.AmbientLight(0x404860, 1.2));

const keyLight = new THREE.DirectionalLight(0x00b4ff, 2.5);
keyLight.position.set(10, 20, 10);
keyLight.castShadow = true;
keyLight.shadow.mapSize.width = 1024;
keyLight.shadow.mapSize.height = 1024;
keyLight.shadow.camera.near = 0.5;
keyLight.shadow.camera.far = 80;
keyLight.shadow.camera.left = -40;
keyLight.shadow.camera.right = 40;
keyLight.shadow.camera.top = 40;
keyLight.shadow.camera.bottom = -40;
scene.add(keyLight);

const fillLight = new THREE.PointLight(0xc0c8d8, 0.8, 60);
fillLight.position.set(-12, 8, -12);
scene.add(fillLight);

const rimLight = new THREE.PointLight(0x6a5cff, 1.0, 50);
rimLight.position.set(0, 6, -22);
scene.add(rimLight);

// ---------- マップ ----------
const gameMap = new GameMap(scene);

// ---------- 武器・プレイヤー ----------
const weaponState = new WeaponState();
const player = new Player(camera, scene, weaponState, gameMap);

// ---------- テストターゲット ----------
// マップ上に配置（既存のターゲット位置を調整）
const targets = [
  new Target(scene, { x: 0, y: 2.0, z: 0 }),      // 中央高台上
  new Target(scene, { x: 10, y: 0, z: 2 }),        // 足場上（高さは Target 内部で +BODY）
  new Target(scene, { x: -10, y: 0, z: -2 }),
];

// ---------- 武器システム ----------
const weapons = new Weapons(weaponState, camera, targets);

// ---------- 武器ビューモデル ----------
const viewModel = new WeaponViewModel(camera);
viewModel.setVisible(weaponState.current);

// ---------- リサイズ ----------
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ---------- DOM ----------
const startScreen = document.getElementById('start-screen');
const startBtn = document.getElementById('start-btn');
const hud = document.getElementById('hud');
const controlsHelp = document.getElementById('controls-help');
const hpFill = document.getElementById('hp-fill');
const hpText = document.getElementById('hp-text');
const jumpStatusEl = document.getElementById('jump-status');
const deathScreen = document.getElementById('death-screen');
const respawnCountdown = document.getElementById('respawn-countdown');
const weaponNameEl = document.getElementById('weapon-name');
const ammoMagEl = document.getElementById('ammo-mag');
const ammoReserveEl = document.getElementById('ammo-reserve');
const weaponSlotEl = document.getElementById('weapon-slot');
const reloadIndicatorEl = document.getElementById('reload-indicator');
const hitMarkerEl = document.getElementById('hit-marker');
const damageVignette = document.getElementById('damage-vignette');

// ---------- Pointer Lock ----------
const pointerLockSupported = 'pointerLockElement' in document;

function requestLock() {
  if (!pointerLockSupported) return;
  canvas.requestPointerLock();
}

function onPointerLockChange() {
  const locked = document.pointerLockElement === canvas;
  if (locked) {
    startScreen.classList.add('hidden');
    hud.classList.remove('hidden');
    if (controlsHelp) controlsHelp.classList.remove('hidden');
  } else {
    player.resetInput();
    weapons.setMouseDown(false);
    if (controlsHelp) controlsHelp.classList.add('hidden');
  }
}

document.addEventListener('pointerlockchange', onPointerLockChange);
document.addEventListener('pointerlockerror', () => {
  console.warn('[Web RIVALS] Pointer Lock に失敗しました。');
});

startBtn.addEventListener('click', requestLock);
canvas.addEventListener('click', () => {
  if (document.pointerLockElement !== canvas && !hud.classList.contains('hidden')) {
    requestLock();
  }
});

// ---------- マウス ----------
document.addEventListener('mousemove', (e) => {
  if (document.pointerLockElement !== canvas) return;
  player.onMouseMove(e.movementX || 0, e.movementY || 0);
});

document.addEventListener('mousedown', (e) => {
  if (e.button !== 0) return;
  if (document.pointerLockElement !== canvas) return;
  if (player.isDead) return;
  weapons.setMouseDown(true);
});

document.addEventListener('mouseup', (e) => {
  if (e.button !== 0) return;
  weapons.setMouseDown(false);
});

// ---------- キー入力 ----------
const keyMap = {
  KeyW: 'forward',
  KeyS: 'back',
  KeyA: 'left',
  KeyD: 'right',
  Space: 'jump',
  ShiftLeft: 'dash',
  ShiftRight: 'dash',
};

window.addEventListener('keydown', (e) => {
  const name = keyMap[e.code];
  if (name) {
    player.setKey(name, true);
    if (e.code === 'Space') e.preventDefault();
  }

  if (player.isDead) return;

  if (e.code === 'KeyT') {
    player.takeDamage(20, 'test');
    triggerDamageVignette();
  }

  if (e.code === 'Digit1') {
    if (weaponState.setWeapon(WEAPON_SLOTS[1])) viewModel.setVisible(weaponState.current);
  }
  if (e.code === 'Digit2') {
    if (weaponState.setWeapon(WEAPON_SLOTS[2])) viewModel.setVisible(weaponState.current);
  }

  if (e.code === 'KeyR') {
    weapons.tryReload(performance.now() / 1000);
  }

  if (e.code === 'KeyY') {
    for (const t of targets) t.reset();
  }
});

window.addEventListener('keyup', (e) => {
  const name = keyMap[e.code];
  if (name) player.setKey(name, false);
});

window.addEventListener('blur', () => {
  player.resetInput();
  weapons.setMouseDown(false);
});

// ---------- ダメージ演出 ----------
let vignetteTimer = null;
function triggerDamageVignette() {
  if (!damageVignette) return;
  damageVignette.classList.add('active');
  hpFill.classList.add('hit');
  clearTimeout(vignetteTimer);
  vignetteTimer = setTimeout(() => {
    damageVignette.classList.remove('active');
    hpFill.classList.remove('hit');
  }, 260);
}

// ---------- 命中演出 ----------
let hitMarkerTimer = null;
window.addEventListener('wr-hit', (e) => {
  const { isHead, damage, dead } = e.detail;
  if (!hitMarkerEl) return;
  hitMarkerEl.classList.add('active');
  hitMarkerEl.classList.toggle('head', !!isHead);
  clearTimeout(hitMarkerTimer);
  hitMarkerTimer = setTimeout(() => {
    hitMarkerEl.classList.remove('active', 'head');
  }, 180);

  if (damage > 0) {
    const popup = document.createElement('div');
    popup.className = 'damage-popup' + (isHead ? ' head' : '');
    popup.textContent = (isHead ? 'HEAD ' : '') + damage + (dead ? ' KILL' : '');
    popup.style.left = '50%';
    popup.style.top = '44%';
    document.getElementById('game-root').appendChild(popup);
    setTimeout(() => popup.remove(), 700);
  }
});

// ---------- HUD更新 ----------
function updateHUD() {
  const hpPct = (player.hp / player.maxHp) * 100;
  hpFill.style.width = hpPct + '%';
  hpText.textContent = `${Math.ceil(player.hp)} / ${player.maxHp}`;
  hpFill.classList.toggle('low', hpPct <= 30);

  if (jumpStatusEl) {
    const st = player.getJumpState();
    jumpStatusEl.textContent = st;
    jumpStatusEl.className = 'jump-status jump-' + st.toLowerCase();
  }

  const def = weaponState.getCurrentDef();
  const ammo = weaponState.getCurrentAmmo();
  if (def && ammo) {
    if (weaponNameEl) weaponNameEl.textContent = def.label;
    if (weaponSlotEl) weaponSlotEl.textContent = 'SLOT ' + def.slot;
    if (ammoMagEl) ammoMagEl.textContent = ammo.mag;
    if (ammoReserveEl) ammoReserveEl.textContent = ammo.reserve;
    if (reloadIndicatorEl) {
      reloadIndicatorEl.classList.toggle('active', ammo.isReloading);
    }
    const out = ammo.mag <= 0 && !ammo.isReloading;
    if (ammoMagEl) ammoMagEl.classList.toggle('empty', out);
  }

  if (player.isDead) {
    deathScreen.classList.remove('hidden');
    respawnCountdown.textContent = Math.ceil(player.respawnTimer);
  } else {
    deathScreen.classList.add('hidden');
  }
}

// ---------- リスポーン時の弾薬リセット ----------
let wasDead = false;
function checkRespawn() {
  if (wasDead && !player.isDead) {
    weaponState.resetAll();
    viewModel.setVisible(weaponState.current);
  }
  wasDead = player.isDead;
}

// ---------- ループ ----------
const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const now = performance.now() / 1000;

  player.update(dt);

  if (!player.isDead) {
    weapons.update(now, dt);
  } else {
    weapons.setMouseDown(false);
  }

  checkRespawn();
  updateHUD();
  renderer.render(scene, camera);
}

animate();

console.log('[Web RIVALS] Phase 2-6 initialized.');