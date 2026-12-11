/* ============================================================
   Web RIVALS — Map
   Phase 2-6: 点対称マップ・地形・衝突システム
   ============================================================ */

import * as THREE from 'three';
import { MAP, PLAYER } from './constants.js';

/**
 * コライダー定義
 * - type: 'box' | 'ramp'
 * - box: { minX, maxX, minY, maxY, minZ, maxZ }  // 'box' 用 AABB
 * - ramp: { minX, maxX, minZ, maxZ, baseY, topY, axis, dir }  // 'ramp' 用
 *     axis: 'x' | 'z'（傾斜方向）
 *     dir:  +1 | -1（軸の正方向に登るか）
 */
export class Map {
  /** @param {THREE.Scene} scene */
  constructor(scene) {
    this.scene = scene;
    this.colliders = [];     // { type, box } or { type, ramp }
    this.colliderMeshes = []; // 視覚メッシュ（Player.addCollider に渡す）

    // 床
    this._addFloor();

    // 点対称オブジェクトを生成
    this._buildSymmetricArena();

    // 中央高台（1回だけ）
    this._buildCentralPlatform();

    // スポーン地点マーカー（視覚用）
    this._addSpawnMarkers();
  }

  // ---------- 床 ----------
  _addFloor() {
    const geo = new THREE.PlaneGeometry(MAP.SIZE, MAP.SIZE);
    const mat = new THREE.MeshStandardMaterial({
      color: 0x141b30,
      roughness: 0.85,
      metalness: 0.15,
    });
    const floor = new THREE.Mesh(geo, mat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = MAP.FLOOR_Y;
    floor.receiveShadow = true;
    this.scene.add(floor);

    const grid = new THREE.GridHelper(MAP.SIZE, MAP.SIZE, 0x00b4ff, 0x1a2840);
    grid.position.y = MAP.FLOOR_Y + 0.01;
    this.scene.add(grid);
  }

  // ---------- 点対称オブジェクト ----------
  _buildSymmetricArena() {
    // 片側定義：中央から見て +X / +Z 側に配置し、反対側は自動ミラー
    const defs = [
      // --- 箱 ---
      { kind: 'box', x: 6, z: 6, w: 2, h: 2, d: 2, color: 0x1e2840, emissive: 0x00b4ff },
      { kind: 'box', x: 10, z: 2, w: 1.5, h: 1.5, d: 1.5, color: 0x1e2840, emissive: 0x4dd4ff },
      { kind: 'box', x: 4, z: 12, w: 2.5, h: 1.2, d: 2.5, color: 0x1e2840, emissive: 0x00b4ff },

      // --- 低い足場 ---
      { kind: 'platform', x: 8, z: -2, w: 4, h: 0.6, d: 4, color: 0x2a3a60, emissive: 0x00b4ff },
      { kind: 'platform', x: -4, z: 10, w: 3, h: 0.8, d: 3, color: 0x2a3a60, emissive: 0x4dd4ff },

      // --- 高い足場 ---
      { kind: 'platform', x: 12, z: 8, w: 3, h: 2.5, d: 3, color: 0x1e2840, emissive: 0x00b4ff },

      // --- 壁 ---
      { kind: 'wall', x: 14, z: 0, w: 0.5, h: MAP.WALL_HEIGHT, d: 6, color: 0x0f1526 },
      { kind: 'wall', x: 0, z: 15, w: 6, h: MAP.WALL_HEIGHT, d: 0.5, color: 0x0f1526 },

      // --- 坂道 ---
      // 坂道1：x軸方向に登る（中央高台へ）
      {
        kind: 'ramp', x: 5, z: 0, w: 4, d: 2, baseY: 0, topY: 2.0,
        axis: 'x', dir: -1, color: 0x1e2840, emissive: 0x00b4ff,
      },
      // 坂道2：z軸方向に登る
      {
        kind: 'ramp', x: 0, z: 5, w: 2, d: 4, baseY: 0, topY: 2.0,
        axis: 'z', dir: -1, color: 0x1e2840, emissive: 0x4dd4ff,
      },

      // --- 階段 ---
      // 階段1：+X側から中央へ
      {
        kind: 'stairs', x: 7, z: -6, w: 3, d: 2, steps: 5, stepH: 0.4,
        axis: 'x', dir: -1, color: 0x1e2840, emissive: 0x00b4ff,
      },
      // 階段2：+Z側から中央へ
      {
        kind: 'stairs', x: -6, z: 7, w: 2, d: 3, steps: 5, stepH: 0.4,
        axis: 'z', dir: -1, color: 0x1e2840, emissive: 0x4dd4ff,
      },
    ];

    for (const d of defs) {
      this._addMirrored(d);
    }
  }

  /** 片側定義を (x,z) と (-x,-z) の両方に生成 */
  _addMirrored(def) {
    this._create(def);
    const mirror = { ...def, x: -def.x, z: -def.z };
    // 坂道・階段は傾斜方向を反転（dir を反転）
    if (def.kind === 'ramp' || def.kind === 'stairs') {
      mirror.dir = -def.dir;
    }
    this._create(mirror);
  }

  // ---------- 中央高台 ----------
  _buildCentralPlatform() {
    const w = 8, h = 2.0, d = 8;
    this._create({
      kind: 'platform',
      x: 0, z: 0, w, h, d,
      color: 0x1e2840, emissive: 0x00b4ff,
    });
  }

  // ---------- オブジェクト生成 ----------
  _create(def) {
    switch (def.kind) {
      case 'box':
      case 'platform':
      case 'wall':
        this._createBox(def);
        break;
      case 'ramp':
        this._createRamp(def);
        break;
      case 'stairs':
        this._createStairs(def);
        break;
    }
  }

  _createBox(def) {
    const { x, z, w, h, d, color, emissive } = def;
    const geo = new THREE.BoxGeometry(w, h, d);
    const mat = new THREE.MeshStandardMaterial({
      color,
      roughness: 0.6,
      metalness: 0.4,
      emissive: emissive || 0x000000,
      emissiveIntensity: 0.08,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, h / 2, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.scene.add(mesh);

    // 衝突AABB
    const box = new THREE.Box3(
      new THREE.Vector3(x - w / 2, 0, z - d / 2),
      new THREE.Vector3(x + w / 2, h, z + d / 2)
    );
    this.colliders.push({ type: 'box', box });
  }

  _createRamp(def) {
    const { x, z, w, d, baseY, topY, axis, dir, color, emissive } = def;

    // 坂道メッシュ（薄い箱を回転）
    const length = axis === 'x' ? w : d;
    const width  = axis === 'x' ? d : w;
    const height = topY - baseY;

    const geo = new THREE.BoxGeometry(length, 0.2, width);
    const mat = new THREE.MeshStandardMaterial({
      color,
      roughness: 0.6,
      metalness: 0.4,
      emissive: emissive || 0x000000,
      emissiveIntensity: 0.08,
    });
    const mesh = new THREE.Mesh(geo, mat);

    // 傾斜角
    const angle = Math.atan2(height, length);
    if (axis === 'x') {
      mesh.rotation.z = dir * angle;
    } else {
      mesh.rotation.x = -dir * angle;
    }
    mesh.position.set(x, baseY + height / 2, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.scene.add(mesh);

    // 坂道コライダー（傾斜情報として保持）
    this.colliders.push({
      type: 'ramp',
      ramp: {
        minX: x - w / 2, maxX: x + w / 2,
        minZ: z - d / 2, maxZ: z + d / 2,
        baseY, topY, axis, dir,
      },
    });
  }

  _createStairs(def) {
    const { x, z, w, d, steps, stepH, axis, dir, color, emissive } = def;

    const stepLen = axis === 'x' ? w / steps : d / steps;

    for (let i = 0; i < steps; i++) {
      const h = stepH * (i + 1);
      // 登り方向に応じて段の位置をずらす
      let cx = x, cz = z;
      if (axis === 'x') {
        cx = x + dir * (w / 2 - stepLen / 2 - i * stepLen);
      } else {
        cz = z + dir * (d / 2 - stepLen / 2 - i * stepLen);
      }

      const sw = axis === 'x' ? stepLen : w;
      const sd = axis === 'z' ? stepLen : d;

      const geo = new THREE.BoxGeometry(sw, h, sd);
      const mat = new THREE.MeshStandardMaterial({
        color,
        roughness: 0.6,
        metalness: 0.4,
        emissive: emissive || 0x000000,
        emissiveIntensity: 0.08,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(cx, h / 2, cz);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.scene.add(mesh);

      const box = new THREE.Box3(
        new THREE.Vector3(cx - sw / 2, 0, cz - sd / 2),
        new THREE.Vector3(cx + sw / 2, h, cz + sd / 2)
      );
      this.colliders.push({ type: 'box', box });
    }
  }

  // ---------- スポーンマーカー ----------
  _addSpawnMarkers() {
    const positions = [
      PLAYER.SPAWN_POSITION,
      PLAYER.SPAWN_POSITION_MIRROR,
    ];
    for (const p of positions) {
      const geo = new THREE.RingGeometry(0.6, 0.85, 32);
      const mat = new THREE.MeshBasicMaterial({
        color: 0x00b4ff,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.55,
      });
      const ring = new THREE.Mesh(geo, mat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(p.x, 0.02, p.z);
      this.scene.add(ring);
    }
  }

  // ---------- 地面高さ取得 ----------
  /**
   * 指定座標 (x, z) の地面の高さを返す。
   * 床 y=0 を基準に、コライダー上面の最大値を返す。
   * ただし、プレイヤーがその上面より上にいる場合のみ「地面」とみなす。
   *
   * @param {number} x
   * @param {number} z
   * @param {number} currentFeetY 現在の足元Y（この高さ以下の上面のみ地面とみなす）
   * @returns {number}
   */
  getGroundHeight(x, z, currentFeetY = Infinity) {
    let ground = MAP.FLOOR_Y;

    for (const c of this.colliders) {
      if (c.type === 'box') {
        const b = c.box;
        if (x >= b.min.x && x <= b.max.x && z >= b.min.z && z <= b.max.z) {
          // 上面が現在の足元以下、かつ地面より高い場合のみ
          if (b.max.y <= currentFeetY + 0.01 && b.max.y > ground) {
            ground = b.max.y;
          }
        }
      } else if (c.type === 'ramp') {
        const r = c.ramp;
        if (x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ) {
          // 傾斜に応じた高さを算出
          let t;
          if (r.axis === 'x') {
            // dir=+1: minX→maxX で baseY→topY
            // dir=-1: maxX→minX で baseY→topY
            const ratio = (x - r.minX) / (r.maxX - r.minX); // 0..1
            t = r.dir === 1 ? ratio : 1 - ratio;
          } else {
            const ratio = (z - r.minZ) / (r.maxZ - r.minZ);
            t = r.dir === 1 ? ratio : 1 - ratio;
          }
          const h = r.baseY + (r.topY - r.baseY) * t;
          if (h <= currentFeetY + 0.01 && h > ground) {
            ground = h;
          }
        }
      }
    }

    return ground;
  }

  /**
   * AABB 衝突判定用：プレイヤーが移動しようとした先に障害物があるかチェック。
   * @param {THREE.Box3} playerBox
   * @returns {boolean}
   */
  intersects(playerBox) {
    for (const c of this.colliders) {
      if (c.type === 'box') {
        if (playerBox.intersectsBox(c.box)) return true;
      }
      // ramp は「地面として乗る」ものなので、横方向の衝突は基本しない
      // ただし、坂道の端（側面）にぶつかるケースは box で表現済み
    }
    return false;
  }
}