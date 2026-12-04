import type { PrintItem } from "../types/game";

/** 基準日から指定日数ずらした日付文字列を返す */
export function formatOffsetDate(
  baseDate: Date,
  offsetDays: number,
  includeYear = false
): string {
  const d = new Date(
    baseDate.getFullYear(),
    baseDate.getMonth(),
    baseDate.getDate() + offsetDays
  );
  const m = d.getMonth() + 1;
  const day = d.getDate();
  if (includeYear) {
    return `${d.getFullYear()}年${m}月${day}日`;
  }
  return `${m}月${day}日`;
}

/** 基準日の1年前の日付文字列を返す */
export function formatLastYearDate(baseDate: Date, offsetDays = 0): string {
  const d = new Date(
    baseDate.getFullYear() - 1,
    baseDate.getMonth(),
    baseDate.getDate() + offsetDays
  );
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`;
}

/** [min, max] の範囲でランダム整数を返す */
function randInt(min: number, max: number, rng: () => number): number {
  return Math.floor(rng() * (max - min + 1)) + min;
}

type PrintTemplateFactory = (
  baseDate: Date,
  rng: () => number
) => Omit<PrintItem, "id">;

/**
 * プリント生成テンプレート一覧（全23パターン）
 * ラベルやメタ状況説明を完全に排し、本文と図・表・記入欄に矛盾のない実物構成とする
 */
const PRINT_TEMPLATES: readonly PrintTemplateFactory[] = [
  // ===== 必要（基本 9種） =====
  (baseDate, rng) => {
    const deadline = formatOffsetDate(baseDate, randInt(2, 14, rng));
    return {
      answer: "keep",
      tricky: false,
      theme: "theme-official",
      size: "a4",
      headerMeta: "保護者各位 / 3年2組",
      title: "進路希望調査票のご提出について",
      metaLines: [
        `提出締切：${deadline}（必着）`,
        "提出先：ホームルーム担任まで"
      ],
      bodyLines: [
        "来月の三者面談に向けた基礎資料として、下記の調査票にご記入のうえ切り取ってご提出ください。",
        "保護者の方の署名・押印がないものは受付できません。期日厳守にてお願いいたします。"
      ],
      visual: {
        kind: "form-cutout",
        cutLabel: "キリトリ線",
        checkboxes: ["大学進学", "専門学校", "就職", "未定"],
        fields: ["生徒氏名", "保護者署名"],
        showSeal: true
      },
      footer: "〇〇高等学校 進路指導部",
      missMsg: "大事な『進路希望調査票』をシュレッダーにかけてしまった！"
    };
  },
  (baseDate, rng) => {
    const deadline = formatOffsetDate(baseDate, randInt(3, 20, rng));
    return {
      answer: "keep",
      tricky: false,
      theme: "theme-invoice",
      size: "slip",
      headerMeta: "お客様番号 0482-9910",
      title: "電気料金 払込取扱票",
      metaLines: [`お支払期限：${deadline}`, "ご使用量：248 kWh（今月分）"],
      bodyLines: [
        "下記のバーコードにて最寄りのコンビニエンスストアまたは金融機関窓口でお支払いください。",
        "期限を過ぎますと延滞利息が発生する場合がございます。"
      ],
      visual: {
        kind: "barcode-slip",
        amountLabel: "ご請求金額（税込）",
        amountValue: "¥8,420",
        codeText: "910482-9910-008420-8"
      },
      footer: "〇〇電力 カスタマーセンター",
      missMsg: "未払いの『電気料金請求書』を捨ててしまった！電気が止まる！"
    };
  },
  (baseDate, rng) => {
    const startDay = formatOffsetDate(baseDate, randInt(4, 15, rng));
    return {
      answer: "keep",
      tricky: false,
      theme: "theme-official",
      size: "a4",
      headerMeta: null,
      title: "期末考査 実施要項および試験範囲表",
      metaLines: [`試験日程：${startDay}〜（4日間）`],
      bodyLines: [
        "各教科の試験範囲および提出課題は下表のとおりです。計画的に学習を進めてください。",
        "提出ワークはすべて試験当日の朝8:30までに教科係へ提出すること。"
      ],
      visual: {
        kind: "table",
        headers: ["教科", "試験範囲", "提出物"],
        rows: [
          ["英語", "Lesson 4〜6 (p.42-68)", "ワーク p.20-35"],
          ["数学", "二次関数・判別式すべて", "演習プリント"],
          ["現代文", "評論2題・漢字第5〜10回", "ノート提出"]
        ]
      },
      footer: "教務部 試験係",
      missMsg: "これからの『期末テスト範囲表』を捨ててしまった！"
    };
  },
  (baseDate, rng) => {
    const issued = formatOffsetDate(baseDate, -randInt(2, 20, rng));
    return {
      answer: "keep",
      tricky: false,
      theme: "theme-invoice",
      size: "receipt",
      headerMeta: `発行日：${issued}`,
      title: "診 療 費 領 収 証",
      metaLines: ["負担割合：3割負担"],
      bodyLines: [
        "下表の金額を正に領収いたしました。",
        "※本領収証は医療費控除（確定申告）に必要です。再発行不可のため5年間大切に保管してください。"
      ],
      visual: {
        kind: "table",
        headers: ["区分", "点数 / 金額"],
        rows: [
          ["初・再診料", "288点"],
          ["検査・投薬料", "840点"],
          ["窓口負担額", "¥3,380"]
        ],
        sealText: "領収"
      },
      footer: "医療法人 中央クリニック",
      missMsg: "確定申告用の『医療費領収書』をシュレッダーにかけた！"
    };
  },
  (baseDate, rng) => {
    const deadline = formatOffsetDate(baseDate, randInt(1, 10, rng));
    return {
      answer: "keep",
      tricky: false,
      theme: "theme-official",
      size: "a4",
      headerMeta: "社内通達 第42号",
      title: "年末調整 扶養控除等申告書 提出依頼",
      metaLines: [
        `社内提出締切：${deadline} 17:00`,
        "添付：生命保険・地震保険料控除証明書"
      ],
      bodyLines: [
        "本年度の年末調整手続きを実施します。下記申告欄へ記入・押印のうえ総務部へ提出してください。",
        "期限までに未提出の場合は、ご自身で税務署にて確定申告を行う必要があります。"
      ],
      visual: {
        kind: "form-cutout",
        cutLabel: "申告記入欄",
        checkboxes: ["扶養親族あり", "扶養親族なし"],
        fields: ["社員番号 / 氏名", "現住所"],
        showSeal: true
      },
      footer: "総務部 給与厚生グループ",
      missMsg: "期限前の『年末調整書類』を捨ててしまった！"
    };
  },
  (baseDate, rng) => {
    const visitDay = formatOffsetDate(baseDate, randInt(1, 12, rng));
    return {
      answer: "keep",
      tricky: false,
      theme: "theme-official",
      size: "slip",
      headerMeta: "受付番号 B-104",
      title: "定期健康診断 受診予約票",
      metaLines: [`受診日時：${visitDay} 午前9:30集合`],
      bodyLines: [
        "前夜21時以降は絶食（水・お茶のみ少量可）のうえ、下記案内図の会場3階受付へお越しください。",
        "当日は本予約票と右記の持ち物を必ずご持参ください。"
      ],
      visual: {
        kind: "map-diagram",
        stationLabel: "中央駅",
        venueLabel: "第2健診センター",
        checklist: ["本予約票", "健康保険証", "採尿容器"]
      },
      footer: "〇〇健診センター 予約窓口",
      missMsg: "これからの『健康診断の予約票』を捨ててしまった！"
    };
  },
  () => ({
    answer: "keep",
    tricky: false,
    theme: "theme-invoice",
    size: "a4",
    headerMeta: "契約番号 R-2025-883",
    title: "建物賃貸借契約書（借主控え）",
    metaLines: [
      "物件名：メゾン桜ヶ丘 302号室",
      "敷金：78,000円 / 契約期間：2年間（自動更新）"
    ],
    bodyLines: [
      "貸主（甲）および借主（乙）は、頭書物件の賃貸借に関し本契約条項を承諾のうえ締結する。",
      "退去時の敷金精算および契約更新手続きに必要となるため、解約完了まで厳重に保管してください。"
    ],
    visual: {
      kind: "contract-seal",
      landlord: "〇〇不動産管理",
      tenantLabel: "契約者本人"
    },
    footer: "株式会社 〇〇不動産管理",
    missMsg: "大事な『賃貸契約書の控え』をシュレッダーにかけた！"
  }),
  () => ({
    answer: "keep",
    tricky: false,
    theme: "theme-memo",
    size: "memo",
    headerMeta: null,
    title: "新PCログインID・初期パスワード控",
    metaLines: [],
    bodyLines: [
      "演習室端末および学内ポータル利用開始のための初期アカウント情報です。",
      "下記の初期設定がすべて完了するまで、他人の目に触れない場所で大切に保管してください。すべて完了したら速やかに破棄してください。"
    ],
    visual: {
      kind: "account-box",
      rows: [
        { label: "学内ID", value: "s240891@univ.jp" },
        { label: "初期PW", value: "K9x#mP2q" }
      ],
      steps: ["初回ログイン確認", "初期パスワード変更", "二段階認証の登録"],
      completed: false
    },
    footer: "情報システムセンター",
    missMsg: "未設定のログイン情報が書かれた『重要メモ』を捨ててしまった！"
  }),
  (baseDate, rng) => {
    const validUntil = formatOffsetDate(baseDate, randInt(2, 9, rng));
    return {
      answer: "keep",
      tricky: false,
      theme: "theme-flyer",
      size: "slip",
      headerMeta: null,
      title: "デンキワールド ギフト券",
      metaLines: [`有効期限：${validUntil}まで`],
      bodyLines: [
        "全店舗の家電・PC周辺機器のお会計にご利用いただけます。レジご精算時に本券をご提示ください。",
        "お釣りは出ません。破損・紛失時の再発行はできません。"
      ],
      visual: {
        kind: "gift-voucher",
        amountText: "¥5,000",
        serialNo: "No.0049218",
        issuerSeal: "発行印"
      },
      footer: "株式会社デンキワールド",
      missMsg: "まだ使える『5,000円ギフト券』をゴミ箱に捨ててしまった！"
    };
  },

  // ===== 不要（基本 7種） =====
  (baseDate, rng) => {
    const expired = formatOffsetDate(baseDate, -randInt(2, 20, rng));
    return {
      answer: "trash",
      tricky: false,
      theme: "theme-flyer",
      size: "flyer",
      headerMeta: null,
      title: "アツアツ宅配ピザ 週末限定半額クーポン！",
      metaLines: [`クーポン有効期限：${expired}まで`],
      bodyLines: [
        "お電話またはネット注文時に下記クーポン番号をお伝えください。ポテトも同時注文で100円引き！",
        "※有効期限を過ぎたクーポンはいかなる場合もご利用いただけません。"
      ],
      visual: {
        kind: "coupon-box",
        badge: "50%OFF",
        headline: "マルゲリータL ¥1,600",
        subline: "通常¥3,200 → 半額！ 番号：PZ-50",
        illustration: "pizza"
      },
      footer: "アツアツピザ駅前店",
      missMsg: "期限切れの『ピザのチラシ』を大事にファイリングしてしまった…"
    };
  },
  () => ({
    answer: "trash",
    tricky: false,
    theme: "theme-scrap",
    size: "memo",
    headerMeta: null,
    title: "メモ",
    metaLines: [],
    bodyLines: [
      "あした晴れるかな？",
      "お昼なに食べよう　ラーメンかカレー"
    ],
    visual: {
      kind: "doodle-svg"
    },
    footer: "MEMO PAD",
    missMsg: "ただの『落書きだけのメモ』を重要ファイルにしまった…"
  }),
  (baseDate, rng) => {
    const heldDay = formatOffsetDate(baseDate, -randInt(3, 25, rng));
    return {
      answer: "trash",
      tricky: false,
      theme: "theme-flyer",
      size: "flyer",
      headerMeta: null,
      title: "駅前商店街 秋の大感謝祭＆福引大会！",
      metaLines: [
        `開催日時：${heldDay} 10:00〜16:00（雨天決行）`,
        "会場：駅前ロータリー特設テント"
      ],
      bodyLines: [
        "焼きそば・わたあめ屋台や地元の吹奏楽演奏を開催します。",
        "お買い物レシート500円ごとに1回まわせるガラポン抽選会も実施！"
      ],
      visual: {
        kind: "coupon-box",
        badge: "先着100名",
        headline: "ボックスティッシュ進呈！",
        subline: "本チラシを特設テント受付へご持参ください",
        illustration: "festival"
      },
      footer: "駅前商店街振興組合",
      missMsg: "とっくに終わった『商店街イベントのチラシ』を保管してしまった…"
    };
  },
  () => ({
    answer: "trash",
    tricky: false,
    theme: "theme-flyer",
    size: "flyer",
    headerMeta: null,
    title: "つけるだけで金運爆上がり！開運パワーストーン",
    metaLines: ["先着50名様に「黄金の巾着袋」を無料進呈"],
    bodyLines: [
      "「購入翌日に宝くじが当たりました！」「仕事が急にうまくいきました！」と喜びの声が続々！（※個人の感想であり効果を保証しません）",
      "今すぐフリーダイヤルへお電話ください。"
    ],
    visual: {
      kind: "coupon-box",
      badge: "今だけ",
      headline: "特別価格 ¥98,000",
      subline: "通常価格 ¥198,000 → 10万円引き！",
      illustration: "stone"
    },
    footer: "ミラクル通販センター",
    missMsg: "怪しい『開運パワーストーンのDM』を大事に保管してしまった…"
  }),
  (baseDate, rng) => {
    const bought = formatOffsetDate(baseDate, -randInt(5, 30, rng));
    return {
      answer: "trash",
      tricky: false,
      theme: "theme-scrap",
      size: "receipt",
      headerMeta: `${bought} 12:18 責No.04`,
      title: "マート24 駅前南口店",
      metaLines: [
        "手巻ツナマヨおにぎり　 ¥150",
        "緑茶ペットボトル500ml　¥138",
        "合　計（8%対象）　　　 ¥288"
      ],
      bodyLines: [
        "お預り　¥300　／　お釣り　¥12",
        "登録番号 T1234567890123 / お買い上げありがとうございます。"
      ],
      visual: {
        kind: "receipt-barcode",
        codeText: "202612030002884"
      },
      footer: "TEL 03-0000-0000",
      missMsg: "ただの『コンビニのおにぎりレシート』をファイルに閉じてしまった…"
    };
  },
  () => ({
    answer: "trash",
    tricky: false,
    theme: "theme-official",
    size: "a4",
    fadedPrint: true,
    headerMeta: null,
    title: "第12回 定例ミーティング進行アジェ",
    metaLines: ["日時：毎週水曜 14:00〜 / 第2会議"],
    bodyLines: [
      "・各担当より1分程度で今週の作業状況とブロッカーを報",
      "・次回リリースに向けた検証項目の最終確"
    ],
    visual: {
      kind: "table",
      headers: ["時間", "議題", "担"],
      rows: [
        ["14:00", "前回振り返り・課題共", "佐"],
        ["14:15", "進捗確認・スケジュール", "田"],
        ["14:35", "リリース手順の最終確", "鈴"]
      ]
    },
    footer: "プロジェクト事務局",
    missMsg: "トナー切れでかすれた『印刷ミスプリント』を保管してしまった…"
  }),
  () => ({
    answer: "trash",
    tricky: false,
    theme: "theme-flyer",
    size: "slip",
    headerMeta: null,
    title: "水のトラブル最短15分で駆けつけます！",
    metaLines: ["24時間365日 見積り無料・出張費無料！"],
    bodyLines: [
      "キッチン・お風呂・洗面所の急な水漏れにプロのスタッフが即対応します。",
      "いざという時のために冷蔵庫に貼ってお使いください！"
    ],
    visual: {
      kind: "coupon-box",
      badge: "24時間",
      headline: "基本料金 ¥2,980〜",
      subline: "通話無料 0120-000-000（スイドウ救急）",
      illustration: "water"
    },
    footer: "スイドウ救急24時",
    missMsg: "ただの『水道修理のポスティング広告』を律儀にファイリングしてしまった…"
  }),

  // ===== ひっかけ：一見不要そうだが「必要」（3種・付箋メモ付き） =====
  (baseDate) => ({
    answer: "keep",
    tricky: true,
    theme: "theme-flyer",
    size: "flyer",
    headerMeta: null,
    title: "濃厚豚骨 麺屋いちばん 新店オープン！",
    metaLines: [`サービス期限：${formatOffsetDate(baseDate, -12)}まで`],
    bodyLines: [
      "駅前通り徒歩3分！12時間じっくり炊き上げた特製スープが自慢の一杯。",
      "営業時間：11:00〜23:00（年中無休・ランチライス無料）"
    ],
    visual: {
      kind: "coupon-box",
      badge: "無料券",
      headline: "味玉1個 or 替玉 無料！",
      subline: "ご注文時にスタッフへ本券をお渡しください",
      illustration: "ramen"
    },
    stickyNote: "家のWi-Fiメモ\nSSID: Home-5G-A82\nPW: k8mP#49xQ2",
    footer: "麺屋いちばん 駅前本店",
    missMsg: "付箋に『Wi-Fiパスワードあり』と書いてあったのに捨ててしまった！"
  }),
  () => ({
    answer: "keep",
    tricky: true,
    theme: "theme-scrap",
    size: "memo",
    headerMeta: null,
    title: "【賃貸物件情報】駅チカ1K 礼金0円！",
    metaLines: ["家賃 58,000円 / 管理費 4,000円"],
    bodyLines: [
      "即入居可！学生・新社会人応援キャンペーン実施中。",
      "営業時間：10:00〜19:00（水曜定休）"
    ],
    visual: {
      kind: "floorplan",
      specLabel: "徒歩7分・2階角部屋・バストイレ別"
    },
    stickyNote: "明日10:00 東口改札前集合\n緊急連絡：佐藤様\nTEL: 090-0000-1234",
    footer: "〇〇ホーム駅前店",
    missMsg: "付箋に『取引先の緊急連絡先』と書いてあったのに捨ててしまった！"
  }),
  (baseDate) => ({
    answer: "keep",
    tricky: true,
    theme: "theme-flyer",
    size: "flyer",
    headerMeta: null,
    title: "フレッシュマート 月末びっくり市！",
    metaLines: [`特売日：${formatOffsetDate(baseDate, -20)} 限り`],
    bodyLines: [
      "朝9時開店！お肉もお魚も月末ならではの赤字覚悟の大奉仕。",
      "ポイントカード会員様は終日ポイント5倍！売り切れ次第終了。"
    ],
    visual: {
      kind: "coupon-box",
      badge: "大特価",
      headline: "キャベツ ¥98 / 卵 ¥158",
      subline: "お一家族様各2点限り（税込）",
      illustration: "mart"
    },
    stickyNote: "役員引継ぎメモ\n・会計ファイル：倉庫B棚\n・次回定例会：来週火曜 19:00",
    footer: "スーパー フレッシュマート",
    missMsg: "付箋の『引継ぎメモ』を見落としてシュレッダーにかけてしまった！"
  }),

  // ===== ひっかけ：一見重要そうだが「不要（期限切れ・前年）」（4種） =====
  (baseDate, rng) => {
    const expired = formatOffsetDate(baseDate, -randInt(2, 18, rng));
    return {
      answer: "trash",
      tricky: true,
      theme: "theme-official",
      size: "a4",
      headerMeta: "保護者各位 / 学年だより",
      title: "校外学習（遠足）参加申込書および同意書",
      metaLines: [
        `申込提出期限：${expired} 厳守`,
        "参加費：2,400円（集金袋にて徴収）"
      ],
      bodyLines: [
        "本年度の校外学習につきまして、下記申込書に記入・押印のうえ切り取って提出してください。",
        "貸切バス手配の都合上、上記提出期限を過ぎた場合は受付を締め切らせていただきます。"
      ],
      visual: {
        kind: "form-cutout",
        cutLabel: "キリトリ線",
        checkboxes: ["参加します", "不参加"],
        fields: ["生徒氏名", "保護者署名"],
        showSeal: true
      },
      footer: "第2学年主任",
      missMsg: "『重要』っぽい文面に騙された！提出期限が過ぎた申込書を保管した…"
    };
  },
  (baseDate) => ({
    answer: "trash",
    tricky: true,
    theme: "theme-official",
    size: "a4",
    headerMeta: `発行：${formatLastYearDate(baseDate, 0)}`,
    title: `${baseDate.getFullYear() - 1}年度 年間行事予定表`,
    metaLines: [
      `対象期間：${baseDate.getFullYear() - 1}年4月〜${baseDate.getFullYear()}年3月`
    ],
    bodyLines: [
      "年間の主要学校行事および長期休業日程は下表のとおりです。ご家庭の見やすい場所に掲示してご活用ください。",
      "天候や感染症等の状況により日程が変更となる場合がございます。"
    ],
    visual: {
      kind: "table",
      headers: ["時期", "主な学校行事"],
      rows: [
        ["1学期 (4〜7月)", "入学式・体育祭・期末考査"],
        ["2学期 (9〜12月)", "文化祭・修学旅行・三者面談"],
        ["3学期 (1〜3月)", "学年末考査・卒業証書授与式"]
      ]
    },
    footer: "〇〇高等学校 教務部",
    missMsg: "よく見たら『昨年度の予定表』だったのに大事に保管してしまった…"
  }),
  (baseDate, rng) => {
    const expired = formatOffsetDate(baseDate, -randInt(5, 25, rng));
    return {
      answer: "trash",
      tricky: true,
      theme: "theme-invoice",
      size: "slip",
      headerMeta: null,
      title: "部署懇親会 出欠確認アンケート",
      metaLines: [`回答締切：${expired} 18:00まで`, "会費予定：4,500円"],
      bodyLines: [
        "コース予約の人数確定のため、下記記入欄へ回答のうえ幹事デスクまでご提出ください。",
        "締切後の回答は集計対象外となります。"
      ],
      visual: {
        kind: "form-cutout",
        cutLabel: "回答欄",
        checkboxes: ["出席", "欠席"],
        fields: ["氏名", "アレルギー等"],
        showSeal: false
      },
      footer: "開発部 懇親会幹事一同",
      missMsg: "締切がとっくに過ぎた『懇親会アンケート』を保管してしまった…"
    };
  },
  (baseDate, rng) => {
    const expired = formatOffsetDate(baseDate, -randInt(3, 15, rng));
    return {
      answer: "trash",
      tricky: true,
      theme: "theme-invoice",
      size: "slip",
      headerMeta: "伝票番号 4821-0092-3114",
      title: "ご不在連絡票（お荷物お預かりのお知らせ）",
      metaLines: [`営業所保管期限：${expired} 20:00まで`],
      bodyLines: [
        "ご不在のためお荷物をお持ち帰りいたしました。再配達は下記のQRコードよりお申し込みください。",
        "※保管期限を経過したお荷物は自動的に差出人様へ返送されます。"
      ],
      visual: {
        kind: "qr-notice",
        qrCaption: "再配達受付",
        checkItems: ["宅急便コンパクト（常温）", "クール便", "代引き"]
      },
      footer: "〇〇宅配便 地区営業所",
      missMsg: "保管期限切れの『不在連絡票』をファイルにしまってしまった…"
    };
  }
];

let seqCounter = 0;

/** 開発者用UI確認ビュー向け：全プリントテンプレートを順番にすべて生成する */
export function generateAllPrints(
  baseDate: Date,
  rng: () => number = () => 0.5
): PrintItem[] {
  return PRINT_TEMPLATES.map((factory, idx) => ({
    ...factory(baseDate, rng),
    id: `dev-print-${idx + 1}`
  }));
}

/** 進行度に応じて次のプリントを1枚生成する */
export function generateNextPrint(
  baseDate: Date,
  totalSorted: number,
  previousTitle: string | null = null,
  rng: () => number = Math.random
): PrintItem {
  // 最初の4枚はわかりやすい通常プリントのみ出題する
  const allowTricky = totalSorted >= 4;
  let candidates = PRINT_TEMPLATES.map((factory) => factory(baseDate, rng));

  if (!allowTricky) {
    candidates = candidates.filter((item) => !item.tricky);
  }

  if (previousTitle !== null) {
    const filtered = candidates.filter((item) => item.title !== previousTitle);
    if (filtered.length > 0) {
      candidates = filtered;
    }
  }

  const pickedIndex = Math.floor(rng() * candidates.length);
  const picked = candidates[pickedIndex] ?? candidates[0];
  if (!picked) {
    throw new Error("プリントテンプレートが空です。");
  }

  seqCounter += 1;
  return {
    ...picked,
    id: `print-${seqCounter}-${Math.floor(rng() * 100000)}`
  };
}
