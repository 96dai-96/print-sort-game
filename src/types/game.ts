// ゲームドメインの厳密な型定義

/** 仕分け先の選択肢（trash: 不要 / keep: 必要） */
export type SortChoice = "trash" | "keep";

/** プリントの見た目テーマ */
export type PrintTheme =
  | "theme-official"
  | "theme-invoice"
  | "theme-flyer"
  | "theme-memo"
  | "theme-scrap";

/** プリントの紙サイズ種別（実物のばらつきを表現） */
export type PaperSize = "a4" | "flyer" | "slip" | "receipt" | "memo";

/** プリント内の構造化ビジュアル要素（図・表・記入欄・バーコード等） */
export type PrintVisualBlock =
  | {
      readonly kind: "form-cutout";
      readonly cutLabel: string;
      readonly checkboxes?: readonly string[];
      readonly fields: readonly string[];
      readonly showSeal: boolean;
    }
  | {
      readonly kind: "barcode-slip";
      readonly amountLabel: string;
      readonly amountValue: string;
      readonly codeText: string;
      readonly paidStamp?: string;
    }
  | {
      readonly kind: "qr-notice";
      readonly checkItems: readonly string[];
      readonly qrCaption: string;
    }
  | {
      readonly kind: "table";
      readonly headers: readonly string[];
      readonly rows: readonly (readonly string[])[];
      readonly sealText?: string;
    }
  | {
      readonly kind: "map-diagram";
      readonly stationLabel: string;
      readonly venueLabel: string;
      readonly checklist: readonly string[];
    }
  | {
      readonly kind: "floorplan";
      readonly specLabel: string;
    }
  | {
      readonly kind: "gift-voucher";
      readonly amountText: string;
      readonly serialNo: string;
      readonly issuerSeal: string;
    }
  | {
      readonly kind: "coupon-box";
      readonly headline: string;
      readonly subline: string;
      readonly badge?: string;
      readonly illustration: "pizza" | "ramen" | "mart" | "festival" | "stone" | "water";
    }
  | {
      readonly kind: "contract-seal";
      readonly landlord: string;
      readonly tenantLabel: string;
    }
  | {
      readonly kind: "receipt-barcode";
      readonly codeText: string;
    }
  | {
      readonly kind: "doodle-svg";
    }
  | {
      readonly kind: "account-box";
      readonly rows: readonly { readonly label: string; readonly value: string }[];
      readonly steps: readonly string[];
      readonly completed?: boolean;
    };

/** 出題される1枚のプリントデータ（ラベル類を排し実物の文書構成に近づけた型） */
export interface PrintItem {
  readonly id: string;
  readonly answer: SortChoice;
  readonly tricky: boolean;
  readonly theme: PrintTheme;
  readonly size: PaperSize;
  /** 文書右上の発行日や宛先など（例：保護者各位、2026年11月） */
  readonly headerMeta: string | null;
  /** 文書タイトル */
  readonly title: string;
  /** 書類内の要項・明細行（期限・金額・日時などが本文に自然に溶け込む） */
  readonly metaLines: readonly string[];
  /** 本文段落（複数行） */
  readonly bodyLines: readonly string[];
  /** 図・表・記入欄・バーコード等の実物パーツ */
  readonly visual?: PrintVisualBlock;
  /** ひっかけ用の手書き付箋メモ */
  readonly stickyNote?: string;
  /** トナー切れ等の印刷ミス表現（右半分がかすれる） */
  readonly fadedPrint?: boolean;
  /** 発行元・差出人 */
  readonly footer: string;
  /** 誤答時のツッコミメッセージ */
  readonly missMsg: string;
}

/** 評価ランク */
export type GameRank = "S" | "A" | "B" | "C";

/** 画面遷移の状態 */
export type ScreenType = "title" | "play" | "result";

/** 1プレイ終了時の戦績サマリー */
export interface GameResult {
  readonly score: number;
  readonly totalSorted: number;
  readonly correctCount: number;
  readonly mistakeCount: number;
  readonly maxCombo: number;
  readonly mistakesLog: readonly string[];
}

/** ランキング表示用のレコード型 */
export interface ScoreEntry {
  readonly id: number;
  readonly userId: string;
  readonly playerName: string;
  readonly score: number;
  readonly totalSorted: number;
  readonly correctCount: number;
  readonly maxCombo: number;
  readonly createdAt: string;
}
