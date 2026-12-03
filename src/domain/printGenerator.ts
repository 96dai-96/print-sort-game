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

/** プリント生成テンプレート一覧（全23パターン） */
const PRINT_TEMPLATES: readonly PrintTemplateFactory[] = [
  // ===== 必要（基本） =====
  (baseDate, rng) => ({
    answer: "keep",
    tricky: false,
    theme: "theme-official",
    category: "学校・提出物",
    stamp: { text: "要提出", color: "stamp-red" },
    icon: "📝",
    title: "進路希望調査票",
    dateLabel: "提出期限",
    dateValue: formatOffsetDate(baseDate, randInt(2, 14, rng)),
    body: "保護者の方の署名・押印のうえ、担任まで必ずご提出ください。",
    footer: "3年2組 担任",
    missMsg: "大事な『進路希望調査票』をシュレッダーにかけてしまった！"
  }),
  (baseDate, rng) => ({
    answer: "keep",
    tricky: false,
    theme: "theme-invoice",
    category: "公共料金",
    stamp: { text: "未払い", color: "stamp-red" },
    icon: "⚡",
    title: "電気料金 払込取扱票",
    dateLabel: "お支払期限",
    dateValue: formatOffsetDate(baseDate, randInt(3, 20, rng)),
    body: "今月分のご利用料金：8,420円。期限までにコンビニ等でお支払いください。",
    footer: "電力カスタマーセンター",
    missMsg: "未払いの『電気料金請求書』を捨ててしまった！電気が止まる！"
  }),
  (baseDate, rng) => ({
    answer: "keep",
    tricky: false,
    theme: "theme-official",
    category: "試験案内",
    stamp: { text: "重要", color: "stamp-blue" },
    icon: "📚",
    title: "期末テスト範囲表",
    dateLabel: "試験開始日",
    dateValue: formatOffsetDate(baseDate, randInt(4, 15, rng)),
    body: "英語：p.42〜68 / 数学：二次関数すべて / 提出ワークも同日締切。",
    footer: "教務部",
    missMsg: "これからの『期末テスト範囲表』を捨ててしまった！"
  }),
  (baseDate, rng) => ({
    answer: "keep",
    tricky: false,
    theme: "theme-invoice",
    category: "経理・税金",
    stamp: { text: "保管必須", color: "stamp-blue" },
    icon: "🧾",
    title: "医療費の領収書（確定申告用）",
    dateLabel: "発行日",
    dateValue: formatOffsetDate(baseDate, -randInt(2, 20, rng)),
    body: "医療費控除の申告に必要です。5年間は大切に保管してください。",
    footer: "中央クリニック",
    missMsg: "確定申告用の『医療費領収書』をシュレッダーにかけた！"
  }),
  (baseDate, rng) => ({
    answer: "keep",
    tricky: false,
    theme: "theme-official",
    category: "会社・人事",
    stamp: { text: "期限厳守", color: "stamp-red" },
    icon: "🏢",
    title: "年末調整 扶養控除申告書",
    dateLabel: "社内締切",
    dateValue: formatOffsetDate(baseDate, randInt(1, 10, rng)),
    body: "必要事項を記入し、控除証明書を添付のうえ総務部へ提出してください。",
    footer: "総務部 給与担当",
    missMsg: "期限前の『年末調整書類』を捨ててしまった！"
  }),
  (baseDate, rng) => ({
    answer: "keep",
    tricky: false,
    theme: "theme-official",
    category: "健康管理",
    stamp: { text: "予約票", color: "stamp-blue" },
    icon: "🏥",
    title: "健康診断 受診予約票",
    dateLabel: "受診日",
    dateValue: formatOffsetDate(baseDate, randInt(1, 12, rng)),
    body: "受付時間 9:30。前夜21時以降は絶食でお越しください。当日持参必須。",
    footer: "健診センター",
    missMsg: "これからの『健康診断の予約票』を捨ててしまった！"
  }),
  () => ({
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
  }),
  () => ({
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
  }),
  (baseDate, rng) => ({
    answer: "keep",
    tricky: false,
    theme: "theme-flyer",
    category: "おトク券",
    stamp: { text: "有効", color: "stamp-orange" },
    icon: "🎁",
    title: "家電量販店 5,000円ギフト券",
    dateLabel: "有効期限",
    dateValue: formatOffsetDate(baseDate, randInt(2, 9, rng)),
    body: "全店舗で使える5,000円分の商品券！お会計時にレジへご提示ください。",
    footer: "デンキワールド",
    missMsg: "まだ使える『5,000円ギフト券』をゴミ箱に捨ててしまった！"
  }),

  // ===== 不要（基本） =====
  (baseDate, rng) => ({
    answer: "trash",
    tricky: false,
    theme: "theme-flyer",
    category: "広告チラシ",
    stamp: { text: "SALE", color: "stamp-orange" },
    icon: "🍕",
    title: "宅配ピザ 週末半額クーポン",
    dateLabel: "有効期限",
    dateValue: formatOffsetDate(baseDate, -randInt(2, 20, rng)),
    body: "Lサイズ全品50%OFF！※有効期限を過ぎたクーポンはご利用いただけません。",
    footer: "アツアツピザ宅配便",
    missMsg: "期限切れの『ピザのチラシ』を大事にファイリングしてしまった…"
  }),
  () => ({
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
  }),
  (baseDate, rng) => ({
    answer: "trash",
    tricky: false,
    theme: "theme-flyer",
    category: "地域イベント",
    stamp: { text: "チラシ", color: "stamp-orange" },
    icon: "🎆",
    title: "商店街 秋の大感謝祭のご案内",
    dateLabel: "開催日",
    dateValue: formatOffsetDate(baseDate, -randInt(3, 25, rng)),
    body: "先着100名様にティッシュ配布！福引大会も開催します。",
    footer: "駅前商店街振興会",
    missMsg: "とっくに終わった『商店街イベントのチラシ』を保管してしまった…"
  }),
  () => ({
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
  }),
  (baseDate, rng) => ({
    answer: "trash",
    tricky: false,
    theme: "theme-scrap",
    category: "レシート",
    stamp: null,
    icon: "🏪",
    title: "コンビニレシート（おにぎり1個）",
    dateLabel: "購入日",
    dateValue: formatOffsetDate(baseDate, -randInt(5, 30, rng)),
    body: "ツナマヨおにぎり 150円 / 現金 150円。くしゃくしゃになっている。",
    footer: "マート24",
    missMsg: "くしゃくしゃの『おにぎりのレシート』をファイルに閉じてしまった…"
  }),
  () => ({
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
  }),
  () => ({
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
  }),

  // ===== ひっかけ：一見不要そうだが「必要」 =====
  (baseDate) => ({
    answer: "keep",
    tricky: true,
    theme: "theme-flyer",
    category: "広告チラシ",
    stamp: { text: "SALE", color: "stamp-orange" },
    icon: "🍜",
    title: "ラーメン新店オープンチラシ",
    dateLabel: "クーポン期限",
    dateValue: formatOffsetDate(baseDate, -12),
    body: "味玉1個無料！駅前通り徒歩3分。",
    stickyNote: "裏に家のWi-Fiパスワード書いてある！絶対捨てないで！",
    footer: "麺屋いちばん",
    missMsg: "付箋に『Wi-Fiパスワードあり』と書いてあったのに捨ててしまった！"
  }),
  () => ({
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
  }),
  (baseDate) => ({
    answer: "keep",
    tricky: true,
    theme: "theme-flyer",
    category: "スーパー特売",
    stamp: { text: "チラシ", color: "stamp-orange" },
    icon: "🥬",
    title: "先月のスーパー特売チラシ",
    dateLabel: "特売日",
    dateValue: formatOffsetDate(baseDate, -20),
    body: "キャベツ1玉98円！たまご特売セール。",
    stickyNote: "※保護者会の役員引継ぎメモをここに書いた！捨てないで！",
    footer: "フレッシュマート",
    missMsg: "付箋の『引継ぎメモ』を見落としてシュレッダーにかけてしまった！"
  }),

  // ===== ひっかけ：一見重要そうだが「不要（期限切れ・前年）」 =====
  (baseDate, rng) => ({
    answer: "trash",
    tricky: true,
    theme: "theme-official",
    category: "学校・提出物",
    stamp: { text: "重要・要提出", color: "stamp-red" },
    icon: "📋",
    title: "遠足参加申込書",
    dateLabel: "提出期限",
    dateValue: formatOffsetDate(baseDate, -randInt(2, 18, rng)),
    body: "参加希望者は期限までに提出してください。※期限切れのため受付終了。",
    footer: "学年主任",
    missMsg: "『重要』に騙された！提出期限がとっくに過ぎた申込書を保管した…"
  }),
  (baseDate) => ({
    answer: "trash",
    tricky: true,
    theme: "theme-official",
    category: "学校・予定表",
    stamp: { text: "必読", color: "stamp-red" },
    icon: "📅",
    title: "年間行事予定表",
    dateLabel: "対象年度",
    dateValue: formatLastYearDate(baseDate, 0),
    body: "昨年の年間スケジュールです。今年度版はすでに新しく配布されています。",
    footer: "教務部",
    missMsg: "よく見たら『去年の予定表』だったのに大事に保管してしまった…"
  }),
  (baseDate, rng) => ({
    answer: "trash",
    tricky: true,
    theme: "theme-invoice",
    category: "経理・お知らせ",
    stamp: { text: "重要", color: "stamp-blue" },
    icon: "💳",
    title: "社内懇親会 参加アンケート",
    dateLabel: "回答締切",
    dateValue: formatOffsetDate(baseDate, -randInt(5, 25, rng)),
    body: "お店予約のため、期日までに必ずご回答ください。",
    footer: "幹事一同",
    missMsg: "締切がとっくに過ぎた『懇親会アンケート』を保管してしまった…"
  }),
  (baseDate, rng) => ({
    answer: "trash",
    tricky: true,
    theme: "theme-invoice",
    category: "案内書",
    stamp: { text: "期限厳守", color: "stamp-red" },
    icon: "📦",
    title: "不在連絡票（再配達案内）",
    dateLabel: "保管期限",
    dateValue: formatOffsetDate(baseDate, -randInt(3, 15, rng)),
    body: "お荷物の保管期限を過ぎたため、差出人へ返送されました。",
    footer: "〇〇宅配便",
    missMsg: "保管期限切れの『不在連絡票』をファイルにしまってしまった…"
  })
];

let seqCounter = 0;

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
