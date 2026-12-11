/* ============================================================
   Web RIVALS — Player
   Phase 2-6: 地形対応の地面判定・段差処理
   ============================================================ */

import * as THREE from 'three';
import { PLAYER } from './constants.js';

export class Player {
  /**
   * @param {THREE.PerspectiveCamera} camera
   * @param {THREE.Scene} scene
   * @param {import('./WeaponState.js').WeaponState} weaponState
   * @param {import('./Map.js').Map} map
   */
  constructor(camera, scene, weaponState, map) {
    this.camera = camera;
    this.scene = scene;
    this.weaponState = weaponState;
    this.map = map;

    this.maxHp = PLAYER.MAX_HP;
    this.hp = PLAYER.MAX_HP;
    this.isDead = false;
    this.respawnTimer = 0;

    this.position = new THREE.Vector3(
      PLAYER.SPAWN_POSITION.x,
      PLAYER.SPAWN_POSITION.y,
      PLAYER.SPAWN_POSITION.z
    );
    this.velocity = new THREE.Vector3(0, 0, 0);
    this.onGround = true;
    this.yaw = 0;
    this.pitch = 0;

    this.jumpsUsed = 0;
    this.maxJumps = this._computeMaxJumps();

    this.keys = {
      forward: false,
      back: false,
      left: false,
      right: false,
      jump: false,
      dash: false,
    };
    this._jumpWasPressed = false;

    this.sensitivity = PLAYER.MOUSE_SENSITIVITY;

    if (this.weaponState) {
      this.weaponState.onChange(() => {
        this.maxJumps = this._computeMaxJumps();
        if (this.jumpsUsed > this.maxJumps) this.jumpsUsed = this.maxJumps;
      });
    }

    this._applyCameraTransform();
  }

  _computeMaxJumps() {
    if (!this.weaponState) return PLAYER.MAX_JUMPS_DEFAULT;
    return this.weaponState.isFists() ? PLAYER.MAX_JUMPS_FISTS : PLAYER.MAX_JUMPS_DEFAULT;
  }

  onMouseMove(dx, dy) {
    if (this.isDead) return;
    this.yaw -= dx * this.sensitivity;
    this.pitch -= dy * this.sensitivity;
    this.pitch = Math.max(PLAYER.EYE_MIN_PITCH, Math.min(PLAYER.EYE_MAX_PITCH, this.pitch));
  }

  setKey(name, pressed) {
    if (name in this.keys) this.keys[name] = pressed;
  }

  resetInput() {
    for (const k in this.keys) this.keys[k] = false;
    this._jumpWasPressed = false;
  }

  getJumpState() {
    if (this.isDead) return 'DEAD';
    if (this.onGround) return 'GROUNDED';
    if (this.jumpsUsed < this.maxJumps) return 'DOUBLE_JUMP_READY';
    return 'AIRBORNE';
  }

  takeDamage(amount, source = 'unknown') {
    if (this.isDead) return;
    if (amount <= 0) return;
    this.hp = Math.max(0, this.hp - amount);
    console.log(`[DAMAGE] ${amount} from ${source}, HP=${this.hp}`);
    if (this.hp <= 0) this._die();
  }

  _die() {
    if (this.isDead) return;
    this.isDead = true;
    this.respawnTimer = PLAYER.RESPAWN_DELAY_MS / 1000;
    this.resetInput();
    this.velocity.set(0, 0, 0);
    console.log('[PLAYER] Died. Respawning in', this.respawnTimer, 's');
  }

  respawn() {
    this.hp = this.maxHp;
    this.isDead = false;
    this.respawnTimer = 0;
    this.position.set(
      PLAYER.SPAWN_POSITION.x,
      PLAYER.SPAWN_POSITION.y,
      PLAYER.SPAWN_POSITION.z
    );
    this.velocity.set(0, 0, 0);
    this.jumpsUsed = 0;
    this.onGround = true;
    this.yaw = 0;
    this.pitch = 0;
    this.resetInput();
    this._applyCameraTransform();
    console.log('[PLAYER] Respawned.');
  }

  update(dt) {
    if (this.isDead) {
      this.respawnTimer -= dt;
      if (this.respawnTimer <= 0) this.respawn();
      return;
    }

    // ---- 移動方向 ----
    const forward = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));

    const wish = new THREE.Vector3();
    if (this.keys.forward) wish.add(forward);
    if (this.keys.back) wish.sub(forward);
    if (this.keys.right) wish.add(right);
    if (this.keys.left) wish.sub(right);
    if (wish.lengthSq() > 0) wish.normalize();

    const speed = PLAYER.WALK_SPEED * (this.keys.dash ? PLAYER.DASH_MULTIPLIER : 1.0);
    const targetVelX = wish.x * speed;
    const targetVelZ = wish.z * speed;

    const accel = (this.onGround ? 1.0 : PLAYER.AIR_CONTROL) * PLAYER.ACCEL;
    const t = Math.min(1, accel * dt);
    this.velocity.x += (targetVelX - this.velocity.x) * t;
    this.velocity.z += (targetVelZ - this.velocity.z) * t;

    // ---- ジャンプ ----
    const jumpPressedEdge = this.keys.jump && !this._jumpWasPressed;
    if (jumpPressedEdge && this.jumpsUsed < this.maxJumps) {
      const isFirstJump = this.jumpsUsed === 0;
      this.velocity.y = isFirstJump ? PLAYER.JUMP_VELOCITY : PLAYER.DOUBLE_JUMP_VELOCITY;
      this.jumpsUsed += 1;
      this.onGround = false;
    }
    this._jumpWasPressed = this.keys.jump;

    // ---- 重力 ----
    this.velocity.y -= PLAYER.GRAVITY * dt;
    if (this.velocity.y < -PLAYER.MAX_FALL_SPEED) this.velocity.y = -PLAYER.MAX_FALL_SPEED;

    // ---- 移動・衝突 ----
    this._moveAxis('x', this.velocity.x * dt);
    this._moveAxis('z', this.velocity.z * dt);
    this._moveAxis('y', this.velocity.y * dt);

    // ---- 地面判定（地形対応） ----
    const feetY = this.position.y - PLAYER.HEIGHT;
    const groundY = this.map
      ? this.map.getGroundHeight(this.position.x, this.position.z, feetY + PLAYER.STEP_HEIGHT)
      : 0;

    if (feetY <= groundY + 0.01) {
      // 地面に接地
      this.position.y = groundY + PLAYER.HEIGHT;
      this.velocity.y = 0;
      this.onGround = true;
      this.jumpsUsed = 0;
    } else {
      this.onGround = false;
    }

    // ---- 落下リスポーン ----
    if (this.position.y < PLAYER.FALL_RESPAWN_Y) {
      this.takeDamage(this.hp, 'fall');
    }

    this._applyCameraTransform();
  }

  _moveAxis(axis, amount) {
    if (amount === 0) return;

    const prev = this.position[axis];
    this.position[axis] += amount;

    const minY = this.position.y - PLAYER.HEIGHT + 0.1;
    const maxY = this.position.y + 0.1;
    const r = PLAYER.RADIUS;

    const playerBox = new THREE.Box3(
      new THREE.Vector3(this.position.x - r, minY, this.position.z - r),
      new THREE.Vector3(this.position.x + r, maxY, this.position.z + r)
    );

    // Map の AABB 衝突
    if (this.map && this.map.intersects(playerBox)) {
      // 段差判定：Y軸上方向への移動なら、段差が STEP_HEIGHT 以下なら乗せる
      if (axis === 'y' && amount > 0) {
        // 上方向移動中の衝突は無視（天井なし）
        return;
      }
      this.position[axis] = prev;
      this.velocity[axis] = 0;
      if (axis === 'y' && amount < 0) {
        this.onGround = true;
        this.jumpsUsed = 0;
      }
      return;
    }
  }

  _applyCameraTransform() {
    this.camera.position.copy(this.position);
    this.camera.rotation.set(0, 0, 0);
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.y = this.yaw;
    this.camera.rotation.x = this.pitch;
  }
}