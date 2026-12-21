/* ============================================================
   Web RIVALS — STL arena and collision queries
   ============================================================ */

import * as THREE from 'three';
import { STLLoader } from 'three/addons/loaders/STLLoader.js';
import { MAP, PLAYER } from './constants.js';

export class Arena {
  constructor(scene) {
    this.scene = scene;
    this.mesh = null;
    this.triangles = [];
    this.raycaster = new THREE.Raycaster();
    this.spawnMarkers = [];
    this.ready = new STLLoader()
      .loadAsync(new URL('./arena.stl', import.meta.url).href)
      .then((geometry) => {
        this._addGeometry(geometry);
        this._addSpawnMarkers();
        return this;
      });
  }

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
    geometry.computeVertexNormals();

    this.mesh = new THREE.Mesh(
      geometry,
      new THREE.MeshStandardMaterial({
        color: 0x596b7d,
        roughness: 0.86,
        metalness: 0.05,
        side: THREE.DoubleSide,
      })
    );
    this.mesh.name = 'stl-arena';
    this.mesh.receiveShadow = true;
    this.scene.add(this.mesh);

    const positions = geometry.attributes.position;
    for (let i = 0; i < positions.count; i += 3) {
      this.triangles.push(new THREE.Triangle(
        new THREE.Vector3().fromBufferAttribute(positions, i),
        new THREE.Vector3().fromBufferAttribute(positions, i + 1),
        new THREE.Vector3().fromBufferAttribute(positions, i + 2)
      ));
    }
  }

  _addSpawnMarkers() {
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
    const triangleBox = new THREE.Box3();
    for (const triangle of this.triangles) {
      triangleBox.setFromPoints([triangle.a, triangle.b, triangle.c]);
      if (playerBox.intersectsBox(triangleBox) && playerBox.intersectsTriangle(triangle)) {
        return true;
      }
    }
    return false;
  }
}
