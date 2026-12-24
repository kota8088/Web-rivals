/* ============================================================
   Web RIVALS — GrenadeAimPreview
   Phase 2-8: グレネード投擲予測軌道（バウンド含む点線＋最終停止地点の丸いマーカー）
   ============================================================ */

import * as THREE from 'three';
import { GRENADE } from './constants.js';
import {
  stepGrenadePhysics,
  computeGrenadeOrigin,
  computeGrenadeLaunchVelocity,
  computeGrenadeThrowSpeed,
} from './GrenadeSystem.js';

export class GrenadeAimPreview {
  /**
   * @param {THREE.Scene | null} scene
   * @param {THREE.Camera} camera
   * @param {import('./Arena.js').Arena | null} arena
   */
  constructor(scene, camera, arena) {
    this.scene = scene;
    this.camera = camera;
    this.arena = arena;

    this.visible = false;
    this.lastPoints = [];
    this.lastEndPoint = new THREE.Vector3();

    if (!scene) {
      this.line = null;
      this.endBall = null;
      this.landingDisc = null;
      this.landingRing = null;
      return;
    }

    this.lineGeo = new THREE.BufferGeometry();
    this.lineMat = new THREE.LineDashedMaterial({
      color: 0x4dd4ff,
      dashSize: 0.4,
      gapSize: 0.22,
      transparent: true,
      opacity: 0.9,
      depthTest: true,
    });
    this.line = new THREE.Line(this.lineGeo, this.lineMat);
    this.line.frustumCulled = false;
    this.line.visible = false;

    // 最終停止地点を示す丸い立体マーカー
    this.endBall = new THREE.Mesh(
      new THREE.SphereGeometry(GRENADE.RADIUS * 1.25, 16, 12),
      new THREE.MeshBasicMaterial({
        color: 0xffb454,
        transparent: true,
        opacity: 0.95,
      })
    );
    this.endBall.visible = false;

    // 地面上に表示する丸い着弾予測マーカー（爆発範囲の円ではない）
    this.landingDisc = new THREE.Mesh(
      new THREE.CircleGeometry(0.32, 32),
      new THREE.MeshBasicMaterial({
        color: 0xffb454,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
      })
    );
    this.landingDisc.rotation.x = -Math.PI / 2;
    this.landingDisc.visible = false;

    this.landingRing = new THREE.Mesh(
      new THREE.RingGeometry(0.32, 0.44, 32),
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      })
    );
    this.landingRing.rotation.x = -Math.PI / 2;
    this.landingRing.visible = false;

    scene.add(this.line, this.endBall, this.landingDisc, this.landingRing);
  }

  /**
   * 予測軌道を計算して返す（テスト・実描画の両方で使用）。
   * @param {THREE.Vector3} origin
   * @param {THREE.Vector3} velocity
   * @returns {{ points: THREE.Vector3[], endPoint: THREE.Vector3, bounceCount: number, stopped: boolean }}
   */
  simulateTrajectory(origin, velocity) {
    const pos = origin.clone();
    const vel = velocity.clone();
    const state = { stopConfirmTimer: 0, stopped: false };
    const points = [pos.clone()];
    let bounceCount = 0;

    for (let i = 0; i < GRENADE.PREVIEW_MAX_STEPS; i++) {
      const res = stepGrenadePhysics(pos, vel, GRENADE.PREVIEW_STEP, this.arena, state);
      if (res.bounced) {
        bounceCount += 1;
        for (const bp of res.bouncePoints) points.push(bp);
      }
      if (i % 2 === 0 || res.bounced || state.stopped) {
        points.push(pos.clone());
      }
      if (state.stopped) break;
      if (pos.y < -25) break;
    }

    return {
      points,
      endPoint: pos.clone(),
      bounceCount,
      stopped: state.stopped,
    };
  }

  /**
   * 毎フレーム更新。
   * @param {boolean} shouldShow
   * @param {number} chargeTime 左クリック長押し経過時間（0なら通常距離）
   * @param {boolean} [isDrop]
   */
  update(shouldShow, chargeTime = 0, isDrop = false) {
    if (!shouldShow) {
      this.hide();
      return null;
    }

    const speed = isDrop ? GRENADE.DROP_SPEED : computeGrenadeThrowSpeed(chargeTime);
    const origin = computeGrenadeOrigin(this.camera, this.arena, isDrop);
    const velocity = computeGrenadeLaunchVelocity(this.camera, speed, isDrop);
    const sim = this.simulateTrajectory(origin, velocity);

    this.lastPoints = sim.points;
    this.lastEndPoint.copy(sim.endPoint);
    this.visible = true;

    if (this.line && this.endBall && this.landingDisc && this.landingRing) {
      this.lineGeo.setFromPoints(sim.points);
      this.line.computeLineDistances();
      this.line.visible = true;

      this.endBall.position.copy(sim.endPoint);
      this.endBall.visible = true;

      const markerY = sim.endPoint.y - GRENADE.RADIUS + 0.03;
      this.landingDisc.position.set(sim.endPoint.x, markerY, sim.endPoint.z);
      this.landingDisc.visible = true;

      this.landingRing.position.set(sim.endPoint.x, markerY + 0.005, sim.endPoint.z);
      this.landingRing.visible = true;
    }

    return sim;
  }

  hide() {
    this.visible = false;
    if (this.line) this.line.visible = false;
    if (this.endBall) this.endBall.visible = false;
    if (this.landingDisc) this.landingDisc.visible = false;
    if (this.landingRing) this.landingRing.visible = false;
  }

  reset() {
    this.hide();
    this.lastPoints = [];
  }
}
