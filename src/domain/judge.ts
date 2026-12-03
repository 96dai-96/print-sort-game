import type { GameRank, PrintItem, SortChoice } from "../types/game";

/** ゲームの制限時間（秒） */
export const GAME_DURATION_SEC = 60.0;

/** ミス時の時間ペナルティ（秒） */
export const MISS_PENALTY_SEC = 3.0;

/** フィーバー（片付けゾーン）突入に必要な連続正解数 */
export const FEVER_COMBO_THRESHOLD = 10;

/** 1枚正解あたりの基本スコア */
export const BASE_POINTS = 100;

/** スコア登録時の許容最大値（DB制約と一致） */
export const MAX_SCORE_VALUE = 100000;

/** 1回の仕分け判定結果 */
export interface ChoiceEvaluation {
  readonly isCorrect: boolean;
  readonly nextCombo: number;
  readonly isFever: boolean;
  readonly justEnteredFever: boolean;
  readonly multiplier: number;
  readonly gainedScore: number;
  readonly timePenaltySec: number;
  readonly feedbackMessage: string | null;
}

/** コンボ数に応じたスコア倍率を返す */
export function getComboMultiplier(combo: number): number {
  if (combo >= 15) return 2.0;
  if (combo >= 10) return 1.5;
  if (combo >= 5) return 1.2;
  return 1.0;
}

/** フィーバー（片付けゾーン）状態かを判定する */
export function isFeverCombo(combo: number): boolean {
  return combo >= FEVER_COMBO_THRESHOLD;
}

/** ユーザーの仕分け選択を評価し、次状態・獲得点・ペナルティを計算する */
export function evaluateChoice(
  choice: SortChoice,
  item: PrintItem,
  currentCombo: number
): ChoiceEvaluation {
  const isCorrect = choice === item.answer;

  if (isCorrect) {
    const nextCombo = currentCombo + 1;
    const wasFever = isFeverCombo(currentCombo);
    const isFever = isFeverCombo(nextCombo);
    const multiplier = getComboMultiplier(nextCombo);
    const feverBonus = isFever ? 2 : 1;
    const gainedScore = Math.round(BASE_POINTS * multiplier * feverBonus);

    return {
      isCorrect: true,
      nextCombo,
      isFever,
      justEnteredFever: !wasFever && isFever,
      multiplier,
      gainedScore,
      timePenaltySec: 0,
      feedbackMessage: item.tricky ? `ナイス見極め！ +${gainedScore}pt` : null
    };
  }

  return {
    isCorrect: false,
    nextCombo: 0,
    isFever: false,
    justEnteredFever: false,
    multiplier: 1.0,
    gainedScore: 0,
    timePenaltySec: MISS_PENALTY_SEC,
    feedbackMessage: `ミス -${MISS_PENALTY_SEC}秒！ ${item.missMsg}`
  };
}

/** 最終スコアに応じたランクと講評を返す */
export function calculateRank(score: number): {
  readonly rank: GameRank;
  readonly comment: string;
} {
  if (score >= 5000) {
    return {
      rank: "S",
      comment: "伝説の整理整頓マスター！机がピッカピカ！"
    };
  }
  if (score >= 3000) {
    return {
      rank: "A",
      comment: "かなりの片付け上手！判断スピード抜群！"
    };
  }
  if (score >= 1500) {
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
