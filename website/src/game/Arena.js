/* ============================================================
   Web RIVALS — STL arena and collision queries
   Phase 2-8: 外壁コライダー上方向延長（見た目維持）・壁テクスチャ・グレネード衝突クエリ
   ============================================================ */

import * as THREE from 'three';
import { STLLoader } from 'three/addons/loaders/STLLoader.js';
import { ARENA_WALL, MAP, PLAYER } from './constants.js';
import {
  applyWorldSpaceWallUVs,
  getArenaFloorMaterial,
  getArenaWallMaterial,
} from './ArenaWallTexture.js';

const _rayBox = new THREE.Box3();
const _rayDir = new THREE.Vector3();
const _ray = new THREE.Ray();
const _rayHit = new THREE.Vector3();
const _triPlane = new THREE.Plane();
const _triNormal = new THREE.Vector3();
const _triClosest = new THREE.Vector3();
const _segCenter = new THREE.Vector3();
const _triBox = new THREE.Box3();
const _expandedSegBox = new THREE.Box3();

export class Arena {
  constructor(scene) {
    this.scene = scene;
    this.mesh = null;
    this.triangles = [];
    this.outerWallColliders = [];
    this.outerWallThickness = 1.5;
    this.innerPlayBounds = null;
    this.raycaster = new THREE.Raycaster();
    this.spawnMarkers = [];

    if (scene) {
      this.ready = new STLLoader()
        .loadAsync(new URL('./arena.stl', import.meta.url).href)
        .then((geometry) => {
          this._addGeometry(geometry);
          this._addSpawnMarkers();
          return this;
        });
    } else {
      this.ready = Promise.resolve(this);
    }
  }

  /**
   * 既にロード済みの BufferGeometry からアリーナを構築する（テスト・再利用向け）。
   * @param {THREE.BufferGeometry} geometry
   */
  _addGeometry(geometry) {
    geometry.computeBoundingBox();
    const size = geometry.boundingBox.getSize(new THREE.Vector3());
    if (size.z < Math.min(size.x, size.y)) {
      geometry.rotateX(-Math.PI / 2);
    }

    geometry.computeBoundingBox();
    const bounds = geometry.boundingBox;
    geometry.translate(
      -(bounds.min.x + bounds.max.x) / 2,
      -bounds.min.y,
      -(bounds.min.z + bounds.max.z) / 2
    );
    geometry.computeBoundingBox();

    // 壁面にワールド座標ベースの均等正方形UVを設定（形状・頂点座標・厚みは不変）
    applyWorldSpaceWallUVs(geometry, {
      tileSize: ARENA_WALL.TILE_SIZE,
      uvOriginY: ARENA_WALL.BASE_Y,
    });

    // 床・坂も壁と同じ CanvasTexture を再利用し、密度とデザインを統一する
    const floorMaterial = getArenaFloorMaterial();
    const wallMaterial = getArenaWallMaterial();

    this.mesh = new THREE.Mesh(geometry, [floorMaterial, wallMaterial]);
    this.mesh.name = 'stl-arena';
    this.mesh.receiveShadow = true;
    this.mesh.castShadow = false;
    if (this.scene) this.scene.add(this.mesh);

    this.triangles = [];
    const positions = geometry.attributes.position;
    for (let i = 0; i < positions.count; i += 3) {
      this.triangles.push(new THREE.Triangle(
        new THREE.Vector3().fromBufferAttribute(positions, i),
        new THREE.Vector3().fromBufferAttribute(positions, i + 1),
        new THREE.Vector3().fromBufferAttribute(positions, i + 2)
      ));
    }

    this._buildExtendedOuterWallColliders(geometry.boundingBox);
  }

  /**
   * 既存の4辺外壁の位置・下端・厚みを維持しつつ、当たり判定（Box3）のみを上方向へ延長する。
   * 重複生成を防ぎ、見た目（Mesh）は一切変更しない。
   * @param {THREE.Box3} bounds
   */
  _buildExtendedOuterWallColliders(bounds) {
    this.outerWallColliders = [];
    if (!bounds) return;

    const minX = bounds.min.x;
    const maxX = bounds.max.x;
    const minZ = bounds.min.z;
    const maxZ = bounds.max.z;

    // 外壁天端（y >= 9.9）の内側面座標から実際の厚みを算出（arena.stl では 1.5m）
    let thickness = 1.5;
    let baseY = ARENA_WALL.BASE_Y;
    for (const tri of this.triangles) {
      const tb = _triBox.setFromPoints([tri.a, tri.b, tri.c]);
      if (tb.max.y < ARENA_WALL.OUTER_VISUAL_TOP_Y - 0.1) continue;
      tri.getNormal(_triNormal);
      if (Math.abs(_triNormal.x) > 0.9) {
        if (Math.abs(tb.min.x - minX) > 0.2 && Math.abs(tb.min.x - minX) < 5) {
          thickness = Math.max(0.2, Math.abs(tb.min.x - minX));
          baseY = Math.min(baseY, tb.min.y);
        }
      }
    }

    const topY = ARENA_WALL.EXTENDED_COLLIDER_TOP_Y;
    const innerMinX = minX + thickness;
    const innerMaxX = maxX - thickness;
    const innerMinZ = minZ + thickness;
    const innerMaxZ = maxZ - thickness;

    this.outerWallThickness = thickness;
    this.innerPlayBounds = {
      minX: innerMinX,
      maxX: innerMaxX,
      minZ: innerMinZ,
      maxZ: innerMaxZ,
      outerMinX: minX,
      outerMaxX: maxX,
      outerMinZ: minZ,
      outerMaxZ: maxZ,
      baseY,
      visualTopY: ARENA_WALL.OUTER_VISUAL_TOP_Y,
      colliderTopY: topY,
    };

    // 北 (-Z)・南 (+Z)・西 (-X)・東 (+X) の4辺を隙間なく配置（重複なし）
    this.outerWallColliders.push(
      // North (-Z)
      new THREE.Box3(
        new THREE.Vector3(innerMinX, baseY, minZ),
        new THREE.Vector3(innerMaxX, topY, innerMinZ)
      ),
      // South (+Z)
      new THREE.Box3(
        new THREE.Vector3(innerMinX, baseY, innerMaxZ),
        new THREE.Vector3(innerMaxX, topY, maxZ)
      ),
      // West (-X)
      new THREE.Box3(
        new THREE.Vector3(minX, baseY, minZ),
        new THREE.Vector3(innerMinX, topY, maxZ)
      ),
      // East (+X)
      new THREE.Box3(
        new THREE.Vector3(innerMaxX, baseY, minZ),
        new THREE.Vector3(maxX, topY, maxZ)
      )
    );
  }

  /** 外壁の上方向延長コライダー配列を取得 */
  getOuterWallColliders() {
    return this.outerWallColliders;
  }

  _isInsideOuterWallTopFootprint(x, z, y) {
    const b = this.innerPlayBounds;
    if (!b) return false;
    if (y < b.visualTopY - 0.05) return false;
    return (
      x <= b.minX + 0.01 ||
      x >= b.maxX - 0.01 ||
      z <= b.minZ + 0.01 ||
      z >= b.maxZ - 0.01
    );
  }

  _addSpawnMarkers() {
    if (!this.scene) return;
    for (const spawn of [PLAYER.SPAWN_POSITION, PLAYER.SPAWN_POSITION_MIRROR]) {
      const groundY = this.getGroundHeight(spawn.x, spawn.z) ?? MAP.FLOOR_Y;
      const marker = new THREE.Mesh(
        new THREE.RingGeometry(0.6, 0.85, 32),
        new THREE.MeshBasicMaterial({
          color: 0x00b4ff,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.55,
        })
      );
      marker.rotation.x = -Math.PI / 2;
      marker.position.set(spawn.x, groundY + 0.02, spawn.z);
      this.scene.add(marker);
      this.spawnMarkers.push(marker);
    }
  }

  getGroundHeight(x, z, currentFeetY = Infinity) {
    if (!this.mesh) return MAP.FLOOR_Y;

    this.raycaster.set(
      new THREE.Vector3(x, Math.min(30, currentFeetY + 30), z),
      new THREE.Vector3(0, -1, 0)
    );
    this.raycaster.far = 60;
    const hits = this.raycaster.intersectObject(this.mesh, false);
    let ground = null;
    for (const hit of hits) {
      // 外壁天端には乗れないように除外
      if (this._isInsideOuterWallTopFootprint(hit.point.x, hit.point.z, hit.point.y)) {
        continue;
      }
      if (hit.face?.normal.y > 0.5 && hit.point.y <= currentFeetY + 0.01) {
        ground = Math.max(ground ?? -Infinity, hit.point.y);
      }
    }
    return ground;
  }

  getGroundHeightForPlayer(x, z, currentFeetY = Infinity, radius = PLAYER.RADIUS) {
    let ground = this.getGroundHeight(x, z, currentFeetY);
    for (const offsetX of [-radius, 0, radius]) {
      for (const offsetZ of [-radius, 0, radius]) {
        if (offsetX === 0 && offsetZ === 0) continue;
        const sample = this.getGroundHeight(x + offsetX, z + offsetZ, currentFeetY);
        if (sample !== null) ground = Math.max(ground ?? -Infinity, sample);
      }
    }
    return ground;
  }

  blocksRampSideEntry() {
    return false;
  }

  intersects(playerBox) {
    if (!this.mesh) return false;

    // 1. 上方向延長された外壁コライダー（見た目変更なし・全周隙間なし）
    for (const wallBox of this.outerWallColliders) {
      if (playerBox.intersectsBox(wallBox)) {
        return true;
      }
    }

    // 2. 既存 STL メッシュ三角形衝突
    for (const triangle of this.triangles) {
      _triBox.setFromPoints([triangle.a, triangle.b, triangle.c]);
      if (playerBox.intersectsBox(_triBox) && playerBox.intersectsTriangle(triangle)) {
        return true;
      }
    }
    return false;
  }

  /**
   * 球（グレネード等）が start -> end へ移動する際の最初の衝突点と法線を返す。
   * 実メッシュ三角形と延長外壁コライダーの両方を検査する。
   *
   * @param {THREE.Vector3} start
   * @param {THREE.Vector3} end
   * @param {number} radius
   * @returns {{ t: number, center: THREE.Vector3, normal: THREE.Vector3 } | null}
   */
  findFirstSurfaceHit(start, end, radius) {
    if (!this.mesh) return null;

    _rayDir.subVectors(end, start);
    const segLen = _rayDir.length();
    if (segLen < 1e-6) return null;

    _expandedSegBox.setFromPoints([start, end]).expandByScalar(radius + 0.05);

    let bestT = Infinity;
    let bestCenter = null;
    let bestNormal = null;

    // 1. 外壁延長コライダー（Box3 を半径で膨張させた厳密なレイ-AABB交差）
    _ray.set(start, _rayDir.clone().multiplyScalar(1 / segLen));
    for (const wallBox of this.outerWallColliders) {
      _rayBox.copy(wallBox).expandByScalar(radius);
      if (!_expandedSegBox.intersectsBox(_rayBox)) continue;
      if (_rayBox.containsPoint(start)) {
        // 既にわずかにめり込んでいる場合は最も近い面法線へ押し戻す
        const normal = closestBoxFaceNormal(start, wallBox);
        return { t: 0, center: start.clone(), normal };
      }
      const hitPt = _ray.intersectBox(_rayBox, _rayHit);
      if (!hitPt) continue;
      const dist = hitPt.distanceTo(start);
      const t = dist / segLen;
      if (t >= 0 && t <= 1 && t < bestT) {
        bestT = t;
        bestCenter = hitPt.clone();
        bestNormal = closestBoxFaceNormal(hitPt, _rayBox);
      }
    }

    // 2. Arena STL 三角形
    for (const tri of this.triangles) {
      _triBox.setFromPoints([tri.a, tri.b, tri.c]);
      if (!_expandedSegBox.intersectsBox(_triBox)) continue;

      tri.getNormal(_triNormal);
      if (_triNormal.lengthSq() < 1e-10) continue;

      _triPlane.setFromNormalAndCoplanarPoint(_triNormal, tri.a);
      let d0 = _triPlane.distanceToPoint(start);
      let d1 = _triPlane.distanceToPoint(end);
      if (d0 < 0) {
        _triNormal.negate();
        d0 = -d0;
        d1 = -d1;
      }

      // 平面から離れる移動は無視
      if (d0 > radius && d1 >= radius) continue;
      if (d1 >= d0) continue;

      let t;
      if (d0 <= radius) {
        t = 0;
      } else {
        t = (d0 - radius) / (d0 - d1);
      }
      if (t < 0 || t > 1 || t >= bestT) continue;

      _segCenter.lerpVectors(start, end, t);
      tri.closestPointToPoint(_segCenter, _triClosest);
      if (_triClosest.distanceTo(_segCenter) <= radius + 0.03) {
        bestT = t;
        bestCenter = _segCenter.clone();
        bestNormal = _triNormal.clone();
      }
    }

    if (!bestCenter || !bestNormal) return null;
    return { t: bestT, center: bestCenter, normal: bestNormal };
  }
}

function closestBoxFaceNormal(point, box) {
  const distances = [
    { d: Math.abs(point.x - box.min.x), n: new THREE.Vector3(-1, 0, 0) },
    { d: Math.abs(point.x - box.max.x), n: new THREE.Vector3(1, 0, 0) },
    { d: Math.abs(point.y - box.min.y), n: new THREE.Vector3(0, -1, 0) },
    { d: Math.abs(point.y - box.max.y), n: new THREE.Vector3(0, 1, 0) },
    { d: Math.abs(point.z - box.min.z), n: new THREE.Vector3(0, 0, -1) },
    { d: Math.abs(point.z - box.max.z), n: new THREE.Vector3(0, 0, 1) },
  ];
  distances.sort((a, b) => a.d - b.d);
  return distances[0].n;
}
