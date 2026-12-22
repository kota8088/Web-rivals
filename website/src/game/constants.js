/* ============================================================
   Web RIVALS — Game Constants
   Phase 2-7: Fists・ジャンプ高・スライド距離
   ============================================================ */

export const PLAYER = {
  MAX_HP: 150,
  RESPAWN_DELAY_MS: 3000,

  WALK_SPEED: 6.0,
  DASH_MULTIPLIER: 1.7,
  ACCEL: 40.0,
  AIR_CONTROL: 0.6,

  // 通常ジャンプの頂点上昇を直前（1.5倍 / 実測 1.44m）から約20%引き上げ（理論 1.80m / 1.5 * 1.2 = 1.8）。
  // こぶし2段ジャンプも同じ比率で引き上げ、重力と落下上限は維持する。
  JUMP_VELOCITY: 6 * Math.sqrt(1.8),
  DOUBLE_JUMP_VELOCITY: 5.2 * Math.sqrt(1.8),
  GRAVITY: 18.0,
  MAX_JUMPS_DEFAULT: 1,
  MAX_JUMPS_FISTS: 2,
  MAX_FALL_SPEED: 25.0,

  HEIGHT: 1.7,
  RADIUS: 0.4,
  SLIDE_HEIGHT: 1.2,
  // 前進スライドの実測距離 5.10m を約 2 倍にする。上限で加速の積み増しを止める。
  SLIDE_SPEED: 11.2,
  SLIDE_MAX_SPEED: 13.0,
  SLIDE_ACCEL: 3.4,
  SLIDE_DRAG: 0.9,
  SLIDE_DURATION: 1.25,
  SLIDE_COOLDOWN: 1.5,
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
    label: 'FISTS',
    slot: 3,
    melee: true,
    magSize: 0,
    reserveMax: 0,
    headDamage: 30,
    bodyDamage: 30,
    fireInterval: 0.5,
    auto: true,
    reloadTime: 0,
    recoil: 0,
    range: 2.3,
    meleeDot: 0.2,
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