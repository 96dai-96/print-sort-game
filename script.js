// =========================================
// プリント仕分け大作戦！（仮） メインスクリプト
// =========================================

(() => {
  "use strict";

  // -----------------------------------------
  // 定数・設定
  // -----------------------------------------
  const GAME_DURATION = 60.0; // 制限時間（秒）
  const MISS_PENALTY_SEC = 3.0; // ミス時の時間ペナルティ（秒）
  const FEVER_COMBO_THRESHOLD = 10; // フィーバー突入コンボ数
  const SWIPE_THRESHOLD = 80; // スワイプ確定のしきい値（px）
  const HIGHSCORE_KEY = "print_sort_proto_highscore_v1";

  // -----------------------------------------
  // Web Audio API による簡易サウンドエンジン
  // -----------------------------------------
  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.enabled = true;
    }

    /** ユーザー操作後にAudioContextを初期化する */
    ensureContext() {
      if (!this.enabled) return null;
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === "suspended") {
        this.ctx.resume();
      }
      return this.ctx;
    }

    /** 正解音（コンボに応じて少しピッチが上がる） */
    playCorrect(combo) {
      const ctx = this.ensureContext();
      if (!ctx) return;

      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      // コンボに合わせて最大+6半音まで上昇
      const semitoneBoost = Math.min(combo, 12) * 0.5;
      const baseFreq = 587.33 * Math.pow(2, semitoneBoost / 12); // D5基準

      osc.type = "triangle";
      osc.frequency.setValueAtTime(baseFreq, now);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.35, now + 0.08);

      gain.gain.setValueAtTime(0.16, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.17);
    }

    /** 不正解音（ブザー） */
    playWrong() {
      const ctx = this.ensureContext();
      if (!ctx) return;

      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(170, now);
      osc.frequency.linearRampToValueAtTime(115, now + 0.22);

      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.25);
    }

    /** フィーバー突入ジングル */
    playFever() {
      const ctx = this.ensureContext();
      if (!ctx) return;

      const notes = [523.25, 659.25, 783.99, 1046.5]; // C5 E5 G5 C6
      const now = ctx.currentTime;

      notes.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const t = now + i * 0.055;

        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.14, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.2);
      });
    }

    /** タイムアップ音 */
    playFinish() {
      const ctx = this.ensureContext();
      if (!ctx) return;

      const notes = [659.25, 587.33, 523.25, 783.99];
      const now = ctx.currentTime;
      notes.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const t = now + i * 0.1;

        osc.type = "triangle";
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.15, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.25);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.26);
      });
    }
  }

  const sound = new SoundEngine();

  // -----------------------------------------
  // 日付ユーティリティ
  // -----------------------------------------
  const today = new Date();

  /** 基準日から指定日数ずらした日付文字列（M月D日）を返す */
  function formatOffsetDate(offsetDays, includeYear = false) {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() + offsetDays);
    const m = d.getMonth() + 1;
    const day = d.getDate();
    if (includeYear) {
      return `${d.getFullYear()}年${m}月${day}日`;
    }
    return `${m}月${day}日`;
  }

  /** 去年の日付文字列を返す */
  function formatLastYearDate(offsetDays = 0) {
    const d = new Date(today.getFullYear() - 1, today.getMonth(), today.getDate() + offsetDays);
    return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`;
  }

  /** ランダムな整数 [min, max] */
  function randInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  // -----------------------------------------
  // プリント生成テンプレート
  // -----------------------------------------
  // answer: "keep"（必要） | "trash"（不要）
  // tricky: true の場合はひっかけプリント
  const PRINT_GENERATORS = [
    // ===== 必要（基本） =====
    () => {
      const days = randInt(2, 14);
      return {
        answer: "keep",
        tricky: false,
        theme: "theme-official",
        category: "学校・提出物",
        stamp: { text: "要提出", color: "stamp-red" },
        icon: "📝",
        title: "進路希望調査票",
        dateLabel: "提出期限",
        dateValue: formatOffsetDate(days),
        body: "保護者の方の署名・押印のうえ、担任まで必ずご提出ください。",
        footer: "3年2組 担任",
        missMsg: "大事な『進路希望調査票』をシュレッダーにかけてしまった！"
      };
    },
    () => {
      const days = randInt(3, 20);
      return {
        answer: "keep",
        tricky: false,
        theme: "theme-invoice",
        category: "公共料金",
        stamp: { text: "未払い", color: "stamp-red" },
        icon: "⚡",
        title: "電気料金 払込取扱票",
        dateLabel: "お支払期限",
        dateValue: formatOffsetDate(days),
        body: "今月分のご利用料金：8,420円。期限までにコンビニ等でお支払いください。",
        footer: "電力カスタマーセンター",
        missMsg: "未払いの『電気料金請求書』を捨ててしまった！電気が止まる！"
      };
    },
    () => {
      const days = randInt(4, 15);
      return {
        answer: "keep",
        tricky: false,
        theme: "theme-official",
        category: "試験案内",
        stamp: { text: "重要", color: "stamp-blue" },
        icon: "📚",
        title: "期末テスト範囲表",
        dateLabel: "試験開始日",
        dateValue: formatOffsetDate(days),
        body: "英語：p.42〜68 / 数学：二次関数すべて / 提出ワークも同日締切。",
        footer: "教務部",
        missMsg: "これからの『期末テスト範囲表』を捨ててしまった！"
      };
    },
    () => {
      return {
        answer: "keep",
        tricky: false,
        theme: "theme-invoice",
        category: "経理・税金",
        stamp: { text: "保管必須", color: "stamp-blue" },
        icon: "🧾",
        title: "医療費の領収書（確定申告用）",
        dateLabel: "発行日",
        dateValue: formatOffsetDate(-randInt(2, 20)),
        body: "医療費控除の申告に必要です。5年間は大切に保管してください。",
        footer: "中央クリニック",
        missMsg: "確定申告用の『医療費領収書』をシュレッダーにかけた！"
      };
    },
    () => {
      const days = randInt(1, 10);
      return {
        answer: "keep",
        tricky: false,
        theme: "theme-official",
        category: "会社・人事",
        stamp: { text: "期限厳守", color: "stamp-red" },
        icon: "🏢",
        title: "年末調整 扶養控除申告書",
        dateLabel: "社内締切",
        dateValue: formatOffsetDate(days),
        body: "必要事項を記入し、控除証明書を添付のうえ総務部へ提出してください。",
        footer: "総務部 給与担当",
        missMsg: "期限前の『年末調整書類』を捨ててしまった！"
      };
    },
    () => {
      const days = randInt(1, 12);
      return {
        answer: "keep",
        tricky: false,
        theme: "theme-official",
        category: "健康管理",
        stamp: { text: "予約票", color: "stamp-blue" },
        icon: "🏥",
        title: "健康診断 受診予約票",
        dateLabel: "受診日",
        dateValue: formatOffsetDate(days),
        body: "受付時間 9:30。前夜21時以降は絶食でお越しください。当日持参必須。",
        footer: "健診センター",
        missMsg: "これからの『健康診断の予約票』を捨ててしまった！"
      };
    },
    () => {
      return {
        answer: "keep",
        tricky: false,
        theme: "theme-invoice",
        category: "契約書類",
        stamp: { text: "永久保存", color: "stamp-red" },
        icon: "🔑",
        title: "賃貸借契約書（お客様控え）",
        dateLabel: null,
        dateValue: null,
        body: "退去時の敷金精算および更新手続きに必要です。紛失しないよう保管してください。",
        footer: "〇〇不動産管理",
        missMsg: "大事な『賃貸契約書の控え』をシュレッダーにかけた！"
      };
    },
    () => {
      return {
        answer: "keep",
        tricky: false,
        theme: "theme-memo",
        category: "重要メモ",
        stamp: { text: "極秘", color: "stamp-orange" },
        icon: "🔐",
        title: "新PCログインID・初期パスワード",
        dateLabel: null,
        dateValue: null,
        body: "社内ポータル・メール設定用の初期アカウント情報です。設定完了まで保管。",
        footer: "情報システム課",
        missMsg: "ログイン情報が書かれた『重要メモ』を捨ててしまった！"
      };
    },
    () => {
      const days = randInt(2, 9);
      return {
        answer: "keep",
        tricky: false,
        theme: "theme-flyer",
        category: "おトク券",
        stamp: { text: "有効", color: "stamp-orange" },
        icon: "🎁",
        title: "家電量販店 5,000円ギフト券",
        dateLabel: "有効期限",
        dateValue: formatOffsetDate(days),
        body: "全店舗で使える5,000円分の商品券！お会計時にレジへご提示ください。",
        footer: "デンキワールド",
        missMsg: "まだ使える『5,000円ギフト券』をゴミ箱に捨ててしまった！"
      };
    },

    // ===== 不要（基本） =====
    () => {
      const pastDays = -randInt(2, 20);
      return {
        answer: "trash",
        tricky: false,
        theme: "theme-flyer",
        category: "広告チラシ",
        stamp: { text: "SALE", color: "stamp-orange" },
        icon: "🍕",
        title: "宅配ピザ 週末半額クーポン",
        dateLabel: "有効期限",
        dateValue: formatOffsetDate(pastDays),
        body: "Lサイズ全品50%OFF！※有効期限を過ぎたクーポンはご利用いただけません。",
        footer: "アツアツピザ宅配便",
        missMsg: "期限切れの『ピザのチラシ』を大事にファイリングしてしまった…"
      };
    },
    () => {
      return {
        answer: "trash",
        tricky: false,
        theme: "theme-scrap",
        category: "謎の紙",
        stamp: null,
        icon: "✏️",
        title: "電話中の落書きメモ",
        dateLabel: null,
        dateValue: null,
        body: "ぐるぐるの渦巻きと、謎のネコのイラストだけが描かれている裏紙。",
        footer: "裏紙",
        missMsg: "ただの『落書きだけの裏紙』を重要ファイルにしまった…"
      };
    },
    () => {
      const pastDays = -randInt(3, 25);
      return {
        answer: "trash",
        tricky: false,
        theme: "theme-flyer",
        category: "地域イベント",
        stamp: { text: "チラシ", color: "stamp-orange" },
        icon: "🎆",
        title: "商店街 秋の大感謝祭のご案内",
        dateLabel: "開催日",
        dateValue: formatOffsetDate(pastDays),
        body: "先着100名様にティッシュ配布！福引大会も開催します。",
        footer: "駅前商店街振興会",
        missMsg: "とっくに終わった『商店街イベントのチラシ』を保管してしまった…"
      };
    },
    () => {
      return {
        answer: "trash",
        tricky: false,
        theme: "theme-flyer",
        category: "ダイレクトメール",
        stamp: { text: "広告", color: "stamp-orange" },
        icon: "🔮",
        title: "金運爆上がり！開運パワーストーン",
        dateLabel: null,
        dateValue: null,
        body: "今なら特別価格98,000円！つけるだけで宝くじが当たる（個人の感想です）。",
        footer: "ミラクル通販",
        missMsg: "怪しい『開運パワーストーンのDM』を大事に保管してしまった…"
      };
    },
    () => {
      return {
        answer: "trash",
        tricky: false,
        theme: "theme-scrap",
        category: "レシート",
        stamp: null,
        icon: "🏪",
        title: "コンビニレシート（おにぎり1個）",
        dateLabel: "購入日",
        dateValue: formatOffsetDate(-randInt(5, 30)),
        body: "ツナマヨおにぎり 150円 / 現金 150円。くしゃくしゃになっている。",
        footer: "マート24",
        missMsg: "くしゃくしゃの『おにぎりのレシート』をファイルに閉じてしまった…"
      };
    },
    () => {
      return {
        answer: "trash",
        tricky: false,
        theme: "theme-official",
        category: "重複プリント",
        stamp: { text: "2枚目", color: "stamp-blue" },
        icon: "📄",
        title: "会議アジェンダ（印刷ミス・白紙混じり）",
        dateLabel: null,
        dateValue: null,
        body: "インクがかすれて半分読めないテスト印刷の余り。本番はすでに配布済み。",
        footer: "コピー機トレイより",
        missMsg: "印刷ミスでかすれた『余りプリント』を保管してしまった…"
      };
    },
    () => {
      return {
        answer: "trash",
        tricky: false,
        theme: "theme-flyer",
        category: "ポスティング",
        stamp: { text: "PR", color: "stamp-orange" },
        icon: "🚰",
        title: "水のトラブル即解決！マグネット広告",
        dateLabel: null,
        dateValue: null,
        body: "ポストに同じものがすでに5枚入っている水道修理業者のチラシ。",
        footer: "スイドウ救急",
        missMsg: "5枚目の『水道修理チラシ』を律儀にファイリングしてしまった…"
      };
    },

    // ===== ひっかけ：一見不要そうだが「必要」 =====
    () => {
      return {
        answer: "keep",
        tricky: true,
        theme: "theme-flyer",
        category: "広告チラシ",
        stamp: { text: "SALE", color: "stamp-orange" },
        icon: "🍜",
        title: "ラーメン新店オープンチラシ",
        dateLabel: "クーポン期限",
        dateValue: formatOffsetDate(-12),
        body: "味玉1個無料！駅前通り徒歩3分。",
        stickyNote: "裏に家のWi-Fiパスワード書いてある！絶対捨てないで！",
        footer: "麺屋いちばん",
        missMsg: "付箋に『Wi-Fiパスワードあり』と書いてあったのに捨ててしまった！"
      };
    },
    () => {
      return {
        answer: "keep",
        tricky: true,
        theme: "theme-scrap",
        category: "裏紙メモ",
        stamp: null,
        icon: "🗒️",
        title: "くしゃくしゃの裏紙",
        dateLabel: null,
        dateValue: null,
        body: "表面は古いチラシのコピーだが、端に走り書きがある。",
        stickyNote: "取引先の緊急連絡先＆明日10時の集合場所メモ！要保管！",
        footer: "机の端より",
        missMsg: "付箋に『取引先の緊急連絡先』と書いてあったのに捨ててしまった！"
      };
    },
    () => {
      return {
        answer: "keep",
        tricky: true,
        theme: "theme-flyer",
        category: "スーパー特売",
        stamp: { text: "チラシ", color: "stamp-orange" },
        icon: "🥬",
        title: "先月のスーパー特売チラシ",
        dateLabel: "特売日",
        dateValue: formatOffsetDate(-20),
        body: "キャベツ1玉98円！たまご特売セール。",
        stickyNote: "※保護者会の役員引継ぎメモをここに書いた！捨てないで！",
        footer: "フレッシュマート",
        missMsg: "付箋の『引継ぎメモ』を見落としてシュレッダーにかけてしまった！"
      };
    },

    // ===== ひっかけ：一見重要そうだが「不要（期限切れ・古い）」 =====
    () => {
      const pastDays = -randInt(2, 18);
      return {
        answer: "trash",
        tricky: true,
        theme: "theme-official",
        category: "学校・提出物",
        stamp: { text: "重要・要提出", color: "stamp-red" },
        icon: "📋",
        title: "遠足参加申込書",
        dateLabel: "提出期限",
        dateValue: formatOffsetDate(pastDays),
        body: "参加希望者は期限までに提出してください。※期限切れのため受付終了。",
        footer: "学年主任",
        missMsg: "『重要』に騙された！提出期限がとっくに過ぎた申込書を保管した…"
      };
    },
    () => {
      return {
        answer: "trash",
        tricky: true,
        theme: "theme-official",
        category: "学校・予定表",
        stamp: { text: "必読", color: "stamp-red" },
        icon: "📅",
        title: "年間行事予定表",
        dateLabel: "対象年度",
        dateValue: formatLastYearDate(0),
        body: "昨年の年間スケジュールです。今年度版はすでに新しく配布されています。",
        footer: "教務部",
        missMsg: "よく見たら『去年の予定表』だったのに大事に保管してしまった…"
      };
    },
    () => {
      const pastDays = -randInt(5, 25);
      return {
        answer: "trash",
        tricky: true,
        theme: "theme-invoice",
        category: "経理・お知らせ",
        stamp: { text: "重要", color: "stamp-blue" },
        icon: "💳",
        title: "社内懇親会 参加アンケート",
        dateLabel: "回答締切",
        dateValue: formatOffsetDate(pastDays),
        body: "お店予約のため、期日までに必ずご回答ください。",
        footer: "幹事一同",
        missMsg: "締切がとっくに過ぎた『懇親会アンケート』を保管してしまった…"
      };
    },
    () => {
      return {
        answer: "trash",
        tricky: true,
        theme: "theme-invoice",
        category: "案内書",
        stamp: { text: "期限厳守", color: "stamp-red" },
        icon: "📦",
        title: "不在連絡票（再配達案内）",
        dateLabel: "保管期限",
        dateValue: formatOffsetDate(-randInt(3, 15)),
        body: "お荷物の保管期限を過ぎたため、差出人へ返送されました。",
        footer: "〇〇宅配便",
        missMsg: "保管期限切れの『不在連絡票』をファイルにしまってしまった…"
      };
    }
  ];

  // -----------------------------------------
  // ゲーム状態管理
  // -----------------------------------------
  const state = {
    isPlaying: false,
    timeLeft: GAME_DURATION,
    score: 0,
    combo: 0,
    maxCombo: 0,
    totalSorted: 0,
    correctCount: 0,
    mistakeCount: 0,
    mistakesLog: [],
    currentPrint: null,
    timerId: null,
    lastTick: 0,
    toastTimeoutId: null,
    isFever: false
  };

  // -----------------------------------------
  // DOM要素取得
  // -----------------------------------------
  const els = {
    titleScreen: document.getElementById("title-screen"),
    playScreen: document.getElementById("play-screen"),
    resultScreen: document.getElementById("result-screen"),

    titleHighscore: document.getElementById("title-highscore"),
    startBtn: document.getElementById("start-btn"),
    soundToggleTitle: document.getElementById("sound-toggle-title"),
    soundTogglePlay: document.getElementById("sound-toggle-play"),

    todayDate: document.getElementById("today-date"),
    timeDisplay: document.getElementById("time-display"),
    timerBar: document.getElementById("timer-bar"),
    scoreDisplay: document.getElementById("score-display"),
    comboBadge: document.getElementById("combo-badge"),
    comboCount: document.getElementById("combo-count"),
    multiplierBadge: document.getElementById("multiplier-badge"),
    feverBanner: document.getElementById("fever-banner"),
    feedbackToast: document.getElementById("feedback-toast"),

    zoneTrash: document.getElementById("zone-trash"),
    zoneKeep: document.getElementById("zone-keep"),
    cardContainer: document.getElementById("card-container"),
    btnTrash: document.getElementById("btn-trash"),
    btnKeep: document.getElementById("btn-keep"),

    resultRankCircle: document.getElementById("result-rank-circle"),
    resultRank: document.getElementById("result-rank"),
    resultTitleBadge: document.getElementById("result-title-badge"),
    resultScore: document.getElementById("result-score"),
    newRecordBadge: document.getElementById("new-record-badge"),
    statTotal: document.getElementById("stat-total"),
    statAccuracy: document.getElementById("stat-accuracy"),
    statMaxCombo: document.getElementById("stat-max-combo"),
    statMistakes: document.getElementById("stat-mistakes"),
    mistakeLogBox: document.getElementById("mistake-log-box"),
    mistakeLogText: document.getElementById("mistake-log-text"),
    retryBtn: document.getElementById("retry-btn"),
    backTitleBtn: document.getElementById("back-title-btn")
  };

  // -----------------------------------------
  // ハイスコア管理
  // -----------------------------------------
  function getHighscore() {
    try {
      return Number(localStorage.getItem(HIGHSCORE_KEY)) || 0;
    } catch {
      return 0;
    }
  }

  function saveHighscore(score) {
    try {
      localStorage.setItem(HIGHSCORE_KEY, String(score));
    } catch {
      // プライベートブラウジング等で保存不可の場合は無視
    }
  }

  // -----------------------------------------
  // 画面切り替え & サウンド切替
  // -----------------------------------------
  function showScreen(screenEl) {
    [els.titleScreen, els.playScreen, els.resultScreen].forEach((el) => {
      el.classList.remove("active");
    });
    screenEl.classList.add("active");
  }

  function updateSoundUI() {
    els.soundToggleTitle.textContent = sound.enabled ? "🔊 サウンド ON" : "🔇 サウンド OFF";
    els.soundTogglePlay.textContent = sound.enabled ? "🔊" : "🔇";
  }

  function toggleSound() {
    sound.enabled = !sound.enabled;
    updateSoundUI();
    if (sound.enabled) {
      sound.playCorrect(0);
    }
  }

  // -----------------------------------------
  // プリント生成・カード描画
  // -----------------------------------------
  /** 進行度に応じて次のプリントを生成する */
  function generateNextPrint() {
    // 最初の4枚はわかりやすい通常プリントを優先
    const allowTricky = state.totalSorted >= 4;
    let candidates = PRINT_GENERATORS.map((fn) => fn());

    if (!allowTricky) {
      candidates = candidates.filter((p) => !p.tricky);
    }

    // 同じタイトルが連続しないようにする
    if (state.currentPrint) {
      const filtered = candidates.filter((p) => p.title !== state.currentPrint.title);
      if (filtered.length > 0) candidates = filtered;
    }

    return candidates[Math.floor(Math.random() * candidates.length)];
  }

  /** プリントデータからカードDOM要素を作成してスワイプ操作を紐付ける */
  function createCardElement(printData) {
    const card = document.createElement("article");
    card.className = `print-card ${printData.theme}`;

    const stampHtml = printData.stamp
      ? `<span class="print-stamp-tag ${printData.stamp.color}">${printData.stamp.text}</span>`
      : "";

    const dateHtml = printData.dateLabel
      ? `<div class="print-date-box">${printData.dateLabel}：<span class="date-strong">${printData.dateValue}</span></div>`
      : "";

    const stickyHtml = printData.stickyNote
      ? `<div class="sticky-note">${printData.stickyNote}</div>`
      : "";

    card.innerHTML = `
      <div class="swipe-stamp swipe-stamp-trash">捨てる！</div>
      <div class="swipe-stamp swipe-stamp-keep">保管！</div>
      <div class="print-top-bar">
        <span class="print-category">${printData.category}</span>
        ${stampHtml}
      </div>
      <div class="print-icon-area">${printData.icon}</div>
      <h3 class="print-title">${printData.title}</h3>
      ${dateHtml}
      <p class="print-body">${printData.body}</p>
      <div class="print-footer-meta">${printData.footer}</div>
      ${stickyHtml}
    `;

    attachDragHandlers(card);
    return card;
  }

  /** カードにドラッグ・スワイプのイベントを設定する */
  function attachDragHandlers(card) {
    let isDragging = false;
    let startX = 0;
    let startY = 0;
    let currentX = 0;

    const trashStamp = card.querySelector(".swipe-stamp-trash");
    const keepStamp = card.querySelector(".swipe-stamp-keep");

    const onPointerDown = (e) => {
      if (!state.isPlaying || card.dataset.dismissed === "true") return;
      isDragging = true;
      startX = e.clientX;
      startY = e.clientY;
      currentX = 0;
      card.classList.remove("animating");
      card.setPointerCapture(e.pointerId);
    };

    const onPointerMove = (e) => {
      if (!isDragging) return;
      const dx = e.clientX - startX;
      const dy = (e.clientY - startY) * 0.25;
      currentX = dx;

      const rotate = dx * 0.06;
      card.style.transform = `translate3d(${dx}px, ${dy}px, 0) rotate(${rotate}deg)`;

      // スタンプとドロップゾーンのハイライト更新
      const ratio = Math.min(Math.abs(dx) / SWIPE_THRESHOLD, 1);
      if (dx < -10) {
        trashStamp.style.opacity = String(ratio);
        keepStamp.style.opacity = "0";
        els.zoneTrash.classList.add("highlight-trash");
        els.zoneKeep.classList.remove("highlight-keep");
      } else if (dx > 10) {
        keepStamp.style.opacity = String(ratio);
        trashStamp.style.opacity = "0";
        els.zoneKeep.classList.add("highlight-keep");
        els.zoneTrash.classList.remove("highlight-trash");
      } else {
        trashStamp.style.opacity = "0";
        keepStamp.style.opacity = "0";
        clearZoneHighlight();
      }
    };

    const onPointerUp = () => {
      if (!isDragging) return;
      isDragging = false;
      clearZoneHighlight();

      if (currentX <= -SWIPE_THRESHOLD) {
        submitChoice("trash", card);
      } else if (currentX >= SWIPE_THRESHOLD) {
        submitChoice("keep", card);
      } else {
        // しきい値未満なら中央に戻す
        card.classList.add("animating");
        card.style.transform = "translate3d(0, 0, 0) rotate(0deg)";
        trashStamp.style.opacity = "0";
        keepStamp.style.opacity = "0";
      }
    };

    card.addEventListener("pointerdown", onPointerDown);
    card.addEventListener("pointermove", onPointerMove);
    card.addEventListener("pointerup", onPointerUp);
    card.addEventListener("pointercancel", onPointerUp);
  }

  function clearZoneHighlight() {
    els.zoneTrash.classList.remove("highlight-trash");
    els.zoneKeep.classList.remove("highlight-keep");
  }

  /** 新しいプリントを机に出す */
  function spawnNextCard() {
    state.currentPrint = generateNextPrint();
    const cardEl = createCardElement(state.currentPrint);
    cardEl.style.transform = "scale(0.95) translateY(8px)";
    cardEl.style.opacity = "0";
    els.cardContainer.appendChild(cardEl);

    // 次フレームでふわっと出現させる
    requestAnimationFrame(() => {
      cardEl.classList.add("animating");
      cardEl.style.transform = "scale(1) translateY(0)";
      cardEl.style.opacity = "1";
    });
  }

  // -----------------------------------------
  // 判定と演出
  // -----------------------------------------
  /** 現在の倍率を計算する */
  function getMultiplier() {
    if (state.combo >= 15) return 2.0;
    if (state.combo >= 10) return 1.5;
    if (state.combo >= 5) return 1.2;
    return 1.0;
  }

  /** トーストメッセージを表示する */
  function showFeedback(text, isOk) {
    if (state.toastTimeoutId) clearTimeout(state.toastTimeoutId);
    els.feedbackToast.textContent = text;
    els.feedbackToast.className = `feedback-toast ${isOk ? "ok" : "ng"}`;

    state.toastTimeoutId = setTimeout(() => {
      els.feedbackToast.classList.add("hidden");
    }, isOk ? 700 : 1800);
  }

  /** ユーザーの仕分け選択を処理する */
  function submitChoice(choice, targetCard = null) {
    if (!state.isPlaying || !state.currentPrint) return;

    // 対象カード（未指定なら一番手前の未処理カード）を取得
    const card =
      targetCard ||
      Array.from(els.cardContainer.querySelectorAll(".print-card")).find(
        (el) => el.dataset.dismissed !== "true"
      );

    if (!card || card.dataset.dismissed === "true") return;
    card.dataset.dismissed = "true";

    const printData = state.currentPrint;
    const isCorrect = choice === printData.answer;

    // カードを左右へ飛ばすアニメーション
    const flyX = choice === "trash" ? -460 : 460;
    const flyRot = choice === "trash" ? -26 : 26;
    card.classList.add("animating");
    card.style.transform = `translate3d(${flyX}px, -20px, 0) rotate(${flyRot}deg)`;
    card.style.opacity = "0";
    setTimeout(() => card.remove(), 260);

    // ドロップゾーンを一瞬光らせる
    const activeZone = choice === "trash" ? els.zoneTrash : els.zoneKeep;
    const activeClass = choice === "trash" ? "highlight-trash" : "highlight-keep";
    activeZone.classList.add(activeClass);
    setTimeout(() => activeZone.classList.remove(activeClass), 160);

    state.totalSorted += 1;

    if (isCorrect) {
      state.correctCount += 1;
      state.combo += 1;
      if (state.combo > state.maxCombo) state.maxCombo = state.combo;

      const wasFever = state.isFever;
      state.isFever = state.combo >= FEVER_COMBO_THRESHOLD;

      const mult = getMultiplier();
      const feverBonus = state.isFever ? 2 : 1;
      const gained = Math.round(100 * mult * feverBonus);
      state.score += gained;

      if (!wasFever && state.isFever) {
        sound.playFever();
      } else {
        sound.playCorrect(state.combo);
      }

      if (printData.tricky) {
        showFeedback(`ナイス見極め！ +${gained}pt`, true);
      }
    } else {
      state.mistakeCount += 1;
      state.combo = 0;
      state.isFever = false;
      state.timeLeft = Math.max(0, state.timeLeft - MISS_PENALTY_SEC);
      state.mistakesLog.push(printData.missMsg);

      sound.playWrong();
      showFeedback(`ミス -${MISS_PENALTY_SEC}秒！ ${printData.missMsg}`, false);
    }

    updateHud();

    // 時間切れでなければ次のカードを即座に出す
    if (state.timeLeft > 0) {
      spawnNextCard();
    } else {
      finishGame();
    }
  }

  /** HUDの表示を最新化する */
  function updateHud() {
    els.scoreDisplay.textContent = state.score.toLocaleString();

    const displayTime = Math.max(0, state.timeLeft).toFixed(1);
    els.timeDisplay.textContent = displayTime;

    const pct = Math.max(0, Math.min(100, (state.timeLeft / GAME_DURATION) * 100));
    els.timerBar.style.width = `${pct}%`;

    const isDanger = state.timeLeft <= 10.0;
    els.timeDisplay.classList.toggle("danger", isDanger);
    els.timerBar.classList.toggle("danger", isDanger);

    if (state.combo >= 2) {
      els.comboBadge.classList.remove("hidden");
      els.comboCount.textContent = String(state.combo);
      els.multiplierBadge.textContent = `x${getMultiplier().toFixed(1)}`;
    } else {
      els.comboBadge.classList.add("hidden");
    }

    els.feverBanner.classList.toggle("hidden", !state.isFever);
    els.playScreen.classList.toggle("fever-mode", state.isFever);
  }

  // -----------------------------------------
  // ゲーム開始・ループ・終了
  // -----------------------------------------
  function startGame() {
    sound.ensureContext();

    // 状態リセット
    state.isPlaying = true;
    state.timeLeft = GAME_DURATION;
    state.score = 0;
    state.combo = 0;
    state.maxCombo = 0;
    state.totalSorted = 0;
    state.correctCount = 0;
    state.mistakeCount = 0;
    state.mistakesLog = [];
    state.currentPrint = null;
    state.isFever = false;

    els.cardContainer.innerHTML = "";
    els.feedbackToast.classList.add("hidden");
    els.todayDate.textContent = formatOffsetDate(0);

    showScreen(els.playScreen);
    updateHud();
    spawnNextCard();

    if (state.timerId) cancelAnimationFrame(state.timerId);
    state.lastTick = performance.now();
    state.timerId = requestAnimationFrame(gameLoop);
  }

  function gameLoop(now) {
    if (!state.isPlaying) return;

    const dt = (now - state.lastTick) / 1000;
    state.lastTick = now;
    state.timeLeft -= dt;

    if (state.timeLeft <= 0) {
      state.timeLeft = 0;
      updateHud();
      finishGame();
      return;
    }

    updateHud();
    state.timerId = requestAnimationFrame(gameLoop);
  }

  function finishGame() {
    if (!state.isPlaying) return;
    state.isPlaying = false;
    if (state.timerId) cancelAnimationFrame(state.timerId);

    sound.playFinish();

    // ハイスコア更新判定
    const prevHigh = getHighscore();
    const isNewRecord = state.score > prevHigh && state.score > 0;
    if (isNewRecord) {
      saveHighscore(state.score);
    }
    els.titleHighscore.textContent = getHighscore().toLocaleString();

    // ランク計算
    let rank = "C";
    let comment = "机の上はまだカオス…もう一度挑戦！";
    if (state.score >= 5000) {
      rank = "S";
      comment = "伝説の整理整頓マスター！机がピッカピカ！";
    } else if (state.score >= 3000) {
      rank = "A";
      comment = "かなりの片付け上手！判断スピード抜群！";
    } else if (state.score >= 1500) {
      rank = "B";
      comment = "まずまずの片付け！ひっかけに気をつけよう！";
    }

    const accuracy =
      state.totalSorted > 0
        ? Math.round((state.correctCount / state.totalSorted) * 100)
        : 0;

    els.resultRankCircle.className = `rank-circle rank-${rank}`;
    els.resultRank.textContent = rank;
    els.resultTitleBadge.textContent = comment;
    els.resultScore.textContent = state.score.toLocaleString();
    els.newRecordBadge.classList.toggle("hidden", !isNewRecord);

    els.statTotal.textContent = `${state.totalSorted}枚`;
    els.statAccuracy.textContent = `${accuracy}%`;
    els.statMaxCombo.textContent = `${state.maxCombo}`;
    els.statMistakes.textContent = `${state.mistakeCount}回`;

    if (state.mistakesLog.length > 0) {
      const picked =
        state.mistakesLog[Math.floor(Math.random() * state.mistakesLog.length)];
      els.mistakeLogText.textContent = picked;
      els.mistakeLogBox.classList.remove("hidden");
    } else {
      els.mistakeLogBox.classList.add("hidden");
    }

    showScreen(els.resultScreen);
  }

  // -----------------------------------------
  // イベントリスナー登録
  // -----------------------------------------
  els.startBtn.addEventListener("click", startGame);
  els.retryBtn.addEventListener("click", startGame);
  els.backTitleBtn.addEventListener("click", () => {
    showScreen(els.titleScreen);
  });

  els.soundToggleTitle.addEventListener("click", toggleSound);
  els.soundTogglePlay.addEventListener("click", toggleSound);

  els.btnTrash.addEventListener("click", () => submitChoice("trash"));
  els.btnKeep.addEventListener("click", () => submitChoice("keep"));

  // キーボード操作（←/A で不要、→/D で必要）
  window.addEventListener("keydown", (e) => {
    if (!state.isPlaying) return;
    if (e.repeat) return;

    if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") {
      e.preventDefault();
      submitChoice("trash");
    } else if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") {
      e.preventDefault();
      submitChoice("keep");
    }
  });

  // 初期表示設定
  els.titleHighscore.textContent = getHighscore().toLocaleString();
  updateSoundUI();
})();
