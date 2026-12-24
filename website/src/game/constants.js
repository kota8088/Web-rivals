/* ============================================================
   Web RIVALS — Game Constants
   Phase 2-8: Grenade・Quick Actions・Crouch/Slide・Arena外壁延長・壁テクスチャ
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
  CROUCH_HEIGHT: 1.25,
  CROUCH_SPEED: 3.5,
  // スライドは通常しゃがみと明確に異なる低い専用姿勢＋カメラ傾きを使用する
  SLIDE_HEIGHT: 0.92,
  SLIDE_CAMERA_ROLL: 0.085,
  POSTURE_LERP_SPEED: 14.0,
  // 前進スライドの実測距離 5.10m を約 2 倍にする。上限で加速の積み増しを止める。
  SLIDE_SPEED: 11.2,
  SLIDE_MAX_SPEED: 13.0,
  SLIDE_ACCEL: 3.4,
  SLIDE_DRAG: 0.9,
  SLIDE_DURATION: 1.25,
  SLIDE_COOLDOWN: 1.5,
  // エアスライド専用調整（地上スライドには影響させない）
  AIR_SLIDE_SPEED_BOOST: 1.35,
  AIR_SLIDE_MAX_SPEED: 17.5,
  AIR_SLIDE_ACCEL: 2.2,
  AIR_SLIDE_DRAG: 0.15,
  AIR_SLIDE_DURATION_SCALE: 0.6,
  // エアスライド中のみ重力を少し弱め、滑空しすぎない範囲で落下を緩やかにする
  AIR_SLIDE_GRAVITY_SCALE: 0.55,
  AIR_SLIDE_MAX_FALL_SPEED: 14.0,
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

export const IMPLEMENTED_WEAPONS = [
  WEAPON_IDS.ASSAULT,
  WEAPON_IDS.PISTOL,
  WEAPON_IDS.FISTS,
  WEAPON_IDS.GRENADE,
];

export const ADS = {
  BASE_FOV: 75,
  DEFAULT_FOV: 58,
  TRANSITION_SPEED: 14.0,
  DEFAULT_MOVE_SPEED_MULTIPLIER: 0.72,
  ASSAULT_ROOT_POS: { x: 0, y: -0.132, z: -0.52 },
};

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
    ads: {
      enabled: true,
      fov: 56,
      moveSpeedMultiplier: 0.72,
      hipSpread: 0.018,
      adsSpread: 0.003,
    },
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
    ads: {
      enabled: false,
    },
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
  [WEAPON_IDS.GRENADE]: {
    id: WEAPON_IDS.GRENADE,
    label: 'GRENADE',
    slot: 4,
    throwable: true,
    magSize: 1,
    reserveMax: 0,
    headDamage: 2,
    bodyDamage: 1,
    fireInterval: 0.25,
    auto: false,
    reloadTime: 0,
    recoil: 0,
  },
};

export const GRENADE = {
  COOLDOWN_ID: 'grenade',
  COOLDOWN: 15.0,
  DIRECT_BODY_DAMAGE: 1,
  DIRECT_HEAD_DAMAGE: 2,
  EXPLOSION_DAMAGE: 75,
  EXPLOSION_RADIUS: 6.0,
  FUSE_AFTER_STOP: 3.0,

  // 爆風による自分へのノックバック（ダメージは与えない）
  SELF_KNOCKBACK_RADIUS: 6.0,
  SELF_KNOCKBACK_SPEED: 13.5,
  SELF_KNOCKBACK_UP_SPEED: 7.5,
  SELF_KNOCKBACK_MIN_SCALE: 0.35,
  SELF_KNOCKBACK_CONTROL_TIME: 0.38,

  RADIUS: 0.16,
  GRAVITY: 18.0,
  // 投擲射程倍率（通常投擲・チャージ投擲・Quick Utility 共通で調整可能）
  RANGE_SCALE: 1.0,
  // 左クリック長押しするほど速度が下がり投擲距離が短くなる（44.9m から適度に短縮）
  MAX_THROW_SPEED: 26.5,
  MIN_THROW_SPEED: 7.8,
  MAX_CHARGE_TIME: 1.5,
  DROP_SPEED: 3.5,
  UPWARD_BIAS: 0.21,

  RESTITUTION: 0.45,
  FRICTION: 0.68,
  ROLL_DRAG: 4.0,
  STOP_SPEED: 0.45,
  STOP_CONFIRM_TIME: 0.12,
  MAX_FLIGHT_TIME: 12.0,

  PREVIEW_STEP: 1 / 60,
  PREVIEW_MAX_STEPS: 720,
};

export const DEFAULT_KEY_BINDINGS = {
  forward: 'KeyW',
  back: 'KeyS',
  left: 'KeyA',
  right: 'KeyD',
  jump: 'Space',
  dash: 'ShiftLeft',
  crouchSlide: 'KeyC',
  quickMelee: 'KeyF',
  quickUtility: 'KeyG',
  reload: 'KeyR',
  slot1: 'Digit1',
  slot2: 'Digit2',
  slot3: 'Digit3',
  slot4: 'Digit4',
};

export const ARENA_WALL = {
  // arena.stl の構造座標は 1.5m グリッド（y は 1.0, 2.5, 5.5, 7.0, 8.5, 10.0）
  TILE_SIZE: 1.5,
  BASE_Y: 1.0,
  OUTER_VISUAL_TOP_Y: 10.0,
  // 外壁の当たり判定のみ上方向へ延長（見た目・形状は変更しない）
  EXTENDED_COLLIDER_TOP_Y: 40.0,
  TEXTURE: {
    size: 512,
    panelsPerTile: 2,
    baseColor: '#f1f4f8',
    panelInnerColor: '#fafcff',
    lineColor: '#b7c1ce',
    crossColor: '#8d99aa',
    lineWidth: 4,
    crossWidth: 14,
    crossArm: 34,
    roughness: 0.84,
    metalness: 0.04,
  },
  // 床・坂は壁と同じ CanvasTexture を再利用し、わずかにトーンを抑えて視認性を確保
  FLOOR_SURFACE: {
    color: 0xe6ecf4,
    roughness: 0.9,
    metalness: 0.03,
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