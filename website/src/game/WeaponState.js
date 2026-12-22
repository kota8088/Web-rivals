/* ============================================================
   Web RIVALS — WeaponState
   Phase 2-5: 武器別弾薬管理・初期化・リスポーン連携
   ============================================================ */

import { WEAPON_IDS, WEAPONS, IMPLEMENTED_WEAPONS } from './constants.js';

function createAmmoState(def) {
  if (def.magSize == null) return null;
  return {
    mag: def.magSize,
    reserve: def.reserveMax,
    isReloading: false,
    reloadEndTime: 0,
  };
}

export class WeaponState {
  constructor() {
    // 全武器の弾薬状態を初期化（未実装武器も将来用に枠だけ持つ）
    this.ammo = {};
    for (const id of Object.values(WEAPON_IDS)) {
      if (WEAPONS[id]) {
        this.ammo[id] = createAmmoState(WEAPONS[id]);
      }
    }

    // 初期武器は Assault
    this.current = WEAPON_IDS.ASSAULT;

    this._listeners = new Set();
  }

  setWeapon(id) {
    if (!IMPLEMENTED_WEAPONS.includes(id)) return false; // 未実装武器は不可
    if (this.current === id) return false;
    this.current = id;
    this._listeners.forEach((fn) => fn(id));
    return true;
  }

  isFists() {
    return this.current === WEAPON_IDS.FISTS;
  }

  getCurrentDef() {
    return WEAPONS[this.current];
  }

  getCurrentAmmo() {
    return this.ammo[this.current];
  }

  /** 全武器の弾薬・リロード状態を初期化（リスポーン時） */
  resetAll() {
    for (const id of Object.values(WEAPON_IDS)) {
      if (WEAPONS[id]) {
        this.ammo[id] = createAmmoState(WEAPONS[id]);
      }
    }
    this.current = WEAPON_IDS.ASSAULT;
    this._listeners.forEach((fn) => fn(this.current));
  }

  onChange(fn) {
    this._listeners.add(fn);
    return () => this._listeners.delete(fn);
  }
}