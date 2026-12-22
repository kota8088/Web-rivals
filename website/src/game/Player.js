/* ============================================================
   Web RIVALS — Player
   Phase 2-7: Fists の2段ジャンプ、ジャンプ高、スライド距離
   ============================================================ */

import * as THREE from 'three';
import { PLAYER } from './constants.js';

export class Player {
  /**
   * @param {THREE.PerspectiveCamera} camera
   * @param {THREE.Scene} scene
   * @param {import('./WeaponState.js').WeaponState} weaponState
   * @param {import('./Arena.js').Arena} map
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
    this.yaw = PLAYER.SPAWN_YAW;
    this.pitch = 0;

    this.jumpsUsed = 0;
    this.maxJumps = this._computeMaxJumps();
    this.slideTimer = 0;
    this.slideCooldown = 0;

    this.keys = {
      forward: false,
      back: false,
      left: false,
      right: false,
      jump: false,
      dash: false,
      slide: false,
    };
    this._jumpWasPressed = false;
    this._slideWasPressed = false;

    this.sensitivity = PLAYER.MOUSE_SENSITIVITY;

    if (this.weaponState) {
      this.weaponState.onChange(() => {
        const nextMax = this._computeMaxJumps();
        if (nextMax < this.maxJumps && !this.onGround && this.jumpsUsed > 0) {
          this.jumpsUsed = PLAYER.MAX_JUMPS_FISTS;
        } else if (this.jumpsUsed > nextMax) {
          this.jumpsUsed = nextMax;
        }
        this.maxJumps = nextMax;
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
    this._slideWasPressed = false;
  }

  getJumpState() {
    if (this.isDead) return 'DEAD';
    if (this.slideTimer > 0) return 'SLIDING';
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
    this._endSlide();
    this.jumpsUsed = 0;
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
    this.slideTimer = 0;
    this.slideCooldown = 0;
    this.jumpsUsed = 0;
    this.maxJumps = this._computeMaxJumps();
    this.onGround = true;
    this.yaw = PLAYER.SPAWN_YAW;
    this.pitch = 0;
    this.resetInput();
    this._applyCameraTransform();
    console.log('[PLAYER] Respawned.');
  }

  _endSlide() {
    if (this.slideTimer <= 0) return;
    this.position.y += PLAYER.HEIGHT - PLAYER.SLIDE_HEIGHT;
    this.slideTimer = 0;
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

    this.slideCooldown = Math.max(0, this.slideCooldown - dt);
    const slidePressedEdge = this.keys.slide && !this._slideWasPressed;
    this._slideWasPressed = this.keys.slide;
    if (
      slidePressedEdge &&
      this.onGround &&
      this.slideTimer <= 0 &&
      this.slideCooldown <= 0
    ) {
      if (wish.lengthSq() === 0) wish.copy(forward);
      const horizontalSpeed = Math.hypot(this.velocity.x, this.velocity.z);
      const launch = Math.min(
        PLAYER.SLIDE_MAX_SPEED,
        Math.max(horizontalSpeed, PLAYER.SLIDE_SPEED)
      );
      this.velocity.x = wish.x * launch;
      this.velocity.z = wish.z * launch;
      this.position.y -= PLAYER.HEIGHT - PLAYER.SLIDE_HEIGHT;
      this.slideTimer = PLAYER.SLIDE_DURATION;
      this.slideCooldown = PLAYER.SLIDE_COOLDOWN;
    }

    const speed = PLAYER.WALK_SPEED * (this.keys.dash ? PLAYER.DASH_MULTIPLIER : 1.0);
    if (this.slideTimer > 0) {
      this.slideTimer = Math.max(0, this.slideTimer - dt);
      this.velocity.x += wish.x * PLAYER.SLIDE_ACCEL * dt;
      this.velocity.z += wish.z * PLAYER.SLIDE_ACCEL * dt;
      const drag = Math.exp(-PLAYER.SLIDE_DRAG * dt);
      this.velocity.x *= drag;
      this.velocity.z *= drag;
      const slideSpeed = Math.hypot(this.velocity.x, this.velocity.z);
      if (slideSpeed > PLAYER.SLIDE_MAX_SPEED) {
        const scale = PLAYER.SLIDE_MAX_SPEED / slideSpeed;
        this.velocity.x *= scale;
        this.velocity.z *= scale;
      }
      if (this.slideTimer <= 0) {
        this.position.y += PLAYER.HEIGHT - PLAYER.SLIDE_HEIGHT;
        this.slideTimer = 0;
      }
    } else {
      const targetVelX = wish.x * speed;
      const targetVelZ = wish.z * speed;
      const accel = (this.onGround ? 1.0 : PLAYER.AIR_CONTROL) * PLAYER.ACCEL;
      const t = Math.min(1, accel * dt);
      this.velocity.x += (targetVelX - this.velocity.x) * t;
      this.velocity.z += (targetVelZ - this.velocity.z) * t;
    }

    // ---- ジャンプ ----
    const jumpPressedEdge = this.keys.jump && !this._jumpWasPressed;
    this._jumpWasPressed = this.keys.jump;
    if (jumpPressedEdge && this.slideTimer > 0) this._endSlide();
    if (jumpPressedEdge && this.jumpsUsed < this.maxJumps) {
      const isFirstJump = this.jumpsUsed === 0;
      this.velocity.y = isFirstJump ? PLAYER.JUMP_VELOCITY : PLAYER.DOUBLE_JUMP_VELOCITY;
      this.jumpsUsed += 1;
      this.onGround = false;
    }

    // ---- 重力 ----
    this.velocity.y -= PLAYER.GRAVITY * dt;
    if (this.velocity.y < -PLAYER.MAX_FALL_SPEED) this.velocity.y = -PLAYER.MAX_FALL_SPEED;

    // ---- 移動・衝突 ----
    const bodyHeight = this.slideTimer > 0 ? PLAYER.SLIDE_HEIGHT : PLAYER.HEIGHT;
    this._moveAxis('x', this.velocity.x * dt, bodyHeight);
    this._moveAxis('z', this.velocity.z * dt, bodyHeight);
    this._moveAxis('y', this.velocity.y * dt, bodyHeight);

    // ---- 地面判定（地形対応） ----
    const feetY = this.position.y - bodyHeight;
    const groundY = this.map
      ? this.map.getGroundHeightForPlayer(
        this.position.x,
        this.position.z,
        feetY + (this.onGround ? PLAYER.STEP_HEIGHT : 0)
      )
      : 0;

    if (feetY <= groundY + 0.01) {
      // 地面に接地
      this.position.y = groundY + bodyHeight;
      this.velocity.y = 0;
      this.onGround = true;
      this.jumpsUsed = 0;
    } else {
      this.onGround = false;
      if (this.slideTimer > 0 && feetY > (groundY ?? -Infinity) + 0.2) {
        this._endSlide();
      }
    }

    // ---- 落下リスポーン ----
    if (this.position.y < PLAYER.FALL_RESPAWN_Y) {
      this.takeDamage(this.hp, 'fall');
    }

    this._applyCameraTransform();
  }

  _moveAxis(axis, amount, bodyHeight = PLAYER.HEIGHT) {
    if (Math.abs(amount) < 0.0001) return;

    const r = PLAYER.RADIUS;
    const steps = Math.max(1, Math.ceil(Math.abs(amount) / Math.max(r * 0.4, 0.08)));
    const stepAmount = amount / steps;

    for (let i = 0; i < steps; i++) {
      const previous = this.position[axis];
      const previousFeet = this.position.y - bodyHeight;
      const previousX = this.position.x;
      const previousZ = this.position.z;
      this.position[axis] += stepAmount;

      if (axis === 'x' || axis === 'z') {
        if (this.map?.blocksRampSideEntry(previousX, previousZ, this.position.x, this.position.z)) {
          this.position[axis] = previous;
          this.velocity[axis] = 0;
          return;
        }
        const candidateGround = this.map
          ? this.map.getGroundHeightForPlayer(
            this.position.x,
            this.position.z,
            previousFeet + (this.onGround ? PLAYER.STEP_HEIGHT : 0)
          )
          : 0;
        if (this.onGround && candidateGround > previousFeet + 0.01) {
          this.position.y = candidateGround + bodyHeight;
        }
      }

      const minY = this.position.y - bodyHeight + 0.05;
      const maxY = this.position.y - 0.05;
      const playerBox = new THREE.Box3(
        new THREE.Vector3(this.position.x - r, minY, this.position.z - r),
        new THREE.Vector3(this.position.x + r, maxY, this.position.z + r)
      );

      if (this.map && this.map.intersects(playerBox)) {
        this.position[axis] = previous;
        if (axis === 'x' || axis === 'z') this.position.y = previousFeet + bodyHeight;
        this.velocity[axis] = 0;
        if (axis === 'y' && stepAmount < 0) {
          this.onGround = true;
          this.jumpsUsed = 0;
        } else if (axis === 'y' && stepAmount > 0) {
          this.velocity.y = 0;
        }
        return;
      }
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