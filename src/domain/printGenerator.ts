import type { DifficultyTier, PrintItem, SortChoice } from "../types/game";

export type { DifficultyTier };

/** 60秒プレイ中の難易度フェーズ（1: 序盤 / 2: 中盤 / 3: 終盤ラストスパート） */
export type DifficultyPhase = 1 | 2 | 3;

/** 経過秒数から現在の難易度フェーズを返す（0〜20秒 / 20〜45秒 / 45〜60秒） */
export function getDifficultyPhase(elapsedSec: number): DifficultyPhase {
  if (elapsedSec >= 45) return 3;
  if (elapsedSec >= 20) return 2;
  return 1;
}

/** 経過秒数に応じた各ティアの出現確率ウェイトを返す */
export function getTierWeights(elapsedSec: number): {
  readonly basic: number;
  readonly tricky: number;
  readonly subtle: number;
} {
  const phase = getDifficultyPhase(elapsedSec);
  if (phase === 1) {
    return { basic: 0.8, tricky: 0.2, subtle: 0 };
  }
  if (phase === 2) {
    return { basic: 0.4, tricky: 0.45, subtle: 0.15 };
  }
  return { basic: 0.15, tricky: 0.5, subtle: 0.35 };
}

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

/** 配列からランダムに1要素選ぶ */
function pickOne<T>(list: readonly T[], rng: () => number): T {
  const idx = Math.floor(rng() * list.length);
  const picked = list[idx] ?? list[0];
  if (picked === undefined) {
    throw new Error("空配列から要素を選択できません。");
  }
  return picked;
}

interface PrintTemplateEntry {
  readonly tier: DifficultyTier;
  readonly answer: SortChoice;
  readonly factory: (baseDate: Date, rng: () => number) => Omit<PrintItem, "id">;
}

/** 開発者カタログ用のメタ情報付きエントリ */
export interface PrintCatalogEntry {
  readonly index: number;
  readonly tier: DifficultyTier;
  readonly item: PrintItem;
}

/**
 * プリント生成テンプレート一覧（全34バリアント × フレーバー差し替え）
 * 同じ書類でも日付・支払済・チェック状態・見本/明細・付箋内容で必要⇔不要が反転する構成
 */
const PRINT_TEMPLATES: readonly PrintTemplateEntry[] = [
  // =========================================================
  // 1. 学校提出調査票（フレーバー3種 × 期限未来=必要 / 期限切れ=不要）
  // =========================================================
  {
    tier: "basic",
    answer: "keep",
    factory: (baseDate, rng) => {
      const deadline = formatOffsetDate(baseDate, randInt(2, 14, rng));
      const flavor = pickOne(
        [
          {
            title: "進路希望調査票のご提出について",
            boxes: ["大学進学", "専門学校", "就職", "未定"] as const,
            lead: "来月の三者面談に向けた基礎資料として、下記の調査票にご記入のうえ切り取ってご提出ください。",
            dept: "〇〇高等学校 進路指導部"
          },
          {
            title: "次年度 選択科目希望調査票",
            boxes: ["物理", "生物", "日本史", "世界史"] as const,
            lead: "次年度のクラス編成および教科書発注のため、希望する選択科目にチェックのうえ切り取って提出してください。",
            dept: "〇〇高等学校 教務部"
          },
          {
            title: "三者面談 日程希望調査票",
            boxes: ["午前希望", "午後前半", "午後後半", "いつでも可"] as const,
            lead: "学期末の三者面談の日程調整を行います。ご都合のよい時間帯を選択のうえ切り取ってご提出ください。",
            dept: "3年2組 学年主任"
          }
        ],
        rng
      );
      return {
        answer: "keep",
        tricky: false,
        theme: "theme-official",
        size: "a4",
        headerMeta: "保護者各位 / 3年2組",
        title: flavor.title,
        metaLines: [
          `提出締切：${deadline}（必着）`,
          "提出先：ホームルーム担任まで"
        ],
        bodyLines: [
          flavor.lead,
          "保護者の方の署名・押印がないものは受付できません。期日厳守にてお願いいたします。"
        ],
        visual: {
          kind: "form-cutout",
          cutLabel: "キリトリ線",
          checkboxes: flavor.boxes,
          fields: ["生徒氏名", "保護者署名"],
          showSeal: true
        },
        footer: flavor.dept,
        missMsg: `期限前の『${flavor.title}』をシュレッダーにかけてしまった！`
      };
    }
  },
  {
    tier: "tricky",
    answer: "trash",
    factory: (baseDate, rng) => {
      const expired = formatOffsetDate(baseDate, -randInt(2, 16, rng));
      const title = pickOne(
        [
          "進路希望調査票のご提出について",
          "次年度 選択科目希望調査票",
          "三者面談 日程希望調査票"
        ],
        rng
      );
      return {
        answer: "trash",
        tricky: true,
        theme: "theme-official",
        size: "a4",
        headerMeta: "保護者各位 / 3年2組",
        title,
        metaLines: [
          `提出締切：${expired}（必着）`,
          "提出先：ホームルーム担任まで"
        ],
        bodyLines: [
          "来月の面談および編成資料として、下記の調査票にご記入のうえ切り取ってご提出ください。",
          "期日を過ぎた場合は集計に反映できませんのであらかじめご了承ください。"
        ],
        visual: {
          kind: "form-cutout",
          cutLabel: "キリトリ線",
          checkboxes: ["希望あり", "希望なし", "相談希望"],
          fields: ["生徒氏名", "保護者署名"],
          showSeal: true
        },
        footer: "〇〇高等学校 教務部",
        missMsg: `締切切れの『${title}』を大事に保管してしまった…`
      };
    }
  },

  // =========================================================
  // 2. 公共料金（電気/ガス/水道 × 未払い=必要 / 口座振替済=不要）
  // =========================================================
  {
    tier: "basic",
    answer: "keep",
    factory: (baseDate, rng) => {
      const deadline = formatOffsetDate(baseDate, randInt(3, 20, rng));
      const utility = pickOne(
        [
          {
            title: "電気料金 払込取扱票",
            usage: "ご使用量：248 kWh（今月分）",
            amount: "¥8,420",
            code: "910482-9910-008420-8",
            issuer: "〇〇電力 カスタマーセンター"
          },
          {
            title: "都市ガス料金 払込取扱票",
            usage: "ご使用量：32 ㎥（今月分）",
            amount: "¥5,180",
            code: "910311-4420-005180-3",
            issuer: "〇〇ガス お客さま窓口"
          },
          {
            title: "上下水道料金 払込取扱票",
            usage: "ご使用水量：18 ㎥（2ヶ月分）",
            amount: "¥4,620",
            code: "910772-1800-004620-5",
            issuer: "〇〇市水道局 料金センター"
          }
        ],
        rng
      );
      return {
        answer: "keep",
        tricky: false,
        theme: "theme-invoice",
        size: "slip",
        headerMeta: "お客様番号 0482-9910",
        title: utility.title,
        metaLines: [`お支払期限：${deadline}`, utility.usage],
        bodyLines: [
          "下記のバーコードにて最寄りのコンビニエンスストアまたは金融機関窓口でお支払いください。",
          "期限を過ぎますと延滞利息が発生する場合がございます。"
        ],
        visual: {
          kind: "barcode-slip",
          amountLabel: "ご請求金額（税込）",
          amountValue: utility.amount,
          codeText: utility.code
        },
        footer: utility.issuer,
        missMsg: `未払いの『${utility.title}』を捨ててしまった！ライフラインが止まる！`
      };
    }
  },
  {
    tier: "tricky",
    answer: "trash",
    factory: (baseDate, rng) => {
      const paidDate = formatOffsetDate(baseDate, -randInt(5, 25, rng));
      const utility = pickOne(
        [
          {
            title: "電気料金 口座振替済のご案内",
            amount: "¥7,940",
            issuer: "〇〇電力 カスタマーセンター"
          },
          {
            title: "都市ガス料金 口座振替済のご案内",
            amount: "¥4,890",
            issuer: "〇〇ガス お客さま窓口"
          }
        ],
        rng
      );
      return {
        answer: "trash",
        tricky: true,
        theme: "theme-invoice",
        size: "slip",
        headerMeta: "お客様番号 0482-9910",
        title: utility.title,
        metaLines: [`振替日：${paidDate}`, "お支払方法：指定口座より自動引落"],
        bodyLines: [
          "先月分のご利用料金につきまして、ご指定口座からの振替が完了いたしました。",
          "本票は確認用のお知らせです。窓口でのお支払いおよび保管手続きは不要です。"
        ],
        visual: {
          kind: "barcode-slip",
          amountLabel: "振替済金額（税込）",
          amountValue: utility.amount,
          codeText: `振替確認済 ${paidDate}`,
          paidStamp: "振替済"
        },
        footer: utility.issuer,
        missMsg: `すでに支払い済みの『${utility.title}』を大事に保管してしまった…`
      };
    }
  },

  // =========================================================
  // 3. 定期テスト範囲表（未来=必要 / 終了済み=不要）
  // =========================================================
  {
    tier: "basic",
    answer: "keep",
    factory: (baseDate, rng) => {
      const startDay = formatOffsetDate(baseDate, randInt(4, 15, rng));
      const examName = pickOne(["期末考査", "中間考査"], rng);
      return {
        answer: "keep",
        tricky: false,
        theme: "theme-official",
        size: "a4",
        headerMeta: null,
        title: `${examName} 実施要項および試験範囲表`,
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
        missMsg: `これからの『${examName} 試験範囲表』を捨ててしまった！`
      };
    }
  },
  {
    tier: "tricky",
    answer: "trash",
    factory: (baseDate, rng) => {
      const endedDay = formatOffsetDate(baseDate, -randInt(6, 28, rng));
      const examName = pickOne(["中間考査", "第1学期 期末考査"], rng);
      return {
        answer: "trash",
        tricky: true,
        theme: "theme-official",
        size: "a4",
        headerMeta: null,
        title: `${examName} 実施要項および試験範囲表`,
        metaLines: [`試験日程：${endedDay}〜（4日間）`],
        bodyLines: [
          "各教科の試験範囲および提出課題は下表のとおりです。計画的に学習を進めてください。",
          "提出ワークはすべて試験当日の朝8:30までに教科係へ提出すること。"
        ],
        visual: {
          kind: "table",
          headers: ["教科", "試験範囲", "提出物"],
          rows: [
            ["英語", "Lesson 1〜3 (p.10-38)", "ワーク p.2-18"],
            ["数学", "数と式・集合と命題", "演習プリント"],
            ["古文", "竹取物語・動詞活用", "ノート提出"]
          ]
        },
        footer: "教務部 試験係",
        missMsg: `とっくに終わった『${examName} 範囲表』を保管してしまった…`
      };
    }
  },

  // =========================================================
  // 4. 診療費領収証（確定申告用=必要） vs 診療明細書（領収証不可=不要・微妙ワード）
  // =========================================================
  {
    tier: "basic",
    answer: "keep",
    factory: (baseDate, rng) => {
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
        missMsg: "確定申告用の『診療費領収証』をシュレッダーにかけた！"
      };
    }
  },
  {
    tier: "subtle",
    answer: "trash",
    factory: (baseDate, rng) => {
      const issued = formatOffsetDate(baseDate, -randInt(2, 20, rng));
      return {
        answer: "trash",
        tricky: true,
        theme: "theme-invoice",
        size: "receipt",
        headerMeta: `発行日：${issued}`,
        title: "診 療 明 細 書（控）",
        metaLines: ["負担割合：3割負担"],
        bodyLines: [
          "本日の処置および処方内容の明細は下表のとおりです。",
          "※本票は診療明細書であり、確定申告の領収証としては使用できません（領収証は別途お渡し済み）。"
        ],
        visual: {
          kind: "table",
          headers: ["項目", "点数"],
          rows: [
            ["再診料", "75点"],
            ["処方箋料", "60点"],
            ["合計点数", "135点"]
          ]
        },
        footer: "医療法人 中央クリニック",
        missMsg: "領収証と間違えて『領収証不可の診療明細書』を保管してしまった…"
      };
    }
  },

  // =========================================================
  // 5. 年末調整 申告書（未来=必要 / 期限切れ=不要）
  // =========================================================
  {
    tier: "basic",
    answer: "keep",
    factory: (baseDate, rng) => {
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
    }
  },
  {
    tier: "tricky",
    answer: "trash",
    factory: (baseDate, rng) => {
      const expired = formatOffsetDate(baseDate, -randInt(3, 18, rng));
      return {
        answer: "trash",
        tricky: true,
        theme: "theme-official",
        size: "a4",
        headerMeta: "社内通達 第42号",
        title: "年末調整 扶養控除等申告書 提出依頼",
        metaLines: [
          `社内提出締切：${expired} 17:00`,
          "添付：生命保険・地震保険料控除証明書"
        ],
        bodyLines: [
          "本年度の年末調整手続きを実施します。下記申告欄へ記入・押印のうえ総務部へ提出してください。",
          "社内締切を過ぎた場合は受付終了となり、各自での確定申告が必要です。"
        ],
        visual: {
          kind: "form-cutout",
          cutLabel: "申告記入欄",
          checkboxes: ["扶養親族あり", "扶養親族なし"],
          fields: ["社員番号 / 氏名", "現住所"],
          showSeal: true
        },
        footer: "総務部 給与厚生グループ",
        missMsg: "社内締切が過ぎた『年末調整書類』を保管してしまった…"
      };
    }
  },

  // =========================================================
  // 6. 定期健康診断 受診予約票（未来=必要 / 過去=不要）
  // =========================================================
  {
    tier: "basic",
    answer: "keep",
    factory: (baseDate, rng) => {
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
    }
  },
  {
    tier: "tricky",
    answer: "trash",
    factory: (baseDate, rng) => {
      const pastDay = formatOffsetDate(baseDate, -randInt(4, 24, rng));
      return {
        answer: "trash",
        tricky: true,
        theme: "theme-official",
        size: "slip",
        headerMeta: "受付番号 B-104",
        title: "定期健康診断 受診予約票",
        metaLines: [`受診日時：${pastDay} 午前9:30集合`],
        bodyLines: [
          "前夜21時以降は絶食のうえ、下記案内図の会場3階受付へお越しください。",
          "受診日当日は本予約票をご持参ください。"
        ],
        visual: {
          kind: "map-diagram",
          stationLabel: "中央駅",
          venueLabel: "第2健診センター",
          checklist: ["本予約票", "健康保険証", "採尿容器"]
        },
        footer: "〇〇健診センター 予約窓口",
        missMsg: "すでに受診日が過ぎた『健康診断予約票』を保管してしまった…"
      };
    }
  },

  // =========================================================
  // 7. 建物賃貸借契約書（借主控え=必要 vs 記入見本サンプル=不要・微妙ワード）
  // =========================================================
  {
    tier: "basic",
    answer: "keep",
    factory: () => ({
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
    })
  },
  {
    tier: "subtle",
    answer: "trash",
    factory: () => ({
      answer: "trash",
      tricky: true,
      theme: "theme-invoice",
      size: "a4",
      headerMeta: "参考書式 / SAMPLE",
      title: "建物賃貸借契約書（記入見本・サンプル）",
      metaLines: [
        "物件名：〇〇ハイツ 101号室（記入例）",
        "敷金：50,000円 / 契約期間：2年間"
      ],
      bodyLines: [
        "本紙は契約手続き時の記入見本（サンプル）です。実際の契約効力は有しません。",
        "正式な契約書（借主控え）とは異なりますので、確認後は破棄して差し支えありません。"
      ],
      visual: {
        kind: "contract-seal",
        landlord: "見本不動産",
        tenantLabel: "山田 太郎（例）"
      },
      footer: "株式会社 〇〇不動産管理",
      missMsg: "よく見たら『記入見本・サンプル』だった契約書を保管してしまった…"
    })
  },

  // =========================================================
  // 8. 初期アカウント控（未チェック=必要 / 全チェック済=不要）
  // =========================================================
  {
    tier: "basic",
    answer: "keep",
    factory: () => ({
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
    })
  },
  {
    tier: "tricky",
    answer: "trash",
    factory: () => ({
      answer: "trash",
      tricky: true,
      theme: "theme-memo",
      size: "memo",
      headerMeta: null,
      title: "新PCログインID・初期パスワード控",
      metaLines: [],
      bodyLines: [
        "演習室端末および学内ポータル利用開始のための初期アカウント情報です。",
        "下記の初期設定がすべて完了するまで大切に保管し、すべて完了したら速やかに破棄してください。"
      ],
      visual: {
        kind: "account-box",
        rows: [
          { label: "学内ID", value: "s240891@univ.jp" },
          { label: "初期PW", value: "K9x#mP2q" }
        ],
        steps: ["初回ログイン確認", "初期パスワード変更", "二段階認証の登録"],
        completed: true
      },
      footer: "情報システムセンター",
      missMsg: "すべて設定済（✓）の『初期パスワード控』を残してしまった…"
    })
  },

  // =========================================================
  // 9. デンキワールド 5,000円ギフト券（未来=必要 / 期限切れ=不要）
  // =========================================================
  {
    tier: "basic",
    answer: "keep",
    factory: (baseDate, rng) => {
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
    }
  },
  {
    tier: "tricky",
    answer: "trash",
    factory: (baseDate, rng) => {
      const expired = formatOffsetDate(baseDate, -randInt(3, 25, rng));
      return {
        answer: "trash",
        tricky: true,
        theme: "theme-flyer",
        size: "slip",
        headerMeta: null,
        title: "デンキワールド ギフト券",
        metaLines: [`有効期限：${expired}まで`],
        bodyLines: [
          "全店舗の家電・PC周辺機器のお会計にご利用いただけます。",
          "※有効期限を過ぎたギフト券は無効となりご利用いただけません。"
        ],
        visual: {
          kind: "gift-voucher",
          amountText: "¥5,000",
          serialNo: "No.0038104",
          issuerSeal: "発行印"
        },
        footer: "株式会社デンキワールド",
        missMsg: "期限切れで使えない『5,000円ギフト券』を保管してしまった…"
      };
    }
  },

  // =========================================================
  // 10. 宅配ピザ半額クーポン（期限切れ=不要 / 有効期限内=必要）
  // =========================================================
  {
    tier: "basic",
    answer: "trash",
    factory: (baseDate, rng) => {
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
    }
  },
  {
    tier: "tricky",
    answer: "keep",
    factory: (baseDate, rng) => {
      const validUntil = formatOffsetDate(baseDate, randInt(3, 12, rng));
      return {
        answer: "keep",
        tricky: true,
        theme: "theme-flyer",
        size: "flyer",
        headerMeta: null,
        title: "アツアツ宅配ピザ 週末限定半額クーポン！",
        metaLines: [`クーポン有効期限：${validUntil}まで`],
        bodyLines: [
          "お電話またはネット注文時に下記クーポン番号をお伝えください。今週末の宅飲み・パーティーに大活躍！",
          "有効期限内であれば何度でも半額でご利用いただけます。"
        ],
        visual: {
          kind: "coupon-box",
          badge: "50%OFF",
          headline: "マルゲリータL ¥1,600",
          subline: "通常¥3,200 → 半額！ 番号：PZ-50",
          illustration: "pizza"
        },
        footer: "アツアツピザ駅前店",
        missMsg: "まだ有効期限内の『ピザ半額クーポン』を捨ててしまった！"
      };
    }
  },

  // =========================================================
  // 11. 校外学習（遠足）参加申込書（未来=必要 / 過去=不要）
  // =========================================================
  {
    tier: "tricky",
    answer: "keep",
    factory: (baseDate, rng) => {
      const deadline = formatOffsetDate(baseDate, randInt(2, 12, rng));
      return {
        answer: "keep",
        tricky: true,
        theme: "theme-official",
        size: "a4",
        headerMeta: "保護者各位 / 学年だより",
        title: "校外学習（遠足）参加申込書および同意書",
        metaLines: [
          `申込提出期限：${deadline} 厳守`,
          "参加費：2,400円（集金袋にて徴収）"
        ],
        bodyLines: [
          "本年度の校外学習につきまして、下記申込書に記入・押印のうえ切り取って提出してください。",
          "貸切バス手配の都合上、上記提出期限までに必ずご提出ください。"
        ],
        visual: {
          kind: "form-cutout",
          cutLabel: "キリトリ線",
          checkboxes: ["参加します", "不参加"],
          fields: ["生徒氏名", "保護者署名"],
          showSeal: true
        },
        footer: "第2学年主任",
        missMsg: "まだ提出期限内の『遠足参加申込書』を捨ててしまった！"
      };
    }
  },
  {
    tier: "tricky",
    answer: "trash",
    factory: (baseDate, rng) => {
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
        missMsg: "提出期限がとっくに過ぎた『遠足参加申込書』を保管してしまった…"
      };
    }
  },

  // =========================================================
  // 12. 年間行事予定表（今年度=必要 / 昨年度=不要）
  // =========================================================
  {
    tier: "tricky",
    answer: "keep",
    factory: (baseDate) => {
      const year = baseDate.getFullYear();
      return {
        answer: "keep",
        tricky: true,
        theme: "theme-official",
        size: "a4",
        headerMeta: `発行：${year}年4月1日`,
        title: `${year}年度 年間行事予定表`,
        metaLines: [`対象期間：${year}年4月〜${year + 1}年3月`],
        bodyLines: [
          "今年度の主要学校行事および長期休業日程は下表のとおりです。ご家庭の見やすい場所に掲示してご活用ください。",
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
        missMsg: `今年度（${year}年度）の『年間行事予定表』を捨ててしまった！`
      };
    }
  },
  {
    tier: "tricky",
    answer: "trash",
    factory: (baseDate) => {
      const lastYear = baseDate.getFullYear() - 1;
      return {
        answer: "trash",
        tricky: true,
        theme: "theme-official",
        size: "a4",
        headerMeta: `発行：${formatLastYearDate(baseDate, 0)}`,
        title: `${lastYear}年度 年間行事予定表`,
        metaLines: [`対象期間：${lastYear}年4月〜${lastYear + 1}年3月`],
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
        missMsg: `よく見たら昨年度（${lastYear}年度）の『年間行事予定表』を保管してしまった…`
      };
    }
  },

  // =========================================================
  // 13. 部署懇親会アンケート（未来=必要 / 過去=不要）
  // =========================================================
  {
    tier: "tricky",
    answer: "keep",
    factory: (baseDate, rng) => {
      const deadline = formatOffsetDate(baseDate, randInt(2, 10, rng));
      return {
        answer: "keep",
        tricky: true,
        theme: "theme-invoice",
        size: "slip",
        headerMeta: null,
        title: "部署懇親会 出欠確認アンケート",
        metaLines: [`回答締切：${deadline} 18:00まで`, "会費予定：4,500円"],
        bodyLines: [
          "コース予約の人数確定のため、下記記入欄へ回答のうえ幹事デスクまでご提出ください。",
          "期日までのご協力をお願いいたします。"
        ],
        visual: {
          kind: "form-cutout",
          cutLabel: "回答欄",
          checkboxes: ["出席", "欠席"],
          fields: ["氏名", "アレルギー等"],
          showSeal: false
        },
        footer: "開発部 懇親会幹事一同",
        missMsg: "まだ締切前の『懇親会アンケート』を捨ててしまった！"
      };
    }
  },
  {
    tier: "tricky",
    answer: "trash",
    factory: (baseDate, rng) => {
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
    }
  },

  // =========================================================
  // 14. ご不在連絡票（保管期限未来=必要 / 過去=不要）
  // =========================================================
  {
    tier: "tricky",
    answer: "keep",
    factory: (baseDate, rng) => {
      const deadline = formatOffsetDate(baseDate, randInt(1, 6, rng));
      return {
        answer: "keep",
        tricky: true,
        theme: "theme-invoice",
        size: "slip",
        headerMeta: "伝票番号 4821-0092-3114",
        title: "ご不在連絡票（お荷物お預かりのお知らせ）",
        metaLines: [`営業所保管期限：${deadline} 20:00まで`],
        bodyLines: [
          "ご不在のためお荷物をお持ち帰りいたしました。再配達は下記のQRコードよりお申し込みください。",
          "※保管期限までにお受け取り手続きをお願いいたします。"
        ],
        visual: {
          kind: "qr-notice",
          qrCaption: "再配達受付",
          checkItems: ["宅急便コンパクト（常温）", "クール便", "代引き"]
        },
        footer: "〇〇宅配便 地区営業所",
        missMsg: "まだ受け取れる『ご不在連絡票』を捨ててしまった！荷物が返送される！"
      };
    }
  },
  {
    tier: "tricky",
    answer: "trash",
    factory: (baseDate, rng) => {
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
  },

  // =========================================================
  // 15. 定例ミーティング進行アジェンダ（正常印刷=必要 / トナー切れ印刷ミス=不要）
  // =========================================================
  {
    tier: "tricky",
    answer: "keep",
    factory: (baseDate, rng) => {
      const nextDay = formatOffsetDate(baseDate, randInt(1, 7, rng));
      return {
        answer: "keep",
        tricky: true,
        theme: "theme-official",
        size: "a4",
        fadedPrint: false,
        headerMeta: null,
        title: "第12回 定例ミーティング進行アジェンダ",
        metaLines: [`日時：${nextDay} 14:00〜 / 第2会議室`],
        bodyLines: [
          "・各担当より1分程度で今週の作業状況とブロッカーを報告",
          "・次回リリースに向けた検証項目の最終確認を行います。当日ご持参ください。"
        ],
        visual: {
          kind: "table",
          headers: ["時間", "議題", "担当"],
          rows: [
            ["14:00", "前回振り返り・課題共有", "佐藤"],
            ["14:15", "進捗確認・スケジュール調整", "田中"],
            ["14:35", "リリース手順の最終確認", "鈴木"]
          ]
        },
        footer: "プロジェクト事務局",
        missMsg: "これから使う正式な『定例ミーティング資料』を捨ててしまった！"
      };
    }
  },
  {
    tier: "basic",
    answer: "trash",
    factory: () => ({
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
    })
  },

  // =========================================================
  // 16. チラシ・裏紙 × 重要付箋(=必要) / 付箋なし(=不要) / ダミー付箋(=不要・微妙ワード)
  // =========================================================
  {
    tier: "tricky",
    answer: "keep",
    factory: (baseDate) => ({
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
      missMsg: "付箋に『Wi-Fiパスワード』が書いてあったのに捨ててしまった！"
    })
  },
  {
    tier: "subtle",
    answer: "trash",
    factory: (baseDate) => ({
      answer: "trash",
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
      stickyNote: "買い物メモ（購入済）\n✓ 牛乳\n✓ 卵・ティッシュ",
      footer: "麺屋いちばん 駅前本店",
      missMsg: "購入済の『ダミー買い物付箋』に騙されてチラシを保管してしまった…"
    })
  },
  {
    tier: "tricky",
    answer: "keep",
    factory: () => ({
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
      missMsg: "付箋に『明日の集合場所・緊急連絡先』があったのに捨ててしまった！"
    })
  },
  {
    tier: "subtle",
    answer: "trash",
    factory: () => ({
      answer: "trash",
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
      stickyNote: "昨日のメモ（済）\n✓ 傘もつ\n✓ ゴミ出し完了",
      footer: "〇〇ホーム駅前店",
      missMsg: "昨日の済メモ付箋に騙されて古い賃貸チラシを保管してしまった…"
    })
  },
  {
    tier: "tricky",
    answer: "keep",
    factory: (baseDate) => ({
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
      missMsg: "付箋の『役員引継ぎメモ』を見落としてシュレッダーにかけてしまった！"
    })
  },
  {
    tier: "basic",
    answer: "trash",
    factory: (baseDate) => ({
      answer: "trash",
      tricky: false,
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
      footer: "スーパー フレッシュマート",
      missMsg: "先月の『スーパー特売チラシ（付箋なし）』を保管してしまった…"
    })
  },

  // =========================================================
  // 17. 日常の不要プリント（フレーバー変化あり）
  // =========================================================
  {
    tier: "basic",
    answer: "trash",
    factory: (_baseDate, rng) => {
      const lines = pickOne(
        [
          ["あした晴れるかな？", "お昼なに食べよう　ラーメンかカレー"],
          ["ねむい……", "帰ったらゲームしよう　コーヒー飲みたい"],
          ["テスト終わった〜！", "ねこかわいい　あした何時起きだっけ"]
        ],
        rng
      );
      return {
        answer: "trash",
        tricky: false,
        theme: "theme-scrap",
        size: "memo",
        headerMeta: null,
        title: "メモ",
        metaLines: [],
        bodyLines: lines,
        visual: {
          kind: "doodle-svg"
        },
        footer: "MEMO PAD",
        missMsg: "ただの『落書きだけのメモ』を重要ファイルにしまった…"
      };
    }
  },
  {
    tier: "basic",
    answer: "trash",
    factory: (baseDate, rng) => {
      const bought = formatOffsetDate(baseDate, -randInt(5, 30, rng));
      const items = pickOne(
        [
          {
            lines: [
              "手巻ツナマヨおにぎり　 ¥150",
              "緑茶ペットボトル500ml　¥138",
              "合　計（8%対象）　　　 ¥288"
            ],
            paid: "お預り　¥300　／　お釣り　¥12",
            code: "202612030002884"
          },
          {
            lines: [
              "ミックスサンドイッチ　 ¥298",
              "アイスコーヒー R　　　 ¥120",
              "合　計（8%対象）　　　 ¥418"
            ],
            paid: "お預り　¥500　／　お釣り　¥82",
            code: "202612030004189"
          },
          {
            lines: [
              "特製肉まん　　　　　　 ¥160",
              "ホットカフェラテ M　　 ¥190",
              "合　計（8%対象）　　　 ¥350"
            ],
            paid: "お預り　¥1,000　／　お釣り　¥650",
            code: "202612030003502"
          }
        ],
        rng
      );
      return {
        answer: "trash",
        tricky: false,
        theme: "theme-scrap",
        size: "receipt",
        headerMeta: `${bought} 12:18 責No.04`,
        title: "マート24 駅前南口店",
        metaLines: items.lines,
        bodyLines: [
          items.paid,
          "登録番号 T1234567890123 / お買い上げありがとうございます。"
        ],
        visual: {
          kind: "receipt-barcode",
          codeText: items.code
        },
        footer: "TEL 03-0000-0000",
        missMsg: "ただの『コンビニの日常レシート』をファイルに閉じてしまった…"
      };
    }
  },
  {
    tier: "basic",
    answer: "trash",
    factory: (baseDate, rng) => {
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
    }
  },
  {
    tier: "basic",
    answer: "trash",
    factory: () => ({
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
    })
  },
  {
    tier: "basic",
    answer: "trash",
    factory: () => ({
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
    })
  },

  // =========================================================
  // 18. 読み飛ばしメタ対策：チラシ風（theme-flyer）だが「必要（keep）」のプリント2種
  // =========================================================
  {
    tier: "tricky",
    answer: "keep",
    factory: (baseDate, rng) => {
      const validUntil = formatOffsetDate(baseDate, randInt(5, 18, rng));
      return {
        answer: "keep",
        tricky: true,
        theme: "theme-flyer",
        size: "flyer",
        headerMeta: "〇〇市 地域経済活性化事業",
        title: "地域応援 1,000円商品券付きチラシ（本券持参必須）",
        metaLines: [
          `利用有効期限：${validUntil}まで`,
          "対象店舗：市内加盟スーパー・ドラッグストア全120店"
        ],
        bodyLines: [
          "物価高騰対策として全世帯に配布している地域応援商品券です。切り取らず本チラシのままレジでご提示ください。",
          "※紛失時の再発行はできません。お会計2,000円以上で1,000円割引としてご利用いただけます。"
        ],
        visual: {
          kind: "coupon-box",
          badge: "¥1,000金券",
          headline: "お買物券 ¥1,000分（本券有効）",
          subline: `有効期限：${validUntil}まで / 加盟店共通・再発行不可`,
          illustration: "mart"
        },
        footer: "〇〇市 商工会議所",
        missMsg: "チラシ風だった『1,000円商品券（期限内）』をうっかり捨ててしまった！"
      };
    }
  },
  {
    tier: "tricky",
    answer: "keep",
    factory: (baseDate) => {
      const year = baseDate.getFullYear();
      return {
        answer: "keep",
        tricky: true,
        theme: "theme-flyer",
        size: "flyer",
        headerMeta: `${year}年度 保存版`,
        title: "〇〇地区 家庭ゴミ収集カレンダー（保存版）",
        metaLines: [
          `適用期間：${year}年4月〜${year + 1}年3月`,
          "※冷蔵庫など見やすい場所に貼って1年間保管してください"
        ],
        bodyLines: [
          "今年度の燃えるゴミ・資源ゴミの収集曜日および分別ルール一覧です。",
          "年末年始の特別収集日程も記載しているため、年度末まで大切に保管してください。"
        ],
        visual: {
          kind: "table",
          headers: ["ゴミ区分", "収集曜日", "出し方"],
          rows: [
            ["燃えるゴミ", "毎週 月・木", "朝8:30まで指定袋"],
            ["プラ・缶・びん", "毎週 水曜", "中をすすいで分別"],
            ["古紙・段ボール", "第2・第4 金曜", "ひもで十字に結束"]
          ],
          sealText: "保存版"
        },
        footer: "〇〇市 環境クリーン課",
        missMsg: "カラーチラシ風の『ゴミ収集カレンダー保存版』を捨ててしまった！"
      };
    }
  },

  // =========================================================
  // 19. 読み飛ばしメタ対策：subtle ティアで「必要（keep）」のプリント2種
  // =========================================================
  {
    tier: "subtle",
    answer: "keep",
    factory: (baseDate, rng) => {
      const deadline = formatOffsetDate(baseDate, randInt(7, 21, rng));
      return {
        answer: "keep",
        tricky: true,
        theme: "theme-official",
        size: "a4",
        headerMeta: "予約番号 RE-4092 / 親展",
        title: "健康診断 再検査のご案内（要精密検査）",
        metaLines: [
          `受診推奨期限：${deadline}まで`,
          "対象項目：血液検査（肝機能・血糖値）再測定"
        ],
        bodyLines: [
          "先日の定期健康診断の結果、一部項目で要再検査の所見が認められました。指定医療機関にて二次検査をご受診ください。",
          "※本通知書と予約番号は再検査時の紹介状代わりとして窓口提出が必須です（保険診療適用）。"
        ],
        visual: {
          kind: "table",
          headers: ["検査項目", "判定", "必要手続き"],
          rows: [
            ["空腹時血糖", "D2（要再検）", "外来予約・本票持参"],
            ["LDLコレステロール", "C（経過観察）", "結果票と併せて確認"],
            ["予約受付番号", "RE-4092", `${deadline}までに受診`]
          ],
          sealText: "重要"
        },
        footer: "〇〇健診センター 保健指導室",
        missMsg: "紹介状代わりになる『健康診断の再検査案内』をうっかり捨ててしまった！"
      };
    }
  },
  {
    tier: "subtle",
    answer: "keep",
    factory: (baseDate) => {
      const targetYear = baseDate.getFullYear();
      return {
        answer: "keep",
        tricky: true,
        theme: "theme-invoice",
        size: "a4",
        headerMeta: "通知番号 MED-2026-881 / 原本",
        title: "確定申告 医療費控除のお知らせ（原本保管必須）",
        metaLines: [
          `対象期間：${targetYear}年1月〜12月 診療分`,
          "※確定申告時の添付・5年間保管が法令で義務付けられています"
        ],
        bodyLines: [
          "本紙は医療費控除の申告手続きに使用できる正式な「医療費通知（原本）」です。診療明細書とは異なり申告証憑として有効です。",
          "領収証の代わりとして確定申告書に転記・保管が必要なため、破棄せず大切に保管してください。"
        ],
        visual: {
          kind: "table",
          headers: ["集計区分", "件数", "自己負担額"],
          rows: [
            ["医科・歯科診療", "14件", "¥86,420"],
            ["調剤薬局", "9件", "¥24,180"],
            ["年間合計（控除対象）", "23件", "¥110,600"]
          ],
          sealText: "原本"
        },
        footer: "〇〇健康保険組合 給付課",
        missMsg: "確定申告で必須の『医療費控除のお知らせ（原本）』を捨ててしまった！"
      };
    }
  },
  {
    tier: "subtle",
    answer: "keep",
    factory: (baseDate, rng) => {
      const oldDeadline = formatOffsetDate(baseDate, -randInt(2, 6, rng));
      const extendedDeadline = formatOffsetDate(baseDate, randInt(4, 14, rng));
      return {
        answer: "keep",
        tricky: true,
        theme: "theme-official",
        size: "a4",
        headerMeta: "奨学生各位 / 学生支援課",
        title: "奨学金 継続願 提出期限延長のお知らせ",
        metaLines: [
          `旧締切：${oldDeadline} → 延長後締切：${extendedDeadline}`,
          "※未提出の場合、次年度の給付・貸与が停止されます"
        ],
        bodyLines: [
          "システム障害に伴い提出期限を延長しました。延長後の締切までに必ずご提出ください。"
        ],
        visual: {
          kind: "qr-notice",
          checkItems: [
            `延長後締切（${extendedDeadline}）までにWeb入力`,
            "控えの受付番号を本紙へメモして保管"
          ],
          qrCaption: "学生ポータル"
        },
        footer: "〇〇大学 学生支援課 奨学金係",
        missMsg: "締切が延長されてまだ有効な『奨学金 継続願』を捨ててしまった！"
      };
    }
  },
  {
    tier: "subtle",
    answer: "keep",
    factory: (baseDate, rng) => {
      const holdUntil = formatOffsetDate(baseDate, randInt(2, 9, rng));
      return {
        answer: "keep",
        tricky: true,
        theme: "theme-invoice",
        size: "slip",
        headerMeta: "重要通知 / 本人限定受取",
        title: "更新クレジットカード 保管・受取のご案内",
        metaLines: [
          `郵便局保管期限：${holdUntil}まで`,
          "お問い合わせ番号：4829-1034-8821"
        ],
        bodyLines: [
          "更新カードをお届けしましたがご不在でした。本紙の番号と本人確認書類で再配達をご依頼ください。"
        ],
        visual: {
          kind: "receipt-barcode",
          codeText: "4829-1034-8821"
        },
        footer: "〇〇カード サービスセンター",
        missMsg: "保管期限前の『更新カード受取案内』を広告と勘違いして捨ててしまった！"
      };
    }
  },
  {
    tier: "subtle",
    answer: "keep",
    factory: () => ({
      answer: "keep",
      tricky: true,
      theme: "theme-official",
      size: "a4",
      headerMeta: "全世帯配布 / 保存版",
      title: "緊急避難場所 変更のお知らせ（保存版）",
      metaLines: [
        "変更後：第二市民体育館（旧：中央小学校は改修工事中）",
        "※災害時の確認用として玄関等に保管してください"
      ],
      bodyLines: [
        "今年度より当地区の指定避難場所が変更となりました。ご家族で確認のうえ大切に保管してください。"
      ],
      visual: {
        kind: "map-diagram",
        stationLabel: "中央駅",
        venueLabel: "第二市民体育館",
        checklist: ["新避難場所を確認", "家族の連絡先を記入"]
      },
      footer: "〇〇市 防災危機管理課",
      missMsg: "『保存版の緊急避難場所変更案内』をただの地域便りと思って捨ててしまった！"
    })
  }
];

let seqCounter = 0;

/** 開発者用UI確認ビュー向け：全バリアントを難易度ティア付きですべて生成する */
export function generatePrintCatalog(
  baseDate: Date,
  rng: () => number = () => 0.5
): PrintCatalogEntry[] {
  return PRINT_TEMPLATES.map((entry, idx) => ({
    index: idx + 1,
    tier: entry.tier,
    item: {
      ...entry.factory(baseDate, rng),
      tier: entry.tier,
      id: `dev-print-${idx + 1}`
    }
  }));
}

/** 開発者用UI確認ビュー向け：全バリアントを順番にすべて生成する */
export function generateAllPrints(
  baseDate: Date,
  rng: () => number = () => 0.5
): PrintItem[] {
  return generatePrintCatalog(baseDate, rng).map((entry) => entry.item);
}

/** 重み付き確率で難易度ティアを1つ抽選する */
function pickTierByWeights(
  weights: { readonly basic: number; readonly tricky: number; readonly subtle: number },
  rng: () => number
): DifficultyTier {
  const r = rng();
  if (r < weights.basic) return "basic";
  if (r < weights.basic + weights.tricky) return "tricky";
  return "subtle";
}

/**
 * 60秒3フェーズ難易度カーブと 50:50 の必要/不要バランスで次のプリントを1枚生成する
 * @param baseDate 今日の日付（期限計算の基準）
 * @param totalSorted これまでの仕分け枚数（elapsedSec 未指定時のフォールバックに使用）
 * @param previousTitles 直近に出題したタイトル（単一文字列または履歴配列、連続重複回避用）
 * @param rng 乱数生成器
 * @param elapsedSec プレイ開始からの経過秒数（0〜60秒）
 */
export function generateNextPrint(
  baseDate: Date,
  totalSorted: number,
  previousTitles: string | readonly string[] | null = null,
  rng: () => number = Math.random,
  elapsedSec?: number
): PrintItem {
  // elapsedSec が未指定の場合は totalSorted から疑似経過秒数を推定（後方互換）
  const effectiveElapsedSec =
    elapsedSec ?? (totalSorted < 4 ? 0 : totalSorted < 10 ? 25 : 50);

  const weights = getTierWeights(effectiveElapsedSec);
  const targetTier = pickTierByWeights(weights, rng);

  // 必要・不要を常に50:50バランスで抽選
  const targetAnswer: SortChoice = rng() < 0.5 ? "keep" : "trash";

  const recentSet = new Set<string>(
    previousTitles === null
      ? []
      : typeof previousTitles === "string"
        ? [previousTitles]
        : previousTitles
  );

  let pool = PRINT_TEMPLATES.filter(
    (entry) => entry.tier === targetTier && entry.answer === targetAnswer
  );

  if (pool.length === 0) {
    pool = PRINT_TEMPLATES.filter((entry) => entry.tier === targetTier);
  }
  if (pool.length === 0) {
    pool = PRINT_TEMPLATES.filter((entry) => entry.answer === targetAnswer);
  }

  let candidates = pool.map((entry) => ({
    tier: entry.tier,
    data: entry.factory(baseDate, rng)
  }));

  if (recentSet.size > 0) {
    const filtered = candidates.filter(
      (candidate) => !recentSet.has(candidate.data.title)
    );
    if (filtered.length > 0) {
      candidates = filtered;
    } else {
      // 同一ティア×正解がすべて直近履歴と被る場合、同正解の他ティアからも未出題を探す
      const fallbackPool = PRINT_TEMPLATES.filter(
        (entry) => entry.answer === targetAnswer
      ).map((entry) => ({
        tier: entry.tier,
        data: entry.factory(baseDate, rng)
      }));
      const fallbackFiltered = fallbackPool.filter(
        (candidate) => !recentSet.has(candidate.data.title)
      );
      if (fallbackFiltered.length > 0) {
        candidates = fallbackFiltered;
      }
    }
  }

  const picked = pickOne(candidates, rng);
  seqCounter += 1;
  return {
    ...picked.data,
    tier: picked.tier,
    id: `print-${seqCounter}-${Math.floor(rng() * 100000)}`
  };
}
