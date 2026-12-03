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

/** スタンプの色バリアント */
export type StampColor = "stamp-red" | "stamp-blue" | "stamp-orange";

/** プリント上に表示するスタンプ */
export interface PrintStamp {
  readonly text: string;
  readonly color: StampColor;
}

/** 出題される1枚のプリントデータ */
export interface PrintItem {
  readonly id: string;
  readonly answer: SortChoice;
  readonly tricky: boolean;
  readonly theme: PrintTheme;
  readonly category: string;
  readonly stamp: PrintStamp | null;
  readonly icon: string;
  readonly title: string;
  readonly dateLabel: string | null;
  readonly dateValue: string | null;
  readonly body: string;
  readonly stickyNote?: string;
  readonly footer: string;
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
