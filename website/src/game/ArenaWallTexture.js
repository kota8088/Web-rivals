/* ============================================================
   Web RIVALS — ArenaWallTexture
   Phase 2-8: Roblox RIVALS風 白パネル壁テクスチャ生成・管理 & ワールドUV投影
   ============================================================ */

import * as THREE from 'three';
import { ARENA_WALL } from './constants.js';

/** @type {Map<string, THREE.CanvasTexture>} */
const textureCache = new Map();
/** @type {Map<string, THREE.MeshStandardMaterial>} */
const materialCache = new Map();

function makeCacheKey(options) {
  return JSON.stringify({
    size: options.size,
    panelsPerTile: options.panelsPerTile,
    baseColor: options.baseColor,
    panelInnerColor: options.panelInnerColor,
    lineColor: options.lineColor,
    crossColor: options.crossColor,
    lineWidth: options.lineWidth,
    crossWidth: options.crossWidth,
    crossArm: options.crossArm,
    roughness: options.roughness,
    metalness: options.metalness,
  });
}

function resolveOptions(overrides = {}) {
  return {
    ...ARENA_WALL.TEXTURE,
    ...overrides,
  };
}

/**
 * 白または明るいオフホワイト地にグレーの均等正方形ラインと、
 * 交差部に太い十字形を描いた CanvasTexture を生成・再利用する。
 * @param {Partial<typeof ARENA_WALL.TEXTURE>} [overrides]
 * @returns {THREE.CanvasTexture | null}
 */
export function getArenaWallTexture(overrides = {}) {
  if (typeof document === 'undefined') return null;

  const opts = resolveOptions(overrides);
  const key = makeCacheKey(opts);
  if (textureCache.has(key)) return textureCache.get(key);

  const canvas = document.createElement('canvas');
  canvas.width = opts.size;
  canvas.height = opts.size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const size = opts.size;
  const count = Math.max(1, Math.floor(opts.panelsPerTile));
  const cell = size / count;

  // ベース（白/オフホワイト）
  ctx.fillStyle = opts.baseColor;
  ctx.fillRect(0, 0, size, size);

  // 各正方形パネルの内側にわずかな明暗差を付けて清潔感のある立体感を出す
  const inset = Math.max(2, Math.round(opts.lineWidth * 1.4));
  ctx.fillStyle = opts.panelInnerColor;
  for (let row = 0; row < count; row++) {
    for (let col = 0; col < count; col++) {
      ctx.fillRect(
        col * cell + inset,
        row * cell + inset,
        cell - inset * 2,
        cell - inset * 2
      );
    }
  }

  // 均等な正方形に区切るグレーの細線（ラップ境界でも途切れないよう両端にも描画）
  ctx.fillStyle = opts.lineColor;
  const halfLine = opts.lineWidth / 2;
  for (let i = 0; i <= count; i++) {
    const p = i * cell;
    ctx.fillRect(p - halfLine, 0, opts.lineWidth, size);
    ctx.fillRect(0, p - halfLine, size, opts.lineWidth);
  }

  // 線の交差点に通常線より太い十字形を描画（トーラス状に境界を跨ぐ位置にも描画）
  ctx.fillStyle = opts.crossColor;
  const halfCross = opts.crossWidth / 2;
  const arm = Math.min(cell * 0.45, opts.crossArm);
  for (let row = 0; row <= count; row++) {
    for (let col = 0; col <= count; col++) {
      const cx = col * cell;
      const cy = row * cell;
      // 横棒
      ctx.fillRect(cx - arm, cy - halfCross, arm * 2, opts.crossWidth);
      // 縦棒
      ctx.fillRect(cx - halfCross, cy - arm, opts.crossWidth, arm * 2);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;

  textureCache.set(key, texture);
  return texture;
}

/**
 * 壁用 MeshStandardMaterial を取得・再利用する。
 * @param {Partial<typeof ARENA_WALL.TEXTURE>} [overrides]
 * @returns {THREE.MeshStandardMaterial}
 */
export function getArenaWallMaterial(overrides = {}) {
  const opts = resolveOptions(overrides);
  const key = makeCacheKey(opts);
  if (materialCache.has(key)) return materialCache.get(key);

  const texture = getArenaWallTexture(opts);
  const material = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: texture,
    roughness: opts.roughness,
    metalness: opts.metalness,
    side: THREE.DoubleSide,
  });

  materialCache.set(key, material);
  return material;
}

/**
 * 床・坂用 MeshStandardMaterial を取得・再利用する。
 * 壁と同じ CanvasTexture を再利用し、無駄な Canvas 生成を避ける。
 * @param {Partial<typeof ARENA_WALL.FLOOR_SURFACE>} [overrides]
 * @returns {THREE.MeshStandardMaterial}
 */
export function getArenaFloorMaterial(overrides = {}) {
  const opts = {
    ...ARENA_WALL.FLOOR_SURFACE,
    ...overrides,
  };
  const key = `floor:${opts.color}:${opts.roughness}:${opts.metalness}`;
  if (materialCache.has(key)) return materialCache.get(key);

  const texture = getArenaWallTexture();
  const material = new THREE.MeshStandardMaterial({
    color: opts.color,
    map: texture,
    roughness: opts.roughness,
    metalness: opts.metalness,
    side: THREE.DoubleSide,
  });

  materialCache.set(key, material);
  return material;
}

/**
 * 非インデックス BufferGeometry（STL由来など）の三角形を
 * 「床・天面・坂（materialIndex: 0）」と「垂直壁面（materialIndex: 1）」に分け、
 * 隣接ブロック間および床・坂の間で模様のサイズ・密度が揃い、
 * 引き伸ばされないワールド座標ベースの正方形UVを設定する。
 * 形状・頂点座標・当たり判定は一切変更しない。
 *
 * @param {THREE.BufferGeometry} geometry
 * @param {{ tileSize?: number, uvOriginY?: number, wallNormalYThreshold?: number }} [options]
 * @returns {{ wallTriangleCount: number, otherTriangleCount: number }}
 */
export function applyWorldSpaceWallUVs(geometry, options = {}) {
  const tileSize = options.tileSize ?? ARENA_WALL.TILE_SIZE;
  const uvOriginY = options.uvOriginY ?? ARENA_WALL.BASE_Y;
  const wallNormalYThreshold = options.wallNormalYThreshold ?? 0.2;
  const panelsPerTile = ARENA_WALL.TEXTURE.panelsPerTile;
  const uvScale = 1 / (tileSize * panelsPerTile);

  const posAttr = geometry.attributes.position;
  const vertCount = posAttr.count;
  const triCount = Math.floor(vertCount / 3);

  const otherPos = [];
  const otherUv = [];
  const wallPos = [];
  const wallUv = [];

  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const ab = new THREE.Vector3();
  const ac = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const axisRef = new THREE.Vector3();
  const tangent = new THREE.Vector3();
  const bitangent = new THREE.Vector3();

  const pushTri = (targetPos, targetUv, verts, isWall, n) => {
    // 坂面は法線から直交基底を作って投影し、床と同じ実寸密度で正方形が伸びないようにする
    const isSlope = !isWall && Math.abs(n.y) < 0.99;
    if (isSlope) {
      if (Math.abs(n.x) >= Math.abs(n.z)) {
        axisRef.set(0, 0, 1);
      } else {
        axisRef.set(1, 0, 0);
      }
      tangent.crossVectors(axisRef, n).normalize();
      bitangent.crossVectors(n, tangent).normalize();
    }

    for (const v of verts) {
      targetPos.push(v.x, v.y, v.z);
      if (isWall) {
        const u = Math.abs(n.x) >= Math.abs(n.z) ? v.z * uvScale : v.x * uvScale;
        const vv = (v.y - uvOriginY) * uvScale;
        targetUv.push(u, vv);
      } else if (isSlope) {
        const u = v.dot(tangent) * uvScale;
        const vv = v.dot(bitangent) * uvScale;
        targetUv.push(u, vv);
      } else {
        targetUv.push(v.x * uvScale, v.z * uvScale);
      }
    }
  };

  for (let i = 0; i < triCount; i++) {
    const idx = i * 3;
    a.fromBufferAttribute(posAttr, idx);
    b.fromBufferAttribute(posAttr, idx + 1);
    c.fromBufferAttribute(posAttr, idx + 2);

    ab.subVectors(b, a);
    ac.subVectors(c, a);
    normal.crossVectors(ab, ac);
    if (normal.lengthSq() > 1e-12) normal.normalize();

    const isWall = Math.abs(normal.y) < wallNormalYThreshold;
    if (isWall) {
      pushTri(wallPos, wallUv, [a, b, c], true, normal);
    } else {
      pushTri(otherPos, otherUv, [a, b, c], false, normal);
    }
  }

  const combinedPos = new Float32Array(otherPos.length + wallPos.length);
  combinedPos.set(otherPos, 0);
  combinedPos.set(wallPos, otherPos.length);

  const combinedUv = new Float32Array(otherUv.length + wallUv.length);
  combinedUv.set(otherUv, 0);
  combinedUv.set(wallUv, otherUv.length);

  geometry.setAttribute('position', new THREE.BufferAttribute(combinedPos, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(combinedUv, 2));

  geometry.clearGroups();
  const otherVertCount = otherPos.length / 3;
  const wallVertCount = wallPos.length / 3;
  if (otherVertCount > 0) {
    geometry.addGroup(0, otherVertCount, 0);
  }
  if (wallVertCount > 0) {
    geometry.addGroup(otherVertCount, wallVertCount, 1);
  }

  geometry.computeVertexNormals();
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();

  return {
    wallTriangleCount: wallVertCount / 3,
    otherTriangleCount: otherVertCount / 3,
  };
}
