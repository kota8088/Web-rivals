/* ============================================================
   Web RIVALS — QuickActionSystem
   Phase 2-8: Quick Melee（F） / Quick Utility（G）
   ============================================================ */

import { WEAPON_IDS } from './constants.js';

export class QuickActionSystem {
  /**
   * @param {import('./WeaponState.js').WeaponState} weaponState
   * @param {import('./Weapons.js').Weapons} weapons
   * @param {import('./GrenadeSystem.js').GrenadeSystem} grenadeSystem
   * @param {import('./WeaponViewModel.js').WeaponViewModel | null} viewModel
   * @param {import('./Player.js').Player} player
   */
  constructor(weaponState, weapons, grenadeSystem, viewModel, player) {
    this.weaponState = weaponState;
    this.weapons = weapons;
    this.grenadeSystem = grenadeSystem;
    this.viewModel = viewModel;
    this.player = player;

    this.activeType = null; // 'melee' | 'utility' | null
    this.previousWeapon = null;
    this.restoreTimer = 0;
  }

  /**
   * Quick Melee（Fキー）: 一時的に Fists へ切り替えて攻撃（30ダメージ）し、直前の武器へ戻す。
   * @param {number} now performance.now() / 1000
   * @returns {boolean}
   */
  triggerQuickMelee(now) {
    if (this.player?.isDead) return false;
    if (this.activeType) return false;

    const prev = this.weaponState.current;
    const switched = prev !== WEAPON_IDS.FISTS;
    if (switched) {
      this.grenadeSystem?.cancelCharge();
      this.weaponState.setWeapon(WEAPON_IDS.FISTS);
      this.viewModel?.setVisible(WEAPON_IDS.FISTS);
    }

    const attacked = this.weapons.tryQuickMelee(now);
    if (switched) {
      this.activeType = 'melee';
      this.previousWeapon = prev;
      // パンチアニメーションが見える短い時間だけ保持して直前武器へ戻す
      this.restoreTimer = attacked ? 0.24 : 0.08;
    }
    return attacked;
  }

  /**
   * Quick Utility（Gキー）: チャージなしで通常距離に即時投擲し、直前の武器へ戻す。
   * 通常グレネードと15秒クールダウンを共有する。
   * @returns {boolean}
   */
  triggerQuickUtility() {
    if (this.player?.isDead) return false;
    if (this.activeType) return false;
    if (!this.grenadeSystem.canThrow()) return false;

    const prev = this.weaponState.current;
    const switched = prev !== WEAPON_IDS.GRENADE;
    if (switched) {
      this.weaponState.setWeapon(WEAPON_IDS.GRENADE);
      this.viewModel?.setVisible(WEAPON_IDS.GRENADE);
    }

    const thrown = this.grenadeSystem.throwQuick();

    // 投擲後は即座に直前の武器へ戻す
    if (switched) {
      this.weaponState.setWeapon(prev);
      this.viewModel?.setVisible(prev);
    }
    return thrown;
  }

  /** 毎フレーム更新 */
  update(dt) {
    if (!this.activeType) return;
    if (this.player?.isDead) {
      this.reset();
      return;
    }

    this.restoreTimer -= dt;
    if (this.restoreTimer <= 0) {
      this._restorePrevious();
    }
  }

  /** 手動で武器を切り替えた場合、自動復元をキャンセルして手動選択を優先する */
  notifyManualWeaponSwitch() {
    if (this.activeType) {
      this.activeType = null;
      this.previousWeapon = null;
      this.restoreTimer = 0;
    }
  }

  _restorePrevious() {
    const prev = this.previousWeapon;
    this.activeType = null;
    this.previousWeapon = null;
    this.restoreTimer = 0;
    if (prev && prev !== this.weaponState.current) {
      this.weaponState.setWeapon(prev);
      this.viewModel?.setVisible(prev);
    }
  }

  /** 死亡・リスポーン時のリセット */
  reset() {
    this.activeType = null;
    this.previousWeapon = null;
    this.restoreTimer = 0;
  }
}
