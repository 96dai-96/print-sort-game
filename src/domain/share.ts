import type { EndingInfo, GameResult } from "../types/game";
import { ENDING_CATALOG } from "./ending";
import { calculateAccuracy, calculateRank } from "./judge";

/** 共有用の公開URL */
export const SHARE_APP_URL = "https://print-sort-game.vercel.app";

/** 共有用の公式ハッシュタグ */
export const SHARE_HASHTAG = "#プリント仕分け大作戦";

/** プレイヤーの称号情報 */
export interface PlayerTitleInfo {
  readonly title: string;
  readonly badge: string;
}

/** 戦績（ランク・ノーミス・見破り数・ミス数）から称号を決定する */
export function determinePlayerTitle(result: GameResult): PlayerTitleInfo {
  const { rank } = calculateRank(result.score);

  if (result.mistakeCount === 0 && result.totalSorted >= 20 && rank === "S") {
    return { title: "神速のパーフェクト整理士", badge: "👑 PERFECT" };
  }
  if (result.mistakeCount === 0 && result.totalSorted >= 10) {
    return { title: "ノーミス書類鑑定士", badge: "✨ NO MISS" };
  }
  if (result.trickyCorrectCount >= 8) {
    return { title: "ひっかけ見破りの達人", badge: "🔍 EAGLE EYE" };
  }
  if (rank === "S") {
    return { title: "伝説の整理整頓マスター", badge: "🏆 RANK S" };
  }
  if (rank === "A") {
    return { title: "敏腕デスク整理エリート", badge: "⭐ RANK A" };
  }
  if (rank === "B") {
    return { title: "堅実な片付けワーカー", badge: "📁 RANK B" };
  }
  if (result.mistakeCount >= 5) {
    return { title: "シュレッダー暴走注意報", badge: "⚠️ CHAOS" };
  }
  return { title: "机の上がカオスな見習い", badge: "📄 RANK C" };
}

/** X（旧Twitter）投稿用のシェアテキストを生成する */
export function buildShareText(
  result: GameResult,
  pickedMistake: string | null,
  ending?: EndingInfo,
  discoveredCount?: number
): string {
  const { rank } = calculateRank(result.score);
  const { title } = determinePlayerTitle(result);
  const accuracy = calculateAccuracy(result.correctCount, result.totalSorted);

  const endingLine = ending
    ? `結末：${ending.icon}${ending.name}${
        typeof discoveredCount === "number"
          ? `（発見 ${discoveredCount}/${ENDING_CATALOG.length}）`
          : ""
      }`
    : null;

  const hookLine = pickedMistake
    ? `😱 今日のやらかし：${pickedMistake}`
    : ending
      ? `📖 ${ending.aftermath}`
      : result.totalSorted > 0
        ? `✨ ノーミス達成！（正確率${accuracy}%・見破り${result.trickyCorrectCount}回）`
        : "📄 60秒で机のプリント仕分けに挑戦！";

  return [
    `【片付け報告書】ランク${rank}「${title}」`,
    ...(endingLine ? [endingLine] : []),
    `スコア：${result.score.toLocaleString()}pt / 最大${result.maxCombo}コンボ（${result.totalSorted}枚仕分け）`,
    hookLine,
    `${SHARE_HASHTAG} ${SHARE_APP_URL}`
  ].join("\n");
}

/** X（旧Twitter）の1タップ共有用インテントURLを生成する */
export function buildTwitterIntentUrl(
  result: GameResult,
  pickedMistake: string | null,
  ending?: EndingInfo,
  discoveredCount?: number
): string {
  const text = buildShareText(result, pickedMistake, ending, discoveredCount);
  return `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
}
