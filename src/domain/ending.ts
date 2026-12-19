import type { EndingId, EndingInfo, GameResult, MistakeRecord } from "../types/game";
import { calculateAccuracy, calculateRank } from "./judge";

/** 全9種のマルチエンディング定義（図鑑表示順） */
export const ENDING_CATALOG: readonly EndingInfo[] = [
  {
    id: "perfect",
    icon: "✨",
    name: "完璧な机エンド",
    subtitle: "見違えるほどスッキリ！",
    aftermath: "ピカピカに片付いた机で淹れたコーヒーは格別だ。",
    hint: "Sランク達成、または15枚以上ノーミスでクリアしよう",
    conditionLabel: "Sランク または 15枚以上ノーミス"
  },
  {
    id: "hawkeye",
    icon: "🔎",
    name: "鷹の目マスターエンド",
    subtitle: "すべてを見抜く鑑定眼",
    aftermath: "どんな小さな期限切れも見逃さない伝説の仕分け人が誕生した。",
    hint: "ひっかけ問題に3問以上遭遇して全問正解＆正確率90%以上",
    conditionLabel: "ひっかけ3問以上全問正解＆正確率90%↑"
  },
  {
    id: "standard",
    icon: "☕",
    name: "ひと休みエンド",
    subtitle: "まずまずの片付け具合",
    aftermath: "机の上がだいぶ見えてきた。残りはまた明日やろう。",
    hint: "AランクまたはBランクで通常クリアしよう",
    conditionLabel: "通常クリア（A / Bランク）"
  },
  {
    id: "avalanche",
    icon: "📄",
    name: "プリントの雪崩エンド",
    subtitle: "紙の山に埋もれた…",
    aftermath: "タイムアップと同時に机のプリントがドサッと雪崩を起こした！",
    hint: "片付けが間に合わずCランクで終了すると…？",
    conditionLabel: "Cランク終了"
  },
  {
    id: "blackout",
    icon: "⚡",
    name: "突然の停電エンド",
    subtitle: "3日後の悲劇",
    aftermath: "公共料金の請求書を細断した3日後、部屋が真っ暗になった…",
    hint: "公共料金・督促系の請求書をうっかり捨ててしまうと…？",
    conditionLabel: "公共料金・督促系を誤破棄"
  },
  {
    id: "shredder",
    icon: "🌀",
    name: "シュレッダー惨事エンド",
    subtitle: "大切な書類が木っ端微塵",
    aftermath: "提出物や重要書類が細断くずに…明日どうやって説明しよう。",
    hint: "「必要」な重要書類を3枚以上うっかり捨ててしまうと…？",
    conditionLabel: "必要書類を3枚以上誤破棄"
  },
  {
    id: "explosion",
    icon: "💥",
    name: "ファイル大爆発エンド",
    subtitle: "チラシでパンパン！",
    aftermath: "大切なクリアファイルがピザや広告チラシでパンパンに破裂した！",
    hint: "「不要」なチラシやゴミを3枚以上大事に保管すると…？",
    conditionLabel: "不要プリントを3枚以上誤保管"
  },
  {
    id: "hoarder",
    icon: "📦",
    name: "捨てられない人エンド",
    subtitle: "いつか使うかもしれないし…",
    aftermath: "机の右側に紙の塔が天井近くまでそびえ立ち、今にも崩れそうだ。",
    hint: "10枚以上仕分けて、すべて『必要』にしてみると…？",
    conditionLabel: "10枚以上＆全て「必要」を選択"
  },
  {
    id: "minimalist",
    icon: "🌪️",
    name: "断捨離しすぎエンド",
    subtitle: "机の上は完全なる虚無",
    aftermath: "爽快に全部シュレッダーへ！…必要な書類まで風に消えた。",
    hint: "10枚以上仕分けて、すべて『不要』にしてみると…？",
    conditionLabel: "10枚以上＆全て「不要」を選択"
  }
];

const ENDING_MAP: Readonly<Record<EndingId, EndingInfo>> = Object.fromEntries(
  ENDING_CATALOG.map((item) => [item.id, item])
) as Record<EndingId, EndingInfo>;

/** IDからエンディング定義を取得する */
export function getEndingById(id: EndingId): EndingInfo {
  return ENDING_MAP[id];
}

/** 公共料金・督促系の重要請求書を誤破棄したかを判定する */
function isUtilityBlackoutMistake(m: MistakeRecord): boolean {
  if (m.answer !== "keep" || m.chosen !== "trash") return false;
  return /電気|ガス|水道|公共料金|払込|督促|請求/.test(m.title);
}

/** 1プレイの戦績から到達したマルチエンディングを優先度順に判定する */
export function evaluateEnding(result: GameResult): EndingInfo {
  const keepChosen = result.keepChosenCount ?? 0;
  const trashChosen = result.trashChosenCount ?? 0;
  const { rank } = calculateRank(result.score);

  // 1. 極端プレイ系（最優先）
  if (result.totalSorted >= 10 && keepChosen === result.totalSorted && trashChosen === 0) {
    return getEndingById("hoarder");
  }
  if (result.totalSorted >= 10 && trashChosen === result.totalSorted && keepChosen === 0) {
    return getEndingById("minimalist");
  }

  // 2. 完璧な机（Sランク または 15枚以上ノーミス：達成感を優先し hawkeye より上位）
  if (rank === "S" || (result.mistakeCount === 0 && result.totalSorted >= 15)) {
    return getEndingById("perfect");
  }

  // 3. 公共料金の誤破棄（突然の停電）
  if (result.mistakes.some(isUtilityBlackoutMistake)) {
    return getEndingById("blackout");
  }

  // 4. 鷹の目マスター（ひっかけ3問以上遭遇＆全問正解＆正確率90%以上）
  const accuracy = calculateAccuracy(result.correctCount, result.totalSorted);
  const trickyMistakes = result.mistakes.filter((m) => m.tricky).length;
  const encountered = result.trickyEncountered ?? result.trickyCorrectCount + trickyMistakes;
  if (
    encountered >= 3 &&
    trickyMistakes === 0 &&
    result.trickyCorrectCount >= 3 &&
    accuracy >= 90
  ) {
    return getEndingById("hawkeye");
  }

  // 5. 重要書類の連続誤破棄（シュレッダー惨事）
  const shreddedImportantCount = result.mistakes.filter(
    (m) => m.answer === "keep" && m.chosen === "trash"
  ).length;
  if (shreddedImportantCount >= 3) {
    return getEndingById("shredder");
  }

  // 6. 不要チラシの連続誤保管（ファイル大爆発）
  const keptJunkCount = result.mistakes.filter(
    (m) => m.answer === "trash" && m.chosen === "keep"
  ).length;
  if (keptJunkCount >= 3) {
    return getEndingById("explosion");
  }

  // 7. 通常クリア（A / Bランク） vs 低スコア（雪崩）
  if (rank === "A" || rank === "B") {
    return getEndingById("standard");
  }
  return getEndingById("avalanche");
}
