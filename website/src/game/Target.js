/* ============================================================
   Web RIVALS — Target
   Phase 2-5: テスト用ターゲット（ヘッド/ボディ判定）
   ============================================================ */

import * as THREE from 'three';
import { TARGET } from './constants.js';

export class Target {
  /**
   * @param {THREE.Scene} scene
   * @param {{x:number,y:number,z:number}} position
   */
  constructor(scene, position) {
    this.scene = scene;
    this.position = position;
    this.hp = TARGET.HP;
    this.alive = true;
    this.respawnTimer = 0;

    // グループでまとめる
    this.group = new THREE.Group();
    this.group.position.set(position.x, position.y, position.z);

    // 胴体（ボディ）
    const bodyGeo = new THREE.BoxGeometry(
      TARGET.BODY_SIZE.w,
      TARGET.BODY_SIZE.h,
      TARGET.BODY_SIZE.d
    );
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0x1e2840,
      emissive: 0x00b4ff,
      emissiveIntensity: 0.35,
      roughness: 0.5,
      metalness: 0.4,
    });
    this.bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
    this.bodyMesh.position.y = TARGET.BODY_SIZE.h / 2;
    this.bodyMesh.castShadow = true;
    this.bodyMesh.userData = { isHead: false, target: this };
    this.group.add(this.bodyMesh);

    // 頭部
    const headGeo = new THREE.SphereGeometry(TARGET.HEAD_RADIUS, 16, 16);
    const headMat = new THREE.MeshStandardMaterial({
      color: 0x2a3a60,
      emissive: 0x4dd4ff,
      emissiveIntensity: 0.6,
      roughness: 0.4,
      metalness: 0.5,
    });
    this.headMesh = new THREE.Mesh(headGeo, headMat);
    this.headMesh.position.y = TARGET.BODY_SIZE.h + TARGET.HEAD_RADIUS * 0.4;
    this.headMesh.castShadow = true;
    this.headMesh.userData = { isHead: true, target: this };
    this.group.add(this.headMesh);

    // 足元リング（視認性向上）
    const ringGeo = new THREE.RingGeometry(0.5, 0.65, 32);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x00b4ff,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.5,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.02;
    this.group.add(ring);

    scene.add(this.group);

    /** 命中判定対象のメッシュ配列（Raycaster用） */
    this.hitMeshes = [this.bodyMesh, this.headMesh];
  }

  /**
   * ダメージ適用。ヘッドなら headDamage、ボディなら bodyDamage。
   * @param {boolean} isHead
   * @param {number} headDamage
   * @param {number} bodyDamage
   * @returns {{dead:boolean, damage:number, isHead:boolean}}
   */
  applyHit(isHead, headDamage, bodyDamage) {
    if (!this.alive) return { dead: false, damage: 0, isHead };
    const dmg = isHead ? headDamage : bodyDamage;
    this.hp = Math.max(0, this.hp - dmg);
    const dead = this.hp <= 0;
    if (dead) {
      this.alive = false;
      this.respawnTimer = TARGET.RESPAWN_TIME;
      this.group.visible = false;
    }
    return { dead, damage: dmg, isHead };
  }

  reset() {
    this.hp = TARGET.HP;
    this.alive = true;
    this.respawnTimer = 0;
    this.group.visible = true;
  }

  update(dt) {
    if (this.alive) return;
    this.respawnTimer -= dt;
    if (this.respawnTimer <= 0) {
      this.reset();
    }
  }
}