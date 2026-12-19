// ゲームドメインの厳密な型定義

/** 仕分け先の選択肢（trash: 不要 / keep: 必要） */
export type SortChoice = "trash" | "keep";

/** プリントの難易度ティア（序盤・中盤・終盤のカーブ＆見破りボーナス用） */
export type DifficultyTier = "basic" | "tricky" | "subtle";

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
  /** 難易度ティア（見破りボーナス計算・難易度カーブ制御用） */
  readonly tier?: DifficultyTier;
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

/** ミスしたプリントの構造化記録（種明かし・マルチエンディング拡張用） */
export interface MistakeRecord {
  readonly printId: string;
  readonly title: string;
  readonly answer: SortChoice;
  readonly chosen: SortChoice;
  readonly tricky: boolean;
  readonly missMsg: string;
}

/** マルチエンディング識別子 */
export type EndingId =
  | "hoarder"
  | "minimalist"
  | "blackout"
  | "hawkeye"
  | "shredder"
  | "explosion"
  | "perfect"
  | "standard"
  | "avalanche";

/** マルチエンディングの定義情報 */
export interface EndingInfo {
  readonly id: EndingId;
  readonly icon: string;
  readonly name: string;
  readonly subtitle: string;
  readonly aftermath: string;
  readonly hint: string;
  readonly conditionLabel: string;
}

/** 1プレイ終了時の戦績サマリー */
export interface GameResult {
  readonly score: number;
  readonly totalSorted: number;
  readonly correctCount: number;
  readonly mistakeCount: number;
  readonly maxCombo: number;
  /** ひっかけ・難問（tricky / subtle）の正解数 */
  readonly trickyCorrectCount: number;
  /** ひっかけ・難問（tricky / subtle）の出題遭遇数 */
  readonly trickyEncountered?: number;
  /** 「不要（左）」を選んだ回数 */
  readonly trashChosenCount?: number;
  /** 「必要（右）」を選んだ回数 */
  readonly keepChosenCount?: number;
  /** 構造化されたミス記録一覧 */
  readonly mistakes: readonly MistakeRecord[];
  /** 後方互換用のミスメッセージ一覧 */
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
  /** 到達したマルチエンディングID（旧レコードは null） */
  readonly endingId?: EndingId | null;
  readonly createdAt: string;
}

/** 1人1自己ベスト集計における自分の全体順位サマリー */
export interface UserRankSummary {
  readonly rank: number;
  readonly totalPlayers: number;
  /** 上位何%か（1〜100の整数） */
  readonly topPercent: number;
  /** TOP 10 圏外の場合、10位とのスコア差（圏内なら null） */
  readonly pointsToTop10: number | null;
  readonly entry: ScoreEntry;
}

/** ランキング一覧＋自分の全体順位を含む集計結果 */
export interface LeaderboardSummary {
  readonly scores: readonly ScoreEntry[];
  readonly totalPlayers: number;
  readonly myRank: UserRankSummary | null;
}
