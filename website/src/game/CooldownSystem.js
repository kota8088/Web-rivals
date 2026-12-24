/* ============================================================
   Web RIVALS — CooldownSystem
   Phase 2-8: 共通クールダウン管理（通常グレネード / Quick Utility 共用）
   ============================================================ */

export class CooldownSystem {
  constructor() {
    /** @type {Map<string, { remaining: number, duration: number }>} */
    this._entries = new Map();
  }

  /**
   * クールダウンを開始する
   * @param {string} id
   * @param {number} duration 秒
   */
  start(id, duration) {
    const safeDuration = Math.max(0, Number(duration) || 0);
    if (safeDuration <= 0) {
      this._entries.delete(id);
      return;
    }
    this._entries.set(id, { remaining: safeDuration, duration: safeDuration });
  }

  /** 毎フレーム更新 */
  update(dt) {
    if (dt <= 0) return;
    for (const [id, entry] of this._entries.entries()) {
      entry.remaining = Math.max(0, entry.remaining - dt);
      if (entry.remaining <= 0) {
        this._entries.delete(id);
      }
    }
  }

  /** 残り秒数（使用可能なら 0） */
  getRemaining(id) {
    const entry = this._entries.get(id);
    return entry ? Math.max(0, entry.remaining) : 0;
  }

  /** 設定された総クールダウン秒数 */
  getDuration(id) {
    const entry = this._entries.get(id);
    return entry ? entry.duration : 0;
  }

  /** 進捗率（0: 開始直後, 1: 使用可能） */
  getProgress(id) {
    const entry = this._entries.get(id);
    if (!entry || entry.duration <= 0) return 1;
    return 1 - Math.min(1, Math.max(0, entry.remaining / entry.duration));
  }

  /** 使用可能か */
  isReady(id) {
    return this.getRemaining(id) <= 0;
  }

  /** 特定IDをリセット */
  reset(id) {
    this._entries.delete(id);
  }

  /** すべてのクールダウンをリセット */
  resetAll() {
    this._entries.clear();
  }
}
