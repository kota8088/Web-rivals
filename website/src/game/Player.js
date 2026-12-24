/* ============================================================
   Web RIVALS — Player
   Phase 2-7: Fists の2段ジャンプ、ジャンプ高、スライド距離
   Phase 2-8: Crouch / Slide / Air Slide（C / 左Ctrl）
   ============================================================ */

import * as THREE from 'three';
import { ADS, PLAYER } from './constants.js';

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

    // Crouch / Slide / Air Slide 状態（しゃがみとスライドを明確に分離）
    this.slideTimer = 0;
    this.slideCooldown = 0;
    this.isCrouching = false;
    this.posture = 'standing'; // 'standing' | 'crouching' | 'sliding' | 'air_sliding'
    this.currentHeight = PLAYER.HEIGHT;
    this.cameraRoll = 0;
    this._targetCameraRoll = 0;
    this._airSlideBoostApplied = false;
    this._slideEndGrace = false;
    this.knockbackTimer = 0;
    this.isADS = false;
    this.adsSpeedMultiplier = ADS.DEFAULT_MOVE_SPEED_MULTIPLIER;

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
    if (this.slideTimer > 0 && !this.onGround) return 'AIR_SLIDING';
    if (this.slideTimer > 0) return 'SLIDING';
    if (this.isCrouching && !this.onGround) return 'AIR_CROUCH';
    if (this.isCrouching) return 'CROUCHING';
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

  /** ADS 状態による移動速度補正を設定 */
  setADS(active, speedMultiplier = ADS.DEFAULT_MOVE_SPEED_MULTIPLIER) {
    this.isADS = !!active;
    this.adsSpeedMultiplier = speedMultiplier;
  }

  _die() {
    if (this.isDead) return;
    this.isDead = true;
    this.respawnTimer = PLAYER.RESPAWN_DELAY_MS / 1000;
    this.isADS = false;
    this.resetInput();
    this._resetPosture();
    this.jumpsUsed = 0;
    this.velocity.set(0, 0, 0);
    console.log('[PLAYER] Died. Respawning in', this.respawnTimer, 's');
  }

  respawn() {
    this.hp = this.maxHp;
    this.isDead = false;
    this.respawnTimer = 0;
    this.isADS = false;
    this.position.set(
      PLAYER.SPAWN_POSITION.x,
      PLAYER.SPAWN_POSITION.y,
      PLAYER.SPAWN_POSITION.z
    );
    this.velocity.set(0, 0, 0);
    this.slideCooldown = 0;
    this._resetPosture();
    this.jumpsUsed = 0;
    this.maxJumps = this._computeMaxJumps();
    this.onGround = true;
    this.yaw = PLAYER.SPAWN_YAW;
    this.pitch = 0;
    this.resetInput();
    this._applyCameraTransform();
    console.log('[PLAYER] Respawned.');
  }

  /** 爆風などのノックバック速度を適用する（HPダメージは与えない） */
  applyKnockback(impulse, controlTime = 0.38) {
    if (this.isDead || !impulse) return;
    this.velocity.x += impulse.x;
    this.velocity.z += impulse.z;
    if (impulse.y > 0) {
      this.velocity.y = Math.max(this.velocity.y, impulse.y);
      this.onGround = false;
    } else {
      this.velocity.y += impulse.y;
    }
    this.knockbackTimer = Math.max(this.knockbackTimer, controlTime);
  }

  /** スライド・しゃがみ・姿勢高を初期状態に戻す */
  _resetPosture() {
    if (this.currentHeight !== PLAYER.HEIGHT) {
      this.position.y += PLAYER.HEIGHT - this.currentHeight;
      this.currentHeight = PLAYER.HEIGHT;
    }
    this.slideTimer = 0;
    this.isCrouching = false;
    this.posture = 'standing';
    this.cameraRoll = 0;
    this._targetCameraRoll = 0;
    this._airSlideBoostApplied = false;
    this._slideEndGrace = false;
    this.knockbackTimer = 0;
    this.isADS = false;
    this.adsSpeedMultiplier = ADS.DEFAULT_MOVE_SPEED_MULTIPLIER;
  }

  /** 姿勢の高さを足元基準で安全に変更する */
  _setBodyHeight(nextHeight) {
    if (Math.abs(nextHeight - this.currentHeight) < 1e-6) return;
    const feetY = this.position.y - this.currentHeight;
    this.position.y = feetY + nextHeight;
    this.currentHeight = nextHeight;
  }

  _endSlide(force = false) {
    if (!force && this.slideTimer <= 0 && this.posture !== 'sliding' && this.posture !== 'air_sliding') {
      return;
    }
    this.slideTimer = 0;
    this._airSlideBoostApplied = false;
    // スライド終了時はしゃがみへ切り替えず、必ず通常の立ち姿勢へ戻す
    this.isCrouching = false;
    this.posture = 'standing';
    this._targetCameraRoll = 0;
    this._setBodyHeight(PLAYER.HEIGHT);
    // キーを押しっぱなしのまま即座にしゃがみへ誤移行しないよう離すまでガード
    this._slideEndGrace = this.keys.slide;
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

    const horizontalSpeed = Math.hypot(this.velocity.x, this.velocity.z);

    // ---- Crouch / Slide / Air Crouch 入力判定 ----
    this.slideCooldown = Math.max(0, this.slideCooldown - dt);
    const slidePressedEdge = this.keys.slide && !this._slideWasPressed;
    this._slideWasPressed = this.keys.slide;
    if (!this.keys.slide) {
      this._slideEndGrace = false;
    }

    const isMoving = wish.lengthSq() > 0 || horizontalSpeed > 0.5;
    let startedSlideThisFrame = false;

    if (
      slidePressedEdge &&
      this.onGround &&
      isMoving &&
      this.slideTimer <= 0 &&
      this.slideCooldown <= 0
    ) {
      // 地上で移動中 → Slide専用状態（通常しゃがみ処理を完全に分離・無効化）
      if (wish.lengthSq() === 0) wish.copy(forward);
      const launch = Math.min(
        PLAYER.SLIDE_MAX_SPEED,
        Math.max(horizontalSpeed, PLAYER.SLIDE_SPEED)
      );
      this.velocity.x = wish.x * launch;
      this.velocity.z = wish.z * launch;
      this.isCrouching = false;
      this.posture = 'sliding';
      this.slideTimer = PLAYER.SLIDE_DURATION;
      this.slideCooldown = PLAYER.SLIDE_COOLDOWN;
      this._airSlideBoostApplied = false;
      this._slideEndGrace = false;
      this._setBodyHeight(PLAYER.SLIDE_HEIGHT);
      startedSlideThisFrame = true;

      // スライド方向に応じたカメラの傾き（右向きなら右傾き、直進なら自然な軽傾き）
      const lateral = wish.dot(right);
      const rollSign = Math.abs(lateral) > 0.2 ? -Math.sign(lateral) : 1;
      this._targetCameraRoll = rollSign * PLAYER.SLIDE_CAMERA_ROLL;
    }

    // スライド中でなく、スライド開始フレームでも終了直後の押しっぱなしでもない場合のみ通常しゃがみ判定
    if (!startedSlideThisFrame && this.slideTimer <= 0) {
      this._targetCameraRoll = 0;
      if (this.keys.slide && !this._slideEndGrace) {
        this.isCrouching = true;
        this.posture = 'crouching';
        this._setBodyHeight(PLAYER.CROUCH_HEIGHT);
      } else {
        this.isCrouching = false;
        this.posture = 'standing';
        this._setBodyHeight(PLAYER.HEIGHT);
      }
    } else if (this.slideTimer > 0) {
      // スライド中（地上・空中とも）は通常しゃがみ状態への切替を禁止
      this.isCrouching = false;
      this.posture = this.onGround ? 'sliding' : 'air_sliding';
      this._setBodyHeight(PLAYER.SLIDE_HEIGHT);
    }

    // ---- 水平速度更新 ----
    if (this.knockbackTimer > 0) {
      this.knockbackTimer = Math.max(0, this.knockbackTimer - dt);
    }

    if (this.slideTimer > 0) {
      if (this.onGround) {
        // 通常の地上スライド（既存仕様・距離を維持）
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
      } else {
        // エアスライド：持続時間を延長し、空中移行時に速度ブースト＆低抵抗で移動距離を伸ばす
        this.slideTimer = Math.max(0, this.slideTimer - dt * PLAYER.AIR_SLIDE_DURATION_SCALE);
        if (!this._airSlideBoostApplied) {
          this._airSlideBoostApplied = true;
          const curSpeed = Math.hypot(this.velocity.x, this.velocity.z);
          if (curSpeed > 0.5) {
            const targetSpeed = Math.min(
              PLAYER.AIR_SLIDE_MAX_SPEED,
              curSpeed * PLAYER.AIR_SLIDE_SPEED_BOOST
            );
            const scale = targetSpeed / curSpeed;
            this.velocity.x *= scale;
            this.velocity.z *= scale;
          }
        }
        this.velocity.x += wish.x * PLAYER.AIR_SLIDE_ACCEL * dt;
        this.velocity.z += wish.z * PLAYER.AIR_SLIDE_ACCEL * dt;
        const airDrag = Math.exp(-PLAYER.AIR_SLIDE_DRAG * dt);
        this.velocity.x *= airDrag;
        this.velocity.z *= airDrag;
        const airSlideSpeed = Math.hypot(this.velocity.x, this.velocity.z);
        if (airSlideSpeed > PLAYER.AIR_SLIDE_MAX_SPEED) {
          const scale = PLAYER.AIR_SLIDE_MAX_SPEED / airSlideSpeed;
          this.velocity.x *= scale;
          this.velocity.z *= scale;
        }
      }
      if (this.slideTimer <= 0) {
        this._endSlide();
      }
    } else if (this.knockbackTimer > 0 && !this.onGround) {
      // ノックバック吹き飛び中は急減速せず、軽い空中制御のみ効かせる
      const drag = Math.exp(-0.8 * dt);
      this.velocity.x *= drag;
      this.velocity.z *= drag;
      this.velocity.x += wish.x * 8.0 * dt;
      this.velocity.z += wish.z * 8.0 * dt;
    } else {
      const rawSpeed = this.isCrouching && this.onGround
        ? PLAYER.CROUCH_SPEED
        : PLAYER.WALK_SPEED * (this.keys.dash ? PLAYER.DASH_MULTIPLIER : 1.0);
      const baseSpeed = this.isADS ? rawSpeed * this.adsSpeedMultiplier : rawSpeed;
      const targetVelX = wish.x * baseSpeed;
      const targetVelZ = wish.z * baseSpeed;
      const accel = (this.onGround ? 1.0 : PLAYER.AIR_CONTROL) * PLAYER.ACCEL;
      const t = Math.min(1, accel * dt);
      this.velocity.x += (targetVelX - this.velocity.x) * t;
      this.velocity.z += (targetVelZ - this.velocity.z) * t;
    }

    // ---- ジャンプ ----
    const jumpPressedEdge = this.keys.jump && !this._jumpWasPressed;
    this._jumpWasPressed = this.keys.jump;
    let suppressJump = false;

    if (jumpPressedEdge && this.slideTimer > 0) {
      const wasAirSliding = !this.onGround;
      this._endSlide();
      if (wasAirSliding) {
        // Air Slide中にジャンプキーで解除した際は新しいジャンプを発生させない
        suppressJump = true;
      }
    }

    if (jumpPressedEdge && !suppressJump && this.jumpsUsed < this.maxJumps) {
      const isFirstJump = this.jumpsUsed === 0;
      this.velocity.y = isFirstJump ? PLAYER.JUMP_VELOCITY : PLAYER.DOUBLE_JUMP_VELOCITY;
      this.jumpsUsed += 1;
      this.onGround = false;
    }

    // ---- 重力（Air Slide中のみ少し緩やかにし、終了後は通常重力へ戻す） ----
    const isAirSliding = this.slideTimer > 0 && !this.onGround;
    const gravity = isAirSliding
      ? PLAYER.GRAVITY * PLAYER.AIR_SLIDE_GRAVITY_SCALE
      : PLAYER.GRAVITY;
    const maxFallSpeed = isAirSliding
      ? PLAYER.AIR_SLIDE_MAX_FALL_SPEED
      : PLAYER.MAX_FALL_SPEED;
    this.velocity.y -= gravity * dt;
    if (this.velocity.y < -maxFallSpeed) this.velocity.y = -maxFallSpeed;

    // ---- 移動・衝突 ----
    const bodyHeight = this.currentHeight;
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

    if (groundY !== null && feetY <= groundY + 0.01) {
      // 地面に接地（Air Slide中に残り時間があればそのままスライド継続）
      this.position.y = groundY + bodyHeight;
      this.velocity.y = 0;
      this.onGround = true;
      this.jumpsUsed = 0;
      if (this.slideTimer > 0) this.posture = 'sliding';
    } else {
      // 床がなくなった場合もスライド状態と姿勢は維持し、重力のみ通常適用する
      this.onGround = false;
      if (this.slideTimer > 0) this.posture = 'air_sliding';
    }

    // ---- スライド専用カメラ傾きアニメーション（スムーズに補間） ----
    const rollLerp = Math.min(1, PLAYER.POSTURE_LERP_SPEED * dt);
    this.cameraRoll += (this._targetCameraRoll - this.cameraRoll) * rollLerp;
    if (Math.abs(this.cameraRoll) < 1e-4 && this._targetCameraRoll === 0) {
      this.cameraRoll = 0;
    }

    // ---- 落下リスポーン ----
    if (this.position.y < PLAYER.FALL_RESPAWN_Y) {
      this.takeDamage(this.hp, 'fall');
    }

    this._applyCameraTransform();
  }

  _moveAxis(axis, amount, bodyHeight = this.currentHeight) {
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
        if (this.onGround && candidateGround !== null && candidateGround > previousFeet + 0.01) {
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
    this.camera.rotation.z = this.cameraRoll;
  }
}
