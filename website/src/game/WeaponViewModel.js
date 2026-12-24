/* ============================================================
   Web RIVALS — WeaponViewModel
   Phase 2-5: 画面右下の簡易武器モデル（カメラ追従）
   Phase 2-7: Fists とパンチ演出
   Phase 2-8: Grenade モデル & assault.glb GLTFLoader 統合
   ============================================================ */

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { ADS, WEAPON_IDS } from './constants.js';

const BASE_URL = import.meta.env?.BASE_URL ?? '/';
const ASSAULT_MODEL_URL = `${BASE_URL}models/weapons/assault/assault.glb`;
const ASSAULT_TARGET_LENGTH = 0.78;

const HIP_ROOT_POS = new THREE.Vector3(0.28, -0.28, -0.55);
const ADS_ASSAULT_ROOT_POS = new THREE.Vector3(
  ADS.ASSAULT_ROOT_POS.x,
  ADS.ASSAULT_ROOT_POS.y,
  ADS.ASSAULT_ROOT_POS.z
);
const HIP_ASSAULT_WRAPPER_POS = new THREE.Vector3(0.02, -0.02, 0.02);
const HIP_ASSAULT_WRAPPER_ROT = new THREE.Vector3(0.02, -0.04, 0);
const ZERO_VEC3 = new THREE.Vector3(0, 0, 0);

export class WeaponViewModel {
  /** @param {THREE.Camera} camera */
  constructor(camera) {
    this.camera = camera;

    // カメラ直下に置くグループ（ローカル座標）
    this.root = new THREE.Group();
    this.root.position.copy(HIP_ROOT_POS);
    camera.add(this.root);

    // ADS 補間状態（0: 通常, 1: 照準）
    this.isADS = false;
    this.adsAlpha = 0;

    // Assault コンテナ（読み込み中は仮モデル、完了後に assault.glb へ置換）
    this.assaultModel = new THREE.Group();
    this.assaultModel.name = 'weapon-assault-container';
    this._assaultPlaceholder = this._createAssaultPlaceholder();
    this.assaultModel.add(this._assaultPlaceholder);
    this.assaultLoaded = false;
    this.assaultLoadError = null;
    this._assaultSkinRoot = null;

    // その他武器モデル
    this.pistolModel = this._createPistol();
    this.fistsModel = this._createFists();
    this.grenadeModel = this._createGrenade();

    this.root.add(this.assaultModel);
    this.root.add(this.pistolModel);
    this.root.add(this.fistsModel);
    this.root.add(this.grenadeModel);

    this.current = WEAPON_IDS.ASSAULT;
    this.punchTime = 0;
    this.punchDuration = 0.16;
    this.fireTime = 0;
    this.fireDuration = 0.09;
    this.reloadTime = 0;
    this.reloadDuration = 2.0;
    this.switchTime = 0;
    this.switchDuration = 0.24;
    this.throwTime = 0;
    this.throwDuration = 0.42;
    this.idleTime = 0;
    this._switchWeaponId = null;
    this._eventBound = false;
    this.setVisible(WEAPON_IDS.ASSAULT);
    this._bindWeaponEvents();

    this.assaultReady = this._loadAssaultModel();
  }

  _bindWeaponEvents() {
    if (this._eventBound || typeof window === 'undefined') return;
    this._eventBound = true;
    window.addEventListener('wr-fire', () => {
      this.playFire();
    });
    window.addEventListener('wr-reload', (event) => {
      const duration = event?.detail?.duration;
      this.playReload(Number.isFinite(duration) ? duration : undefined);
    });
    window.addEventListener('wr-grenade-throw', () => {
      this.playGrenadeThrow();
    });
  }

  _createAssaultPlaceholder() {
    const group = new THREE.Group();
    group.name = 'assault-placeholder';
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

  _loadAssaultModel() {
    if (typeof window === 'undefined' || typeof fetch === 'undefined') {
      return Promise.resolve(false);
    }

    const loader = new GLTFLoader();
    console.info('[Web RIVALS] Loading assault model:', ASSAULT_MODEL_URL);

    return new Promise((resolve) => {
      loader.load(
        ASSAULT_MODEL_URL,
        (gltf) => {
          const normalized = this._normalizeAssaultScene(gltf.scene);
          if (!normalized) {
            this.assaultLoadError = new Error('assault.glb contained no valid mesh bounds');
            console.error('[Web RIVALS] Failed to normalize assault.glb:', this.assaultLoadError);
            resolve(false);
            return;
          }

          // 古い仮モデルを削除・破棄して重複表示を防ぐ
          if (this._assaultPlaceholder) {
            this.assaultModel.remove(this._assaultPlaceholder);
            this._disposeObject(this._assaultPlaceholder);
            this._assaultPlaceholder = null;
          }
          if (this._assaultSkinRoot) {
            this.assaultModel.remove(this._assaultSkinRoot);
            this._disposeObject(this._assaultSkinRoot);
            this._assaultSkinRoot = null;
          }

          this._assaultSkinRoot = normalized;
          this.assaultModel.add(normalized);
          this.assaultLoaded = true;
          this.assaultLoadError = null;
          this.assaultModel.visible = this.current === WEAPON_IDS.ASSAULT;

          console.info('[Web RIVALS] Loaded assault.glb successfully:', ASSAULT_MODEL_URL);
          resolve(true);
        },
        undefined,
        (error) => {
          this.assaultLoaded = false;
          this.assaultLoadError = error;
          console.error('[Web RIVALS] Failed to load assault.glb:', ASSAULT_MODEL_URL, error);
          resolve(false);
        }
      );
    });
  }

  /**
   * assault.glb (obj_0) は元座標系で +X=銃口 / +Y=上 / 長さ=236.5 だが、
   * Blender 出力時に rotation.x=+90°・scale=0.1・オフセットが付いているため、
   * ノード変換をリセットして中央揃え・サイズ正規化・-Z 前方回転を行う。
   */
  _normalizeAssaultScene(scene) {
    const meshes = [];
    scene.traverse((child) => {
      if (child.isMesh) {
        child.castShadow = false;
        child.receiveShadow = false;
        meshes.push(child);
      }
    });
    if (meshes.length === 0) return null;

    // 変換リセットして純粋なメッシュローカル空間の寸法・中心を取得
    const modelGroup = new THREE.Group();
    modelGroup.name = 'assault-glb-meshes';

    const rawBox = new THREE.Box3();
    for (const mesh of meshes) {
      mesh.geometry.computeBoundingBox();
      if (mesh.geometry.boundingBox) {
        rawBox.union(mesh.geometry.boundingBox);
      }
      mesh.position.set(0, 0, 0);
      mesh.rotation.set(0, 0, 0);
      mesh.scale.set(1, 1, 1);

      // マテリアル調整（白飛びを抑えつつ FPS 視点で陰影が綺麗に出るよう調整）
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const mat of mats) {
        if (mat && mat.isMeshStandardMaterial) {
          mat.side = THREE.DoubleSide;
          mat.roughness = 0.48;
          mat.metalness = 0.25;
          mat.needsUpdate = true;
        }
      }
      modelGroup.add(mesh);
    }

    if (rawBox.isEmpty()) return null;

    const size = rawBox.getSize(new THREE.Vector3());
    const center = rawBox.getCenter(new THREE.Vector3());
    const maxDim = Math.max(size.x, size.y, size.z);
    if (maxDim <= 1e-6) return null;

    const scale = ASSAULT_TARGET_LENGTH / maxDim;

    // 中心を原点へ移動してからスケール
    const centered = new THREE.Group();
    centered.name = 'assault-glb-centered';
    modelGroup.position.set(-center.x, -center.y, -center.z);
    centered.add(modelGroup);
    centered.scale.setScalar(scale);

    // +X（銃口）をカメラ前方（-Z）へ向けるため Y軸 +90° 回転
    const oriented = new THREE.Group();
    oriented.name = 'assault-glb-oriented';
    oriented.rotation.set(0, Math.PI / 2, 0);
    oriented.add(centered);

    // FPS 右下ビュー用の微調整（近クリップ面 0.1 より十分前方に収める）
    const wrapper = new THREE.Group();
    wrapper.name = 'assault-glb-wrapper';
    wrapper.position.copy(HIP_ASSAULT_WRAPPER_POS);
    wrapper.rotation.set(
      HIP_ASSAULT_WRAPPER_ROT.x,
      HIP_ASSAULT_WRAPPER_ROT.y,
      HIP_ASSAULT_WRAPPER_ROT.z
    );
    wrapper.add(oriented);

    return wrapper;
  }

  _disposeObject(obj) {
    obj.traverse((child) => {
      if (child.isMesh) {
        child.geometry?.dispose?.();
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        for (const mat of mats) mat?.dispose?.();
      }
    });
  }

  _createPistol() {
    const group = new THREE.Group();
    group.name = 'pistol-view-model';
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

    const slide = new THREE.Mesh(
      new THREE.BoxGeometry(0.055, 0.055, 0.14),
      new THREE.MeshStandardMaterial({
        color: 0x71829e,
        roughness: 0.35,
        metalness: 0.7,
      })
    );
    slide.position.set(0, 0.065, -0.02);
    group.add(slide);

    const grip = new THREE.Mesh(
      new THREE.BoxGeometry(0.055, 0.13, 0.055),
      new THREE.MeshStandardMaterial({
        color: 0x151a24,
        roughness: 0.48,
        metalness: 0.45,
      })
    );
    grip.position.set(0, -0.085, 0.055);
    grip.rotation.x = -0.18;
    group.add(grip);

    group.position.set(0.20, -0.16, -0.43);
    group.rotation.set(-0.04, -0.04, 0);

    return group;
  }

  _createFists() {
    const group = new THREE.Group();
    group.name = 'fists-view-model';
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
    group.position.set(0.24, -0.22, -0.48);
    this.fistMeshes = [left, right];
    return group;
  }

  _createGrenade() {
    const group = new THREE.Group();
    group.name = 'grenade-view-model';
    const body = new THREE.Mesh(
      new THREE.SphereGeometry(0.085, 16, 14),
      new THREE.MeshStandardMaterial({
        color: 0x26344a,
        emissive: 0x00b4ff,
        emissiveIntensity: 0.35,
        roughness: 0.35,
        metalness: 0.65,
      })
    );
    const band = new THREE.Mesh(
      new THREE.TorusGeometry(0.087, 0.012, 8, 24),
      new THREE.MeshStandardMaterial({
        color: 0x00b4ff,
        emissive: 0x4dd4ff,
        emissiveIntensity: 0.7,
        roughness: 0.3,
        metalness: 0.5,
      })
    );
    band.rotation.x = Math.PI / 2;
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.03, 0.04, 12),
      new THREE.MeshStandardMaterial({
        color: 0x9aa6b8,
        roughness: 0.35,
        metalness: 0.7,
      })
    );
    cap.position.y = 0.085;
    group.add(body, band, cap);
    group.position.set(0.18, -0.16, -0.43);
    group.rotation.set(-0.12, 0.18, -0.08);
    return group;
  }

  setVisible(weaponId) {
    if (weaponId !== this.current) {
      this.switchTime = this.switchDuration;
      this._switchWeaponId = weaponId;
      this.fireTime = 0;
      this.reloadTime = 0;
      this.throwTime = 0;
      this.assaultModel.position.set(0, 0, 0);
      this.assaultModel.rotation.set(0, 0, 0);
      this.pistolModel.position.set(0.20, -0.16, -0.43);
      this.pistolModel.rotation.set(-0.04, -0.04, 0);
      this.grenadeModel.position.set(0.18, -0.16, -0.43);
      this.grenadeModel.rotation.set(-0.12, 0.18, -0.08);
    }
    this.current = weaponId;
    this.assaultModel.visible = weaponId === WEAPON_IDS.ASSAULT;
    this.pistolModel.visible = weaponId === WEAPON_IDS.PISTOL;
    this.fistsModel.visible = weaponId === WEAPON_IDS.FISTS;
    this.grenadeModel.visible = weaponId === WEAPON_IDS.GRENADE;
    if (weaponId !== WEAPON_IDS.ASSAULT) {
      this.isADS = false;
    }
    this.stopPunch();
  }

  /** ADS 状態を設定（滑らかに移行・解除） */
  setADS(active) {
    this.isADS = !!active && this.current === WEAPON_IDS.ASSAULT;
  }

  /** ADS 補間を即時リセット（死亡・リスポーン時など） */
  resetADS() {
    this.isADS = false;
    this.adsAlpha = 0;
    this.root.position.copy(HIP_ROOT_POS);
    if (this._assaultSkinRoot) {
      this._assaultSkinRoot.position.copy(HIP_ASSAULT_WRAPPER_POS);
      this._assaultSkinRoot.rotation.set(
        HIP_ASSAULT_WRAPPER_ROT.x,
        HIP_ASSAULT_WRAPPER_ROT.y,
        HIP_ASSAULT_WRAPPER_ROT.z
      );
    }
  }

  getADSAlpha() {
    return this.adsAlpha;
  }

  playFire() {
    if (this.current !== WEAPON_IDS.ASSAULT && this.current !== WEAPON_IDS.PISTOL) return;
    this.fireTime = this.fireDuration;
  }

  playReload(duration) {
    if (this.current !== WEAPON_IDS.ASSAULT && this.current !== WEAPON_IDS.PISTOL) return;
    this.reloadDuration = Math.max(0.2, Number.isFinite(duration) ? duration : 2.0);
    this.reloadTime = this.reloadDuration;
  }

  playGrenadeThrow() {
    if (this.current !== WEAPON_IDS.GRENADE) return;
    this.throwTime = this.throwDuration;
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
    this.idleTime += dt;
    // フレームレート非依存の ADS 滑らか補間
    const targetAlpha = this.isADS ? 1 : 0;
    const lerpFactor = 1 - Math.exp(-ADS.TRANSITION_SPEED * Math.max(0, dt));
    this.adsAlpha += (targetAlpha - this.adsAlpha) * lerpFactor;
    if (Math.abs(targetAlpha - this.adsAlpha) < 1e-4) {
      this.adsAlpha = targetAlpha;
    }

    this.root.position.lerpVectors(HIP_ROOT_POS, ADS_ASSAULT_ROOT_POS, this.adsAlpha);

    if (this._assaultSkinRoot) {
      // ADS 時はラッパー位置・回転を 0 にして実測アイアンサイトを画面中央に一致させる
      this._assaultSkinRoot.position.lerpVectors(
        HIP_ASSAULT_WRAPPER_POS,
        ZERO_VEC3,
        this.adsAlpha
      );
      this._assaultSkinRoot.rotation.set(
        HIP_ASSAULT_WRAPPER_ROT.x * (1 - this.adsAlpha),
        HIP_ASSAULT_WRAPPER_ROT.y * (1 - this.adsAlpha),
        HIP_ASSAULT_WRAPPER_ROT.z * (1 - this.adsAlpha)
      );
    }

    const activeModel = this.current === WEAPON_IDS.ASSAULT
      ? this.assaultModel
      : this.current === WEAPON_IDS.PISTOL
        ? this.pistolModel
        : this.current === WEAPON_IDS.FISTS
          ? this.fistsModel
          : this.grenadeModel;

    if (this.switchTime > 0) {
      this.switchTime = Math.max(0, this.switchTime - dt);
      const progress = 1 - this.switchTime / this.switchDuration;
      const k = Math.sin(progress * Math.PI);
      activeModel.position.y = -0.11 * k;
      activeModel.rotation.x = -0.12 * k;
      if (this.switchTime === 0) {
        activeModel.position.y = 0;
        activeModel.rotation.x = 0;
      }
    }

    if (this.fireTime > 0) {
      this.fireTime = Math.max(0, this.fireTime - dt);
      const k = Math.sin((1 - this.fireTime / this.fireDuration) * Math.PI);
      activeModel.position.z = -0.055 * k;
      activeModel.rotation.x = -0.055 * k;
      if (this.fireTime === 0) {
        activeModel.position.z = 0;
        activeModel.rotation.x = 0;
      }
    }

    if (this.reloadTime > 0) {
      this.reloadTime = Math.max(0, this.reloadTime - dt);
      const progress = 1 - this.reloadTime / this.reloadDuration;
      const k = Math.sin(progress * Math.PI);
      activeModel.position.y = -0.10 * k;
      activeModel.rotation.z = -0.20 * k;
      activeModel.rotation.x = -0.10 * k;
      if (this.reloadTime === 0) {
        activeModel.position.y = 0;
        activeModel.rotation.set(0, 0, 0);
      }
    }

    if (this.throwTime > 0) {
      this.throwTime = Math.max(0, this.throwTime - dt);
      const progress = 1 - this.throwTime / this.throwDuration;
      const k = Math.sin(progress * Math.PI);
      this.grenadeModel.position.z = -0.22 * k;
      this.grenadeModel.position.y = -0.16 + 0.12 * k;
      this.grenadeModel.rotation.z = -0.75 * k;
      if (this.throwTime === 0) {
        this.grenadeModel.position.set(0.18, -0.16, -0.43);
        this.grenadeModel.rotation.set(-0.12, 0.18, -0.08);
      }
    }

    if (
      this.switchTime === 0 &&
      this.fireTime === 0 &&
      this.reloadTime === 0 &&
      this.throwTime === 0 &&
      this.punchTime === 0
    ) {
      const idleK = Math.sin(this.idleTime * 1.8);
      if (this.current === WEAPON_IDS.ASSAULT) {
        activeModel.position.y = this.adsAlpha < 0.05 ? idleK * 0.004 : 0;
      } else if (this.current === WEAPON_IDS.PISTOL) {
        activeModel.position.y = -0.16 + idleK * 0.004;
        activeModel.position.z = -0.43 + idleK * 0.002;
      } else if (this.current === WEAPON_IDS.GRENADE) {
        activeModel.position.y = -0.16 + idleK * 0.004;
      } else if (this.current === WEAPON_IDS.FISTS) {
        activeModel.position.y = -0.22 + idleK * 0.004;
      }
    }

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
