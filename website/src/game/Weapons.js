/* ============================================================
   Web RIVALS — Weapons
   Phase 2-5: 射撃・リロード・Raycaster命中判定
   Phase 2-7: Fists（近接）
   ============================================================ */

import * as THREE from 'three';
import { WEAPON_IDS, WEAPONS } from './constants.js';

export class Weapons {
  /**
   * @param {import('./WeaponState.js').WeaponState} weaponState
   * @param {THREE.Camera} camera
   * @param {import('./Target.js').Target[]} targets
   * @param {import('./Arena.js').Arena | null} arena
   * @param {{ isDead?: boolean } | null} player
   */
  constructor(weaponState, camera, targets, arena = null, player = null) {
    this.weaponState = weaponState;
    this.camera = camera;
    this.targets = targets;
    this.arena = arena;
    this.player = player;

    this.raycaster = new THREE.Raycaster();
    this.center = new THREE.Vector2(0, 0); // 画面中央

    this.lastFireTime = 0;
    this.lastMeleeTime = 0;
    this.mouseDown = false;
    this.mouseDownEdge = false; // 押した瞬間
  }

  setMouseDown(down) {
    if (down && !this.mouseDown) {
      this.mouseDownEdge = true;
    }
    this.mouseDown = down;
  }

  /** 死亡・復活時に攻撃入力と間隔を初期化する */
  resetCombat() {
    this.mouseDown = false;
    this.mouseDownEdge = false;
    this.lastFireTime = 0;
    this.lastMeleeTime = 0;
  }

  /** Rキーまたは自動リロード要求 */
  tryReload(now) {
    const ammo = this.weaponState.getCurrentAmmo();
    const def = this.weaponState.getCurrentDef();
    if (!ammo || !def || def.melee) return false;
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

    // 射撃・近接。死亡中は攻撃しない。
    if (!this.player?.isDead && (this.mouseDown || this.mouseDownEdge)) {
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
    if (!def || this.player?.isDead) return;
    if (def.melee) {
      this._tryMelee(now, def);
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

    // Raycaster 発射。近接攻撃が far を短くしたままにしない。
    this.camera.updateMatrixWorld(true);
    this.raycaster.near = 0;
    this.raycaster.far = Infinity;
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

  _tryMelee(now, def) {
    if (!def.auto && !this.mouseDownEdge) return;
    if (now - this.lastMeleeTime < def.fireInterval) return;
    this.lastMeleeTime = now;
    this._emit(new CustomEvent('wr-melee'));

    this.camera.updateMatrixWorld(true);
    const origin = new THREE.Vector3();
    this.camera.getWorldPosition(origin);
    const forward = new THREE.Vector3();
    this.camera.getWorldDirection(forward);

    const range = def.range ?? 2.3;
    const minDot = def.meleeDot ?? 0.2;
    let best = null;

    for (const target of this.targets) {
      if (!target.alive) continue;
      target.group.updateMatrixWorld(true);
      for (const mesh of target.hitMeshes) {
        const center = new THREE.Vector3();
        mesh.getWorldPosition(center);
        const toCenter = center.sub(origin);
        const dist = toCenter.length();
        if (dist < 1e-4) continue;
        const dir = toCenter.multiplyScalar(1 / dist);
        if (dir.dot(forward) < minDot) continue;

        this.raycaster.set(origin, dir);
        this.raycaster.near = 0;
        this.raycaster.far = range;
        const hits = this.raycaster.intersectObject(mesh, false);
        if (hits.length === 0 || hits[0].distance > range) continue;
        if (this._arenaBlocks(origin, dir, hits[0].distance)) continue;
        if (!best || hits[0].distance < best.distance) {
          best = {
            target,
            isHead: !!mesh.userData.isHead,
            distance: hits[0].distance,
          };
        }
      }
    }

    if (!best) return;
    const result = best.target.applyHit(best.isHead, def.headDamage, def.bodyDamage);
    this._emitHitFeedback(result);
  }

  _arenaBlocks(origin, dir, distance) {
    const mesh = this.arena?.mesh;
    if (!mesh) return false;
    mesh.updateMatrixWorld(true);
    this.raycaster.set(origin, dir);
    this.raycaster.near = 0;
    this.raycaster.far = distance;
    const hits = this.raycaster.intersectObject(mesh, false);
    return hits.some((hit) => hit.distance < distance - 0.05);
  }

  _emitHitFeedback(result) {
    this._emit(new CustomEvent('wr-hit', { detail: result }));
  }

  _emit(event) {
    if (typeof window !== 'undefined' && window.dispatchEvent) {
      window.dispatchEvent(event);
    }
  }
}