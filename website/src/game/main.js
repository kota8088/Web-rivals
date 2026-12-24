/* ============================================================
   Web RIVALS — Game Entry Point
   Phase 2-8: Grenade・Quick Actions・Crouch/Slide・Arena外壁延長・壁テクスチャ・HUD
   ============================================================ */

import * as THREE from 'three';
import './style.css';
import { Player } from './Player.js';
import { WeaponState } from './WeaponState.js';
import { Weapons } from './Weapons.js';
import { Target } from './Target.js';
import { WeaponViewModel } from './WeaponViewModel.js';
import { Arena } from './Arena.js';
import { CooldownSystem } from './CooldownSystem.js';
import { InputSystem } from './InputSystem.js';
import { GrenadeSystem } from './GrenadeSystem.js';
import { GrenadeAimPreview } from './GrenadeAimPreview.js';
import { QuickActionSystem } from './QuickActionSystem.js';
import { ADS, GRENADE, PLAYER, WEAPON_IDS, WEAPON_SLOTS } from './constants.js';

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
scene.fog = new THREE.Fog(0x0a0e1a, 35, 95);

// ---------- カメラ ----------
const camera = new THREE.PerspectiveCamera(
  ADS.BASE_FOV,
  window.innerWidth / window.innerHeight,
  0.1,
  200
);
scene.add(camera);

// ---------- ライト ----------
scene.add(new THREE.AmbientLight(0x8896ad, 1.35));

const keyLight = new THREE.DirectionalLight(0xeef6ff, 2.2);
keyLight.position.set(10, 22, 10);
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

const fillLight = new THREE.PointLight(0xc0d4f0, 0.9, 65);
fillLight.position.set(-12, 10, -12);
scene.add(fillLight);

const rimLight = new THREE.PointLight(0x6a5cff, 0.9, 55);
rimLight.position.set(0, 8, -22);
scene.add(rimLight);

// ---------- マップ ----------
const gameMap = new Arena(scene);
let arenaReady = false;

// ---------- 入力・クールダウン・武器・プレイヤー ----------
const inputSystem = new InputSystem();
const cooldowns = new CooldownSystem();
const weaponState = new WeaponState();
const player = new Player(camera, scene, weaponState, gameMap);

// ---------- テストターゲット ----------
const targets = [
  new Target(scene, { x: 0, y: 2.0, z: 0 }),
  new Target(scene, { x: 10, y: 0, z: 2 }),
  new Target(scene, { x: -10, y: 0, z: -2 }),
];

// ---------- 武器システム ----------
const weapons = new Weapons(weaponState, camera, targets, gameMap, player);

// ---------- 武器ビューモデル ----------
const viewModel = new WeaponViewModel(camera);
viewModel.setVisible(weaponState.current);

// ---------- グレネード / 軌道予測 / クイックアクション ----------
const grenadeSystem = new GrenadeSystem(scene, camera, gameMap, targets, cooldowns, player);
const aimPreview = new GrenadeAimPreview(scene, camera, gameMap);
const quickActions = new QuickActionSystem(
  weaponState,
  weapons,
  grenadeSystem,
  viewModel,
  player
);

// ---------- ADS（右クリック長押し）状態管理 ----------
let rightMouseDown = false;

function shouldEnableADS() {
  if (!rightMouseDown) return false;
  if (document.pointerLockElement !== canvas) return false;
  if (player.isDead) return false;
  if (quickActions.activeType) return false;
  return weapons.canADS(weaponState.current);
}

function syncADSState() {
  const active = shouldEnableADS();
  const def = weaponState.getCurrentDef();
  const moveMult = def?.ads?.moveSpeedMultiplier ?? ADS.DEFAULT_MOVE_SPEED_MULTIPLIER;
  viewModel.setADS(active);
  player.setADS(active, moveMult);
  weapons.setADS(active, viewModel.getADSAlpha());
}

function cancelADS(immediate = false) {
  rightMouseDown = false;
  if (immediate) {
    viewModel.resetADS();
    player.setADS(false);
    weapons.setADS(false, 0);
    if (camera.fov !== ADS.BASE_FOV) {
      camera.fov = ADS.BASE_FOV;
      camera.updateProjectionMatrix();
    }
  } else {
    syncADSState();
  }
}

weaponState.onChange((nextId) => {
  if (nextId !== WEAPON_IDS.GRENADE) {
    grenadeSystem.cancelCharge();
    aimPreview.hide();
  }
  // 武器切り替え時は ADS を自動解除
  if (!weapons.canADS(nextId)) {
    cancelADS(false);
  } else {
    cancelADS(false);
  }
});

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
const weaponSlotsEl = document.getElementById('weapon-slots');
const weaponNameEl = document.getElementById('weapon-name');
const ammoMagEl = document.getElementById('ammo-mag');
const ammoReserveEl = document.getElementById('ammo-reserve');
const weaponSlotEl = document.getElementById('weapon-slot');
const reloadIndicatorEl = document.getElementById('reload-indicator');
const crosshairEl = document.getElementById('crosshair');
const hitMarkerEl = document.getElementById('hit-marker');
const damageVignette = document.getElementById('damage-vignette');
const grenadeHudEl = document.getElementById('grenade-hud');
const grenadeKeyLabelEl = document.getElementById('grenade-key-label');
const grenadeStatusEl = document.getElementById('grenade-status');
const grenadeCdFillEl = document.getElementById('grenade-cd-fill');
const grenadeChargeWrapEl = document.getElementById('grenade-charge-wrap');
const grenadeChargeFillEl = document.getElementById('grenade-charge-fill');

// ---------- Pointer Lock ----------
const pointerLockSupported = 'pointerLockElement' in document;

function requestLock() {
  if (!pointerLockSupported || startBtn.disabled) return;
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
    grenadeSystem.cancelCharge();
    aimPreview.hide();
    cancelADS(false);
    if (controlsHelp) controlsHelp.classList.add('hidden');
  }
}

document.addEventListener('pointerlockchange', onPointerLockChange);
document.addEventListener('pointerlockerror', () => {
  console.warn('[Web RIVALS] Pointer Lock に失敗しました。');
});

startBtn.disabled = true;
startBtn.textContent = 'LOADING ARENA...';
gameMap.ready.then(() => {
  for (const spawn of [PLAYER.SPAWN_POSITION, PLAYER.SPAWN_POSITION_MIRROR]) {
    const groundY = gameMap.getGroundHeight(spawn.x, spawn.z) ?? 0;
    spawn.y = groundY + PLAYER.HEIGHT;
  }
  player.position.set(
    PLAYER.SPAWN_POSITION.x,
    PLAYER.SPAWN_POSITION.y,
    PLAYER.SPAWN_POSITION.z
  );
  player.yaw = PLAYER.SPAWN_YAW;
  player.velocity.set(0, 0, 0);
  player.onGround = true;
  player._applyCameraTransform();

  for (const target of targets) {
    target.position.y = gameMap.getGroundHeight(target.position.x, target.position.z) ?? 0;
    target.group.position.y = target.position.y;
  }
  arenaReady = true;
  startBtn.disabled = false;
  startBtn.textContent = 'ENTER THE BATTLE';
}).catch((error) => {
  console.error('[Web RIVALS] Failed to load arena.stl', error);
  startBtn.textContent = 'ARENA FAILED TO LOAD';
});

startBtn.addEventListener('click', requestLock);
canvas.addEventListener('click', () => {
  if (document.pointerLockElement !== canvas && !hud.classList.contains('hidden')) {
    requestLock();
  }
});
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

// ---------- マウス ----------
document.addEventListener('mousemove', (e) => {
  if (document.pointerLockElement !== canvas) return;
  player.onMouseMove(e.movementX || 0, e.movementY || 0);
});

document.addEventListener('mousedown', (e) => {
  if (document.pointerLockElement !== canvas) return;
  if (player.isDead) return;

  const isGrenadeEquipped = weaponState.current === WEAPON_IDS.GRENADE;
  if (e.button === 0) {
    if (isGrenadeEquipped) {
      grenadeSystem.startCharge();
    } else {
      weapons.setMouseDown(true);
    }
  } else if (e.button === 2) {
    e.preventDefault();
    rightMouseDown = true;
    if (isGrenadeEquipped) {
      cancelADS(false);
      grenadeSystem.throwDrop();
    } else {
      syncADSState();
    }
  }
});

document.addEventListener('mouseup', (e) => {
  if (e.button === 0) {
    if (grenadeSystem.isCharging) {
      grenadeSystem.releaseCharge();
    }
    weapons.setMouseDown(false);
  } else if (e.button === 2) {
    rightMouseDown = false;
    syncADSState();
  }
});

// ---------- キー入力（InputSystem 経由） ----------
const playerKeyActionMap = {
  forward: 'forward',
  back: 'back',
  left: 'left',
  right: 'right',
  jump: 'jump',
  dash: 'dash',
  crouchSlide: 'slide',
};

const slotActionMap = {
  slot1: 1,
  slot2: 2,
  slot3: 3,
  slot4: 4,
};

Object.defineProperty(window, 'test', {
  configurable: true,
  get() {
    const state = {
      x: Number(player.position.x.toFixed(2)),
      y: Number(player.position.y.toFixed(2)),
      z: Number(player.position.z.toFixed(2)),
      sliding: player.slideTimer > 0,
      airSliding: player.slideTimer > 0 && !player.onGround,
      crouching: player.isCrouching,
      alive: !player.isDead,
      weapon: weaponState.current,
      ads: viewModel.isADS,
      adsAlpha: Number(viewModel.getADSAlpha().toFixed(2)),
      fov: Number(camera.fov.toFixed(1)),
      grenadeCooldown: Number(grenadeSystem.getCooldownRemaining().toFixed(2)),
      bindings: inputSystem.getBindings(),
    };
    console.info('[Web RIVALS] Player state:', state);
    return state;
  },
});

window.addEventListener('keydown', (e) => {
  const code = inputSystem.normalizeEventCode(e);
  const action = inputSystem.getActionForCode(code);

  const playerKey = action ? playerKeyActionMap[action] : null;
  if (playerKey) {
    player.setKey(playerKey, true);
    if (code === 'Space' || code === 'ControlLeft') e.preventDefault();
  }

  if (player.isDead) return;

  if (code === 'KeyT') {
    player.takeDamage(20, 'test');
    triggerDamageVignette();
    return;
  }

  if (code === 'KeyY') {
    for (const t of targets) t.reset();
    return;
  }

  if (e.repeat) return;

  const slot = action ? slotActionMap[action] : null;
  if (slot) {
    const targetWeapon = WEAPON_SLOTS[slot];
    if (targetWeapon) {
      quickActions.notifyManualWeaponSwitch();
      if (weaponState.setWeapon(targetWeapon)) {
        viewModel.setVisible(weaponState.current);
      }
    }
    return;
  }

  if (action === 'reload') {
    weapons.tryReload(performance.now() / 1000);
    return;
  }

  if (action === 'quickMelee') {
    cancelADS(false);
    quickActions.triggerQuickMelee(performance.now() / 1000);
    return;
  }

  if (action === 'quickUtility') {
    cancelADS(false);
    quickActions.triggerQuickUtility();
  }
}, { capture: true });

window.addEventListener('keyup', (e) => {
  const code = inputSystem.normalizeEventCode(e);
  const action = inputSystem.getActionForCode(code);
  const playerKey = action ? playerKeyActionMap[action] : null;
  if (playerKey) player.setKey(playerKey, false);
}, { capture: true });

window.addEventListener('blur', () => {
  player.resetInput();
  weapons.setMouseDown(false);
  grenadeSystem.cancelCharge();
  aimPreview.hide();
  cancelADS(false);
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    player.resetInput();
    weapons.setMouseDown(false);
    grenadeSystem.cancelCharge();
    aimPreview.hide();
    cancelADS(false);
  }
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

// ---------- 命中・近接演出 ----------
let hitMarkerTimer = null;
let punchTimer = null;
window.addEventListener('wr-melee', () => {
  viewModel.playPunch();
  if (!crosshairEl) return;
  crosshairEl.classList.add('punch');
  clearTimeout(punchTimer);
  punchTimer = setTimeout(() => crosshairEl.classList.remove('punch'), 140);
});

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

  if (weaponSlotsEl) {
    weaponSlotsEl.querySelectorAll('.weapon-slot-item').forEach((el) => {
      el.classList.toggle('active', el.dataset.slot === weaponState.current);
    });
  }

  // グレネード共通クールダウン表示
  const grenadeRemaining = cooldowns.getRemaining(GRENADE.COOLDOWN_ID);
  const grenadeReady = grenadeRemaining <= 0;
  const grenadeProgress = cooldowns.getProgress(GRENADE.COOLDOWN_ID);
  if (grenadeKeyLabelEl) {
    grenadeKeyLabelEl.textContent = inputSystem.getDisplayLabel('quickUtility');
  }
  if (grenadeHudEl) {
    grenadeHudEl.classList.toggle('ready', grenadeReady);
    grenadeHudEl.classList.toggle('cooling', !grenadeReady);
  }
  if (grenadeStatusEl) {
    grenadeStatusEl.textContent = grenadeReady
      ? 'READY'
      : `${grenadeRemaining.toFixed(1)}s`;
  }
  if (grenadeCdFillEl) {
    grenadeCdFillEl.style.width = `${Math.round(grenadeProgress * 100)}%`;
  }
  if (grenadeChargeWrapEl && grenadeChargeFillEl) {
    const showCharge = weaponState.current === WEAPON_IDS.GRENADE && grenadeSystem.isCharging;
    grenadeChargeWrapEl.classList.toggle('hidden', !showCharge);
    grenadeChargeFillEl.style.width = `${Math.round(grenadeSystem.getChargeRatio() * 100)}%`;
  }

  const def = weaponState.getCurrentDef();
  const ammo = weaponState.getCurrentAmmo();
  if (def) {
    if (weaponNameEl) weaponNameEl.textContent = def.label;
    if (weaponSlotEl) weaponSlotEl.textContent = 'SLOT ' + def.slot;
    if (def.melee) {
      if (ammoMagEl) {
        ammoMagEl.textContent = '—';
        ammoMagEl.classList.remove('empty');
      }
      if (ammoReserveEl) ammoReserveEl.textContent = '—';
      if (reloadIndicatorEl) reloadIndicatorEl.classList.remove('active');
    } else if (def.throwable) {
      if (ammoMagEl) {
        ammoMagEl.textContent = grenadeReady ? '1' : '0';
        ammoMagEl.classList.toggle('empty', !grenadeReady);
      }
      if (ammoReserveEl) {
        ammoReserveEl.textContent = grenadeReady ? 'READY' : `${Math.ceil(grenadeRemaining)}s`;
      }
      if (reloadIndicatorEl) reloadIndicatorEl.classList.remove('active');
    } else if (ammo) {
      if (ammoMagEl) ammoMagEl.textContent = ammo.mag;
      if (ammoReserveEl) ammoReserveEl.textContent = ammo.reserve;
      if (reloadIndicatorEl) {
        reloadIndicatorEl.classList.toggle('active', ammo.isReloading);
      }
      const out = ammo.mag <= 0 && !ammo.isReloading;
      if (ammoMagEl) ammoMagEl.classList.toggle('empty', out);
    }
  }

  if (player.isDead) {
    deathScreen.classList.remove('hidden');
    respawnCountdown.textContent = Math.ceil(player.respawnTimer);
  } else {
    deathScreen.classList.add('hidden');
  }
}

// ---------- 死亡・リスポーン連携 ----------
let wasDead = false;
function checkDeathAndRespawn() {
  if (!wasDead && player.isDead) {
    weapons.setMouseDown(false);
    grenadeSystem.cancelCharge();
    aimPreview.hide();
    quickActions.reset();
    cancelADS(true);
    viewModel.stopPunch();
  }
  if (wasDead && !player.isDead) {
    weaponState.resetAll();
    weapons.resetCombat();
    grenadeSystem.reset();
    aimPreview.reset();
    quickActions.reset();
    cooldowns.resetAll();
    cancelADS(true);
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

  if (arenaReady) {
    cooldowns.update(dt);
    player.update(dt);
    quickActions.update(dt);
    grenadeSystem.update(dt);
  }

  if (arenaReady && !player.isDead) {
    syncADSState();
    weapons.update(now, dt);
    const showPreview = weaponState.current === WEAPON_IDS.GRENADE && grenadeSystem.canThrow();
    aimPreview.update(showPreview, grenadeSystem.chargeTime, false);
  } else {
    aimPreview.hide();
    if (player.isDead) {
      weapons.setMouseDown(false);
      cancelADS(true);
      viewModel.stopPunch();
    }
  }
  viewModel.update(dt);
  weapons.setADS(shouldEnableADS(), viewModel.getADSAlpha());

  // カメラ FOV の滑らかな ADS 補間（フレームレート非依存）
  const activeDef = weaponState.getCurrentDef();
  const targetFov = shouldEnableADS()
    ? (activeDef?.ads?.fov ?? ADS.DEFAULT_FOV)
    : ADS.BASE_FOV;
  const fovLerp = 1 - Math.exp(-ADS.TRANSITION_SPEED * dt);
  if (Math.abs(camera.fov - targetFov) > 0.01) {
    camera.fov += (targetFov - camera.fov) * fovLerp;
    camera.updateProjectionMatrix();
  } else if (camera.fov !== targetFov) {
    camera.fov = targetFov;
    camera.updateProjectionMatrix();
  }
  if (crosshairEl) {
    crosshairEl.classList.toggle('ads', viewModel.getADSAlpha() > 0.5);
  }

  if (arenaReady) {
    checkDeathAndRespawn();
    updateHUD();
  }
  renderer.render(scene, camera);
}

animate();

console.log('[Web RIVALS] Phase 2-8 initialized.');
