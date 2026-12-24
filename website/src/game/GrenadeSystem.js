/* ============================================================
   Web RIVALS — GrenadeSystem
   Phase 2-8: グレネード投擲・バウンド物理・停止後3秒爆発・ダメージ判定
   ============================================================ */

import * as THREE from 'three';
import { GRENADE } from './constants.js';

const FIXED_STEP = GRENADE.PREVIEW_STEP; // 1 / 60（予測軌道と一致させる）

const _tmpVec = new THREE.Vector3();
const _tmpPos = new THREE.Vector3();
const _tmpVel = new THREE.Vector3();
const _tmpOrigin = new THREE.Vector3();
const _tmpForward = new THREE.Vector3();
const _tmpSeg = new THREE.Vector3();
const _tmpClosest = new THREE.Vector3();
const _tmpCenter = new THREE.Vector3();
const _tmpRay = new THREE.Raycaster();

/**
 * 1固定ステップのグレネード物理を進める（実挙動と軌道予測で共有）。
 *
 * @param {THREE.Vector3} position
 * @param {THREE.Vector3} velocity
 * @param {number} dt
 * @param {import('./Arena.js').Arena | null} arena
 * @param {{ stopConfirmTimer?: number, stopped?: boolean, bounced?: boolean }} state
 * @returns {{ bounced: boolean, bouncePoints: THREE.Vector3[], onSurface: boolean }}
 */
export function stepGrenadePhysics(position, velocity, dt, arena, state = {}) {
  const bouncePoints = [];
  let bounced = false;
  let onSurface = false;

  if (state.stopped) {
    velocity.set(0, 0, 0);
    return { bounced: false, bouncePoints, onSurface: true };
  }

  // 重力適用
  velocity.y -= GRENADE.GRAVITY * dt;

  let remaining = 1.0;
  const maxSubHits = 3;

  for (let sub = 0; sub < maxSubHits && remaining > 1e-4; sub++) {
    const start = _tmpOrigin.copy(position);
    const end = _tmpPos.copy(position).addScaledVector(velocity, dt * remaining);

    const hit = arena?.findFirstSurfaceHit
      ? arena.findFirstSurfaceHit(start, end, GRENADE.RADIUS)
      : fallbackFloorHit(start, end, GRENADE.RADIUS);

    if (!hit) {
      position.copy(end);
      break;
    }

    // 衝突面直前へ移動
    position.copy(hit.center).addScaledVector(hit.normal, 0.002);
    bouncePoints.push(position.clone());

    const vn = velocity.dot(hit.normal);
    if (vn < 0) {
      // 法線方向と接線方向へ分解してバウンド & 摩擦減衰
      const normalVel = _tmpVec.copy(hit.normal).multiplyScalar(vn);
      const tangentVel = velocity.clone().sub(normalVel);

      const isFloorLike = hit.normal.y > 0.5;
      const bounceSpeed = -vn * GRENADE.RESTITUTION;
      if (isFloorLike && bounceSpeed < 0.7) {
        // 小さな縦跳ねは吸収して床に落ち着かせる
        velocity.copy(tangentVel).multiplyScalar(Math.exp(-GRENADE.ROLL_DRAG * dt));
        onSurface = true;
      } else {
        velocity.copy(tangentVel).multiplyScalar(GRENADE.FRICTION);
        velocity.addScaledVector(hit.normal, bounceSpeed);
        bounced = true;
        if (isFloorLike) onSurface = true;
      }
    } else if (hit.normal.y > 0.5) {
      onSurface = true;
    }

    remaining *= Math.max(0, 1 - hit.t);
    if (remaining < 1e-3) break;
  }

  // 水平面上で低速になったら停止確認タイマーを進める
  const speed = velocity.length();
  if (onSurface && speed < GRENADE.STOP_SPEED) {
    state.stopConfirmTimer = (state.stopConfirmTimer ?? 0) + dt;
    if (state.stopConfirmTimer >= GRENADE.STOP_CONFIRM_TIME) {
      state.stopped = true;
      velocity.set(0, 0, 0);
    }
  } else {
    state.stopConfirmTimer = 0;
  }

  return { bounced, bouncePoints, onSurface };
}

function fallbackFloorHit(start, end, radius) {
  const dy = end.y - start.y;
  if (start.y >= radius && end.y < radius && dy < -1e-6) {
    const t = Math.max(0, Math.min(1, (start.y - radius) / -dy));
    const center = new THREE.Vector3().lerpVectors(start, end, t);
    return { t, center, normal: new THREE.Vector3(0, 1, 0) };
  }
  if (start.y < radius && dy <= 0) {
    return {
      t: 0,
      center: new THREE.Vector3(start.x, radius, start.z),
      normal: new THREE.Vector3(0, 1, 0),
    };
  }
  return null;
}

/**
 * 長押しチャージ時間から投擲速度を計算する。
 * 長押しするほど投擲距離が短くなる仕様。
 * @param {number} chargeTime
 * @returns {number}
 */
export function computeGrenadeThrowSpeed(chargeTime) {
  const t = Math.min(1, Math.max(0, chargeTime / GRENADE.MAX_CHARGE_TIME));
  const baseSpeed = GRENADE.MAX_THROW_SPEED + (GRENADE.MIN_THROW_SPEED - GRENADE.MAX_THROW_SPEED) * t;
  return baseSpeed * (GRENADE.RANGE_SCALE ?? 1.0);
}

/**
 * カメラの向きと投擲速度から初期速度ベクトルを計算する。
 * @param {THREE.Camera} camera
 * @param {number} speed
 * @param {boolean} [isDrop] 右クリックによる足元投擲
 * @returns {THREE.Vector3}
 */
export function computeGrenadeLaunchVelocity(camera, speed, isDrop = false) {
  camera.updateMatrixWorld(true);
  camera.getWorldDirection(_tmpForward);

  if (isDrop) {
    // 足元へ軽く落とす投擲
    const horiz = new THREE.Vector3(_tmpForward.x, 0, _tmpForward.z);
    if (horiz.lengthSq() > 1e-6) horiz.normalize();
    return new THREE.Vector3(
      horiz.x * speed,
      -0.8,
      horiz.z * speed
    );
  }

  const dir = _tmpForward.clone();
  dir.y += GRENADE.UPWARD_BIAS;
  dir.normalize();
  return dir.multiplyScalar(speed);
}

/**
 * カメラ位置から投擲開始位置を計算する（壁の向こうへ生成しないよう配慮）。
 * @param {THREE.Camera} camera
 * @param {import('./Arena.js').Arena | null} arena
 * @param {boolean} [isDrop]
 * @returns {THREE.Vector3}
 */
export function computeGrenadeOrigin(camera, arena = null, isDrop = false) {
  camera.updateMatrixWorld(true);
  const eye = new THREE.Vector3();
  camera.getWorldPosition(eye);
  camera.getWorldDirection(_tmpForward);

  const offsetDist = isDrop ? 0.45 : 0.6;
  const desired = eye.clone().addScaledVector(_tmpForward, offsetDist);
  if (isDrop) {
    desired.y -= 0.45;
  } else {
    desired.y -= 0.08;
  }

  if (arena?.findFirstSurfaceHit) {
    const hit = arena.findFirstSurfaceHit(eye, desired, GRENADE.RADIUS);
    if (hit) {
      return hit.center.addScaledVector(hit.normal, 0.02);
    }
  }
  return desired;
}

export class GrenadeSystem {
  /**
   * @param {THREE.Scene | null} scene
   * @param {THREE.Camera} camera
   * @param {import('./Arena.js').Arena | null} arena
   * @param {import('./Target.js').Target[]} targets
   * @param {import('./CooldownSystem.js').CooldownSystem} cooldownSystem
   * @param {import('./Player.js').Player} player
   */
  constructor(scene, camera, arena, targets, cooldownSystem, player) {
    this.scene = scene;
    this.camera = camera;
    this.arena = arena;
    this.targets = targets;
    this.cooldownSystem = cooldownSystem;
    this.player = player;

    /** @type {Array<object>} */
    this.grenades = [];
    /** @type {Array<object>} */
    this.effects = [];

    this.isCharging = false;
    this.chargeTime = 0;

    this._bodyGeo = new THREE.SphereGeometry(GRENADE.RADIUS, 14, 12);
    this._bodyMat = new THREE.MeshStandardMaterial({
      color: 0x26344a,
      emissive: 0x00b4ff,
      emissiveIntensity: 0.45,
      roughness: 0.35,
      metalness: 0.65,
    });
    this._armedMat = new THREE.MeshStandardMaterial({
      color: 0x3b1f24,
      emissive: 0xff5a36,
      emissiveIntensity: 0.9,
      roughness: 0.3,
      metalness: 0.55,
    });
  }

  /** クールダウンが明けていて投げられるか */
  canThrow() {
    if (this.player?.isDead) return false;
    return this.cooldownSystem.isReady(GRENADE.COOLDOWN_ID);
  }

  /** 残りクールダウン秒数 */
  getCooldownRemaining() {
    return this.cooldownSystem.getRemaining(GRENADE.COOLDOWN_ID);
  }

  /** 左クリック長押し開始 */
  startCharge() {
    if (!this.canThrow()) return false;
    this.isCharging = true;
    this.chargeTime = 0;
    return true;
  }

  /** 左クリック離しで投擲 */
  releaseCharge() {
    if (!this.isCharging) return false;
    const speed = computeGrenadeThrowSpeed(this.chargeTime);
    this.isCharging = false;
    this.chargeTime = 0;
    return this.throwWithSpeed(speed, false);
  }

  /** チャージキャンセル（武器切替・死亡時など） */
  cancelCharge() {
    this.isCharging = false;
    this.chargeTime = 0;
  }

  /** 右クリックによる足元投擲 */
  throwDrop() {
    this.cancelCharge();
    return this.throwWithSpeed(GRENADE.DROP_SPEED, true);
  }

  /** Quick Utility (G) による通常距離・即時投擲 */
  throwQuick() {
    this.cancelCharge();
    return this.throwWithSpeed(GRENADE.MAX_THROW_SPEED * (GRENADE.RANGE_SCALE ?? 1.0), false);
  }

  /**
   * 指定速度で投擲する（全投擲方法で共通クールダウン 15 秒を使用）
   * @param {number} speed
   * @param {boolean} [isDrop]
   * @returns {boolean}
   */
  throwWithSpeed(speed, isDrop = false) {
    if (!this.canThrow()) return false;
    const origin = computeGrenadeOrigin(this.camera, this.arena, isDrop);
    const velocity = computeGrenadeLaunchVelocity(this.camera, speed, isDrop);
    return this.spawnGrenade(origin, velocity, this.player);
  }

  /**
   * 任意の位置・初速からグレネードを生成する（テストからも利用可能）
   * @param {THREE.Vector3} origin
   * @param {THREE.Vector3} velocity
   * @param {object} owner
   * @returns {boolean}
   */
  spawnGrenade(origin, velocity, owner = this.player) {
    if (!this.cooldownSystem.isReady(GRENADE.COOLDOWN_ID)) return false;

    this.cooldownSystem.start(GRENADE.COOLDOWN_ID, GRENADE.COOLDOWN);

    let mesh = null;
    if (this.scene) {
      mesh = new THREE.Mesh(this._bodyGeo, this._bodyMat);
      mesh.position.copy(origin);
      mesh.castShadow = true;
      this.scene.add(mesh);
    }

    this.grenades.push({
      position: origin.clone(),
      velocity: velocity.clone(),
      owner,
      mesh,
      stopped: false,
      stopConfirmTimer: 0,
      fuseRemaining: GRENADE.FUSE_AFTER_STOP,
      flightTime: 0,
      accumulator: 0,
      directHitTargets: new Set(),
      exploded: false,
    });

    this._emit(new CustomEvent('wr-grenade-throw', { detail: { origin: origin.clone() } }));
    return true;
  }

  /** 毎フレーム更新 */
  update(dt) {
    if (this.isCharging) {
      if (!this.canThrow()) {
        this.cancelCharge();
      } else {
        this.chargeTime = Math.min(GRENADE.MAX_CHARGE_TIME, this.chargeTime + dt);
      }
    }

    // グレネード物理・起爆更新（予測軌道と同じ FIXED_STEP 固定刻み）
    for (let i = this.grenades.length - 1; i >= 0; i--) {
      const g = this.grenades[i];
      g.accumulator += dt;

      while (g.accumulator >= FIXED_STEP && !g.exploded) {
        g.accumulator -= FIXED_STEP;
        this._stepOneGrenade(g, FIXED_STEP);
      }

      if (g.mesh) {
        g.mesh.position.copy(g.position);
        if (g.stopped) {
          const blink = Math.sin((GRENADE.FUSE_AFTER_STOP - g.fuseRemaining) * 18) > 0;
          g.mesh.material = blink ? this._armedMat : this._bodyMat;
        }
      }

      if (g.exploded) {
        if (g.mesh && this.scene) this.scene.remove(g.mesh);
        this.grenades.splice(i, 1);
      }
    }

    // 爆発エフェクト更新
    for (let i = this.effects.length - 1; i >= 0; i--) {
      const fx = this.effects[i];
      fx.elapsed += dt;
      const p = Math.min(1, fx.elapsed / fx.duration);
      const scale = 0.25 + (GRENADE.EXPLOSION_RADIUS * p);
      fx.sphere.scale.setScalar(scale);
      fx.sphere.material.opacity = 0.55 * (1 - p);
      fx.ring.scale.setScalar(0.25 + GRENADE.EXPLOSION_RADIUS * p * 1.05);
      fx.ring.material.opacity = 0.85 * (1 - p);
      if (p >= 1) {
        if (this.scene) {
          this.scene.remove(fx.sphere);
          this.scene.remove(fx.ring);
        }
        fx.sphere.geometry.dispose();
        fx.sphere.material.dispose();
        fx.ring.geometry.dispose();
        fx.ring.material.dispose();
        this.effects.splice(i, 1);
      }
    }
  }

  _stepOneGrenade(g, dt) {
    if (!g.stopped) {
      g.flightTime += dt;
      const prevPos = _tmpPos.copy(g.position);

      stepGrenadePhysics(g.position, g.velocity, dt, this.arena, g);

      // 飛行中の直接命中判定（Body: 1 / Head: 2）
      this._checkDirectHits(g, prevPos, g.position);

      // 停止前は絶対に起爆しない（異常長時間滞空のみ安全停止）
      if (g.flightTime >= GRENADE.MAX_FLIGHT_TIME && !g.stopped) {
        g.stopped = true;
        g.velocity.set(0, 0, 0);
      }
      return;
    }

    // 停止した位置から3秒後に爆発
    g.fuseRemaining -= dt;
    if (g.fuseRemaining <= 0) {
      this._explode(g);
    }
  }

  _checkDirectHits(g, prevPos, nextPos) {
    if (!this.targets || this.targets.length === 0) return;

    _tmpSeg.subVectors(nextPos, prevPos);
    const segLen = _tmpSeg.length();

    for (const target of this.targets) {
      if (!target.alive || g.directHitTargets.has(target)) continue;
      target.group?.updateMatrixWorld?.(true);

      // 頭部優先で直接命中をチェック
      const orderedMeshes = [...target.hitMeshes].sort(
        (a, b) => Number(!!b.userData?.isHead) - Number(!!a.userData?.isHead)
      );

      for (const mesh of orderedMeshes) {
        if (segLen > 1e-5) {
          _tmpRay.set(prevPos, _tmpSeg.clone().multiplyScalar(1 / segLen));
          _tmpRay.near = 0;
          _tmpRay.far = segLen + GRENADE.RADIUS;
          const hits = _tmpRay.intersectObject(mesh, false);
          if (hits.length > 0) {
            this._applyDirectHit(g, target, !!mesh.userData?.isHead, hits[0].face?.normal);
            break;
          }
        } else {
          mesh.getWorldPosition(_tmpCenter);
          if (_tmpCenter.distanceTo(nextPos) <= 0.5 + GRENADE.RADIUS) {
            this._applyDirectHit(g, target, !!mesh.userData?.isHead, null);
            break;
          }
        }
      }
    }
  }

  _applyDirectHit(g, target, isHead, localNormal) {
    g.directHitTargets.add(target);
    const result = target.applyHit(
      isHead,
      GRENADE.DIRECT_HEAD_DAMAGE,
      GRENADE.DIRECT_BODY_DAMAGE
    );
    this._emit(new CustomEvent('wr-hit', { detail: result }));

    // 直接命中時の軽い跳ね返り
    if (localNormal) {
      const n = localNormal.clone().normalize();
      const vn = g.velocity.dot(n);
      if (vn < 0) {
        g.velocity.addScaledVector(n, -(1 + GRENADE.RESTITUTION) * vn);
        g.velocity.multiplyScalar(0.8);
      }
    } else {
      g.velocity.multiplyScalar(-0.35);
    }
  }

  _explode(g) {
    g.exploded = true;
    const center = g.position.clone();

    // 1. 敵への爆風ダメージ処理（距離減衰なし・一律 75 / 投げた本人は対象外）
    const hitCount = this._applyExplosionDamageToEnemies(center, g.owner);

    // 2. 投げた本人への爆風ノックバック処理（ダメージは一切与えない）
    const selfKnockedBack = this._applySelfKnockback(center, g.owner);

    this._spawnExplosionEffect(center);
    this._emit(new CustomEvent('wr-grenade-explode', {
      detail: {
        position: center,
        radius: GRENADE.EXPLOSION_RADIUS,
        damage: GRENADE.EXPLOSION_DAMAGE,
        hitCount,
        selfDamaged: false,
        selfKnockedBack,
      },
    }));
  }

  _applyExplosionDamageToEnemies(center, owner) {
    let hitCount = 0;
    for (const target of this.targets || []) {
      if (!target.alive) continue;
      if (target === owner) continue;

      target.group?.updateMatrixWorld?.(true);
      const bodyMesh = target.bodyMesh ?? target.hitMeshes?.[0];
      if (bodyMesh) {
        bodyMesh.getWorldPosition(_tmpClosest);
      } else {
        _tmpClosest.set(target.position.x, target.position.y, target.position.z);
      }
      const dist = _tmpClosest.distanceTo(center);
      if (dist <= GRENADE.EXPLOSION_RADIUS) {
        const result = target.applyHit(
          false,
          GRENADE.EXPLOSION_DAMAGE,
          GRENADE.EXPLOSION_DAMAGE
        );
        hitCount += 1;
        this._emit(new CustomEvent('wr-hit', { detail: result }));
      }
    }
    return hitCount;
  }

  _applySelfKnockback(center, owner) {
    if (!owner || owner.isDead || !owner.position || !owner.velocity) return false;
    const radius = GRENADE.SELF_KNOCKBACK_RADIUS ?? GRENADE.EXPLOSION_RADIUS;
    const bodyHeight = owner.currentHeight ?? 1.7;
    const ownerCenter = _tmpClosest.set(
      owner.position.x,
      owner.position.y - bodyHeight * 0.5,
      owner.position.z
    );

    const delta = ownerCenter.clone().sub(center);
    const dist = delta.length();
    if (dist > radius) return false;

    const falloff = 1 - Math.min(1, dist / radius) * (1 - GRENADE.SELF_KNOCKBACK_MIN_SCALE);
    const horiz = new THREE.Vector3(delta.x, 0, delta.z);
    if (horiz.lengthSq() > 1e-6) {
      horiz.normalize();
    }

    const impulse = new THREE.Vector3(
      horiz.x * GRENADE.SELF_KNOCKBACK_SPEED * falloff,
      GRENADE.SELF_KNOCKBACK_UP_SPEED * falloff,
      horiz.z * GRENADE.SELF_KNOCKBACK_SPEED * falloff
    );

    if (typeof owner.applyKnockback === 'function') {
      owner.applyKnockback(impulse, GRENADE.SELF_KNOCKBACK_CONTROL_TIME);
    } else {
      owner.velocity.x += impulse.x;
      owner.velocity.z += impulse.z;
      owner.velocity.y = Math.max(owner.velocity.y, impulse.y);
      owner.onGround = false;
    }
    return true;
  }

  _spawnExplosionEffect(position) {
    if (!this.scene) return;

    const sphere = new THREE.Mesh(
      new THREE.SphereGeometry(1, 20, 16),
      new THREE.MeshBasicMaterial({
        color: 0xff7b3a,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
      })
    );
    sphere.position.copy(position);
    sphere.scale.setScalar(0.25);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.92, 1.0, 40),
      new THREE.MeshBasicMaterial({
        color: 0x00b4ff,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(position.x, position.y + 0.05, position.z);
    ring.scale.setScalar(0.25);

    this.scene.add(sphere, ring);
    this.effects.push({ sphere, ring, elapsed: 0, duration: 0.45 });
  }

  /** 現在のチャージ率（0〜1） */
  getChargeRatio() {
    if (!this.isCharging) return 0;
    return Math.min(1, Math.max(0, this.chargeTime / GRENADE.MAX_CHARGE_TIME));
  }

  /** 死亡・リスポーン時のリセット */
  reset() {
    this.cancelCharge();
    for (const g of this.grenades) {
      if (g.mesh && this.scene) this.scene.remove(g.mesh);
    }
    this.grenades.length = 0;

    for (const fx of this.effects) {
      if (this.scene) {
        this.scene.remove(fx.sphere);
        this.scene.remove(fx.ring);
      }
      fx.sphere.geometry.dispose();
      fx.sphere.material.dispose();
      fx.ring.geometry.dispose();
      fx.ring.material.dispose();
    }
    this.effects.length = 0;
  }

  _emit(event) {
    if (typeof window !== 'undefined' && window.dispatchEvent) {
      window.dispatchEvent(event);
    }
  }
}
