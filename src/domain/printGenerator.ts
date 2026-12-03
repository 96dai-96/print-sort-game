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
 * ラベルやメタ状況説明を完全に排し、実物の紙面記載のみで判断させる構成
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
        "時下ますますご清栄のこととお慶び申し上げます。来月の三者面談に向けた基礎資料として、現在の進路希望をご記入ください。",
        "保護者の方の署名および押印がないものは受付できません。期日厳守にてお子様を通じご提出をお願いいたします。"
      ],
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
      metaLines: [
        "ご請求金額：8,420円（税込）",
        `お支払期限：${deadline}`
      ],
      bodyLines: [
        "今月分の電気ご使用量（248kWh）に対するご請求書です。最寄りのコンビニエンスストアまたは金融機関窓口にてお支払いください。",
        "期限を過ぎますと延滞利息が発生する場合がございます。"
      ],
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
      headerMeta: "第2学期 教務だより",
      title: "期末考査 実施要項および試験範囲表",
      metaLines: [
        `試験日程：${startDay}〜（4日間）`,
        "提出物：各教科ワーク（試験当日の朝まで）"
      ],
      bodyLines: [
        "【英語】Lesson 4〜6（p.42〜68）・配布プリント全般",
        "【数学】二次関数の最大最小・判別式・教科書演習問題すべて",
        "【現代文】評論2題・漢字小テスト第5回〜第10回の範囲から出題。計画的に学習を進めてください。"
      ],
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
      metaLines: [
        "初・再診料　　 288点",
        "検査・投薬料　 840点",
        "窓口負担額　 3,380円"
      ],
      bodyLines: [
        "上記の金額を正に領収いたしました。",
        "※本領収証は所得税の医療費控除（確定申告）の手続きに必要です。再発行は致しかねますので、5年間大切に保管してください。"
      ],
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
        "添付書類：生命保険・地震保険料控除証明書"
      ],
      bodyLines: [
        "本年度の年末調整手続きを実施いたします。氏名・住所・マイナンバー記載欄に誤りがないか確認のうえ、必要事項を記入してください。",
        "期限までに提出がない場合は、ご自身で税務署にて確定申告を行っていただく必要があります。"
      ],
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
      metaLines: [
        `受診日時：${visitDay} 午前9:30集合`,
        "会場：第2健診センター 3階受付"
      ],
      bodyLines: [
        "当日は本予約票と健康保険証、採尿容器を必ずご持参ください。",
        "血液検査のため、前夜21時以降は絶食（水・お茶のみ少量可）でお越しくださいますようお願いいたします。"
      ],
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
      "貸主および借主は、頭書物件の賃貸借に関し本契約条項を承諾のうえ締結する。",
      "退去時の原状回復および敷金精算、ならびに契約更新手続きの際に確認が必要となります。解約完了まで紛失しないよう厳重に保管してください。"
    ],
    footer: "株式会社 〇〇不動産管理",
    missMsg: "大事な『賃貸契約書の控え』をシュレッダーにかけた！"
  }),
  () => ({
    answer: "keep",
    tricky: false,
    theme: "theme-memo",
    size: "memo",
    headerMeta: "取扱注意",
    title: "新PCログインID・初期パスワード控",
    metaLines: [
      "学内ID：s240891@univ.example.jp",
      "初期PW：K9x#mP2q（初回変更必須）"
    ],
    bodyLines: [
      "演習室端末および学内ポータル・メール設定に使用する初期アカウント情報です。",
      "パスワード変更と二段階認証の登録が完了するまで、他人の目に触れない場所で保管してください。"
    ],
    footer: "情報システムセンター",
    missMsg: "ログイン情報が書かれた『重要メモ』を捨ててしまった！"
  }),
  (baseDate, rng) => {
    const validUntil = formatOffsetDate(baseDate, randInt(2, 9, rng));
    return {
      answer: "keep",
      tricky: false,
      theme: "theme-flyer",
      size: "slip",
      headerMeta: "No. 0049218",
      title: "デンキワールド 5,000円ギフト券",
      metaLines: [
        "額面：5,000円分（お釣りは出ません）",
        `有効期限：${validUntil}まで`
      ],
      bodyLines: [
        "デンキワールド全店舗の家電・PC周辺機器・ゲームソフトのお会計にご利用いただける商品券です。",
        "レジご精算時に本券をご提示ください。破損・紛失時の再発行はできません。"
      ],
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
      headerMeta: "宅配エリア限定",
      title: "アツアツ宅配ピザ 週末限定半額クーポン！",
      metaLines: [
        "マルゲリータL 3,200円 → 1,600円！",
        `クーポン有効期限：${expired}まで`
      ],
      bodyLines: [
        "お電話またはネット注文時にチラシ右下のクーポン番号をお伝えください。サイドメニューのポテトも同時注文で100円引き！",
        "※有効期限を過ぎたクーポンはいかなる場合もご利用いただけません。"
      ],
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
      "ぐるぐるぐる〜　　　∧＿∧",
      "　　　　　　　　　（・ω・）ﾆｬｰ",
      "あした晴れるかな？",
      "お昼ラーメン食べたい　〇〇？いややっぱいいや"
    ],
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
      headerMeta: "地域回覧チラシ",
      title: "駅前商店街 秋の大感謝祭＆福引大会！",
      metaLines: [
        `開催日時：${heldDay} 10:00〜16:00（雨天決行）`,
        "会場：駅前ロータリー特設テント"
      ],
      bodyLines: [
        "日頃のご愛顧に感謝して、先着100名様にボックスティッシュをプレゼント！焼きそば・わたあめ屋台や地元の吹奏楽演奏も開催します。",
        "お買い物レシート500円ごとに1回まわせるガラポン抽選会も実施！"
      ],
      footer: "駅前商店街振興組合",
      missMsg: "とっくに終わった『商店街イベントのチラシ』を保管してしまった…"
    };
  },
  () => ({
    answer: "trash",
    tricky: false,
    theme: "theme-flyer",
    size: "flyer",
    headerMeta: "特別ご招待状（広告）",
    title: "つけるだけで金運爆上がり！開運パワーストーン",
    metaLines: [
      "通常価格 198,000円 → 今だけ 98,000円！",
      "先着50名様に「黄金の巾着袋」を無料進呈"
    ],
    bodyLines: [
      "「購入翌日に宝くじが当たりました！」「仕事が急にうまくいきました！」と喜びの声が続々届いています（※個人の感想であり効果を保証するものではありません）。",
      "今すぐフリーダイヤルへお電話ください。"
    ],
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
        "登録番号 T1234567890123",
        "お買い上げありがとうございます。またのお越しをお待ちしております。"
      ],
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
    headerMeta: "定例会議資料（テスト印刷）",
    title: "第12回 定例ミーティング進行アジェ",
    metaLines: [
      "1. 前回の振り返りおよび課題共有",
      "2. 今週の進捗確認・スケジュール調"
    ],
    bodyLines: [
      "・各担当より1分程度で今週の作業状況とブロッカーを報",
      "・次回リリースに向けた検証項目の最終確",
      "・来週の定例は第2会議室にて14時より開"
    ],
    footer: "プロジェクト事務局",
    missMsg: "トナー切れでかすれた『印刷ミスプリント』を保管してしまった…"
  }),
  () => ({
    answer: "trash",
    tricky: false,
    theme: "theme-flyer",
    size: "slip",
    headerMeta: "ポスティング広告",
    title: "水のトラブル最短15分で駆けつけます！",
    metaLines: [
      "トイレつまり・蛇口の水漏れ 基本料金 2,980円〜",
      "24時間365日 見積り無料・出張費無料！"
    ],
    bodyLines: [
      "キッチン・お風呂・洗面所の急な水漏れにプロのスタッフが即対応します。いざという時のために冷蔵庫に貼ってお使いください！",
      "お電話一本で最寄りの作業車が出動いたします。"
    ],
    footer: "スイドウ救急24時（0120-000-000）",
    missMsg: "ただの『水道修理のポスティング広告』を律儀にファイリングしてしまった…"
  }),

  // ===== ひっかけ：一見不要そうだが「必要」（3種・付箋メモ付き） =====
  (baseDate) => ({
    answer: "keep",
    tricky: true,
    theme: "theme-flyer",
    size: "flyer",
    headerMeta: "オープン記念チラシ",
    title: "濃厚豚骨 麺屋いちばん 新店オープン！",
    metaLines: [
      "本券持参で味玉1個または替玉無料！",
      `サービス期限：${formatOffsetDate(baseDate, -12)}まで`
    ],
    bodyLines: [
      "駅前通り徒歩3分！12時間じっくり炊き上げた特製スープが自慢の一杯。ランチタイムはライス無料でおかわり自由！",
      "営業時間：11:00〜23:00（年中無休）"
    ],
    stickyNote: "裏に家のWi-Fiパスワード書いてある！絶対捨てないで！",
    footer: "麺屋いちばん 駅前本店",
    missMsg: "付箋に『Wi-Fiパスワードあり』と書いてあったのに捨ててしまった！"
  }),
  (baseDate) => ({
    answer: "keep",
    tricky: true,
    theme: "theme-scrap",
    size: "memo",
    headerMeta: `広告有効：${formatOffsetDate(baseDate, -35)}`,
    title: "【賃貸物件情報】駅チカ1K 礼金0円！",
    metaLines: [
      "家賃 58,000円 / 管理費 4,000円",
      "徒歩7分・バストイレ別・2階角部屋"
    ],
    bodyLines: [
      "即入居可！学生・新社会人応援キャンペーン実施中。内見予約はお気軽にお電話ください。",
      "営業時間：10:00〜19:00（水曜定休）"
    ],
    stickyNote: "取引先の緊急連絡先＆明日10時の集合場所メモ！要保管！",
    footer: "〇〇ホーム駅前店",
    missMsg: "付箋に『取引先の緊急連絡先』と書いてあったのに捨ててしまった！"
  }),
  (baseDate) => ({
    answer: "keep",
    tricky: true,
    theme: "theme-flyer",
    size: "flyer",
    headerMeta: "日替わり大特売",
    title: "フレッシュマート 月末びっくり市！",
    metaLines: [
      `特売日：${formatOffsetDate(baseDate, -20)} 限り`,
      "国産キャベツ1玉 98円 / 卵1パック 158円"
    ],
    bodyLines: [
      "朝9時開店！お肉もお魚も月末ならではの赤字覚悟の大奉仕。ポイントカード会員様は終日ポイント5倍！",
      "売り切れ次第終了となります。"
    ],
    stickyNote: "※保護者会の役員引継ぎメモをここに書いた！捨てないで！",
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
        "本年度の校外学習につきまして、参加を希望される場合は下記申込書に記入・押印のうえ提出してください。",
        "なお、貸切バスの手配都合上、上記提出期限を過ぎた場合は受付を締め切らせていただきます。"
      ],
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
      `対象期間：${baseDate.getFullYear() - 1}年4月〜${baseDate.getFullYear()}年3月`,
      "主な行事：体育祭・文化祭・修学旅行・定期考査"
    ],
    bodyLines: [
      "年間の主要学校行事および長期休業日程をお知らせいたします。ご家庭の見やすい場所に掲示してご活用ください。",
      "天候や感染症等の状況により、日程が変更となる場合がございます。"
    ],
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
      headerMeta: "社内回覧 / 幹事より",
      title: "部署懇親会 出欠確認アンケート",
      metaLines: [
        `回答締切：${expired} 18:00まで`,
        "会費予定：4,500円（当日回収）"
      ],
      bodyLines: [
        "お店の人数確定およびコース予約のため、参加・不参加およびアレルギーの有無をご記入のうえ幹事デスクまでご提出ください。",
        "締切後の回答は集計対象外となります。"
      ],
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
      metaLines: [
        "お荷物種別：宅急便コンパクト（常温）",
        `営業所保管期限：${expired} 20:00まで`
      ],
      bodyLines: [
        "ご不在のためお荷物をお持ち帰りいたしました。再配達をご希望の場合は記載のQRコードまたはお電話よりお申し込みください。",
        "※上記保管期限を経過したお荷物は、自動的に差出人様へ返送されます。"
      ],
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
