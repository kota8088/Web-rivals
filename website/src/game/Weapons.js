/* ============================================================
   Web RIVALS — Weapons
   Phase 2-5: 射撃・リロード・Raycaster命中判定
   Phase 2-6: 自動リロード対応
   ============================================================ */

import * as THREE from 'three';
import { WEAPON_IDS, WEAPONS } from './constants.js';

export class Weapons {
  /**
   * @param {import('./WeaponState.js').WeaponState} weaponState
   * @param {THREE.Camera} camera
   * @param {import('./Target.js').Target[]} targets
   */
  constructor(weaponState, camera, targets, map = null) {
    this.weaponState = weaponState;
    this.camera = camera;
    this.targets = targets;
    this.map = map;
    this.isMeleeAttacking = false;

    this.raycaster = new THREE.Raycaster();
    this.center = new THREE.Vector2(0, 0); // 画面中央

    this.lastFireTime = 0;
    this.mouseDown = false;
    this.mouseDownEdge = false; // 押した瞬間
  }

  setMouseDown(down) {
    if (down && !this.mouseDown) {
      this.mouseDownEdge = true;
    }
    this.mouseDown = down;
  }

  /** Rキーまたは自動リロード要求 */
  tryReload(now) {
    const ammo = this.weaponState.getCurrentAmmo();
    const def = this.weaponState.getCurrentDef();
    if (!ammo || !def) return false;
    if (ammo.isReloading) return false;
    if (ammo.mag >= def.magSize) return false;
    if (ammo.reserve <= 0) return false;

    ammo.isReloading = true;
    ammo.reloadEndTime = now + def.reloadTime;
    return true;
  }

  /** 毎フレーム更新。now は performance.now()/1000 */
  update(now, dt) {
    // リロード完了判定
    const ammo = this.weaponState.getCurrentAmmo();
    const def = this.weaponState.getCurrentDef();
    if (ammo && def && ammo.isReloading && now >= ammo.reloadEndTime) {
      const need = def.magSize - ammo.mag;
      const take = Math.min(need, ammo.reserve);
      ammo.mag += take;
      ammo.reserve -= take;
      ammo.isReloading = false;
    }

    // 射撃・近接攻撃処理
    if (this.mouseDown || this.mouseDownEdge) {
      this._tryFire(now);
    }

    // エッジ消費
    this.mouseDownEdge = false;

    // ターゲット更新
    for (const t of this.targets) t.update(dt);
  }

  _tryFire(now) {
    const ammo = this.weaponState.getCurrentAmmo();
    const def = this.weaponState.getCurrentDef();
    if (!def) return;

    if (def.id === WEAPON_IDS.FISTS) {
      this._tryMelee(now);
      return;
    }

    if (!ammo) return;
    if (ammo.isReloading) return;
    if (ammo.mag <= 0) {
      // 弾切れ状態でトリガーを引いた場合も自動リロードを試みる
      if (ammo.reserve > 0) this.tryReload(now);
      return;
    }

    // 連射/セミオート判定
    if (!def.auto && !this.mouseDownEdge) return;

    // 連射間隔
    if (now - this.lastFireTime < def.fireInterval) return;
    this.lastFireTime = now;

    // 弾消費
    ammo.mag -= 1;

    // Raycaster 発射
    this.raycaster.setFromCamera(this.center, this.camera);

    // 生存ターゲットのメッシュを収集
    const meshes = [];
    for (const t of this.targets) {
      if (t.alive) meshes.push(...t.hitMeshes);
    }

    const hits = this.raycaster.intersectObjects(meshes, false);
    if (hits.length > 0) {
      const hit = hits[0];
      const data = hit.object.userData;
      if (data && data.target) {
        const result = data.target.applyHit(
          !!data.isHead,
          def.headDamage,
          def.bodyDamage
        );
        this._emitHitFeedback(result);
      }
    }

    // ★ 自動リロード：マガジンが0になったら開始（予備弾がある場合）
    if (ammo.mag <= 0 && !ammo.isReloading && ammo.reserve > 0) {
      this.tryReload(now);
    }
  }

  _emitHitFeedback(result) {
    const ev = new CustomEvent('wr-hit', { detail: result });
    window.dispatchEvent(ev);
  }

  _tryMelee(now) {
    const def = this.weaponState.getCurrentDef();
    if (!def || def.id !== WEAPON_IDS.FISTS) return;
    if (!def.auto && !this.mouseDownEdge) return;
    if (now - this.lastFireTime < def.fireInterval) return;
    this.lastFireTime = now;
    this.isMeleeAttacking = true;
    window.dispatchEvent(new CustomEvent('wr-melee-swing'));

    this.raycaster.setFromCamera(this.center, this.camera);
    this.raycaster.far = def.meleeRange;

    const blockers = this.map?.mesh ? [this.map.mesh] : [];
    const meshes = [];
    for (const target of this.targets) {
      if (target.alive) meshes.push(...target.hitMeshes);
    }

    const hits = this.raycaster.intersectObjects([...blockers, ...meshes], false);
    if (hits.length === 0) return;

    const hit = hits[0];
    if (!hit.object.userData?.target) return;

    const target = hit.object.userData.target;
    if (!this.targets.includes(target) || !target.alive) return;

    const worldHit = hit.point;
    const toTarget = worldHit.clone().sub(this.camera.position);
    if (toTarget.length() > def.meleeRange) return;

    const forward = new THREE.Vector3();
    this.camera.getWorldDirection(forward);
    if (forward.dot(toTarget.normalize()) < 0.25) return;

    const result = target.applyHit(false, def.headDamage, def.bodyDamage);
    this._emitHitFeedback(result);
  }

  resetForRespawn() {
    this.lastFireTime = 0;
    this.mouseDown = false;
    this.mouseDownEdge = false;
    this.isMeleeAttacking = false;
  }
}