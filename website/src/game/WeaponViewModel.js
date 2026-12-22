/* ============================================================
   Web RIVALS — WeaponViewModel
   Phase 2-5: 画面右下の簡易武器モデル（カメラ追従）
   Phase 2-7: Fists とパンチ演出
   ============================================================ */

import * as THREE from 'three';
import { WEAPON_IDS } from './constants.js';

export class WeaponViewModel {
  /** @param {THREE.Camera} camera */
  constructor(camera) {
    this.camera = camera;

    // カメラ直下に置くグループ（ローカル座標）
    this.root = new THREE.Group();
    this.root.position.set(0.28, -0.28, -0.55);
    camera.add(this.root);

    // Assault モデル（長めの箱）
    this.assaultModel = this._createAssault();
    // Pistol モデル（短めの箱）
    this.pistolModel = this._createPistol();
    this.fistsModel = this._createFists();

    this.root.add(this.assaultModel);
    this.root.add(this.pistolModel);
    this.root.add(this.fistsModel);

    this.current = WEAPON_IDS.ASSAULT;
    this.punchTime = 0;
    this.punchDuration = 0.16;
    this.setVisible(WEAPON_IDS.ASSAULT);
  }

  _createAssault() {
    const group = new THREE.Group();
    const bodyGeo = new THREE.BoxGeometry(0.08, 0.08, 0.6);
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0x1e2840,
      emissive: 0x00b4ff,
      emissiveIntensity: 0.25,
      roughness: 0.4,
      metalness: 0.6,
    });
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    group.add(body);

    const barrelGeo = new THREE.BoxGeometry(0.04, 0.04, 0.25);
    const barrelMat = new THREE.MeshStandardMaterial({
      color: 0x0a0e1a,
      emissive: 0x4dd4ff,
      emissiveIntensity: 0.4,
    });
    const barrel = new THREE.Mesh(barrelGeo, barrelMat);
    barrel.position.set(0, 0.02, -0.4);
    group.add(barrel);

    return group;
  }

  _createPistol() {
    const group = new THREE.Group();
    const bodyGeo = new THREE.BoxGeometry(0.07, 0.07, 0.25);
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0x2a3a60,
      emissive: 0x4dd4ff,
      emissiveIntensity: 0.3,
      roughness: 0.4,
      metalness: 0.6,
    });
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    group.add(body);

    return group;
  }

  _createFists() {
    const group = new THREE.Group();
    const geo = new THREE.BoxGeometry(0.08, 0.09, 0.12);
    const makeMat = () => new THREE.MeshStandardMaterial({
      color: 0xc0c8d8,
      emissive: 0x00b4ff,
      emissiveIntensity: 0.2,
      roughness: 0.45,
      metalness: 0.25,
    });
    const left = new THREE.Mesh(geo, makeMat());
    left.position.set(-0.1, -0.03, 0.02);
    const right = new THREE.Mesh(geo, makeMat());
    right.position.set(0.08, -0.05, -0.04);
    group.add(left, right);
    this.fistMeshes = [left, right];
    return group;
  }

  setVisible(weaponId) {
    this.current = weaponId;
    this.assaultModel.visible = weaponId === WEAPON_IDS.ASSAULT;
    this.pistolModel.visible = weaponId === WEAPON_IDS.PISTOL;
    this.fistsModel.visible = weaponId === WEAPON_IDS.FISTS;
    this.stopPunch();
  }

  playPunch() {
    if (this.current !== WEAPON_IDS.FISTS) return;
    this.punchTime = this.punchDuration;
  }

  stopPunch() {
    this.punchTime = 0;
    if (!this.fistsModel) return;
    this.fistsModel.position.z = 0;
    for (const mesh of this.fistMeshes) {
      mesh.material.emissiveIntensity = 0.2;
    }
  }

  update(dt) {
    if (!this.fistsModel || this.punchTime <= 0) return;
    this.punchTime = Math.max(0, this.punchTime - dt);
    const k = Math.sin((1 - this.punchTime / this.punchDuration) * Math.PI);
    this.fistsModel.position.z = -0.22 * k;
    for (const mesh of this.fistMeshes) {
      mesh.material.emissiveIntensity = 0.2 + k * 0.8;
    }
    if (this.punchTime === 0) this.stopPunch();
  }
}