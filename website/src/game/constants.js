/* ============================================================
   Web RIVALS — Game Constants
   Phase 2-6: 地形・マップ・衝突
   ============================================================ */

export const PLAYER = {
  MAX_HP: 150,
  RESPAWN_DELAY_MS: 3000,

  WALK_SPEED: 6.0,
  DASH_MULTIPLIER: 1.7,
  ACCEL: 40.0,
  AIR_CONTROL: 0.6,

  // 旧設定 6.0 / 重力18.0 の到達高度を約1.5倍にする
  JUMP_VELOCITY: 7.35,
  DOUBLE_JUMP_VELOCITY: 6.37,
  GRAVITY: 18.0,
  MAX_JUMPS_DEFAULT: 1,
  MAX_JUMPS_FISTS: 2,
  MAX_FALL_SPEED: 25.0,

  HEIGHT: 1.7,
  RADIUS: 0.4,
  SLIDE_HEIGHT: 1.2,
  SLIDE_SPEED: 10.0,
  SLIDE_MAX_SPEED: 12.0,
  SLIDE_ACCEL: 7.0,
  SLIDE_DRAG: 1.8,
  SLIDE_DURATION: 0.7,
  SLIDE_COOLDOWN: 1.0,
  EYE_MIN_PITCH: -Math.PI / 2 + 0.05,
  EYE_MAX_PITCH: Math.PI / 2 - 0.05,

  MOUSE_SENSITIVITY: 0.0022,

  FALL_RESPAWN_Y: -20,

  // arena.stl 内の点対称スポーン地点。y は STL の地面高から設定する。
  SPAWN_POSITION: { x: -10, y: 0, z: -7 },
  SPAWN_POSITION_MIRROR: { x: 10, y: 0, z: 7 },
  SPAWN_YAW: -3 * Math.PI / 4,

  // 地面判定の許容値（段差を乗り越えられる高さ）
  STEP_HEIGHT: 0.55,
  // 登れる最大傾斜角（度）
  MAX_SLOPE_DEG: 50,
};

export const WEAPON_IDS = {
  ASSAULT: 'assault',
  PISTOL: 'pistol',
  FISTS: 'fists',
  GRENADE: 'grenade',
};

export const WEAPON_SLOTS = {
  1: WEAPON_IDS.ASSAULT,
  2: WEAPON_IDS.PISTOL,
  3: WEAPON_IDS.FISTS,
  4: WEAPON_IDS.GRENADE,
};

export const IMPLEMENTED_WEAPONS = [WEAPON_IDS.ASSAULT, WEAPON_IDS.PISTOL, WEAPON_IDS.FISTS];

export const WEAPONS = {
  [WEAPON_IDS.ASSAULT]: {
    id: WEAPON_IDS.ASSAULT,
    label: 'ASSAULT',
    slot: 1,
    magSize: 20,
    reserveMax: 100,
    headDamage: 15,
    bodyDamage: 12,
    fireInterval: 0.1,
    auto: true,
    reloadTime: 2.0,
    recoil: 0,
  },
  [WEAPON_IDS.PISTOL]: {
    id: WEAPON_IDS.PISTOL,
    label: 'PISTOL',
    slot: 2,
    magSize: 13,
    reserveMax: 91,
    headDamage: 15,
    bodyDamage: 12,
    fireInterval: 0.25,
    auto: false,
    reloadTime: 2.0,
    recoil: 0,
  },
  [WEAPON_IDS.FISTS]: {
    id: WEAPON_IDS.FISTS,
    label: 'Fists',
    slot: 3,
    weaponClass: 'Melee',
    magSize: null,
    reserveMax: null,
    bodyDamage: 30,
    headDamage: 30,
    fireInterval: 0.5,
    auto: true,
    reloadTime: 0,
    recoil: 0,
    meleeRange: 2.2,
  },
};

export const TARGET = {
  HP: 100,
  RESPAWN_TIME: 2.0,
  HEAD_RADIUS: 0.28,
  BODY_SIZE: { w: 0.7, h: 1.2, d: 0.4 },
  HEAD_Y: 1.85,
};

export const MAP = {
  SIZE: 40,
  WALL_HEIGHT: 4,
  FLOOR_Y: 0,
};