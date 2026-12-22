/* ============================================================
   Web RIVALS — WeaponViewModel
   Phase 2-5: 画面右下の簡易武器モデル（カメラ追従）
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
    // Fists モデル（左右の拳）
    this.fistsModel = this._createFists();

    this.root.add(this.assaultModel);
    this.root.add(this.pistolModel);
    this.root.add(this.fistsModel);

    this.setVisible(WEAPON_IDS.ASSAULT);
    this._punchTime = 0;
    this._punchProgress = 0;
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
    const handGeo = new THREE.BoxGeometry(0.16, 0.12, 0.22);
    const handMat = new THREE.MeshStandardMaterial({
      color: 0xd7a68a,
      roughness: 0.65,
      metalness: 0.05,
    });

    this.leftFist = new THREE.Mesh(handGeo, handMat);
    this.leftFist.position.set(-0.18, -0.06, -0.18);
    this.leftFist.rotation.z = -0.08;
    group.add(this.leftFist);

    this.rightFist = new THREE.Mesh(handGeo, handMat);
    this.rightFist.position.set(0.18, -0.06, -0.18);
    this.rightFist.rotation.z = 0.08;
    group.add(this.rightFist);

    return group;
  }

  punch() {
    this._punchTime = 0.35;
  }

  update(dt) {
    if (this._punchTime <= 0) {
      this._punchProgress *= Math.exp(-12 * dt);
    } else {
      this._punchTime = Math.max(0, this._punchTime - dt);
      this._punchProgress = 1 - this._punchTime;
    }

    const swing = Math.sin(this._punchProgress * Math.PI);
    if (this.leftFist && this.rightFist) {
      this.leftFist.position.z = -0.18 - swing * 0.38;
      this.rightFist.position.z = -0.18 - swing * 0.38;
      this.leftFist.position.x = -0.18 - swing * 0.08;
      this.rightFist.position.x = 0.18 + swing * 0.08;
    }
  }

  setVisible(weaponId) {
    this.assaultModel.visible = weaponId === WEAPON_IDS.ASSAULT;
    this.pistolModel.visible = weaponId === WEAPON_IDS.PISTOL;
    this.fistsModel.visible = weaponId === WEAPON_IDS.FISTS;
    if (!this.fistsModel.visible) {
      this._punchTime = 0;
      this._punchProgress = 0;
    }
  }
}