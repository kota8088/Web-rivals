import './style.css';

/* ============================================================
   Web RIVALS — Phase 1
   言語切り替え / ナビゲーション / ニュース・ランキング描画
   ============================================================ */

/* ---------- 翻訳辞書 ---------- */
const translations = {
  jp: {
    nav_home: 'ホーム',
    nav_game: 'ゲーム',
    nav_news: 'ニュース',
    nav_ranking: 'ランキング',
    nav_account: 'アカウント',

    hero_eyebrow: '近未来FPS体験',
    hero_title: 'ENTER THE BATTLE.',
    hero_sub: 'FIGHT. COMPETE. DOMINATE.',
    hero_play: '今すぐプレイ',
    hero_learn: '詳しく見る',

    game_tag: 'ゲーム紹介',
    game_title: 'アリーナへようこそ',
    game_desc:
      'Web RIVALSは、スキル・戦略・スピードがすべてを決める高速近未来FPS。アリーナを制し、世界ランクを駆け上がれ。',
    feat1_title: '電光石火の戦闘',
    feat1_desc: '精密さを求める競技FPSプレイヤーのための、素早くレスポンシブな銃撃戦。',
    feat2_title: 'ランク戦',
    feat2_desc: 'グローバルリーダーボードを駆け上がれ。すべての試合があなたの競技ランクに影響する。',
    feat3_title: '近未来兵器',
    feat3_desc: '次世代の武器とSFガジェットを使いこなし、自分のプレイスタイルを確立せよ。',
    feat4_title: 'グローバルサーバー',
    feat4_desc: '競技向けに最適化された低遅延サーバーで、世界中のライバルと戦おう。',

    news_tag: '最新アップデート',
    news_title: 'ニュース＆お知らせ',
    news_desc: 'パッチ、イベント、メンテナンス情報をチェック。',

    rank_tag: 'グローバルリーダーボード',
    rank_title: 'トップライバル',
    rank_desc: '今シーズン、アリーナを席巻するトッププレイヤーたち。',
    rank_col_rank: '順位',
    rank_col_player: 'プレイヤー',
    rank_col_points: 'ポイント',

    account_tag: 'アカウント',
    account_title: 'ライバルに参加せよ',
    account_desc:
      'アカウントを作成して進行状況を保存し、ランクを追跡し、世界中のプレイヤーと競おう。',
    account_login: 'ログイン',
    account_register: '新規登録',
    account_note: '※ 認証機能は今後のアップデートで実装予定です。',

    footer_tagline: '戦え。競え。支配せよ。',
    footer_site: 'サイト',
    footer_legal: '法的情報',
    footer_terms: '利用規約',
    footer_privacy: 'プライバシーポリシー',
    footer_copyright: '© 2025 Web RIVALS. All rights reserved.',

    cat_update: 'アップデート',
    cat_notice: 'お知らせ',
    cat_maintenance: 'メンテナンス'
  },
  en: {
    nav_home: 'HOME',
    nav_game: 'GAME',
    nav_news: 'NEWS',
    nav_ranking: 'RANKING',
    nav_account: 'ACCOUNT',

    hero_eyebrow: 'FUTURISTIC FPS EXPERIENCE',
    hero_title: 'ENTER THE BATTLE.',
    hero_sub: 'FIGHT. COMPETE. DOMINATE.',
    hero_play: 'PLAY NOW',
    hero_learn: 'LEARN MORE',

    game_tag: 'THE GAME',
    game_title: 'WELCOME TO THE ARENA',
    game_desc:
      'Web RIVALS is a fast-paced futuristic FPS where skill, strategy, and speed decide everything. Dominate the arena and climb the global ranks.',
    feat1_title: 'LIGHTNING COMBAT',
    feat1_desc: 'Fast, responsive gunplay built for competitive FPS players who crave precision.',
    feat2_title: 'RANKED COMPETITION',
    feat2_desc: 'Climb the global leaderboard. Every match counts toward your competitive rank.',
    feat3_title: 'FUTURISTIC ARSENAL',
    feat3_desc: 'Master a suite of next-gen weapons and sci-fi gadgets tailored to your playstyle.',
    feat4_title: 'GLOBAL SERVERS',
    feat4_desc: 'Play with rivals worldwide on low-latency servers optimized for competition.',

    news_tag: 'LATEST UPDATES',
    news_title: 'NEWS & ANNOUNCEMENTS',
    news_desc: 'Stay up to date with patches, events, and maintenance info.',

    rank_tag: 'GLOBAL LEADERBOARD',
    rank_title: 'TOP RIVALS',
    rank_desc: 'The top players dominating the arena this season.',
    rank_col_rank: 'RANK',
    rank_col_player: 'PLAYER',
    rank_col_points: 'POINTS',

    account_tag: 'ACCOUNT',
    account_title: 'JOIN THE RIVALS',
    account_desc:
      'Create your account to save your progress, track your rank, and compete with players worldwide.',
    account_login: 'LOGIN',
    account_register: 'SIGN UP',
    account_note: '* Authentication will be available in a future update.',

    footer_tagline: 'Fight. Compete. Dominate.',
    footer_site: 'SITE',
    footer_legal: 'LEGAL',
    footer_terms: 'Terms of Service',
    footer_privacy: 'Privacy Policy',
    footer_copyright: '© 2025 Web RIVALS. All rights reserved.',

    cat_update: 'UPDATE',
    cat_notice: 'NOTICE',
    cat_maintenance: 'MAINTENANCE'
  }
};

/* ---------- サンプルデータ ---------- */
const newsData = [
  {
    date: '2025-11-15',
    category: 'update',
    title: {
      jp: 'バージョン1.2.0アップデート — 新マップ「NEON DOCK」追加',
      en: 'Version 1.2.0 Update — New Map "NEON DOCK"'
    },
    excerpt: {
      jp: '新マップ「NEON DOCK」が追加。武器バランスの調整とランクシステムの改善も実施。',
      en: 'Added new map "NEON DOCK". Weapon balance adjustments and ranked system improvements included.'
    }
  },
  {
    date: '2025-11-08',
    category: 'notice',
    title: {
      jp: 'シーズン2「RISE OF RIVALS」開幕',
      en: 'Season 2 "RISE OF RIVALS" Begins'
    },
    excerpt: {
      jp: '新シーズンが開幕。限定スキンとランク報酬をチェック。',
      en: 'A new season has begun. Check out exclusive skins and rank rewards.'
    }
  },
  {
    date: '2025-11-01',
    category: 'maintenance',
    title: {
      jp: 'サーバーメンテナンスのお知らせ（11/3 02:00-05:00）',
      en: 'Scheduled Server Maintenance (Nov 3, 02:00-05:00)'
    },
    excerpt: {
      jp: '11月3日 02:00〜05:00（JST）にサーバーメンテナンスを実施します。',
      en: 'Server maintenance will be performed on Nov 3, 02:00-05:00 (JST).'
    }
  }
];

const rankingData = [
  { rank: 1, name: 'SHADOW_X', points: 128450 },
  { rank: 2, name: 'NEON_BLADE', points: 121300 },
  { rank: 3, name: 'VIPER_77', points: 118920 },
  { rank: 4, name: 'GHOST_PRO', points: 112500 },
  { rank: 5, name: 'ZERO_DAY', points: 109870 }
];

/* ---------- 現在の言語 ---------- */
let currentLang = localStorage.getItem('wr_lang') || 'jp';

/* ---------- テキスト適用 ---------- */
function applyLanguage(lang) {
  currentLang = lang;
  localStorage.setItem('wr_lang', lang);
  document.documentElement.lang = lang === 'jp' ? 'ja' : 'en';

  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const key = el.getAttribute('data-i18n');
    const text = translations[lang][key];
    if (text !== undefined) el.textContent = text;
  });

  // 言語ボタンの active 状態
  document.querySelectorAll('.lang-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.lang === lang);
  });

  // 動的コンテンツを再描画
  renderNews();
  renderRanking();
}

/* ---------- ニュース描画 ---------- */
function renderNews() {
  const list = document.getElementById('newsList');
  if (!list) return;

  list.innerHTML = newsData
    .map((item) => {
      const catLabel = translations[currentLang][`cat_${item.category}`] || item.category;
      return `
        <article class="news-item">
          <div class="news-meta">
            <time class="news-date" datetime="${item.date}">${item.date}</time>
            <span class="news-cat news-cat-${item.category}">${catLabel}</span>
          </div>
          <h3 class="news-title">${item.title[currentLang]}</h3>
          <p class="news-excerpt">${item.excerpt[currentLang]}</p>
        </article>
      `;
    })
    .join('');
}

/* ---------- ランキング描画 ---------- */
function renderRanking() {
  const body = document.getElementById('rankBody');
  if (!body) return;

  body.innerHTML = rankingData
    .map(
      (p) => `
        <div class="rank-row" role="row">
          <span class="rank-pos rank-pos-${p.rank}" role="cell">#${p.rank}</span>
          <span class="rank-name" role="cell">${p.name}</span>
          <span class="rank-points" role="cell">${p.points.toLocaleString()}</span>
        </div>
      `
    )
    .join('');
}

/* ---------- ナビゲーション ---------- */
function initNav() {
  const navToggle = document.getElementById('navToggle');
  const mainNav = document.getElementById('mainNav');

  // モバイルメニュー開閉
  if (navToggle && mainNav) {
    navToggle.addEventListener('click', () => {
      const isOpen = mainNav.classList.toggle('open');
      navToggle.classList.toggle('open', isOpen);
      navToggle.setAttribute('aria-expanded', String(isOpen));
    });
  }

  // リンククリックでスムーズスクロール＆メニュークローズ
  document.querySelectorAll('a[href^="#"]').forEach((link) => {
    link.addEventListener('click', (e) => {
      const href = link.getAttribute('href');
      if (href === '#' || href.length < 2) return;
      const target = document.querySelector(href);
      if (!target) return;

      e.preventDefault();
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });

      if (mainNav && mainNav.classList.contains('open')) {
        mainNav.classList.remove('open');
        navToggle.classList.remove('open');
        navToggle.setAttribute('aria-expanded', 'false');
      }
    });
  });
}

/* ---------- スクロール時のヘッダー効果 ---------- */
function initHeaderScroll() {
  const header = document.getElementById('siteHeader');
  if (!header) return;

  const onScroll = () => {
    header.classList.toggle('scrolled', window.scrollY > 20);
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
}

/* ---------- 認証ボタン（仮） ---------- */
function initAuthButtons() {
  const loginBtn = document.getElementById('loginBtn');
  const registerBtn = document.getElementById('registerBtn');

  const message =
    currentLang === 'jp'
      ? '認証機能は今後のアップデートで実装予定です。'
      : 'Authentication will be available in a future update.';

  loginBtn?.addEventListener('click', () => {
    alert(currentLang === 'jp' ? 'ログイン：' + message : 'Login: ' + message);
  });
  registerBtn?.addEventListener('click', () => {
    alert(currentLang === 'jp' ? '新規登録：' + message : 'Sign up: ' + message);
  });
}

/* ---------- 初期化 ---------- */
function init() {
  // 言語ボタン
  document.querySelectorAll('.lang-btn').forEach((btn) => {
    btn.addEventListener('click', () => applyLanguage(btn.dataset.lang));
  });

  initNav();
  initHeaderScroll();
  initAuthButtons();

  // 初回描画（localStorage の言語を復元）
  applyLanguage(currentLang);
}

document.addEventListener('DOMContentLoaded', init);