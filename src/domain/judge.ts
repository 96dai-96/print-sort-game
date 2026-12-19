import type { GameRank, PrintItem, SortChoice } from "../types/game";

/** ゲームの制限時間（秒） */
export const GAME_DURATION_SEC = 60.0;

/** ミス時の時間ペナルティ（秒） */
export const MISS_PENALTY_SEC = 2.5;

/** フィーバー（片付けゾーン）発動間隔（10, 20, 30... コンボごと） */
export const FEVER_COMBO_THRESHOLD = 10;

/** フィーバー（片付けゾーン）の持続時間（秒） */
export const FEVER_DURATION_SEC = 8.0;

/** フィーバー中のスコア倍率 */
export const FEVER_SCORE_MULTIPLIER = 1.5;

/** フィーバー突入時の残り時間回復量（秒） */
export const FEVER_TIME_BONUS_SEC = 3.0;

/** 1枚正解あたりの基本スコア */
export const BASE_POINTS = 100;

/** tricky ティア見破り時の基本点ボーナス */
export const TRICKY_BONUS_POINTS = 50;

/** subtle ティア見破り時の基本点ボーナス */
export const SUBTLE_BONUS_POINTS = 100;

/** ミス発生後の入力ロック＆ミスカードホールド時間（ミリ秒） */
export const MISS_INPUT_LOCK_MS = 480;

/** 通常時の極端な連打を無視する最小入力間隔（ミリ秒） */
export const MIN_INPUT_INTERVAL_MS = 150;

/** スコア登録時の許容最大値（DB制約と一致） */
export const MAX_SCORE_VALUE = 100000;

/** 1回の仕分け判定結果 */
export interface ChoiceEvaluation {
  readonly isCorrect: boolean;
  readonly nextCombo: number;
  /** FEVER発動用ゲージ（0〜9、10到達で発動し0に戻る・ミスで0リセット） */
  readonly nextFeverGauge: number;
  readonly isFever: boolean;
  readonly justEnteredFever: boolean;
  readonly multiplier: number;
  readonly tierBonus: number;
  readonly gainedScore: number;
  readonly timePenaltySec: number;
  readonly timeBonusSec: number;
  readonly feedbackMessage: string | null;
}

/** コンボ数に応じたスコア倍率を返す（緩やかなカーブ） */
export function getComboMultiplier(combo: number): number {
  if (combo >= 15) return 2.0;
  if (combo >= 10) return 1.6;
  if (combo >= 6) return 1.4;
  if (combo >= 3) return 1.2;
  return 1.0;
}

/** 10コンボごと（10, 20, 30...）のフィーバー発動トリガーかを判定する */
export function isFeverTriggerCombo(combo: number): boolean {
  return combo > 0 && combo % FEVER_COMBO_THRESHOLD === 0;
}

/** 後方互換用：フィーバー突入コンボ数以上かを判定する */
export function isFeverCombo(combo: number): boolean {
  return combo >= FEVER_COMBO_THRESHOLD;
}

/** プリントの難易度ティアに応じた見破り基本点ボーナスを返す */
export function getTierBonusPoints(item: PrintItem): number {
  if (item.tier === "subtle") return SUBTLE_BONUS_POINTS;
  if (item.tier === "tricky") return TRICKY_BONUS_POINTS;
  if (item.tier === "basic") return 0;
  return item.tricky ? TRICKY_BONUS_POINTS : 0;
}

/**
 * ユーザーの仕分け選択を評価し、次状態・獲得点・ペナルティ・時間回復を計算する
 * 倍率用のコンボ（ミスで半減）と FEVERゲージ（ミスで0リセット・10到達で発動）を分離し、
 * わざとミスして即FEVER回復する抜け道を防止する
 */
export function evaluateChoice(
  choice: SortChoice,
  item: PrintItem,
  currentCombo: number,
  isCurrentlyFever = false,
  currentFeverGauge: number = currentCombo % FEVER_COMBO_THRESHOLD
): ChoiceEvaluation {
  const isCorrect = choice === item.answer;

  if (isCorrect) {
    const nextCombo = currentCombo + 1;
    const incrementedGauge = Math.max(0, currentFeverGauge) + 1;
    const justEnteredFever = incrementedGauge >= FEVER_COMBO_THRESHOLD;
    const nextFeverGauge = justEnteredFever ? 0 : incrementedGauge;
    const isFever = isCurrentlyFever || justEnteredFever;
    const multiplier = getComboMultiplier(nextCombo);
    const tierBonus = getTierBonusPoints(item);
    const feverMultiplier = isFever ? FEVER_SCORE_MULTIPLIER : 1.0;
    const gainedScore = Math.round(
      (BASE_POINTS + tierBonus) * multiplier * feverMultiplier
    );
    const timeBonusSec = justEnteredFever ? FEVER_TIME_BONUS_SEC : 0;

    let feedbackMessage: string | null = null;
    if (item.tier === "subtle") {
      feedbackMessage = `鋭い見破り！ +${gainedScore}pt`;
    } else if (item.tier === "tricky" || item.tricky) {
      feedbackMessage = `ナイス見極め！ +${gainedScore}pt`;
    } else if (justEnteredFever) {
      feedbackMessage = `✨ FEVER突入！残り時間 +${FEVER_TIME_BONUS_SEC.toFixed(1)}秒！`;
    }

    return {
      isCorrect: true,
      nextCombo,
      nextFeverGauge,
      isFever,
      justEnteredFever,
      multiplier,
      tierBonus,
      gainedScore,
      timePenaltySec: 0,
      timeBonusSec,
      feedbackMessage
    };
  }

  return {
    isCorrect: false,
    nextCombo: Math.floor(currentCombo / 2),
    nextFeverGauge: 0,
    isFever: false,
    justEnteredFever: false,
    multiplier: 1.0,
    tierBonus: 0,
    gainedScore: 0,
    timePenaltySec: MISS_PENALTY_SEC,
    timeBonusSec: 0,
    feedbackMessage: `ミス -${MISS_PENALTY_SEC}秒！ ${item.missMsg}`
  };
}

/** 最終スコアに応じたランクと講評を返す（新スコアカーブ基準） */
export function calculateRank(score: number): {
  readonly rank: GameRank;
  readonly comment: string;
} {
  if (score >= 4500) {
    return {
      rank: "S",
      comment: "伝説の整理整頓マスター！机がピッカピカ！"
    };
  }
  if (score >= 2800) {
    return {
      rank: "A",
      comment: "かなりの片付け上手！判断スピード抜群！"
    };
  }
  if (score >= 1400) {
    return {
      rank: "B",
      comment: "まずまずの片付け！ひっかけに気をつけよう！"
    };
  }
  return {
    rank: "C",
    comment: "机の上はまだカオス…もう一度挑戦！"
  };
}

/** 正確率（0〜100の整数%）を計算する */
export function calculateAccuracy(
  correctCount: number,
  totalSorted: number
): number {
  if (totalSorted <= 0) return 0;
  return Math.round((correctCount / totalSorted) * 100);
}

/** ニックネーム未入力時に使用する自動ニックネーム（片付け人#XXX）を生成する */
export function generateAutoNickname(rng: () => number = Math.random): string {
  const num = Math.floor(rng() * 1000)
    .toString()
    .padStart(3, "0");
  return `片付け人#${num}`;
}

/** プレイヤー名の入力バリデーション（DBのCHECK制約と同期） */
export function validatePlayerName(raw: string): {
  readonly valid: boolean;
  readonly trimmed: string;
  readonly error?: string;
} {
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return {
      valid: false,
      trimmed,
      error: "ニックネームを1文字以上入力してください。"
    };
  }
  if (trimmed.length > 20) {
    return {
      valid: false,
      trimmed,
      error: "ニックネームは20文字以内で入力してください。"
    };
  }
  return { valid: true, trimmed };
}

/**
 * ランキング登録用のプレイヤー名を解決する
 * 空欄の場合は「片付け人#XXX」を自動生成し、入力がある場合は20文字以内を検証する
 */
export function resolvePlayerName(
  raw: string,
  rng: () => number = Math.random
): {
  readonly valid: boolean;
  readonly name: string;
  readonly isAutoGenerated: boolean;
  readonly error?: string;
} {
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return {
      valid: true,
      name: generateAutoNickname(rng),
      isAutoGenerated: true
    };
  }
  const checked = validatePlayerName(trimmed);
  if (!checked.valid) {
    return {
      valid: false,
      name: checked.trimmed,
      isAutoGenerated: false,
      error: checked.error
    };
  }
  return {
    valid: true,
    name: checked.trimmed,
    isAutoGenerated: false
  };
}
