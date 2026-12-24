/* ============================================================
   Web RIVALS — InputSystem
   Phase 2-8: 設定変更・重複検出・デフォルト復帰対応のキー入力管理
   ============================================================ */

import { DEFAULT_KEY_BINDINGS } from './constants.js';

const STORAGE_KEY = 'web-rivals-key-bindings-v1';

/**
 * 既存操作互換のための固定セカンダリキー（UI主キーと併存可能）
 */
const SECONDARY_ALIASES = {
  ShiftRight: 'dash',
  ControlLeft: 'crouchSlide',
};

export class InputSystem {
  /**
   * @param {Record<string, string>} [initialBindings]
   */
  constructor(initialBindings = null) {
    this.defaults = { ...DEFAULT_KEY_BINDINGS };
    /** @type {Record<string, string>} */
    this.bindings = { ...this.defaults };
    this._codeToAction = new Map();

    if (initialBindings) {
      this._applyRaw(initialBindings);
    } else {
      this._loadFromStorage();
    }
    this._rebuildLookup();
  }

  _applyRaw(raw) {
    for (const action of Object.keys(this.defaults)) {
      if (typeof raw[action] === 'string' && raw[action].length > 0) {
        this.bindings[action] = raw[action];
      }
    }
  }

  _loadFromStorage() {
    try {
      if (typeof localStorage === 'undefined') return;
      const saved = localStorage.getItem(STORAGE_KEY);
      if (!saved) return;
      const parsed = JSON.parse(saved);
      if (parsed && typeof parsed === 'object') {
        this._applyRaw(parsed);
      }
    } catch {
      // 読み込み失敗時はデフォルトを使用
    }
  }

  _saveToStorage() {
    try {
      if (typeof localStorage === 'undefined') return;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.bindings));
    } catch {
      // 保存できない環境ではメモリ上のみ保持
    }
  }

  _rebuildLookup() {
    this._codeToAction.clear();
    for (const [action, code] of Object.entries(this.bindings)) {
      if (code) this._codeToAction.set(code, action);
    }
    for (const [aliasCode, action] of Object.entries(SECONDARY_ALIASES)) {
      if (!this._codeToAction.has(aliasCode)) {
        this._codeToAction.set(aliasCode, action);
      }
    }
  }

  /**
   * 現在のキー設定を複製して返す
   * @returns {Record<string, string>}
   */
  getBindings() {
    return { ...this.bindings };
  }

  /**
   * アクションに割り当てられたキーコードを返す
   * @param {string} action
   */
  getKey(action) {
    return this.bindings[action] ?? null;
  }

  /**
   * 重複しているキーを検出して返す
   * @returns {Array<{ code: string, actions: string[] }>}
   */
  findConflicts() {
    /** @type {Map<string, string[]>} */
    const byCode = new Map();
    for (const [action, code] of Object.entries(this.bindings)) {
      if (!code) continue;
      if (!byCode.has(code)) byCode.set(code, []);
      byCode.get(code).push(action);
    }
    const conflicts = [];
    for (const [code, actions] of byCode.entries()) {
      if (actions.length > 1) {
        conflicts.push({ code, actions });
      }
    }
    return conflicts;
  }

  /**
   * 単一アクションのキーを変更する（重複時は拒否し衝突先を返す）
   * @param {string} action
   * @param {string} code
   * @param {{ allowConflict?: boolean }} [options]
   * @returns {{ ok: boolean, conflictAction: string | null }}
   */
  setBinding(action, code, options = {}) {
    if (!(action in this.defaults)) {
      return { ok: false, conflictAction: null };
    }
    if (typeof code !== 'string' || code.length === 0) {
      return { ok: false, conflictAction: null };
    }
    let conflictAction = null;
    for (const [otherAction, otherCode] of Object.entries(this.bindings)) {
      if (otherAction !== action && otherCode === code) {
        conflictAction = otherAction;
        break;
      }
    }
    if (conflictAction && !options.allowConflict) {
      return { ok: false, conflictAction };
    }
    this.bindings[action] = code;
    this._rebuildLookup();
    this._saveToStorage();
    return { ok: true, conflictAction };
  }

  /** すべてのキー設定をデフォルトに戻す */
  resetDefaults() {
    this.bindings = { ...this.defaults };
    this._rebuildLookup();
    this._saveToStorage();
    return this.getBindings();
  }

  /** キーボードイベントから正規化コードを取得 */
  normalizeEventCode(e) {
    const key = typeof e.key === 'string' ? e.key.toLowerCase() : '';
    const fallback = {
      w: 'KeyW',
      a: 'KeyA',
      s: 'KeyS',
      d: 'KeyD',
      c: 'KeyC',
      f: 'KeyF',
      g: 'KeyG',
      r: 'KeyR',
      t: 'KeyT',
      y: 'KeyY',
      ' ': 'Space',
      control: 'ControlLeft',
      shift: 'ShiftLeft',
    };
    return e.code || fallback[key] || e.key;
  }

  /**
   * キーコードに対応するアクション名を返す
   * @param {string} code
   */
  getActionForCode(code) {
    return this._codeToAction.get(code) ?? null;
  }

  /**
   * 表示用短縮ラベル（HUD向け）
   * @param {string} action
   */
  getDisplayLabel(action) {
    const code = this.bindings[action];
    if (!code) return '?';
    if (code.startsWith('Key')) return code.slice(3);
    if (code.startsWith('Digit')) return code.slice(5);
    if (code === 'Space') return 'SPACE';
    if (code === 'ShiftLeft' || code === 'ShiftRight') return 'SHIFT';
    if (code === 'ControlLeft' || code === 'ControlRight') return 'CTRL';
    return code.toUpperCase();
  }
}
