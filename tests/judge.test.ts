import { describe, expect, it } from "vitest";
import {
  calculateAccuracy,
  calculateRank,
  evaluateChoice,
  FEVER_COMBO_THRESHOLD,
  FEVER_TIME_BONUS_SEC,
  generateAutoNickname,
  getComboMultiplier,
  getTierBonusPoints,
  MISS_PENALTY_SEC,
  resolvePlayerName,
  SUBTLE_BONUS_POINTS,
  TRICKY_BONUS_POINTS,
  validatePlayerName
} from "../src/domain/judge";
import {
  formatLastYearDate,
  formatOffsetDate,
  generateAllPrints,
  generateNextPrint,
  getDifficultyPhase,
  getTierWeights
} from "../src/domain/printGenerator";
import {
  buildShareText,
  buildTwitterIntentUrl,
  determinePlayerTitle,
  SHARE_APP_URL,
  SHARE_HASHTAG
} from "../src/domain/share";
import type { GameResult, PaperSize, PrintItem } from "../src/types/game";

const sampleBasicPrint: PrintItem = {
  id: "test-basic",
  answer: "keep",
  tricky: false,
  tier: "basic",
  theme: "theme-official",
  size: "a4",
  headerMeta: "保護者各位",
  title: "進路希望調査票のご提出について",
  metaLines: ["提出締切：12月10日"],
  bodyLines: ["テスト本文1行目", "テスト本文2行目"],
  footer: "担任",
  missMsg: "大事な書類を捨てた！"
};

const sampleTrickyPrint: PrintItem = {
  ...sampleBasicPrint,
  id: "test-tricky",
  tricky: true,
  tier: "tricky",
  size: "flyer",
  title: "ラーメンチラシ（裏にパスワード）"
};

const sampleSubtlePrint: PrintItem = {
  ...sampleBasicPrint,
  id: "test-subtle",
  tricky: true,
  tier: "subtle",
  title: "確定申告 医療費控除のお知らせ（原本保管必須）"
};

describe("judge ドメインロジック", () => {
  it("コンボ数に応じた緩やかな倍率が正しく返る", () => {
    expect(getComboMultiplier(0)).toBe(1.0);
    expect(getComboMultiplier(2)).toBe(1.0);
    expect(getComboMultiplier(3)).toBe(1.2);
    expect(getComboMultiplier(5)).toBe(1.2);
    expect(getComboMultiplier(6)).toBe(1.4);
    expect(getComboMultiplier(9)).toBe(1.4);
    expect(getComboMultiplier(10)).toBe(1.6);
    expect(getComboMultiplier(14)).toBe(1.6);
    expect(getComboMultiplier(15)).toBe(2.0);
  });

  it("正解時にコンボと基本スコアが加算される", () => {
    const result = evaluateChoice("keep", sampleBasicPrint, 0, false);
    expect(result.isCorrect).toBe(true);
    expect(result.nextCombo).toBe(1);
    expect(result.tierBonus).toBe(0);
    expect(result.gainedScore).toBe(100);
    expect(result.timePenaltySec).toBe(0);
    expect(result.timeBonusSec).toBe(0);
    expect(result.isFever).toBe(false);
    expect(result.justEnteredFever).toBe(false);
  });

  it("10コンボ・20コンボ到達時に時間制FEVER突入（×1.5倍＋残り時間+3.0秒）が発生する", () => {
    const at10 = evaluateChoice(
      "keep",
      sampleBasicPrint,
      FEVER_COMBO_THRESHOLD - 1,
      false
    );
    expect(at10.isCorrect).toBe(true);
    expect(at10.nextCombo).toBe(10);
    expect(at10.isFever).toBe(true);
    expect(at10.justEnteredFever).toBe(true);
    expect(at10.timeBonusSec).toBe(FEVER_TIME_BONUS_SEC);
    // 100 * 1.6(10コンボ倍率) * 1.5(FEVER) = 240
    expect(at10.gainedScore).toBe(240);

    // 20コンボ到達時も再突入＆時間回復
    const at20 = evaluateChoice("keep", sampleBasicPrint, 19, false);
    expect(at20.nextCombo).toBe(20);
    expect(at20.justEnteredFever).toBe(true);
    expect(at20.timeBonusSec).toBe(FEVER_TIME_BONUS_SEC);
    // 100 * 2.0(15+コンボ倍率) * 1.5(FEVER) = 300
    expect(at20.gainedScore).toBe(300);
  });

  it("FEVER継続中は×1.5倍が適用され、追加の時間回復は発生しない", () => {
    const duringFever = evaluateChoice("keep", sampleBasicPrint, 10, true);
    expect(duringFever.nextCombo).toBe(11);
    expect(duringFever.isFever).toBe(true);
    expect(duringFever.justEnteredFever).toBe(false);
    expect(duringFever.timeBonusSec).toBe(0);
    // 100 * 1.6 * 1.5 = 240
    expect(duringFever.gainedScore).toBe(240);
  });

  it("tricky・subtle の見破りボーナス（+50pt / +100pt）に倍率が掛かる", () => {
    expect(getTierBonusPoints(sampleBasicPrint)).toBe(0);
    expect(getTierBonusPoints(sampleTrickyPrint)).toBe(TRICKY_BONUS_POINTS);
    expect(getTierBonusPoints(sampleSubtlePrint)).toBe(SUBTLE_BONUS_POINTS);

    // tricky（150pt）× 1.2（3コンボ）= 180pt
    const trickyRes = evaluateChoice("keep", sampleTrickyPrint, 2, false);
    expect(trickyRes.tierBonus).toBe(50);
    expect(trickyRes.gainedScore).toBe(180);
    expect(trickyRes.feedbackMessage).toContain("ナイス見極め！");

    // subtle（200pt）× 1.6（10コンボ）× 1.5（FEVER）= 480pt
    const subtleRes = evaluateChoice("keep", sampleSubtlePrint, 9, false);
    expect(subtleRes.tierBonus).toBe(100);
    expect(subtleRes.gainedScore).toBe(480);
    expect(subtleRes.feedbackMessage).toContain("鋭い見破り！");
  });

  it("不正解時にコンボ半減・FEVER解除・時間-2.5秒ペナルティが発生する", () => {
    const result = evaluateChoice("trash", sampleBasicPrint, 11, true);
    expect(result.isCorrect).toBe(false);
    expect(result.nextCombo).toBe(5);
    expect(result.isFever).toBe(false);
    expect(result.justEnteredFever).toBe(false);
    expect(result.gainedScore).toBe(0);
    expect(result.timePenaltySec).toBe(MISS_PENALTY_SEC);
    expect(MISS_PENALTY_SEC).toBe(2.5);
    expect(result.feedbackMessage).toContain(sampleBasicPrint.missMsg);
  });

  it("新スコア基準のランク評価が正しい（S:4500 / A:2800 / B:1400 / C:〜1399）", () => {
    expect(calculateRank(4500).rank).toBe("S");
    expect(calculateRank(4499).rank).toBe("A");
    expect(calculateRank(2800).rank).toBe("A");
    expect(calculateRank(2799).rank).toBe("B");
    expect(calculateRank(1400).rank).toBe("B");
    expect(calculateRank(1399).rank).toBe("C");
  });

  it("正確率の計算で0除算が起きない", () => {
    expect(calculateAccuracy(0, 0)).toBe(0);
    expect(calculateAccuracy(8, 10)).toBe(80);
  });

  it("ニックネーム検証と空欄自動命名（片付け人#XXX）が正しく動作する", () => {
    expect(validatePlayerName("   ").valid).toBe(false);
    expect(validatePlayerName("テスト太郎").valid).toBe(true);
    expect(validatePlayerName("あ".repeat(21)).valid).toBe(false);

    expect(generateAutoNickname(() => 0.042)).toBe("片付け人#042");

    const autoResolved = resolvePlayerName("   ", () => 0.777);
    expect(autoResolved.valid).toBe(true);
    expect(autoResolved.isAutoGenerated).toBe(true);
    expect(autoResolved.name).toBe("片付け人#777");

    const manualResolved = resolvePlayerName("  片付け王  ");
    expect(manualResolved.valid).toBe(true);
    expect(manualResolved.isAutoGenerated).toBe(false);
    expect(manualResolved.name).toBe("片付け王");

    const tooLong = resolvePlayerName("あ".repeat(21));
    expect(tooLong.valid).toBe(false);
  });
});

describe("printGenerator ドメインロジック", () => {
  const fixedDate = new Date(2026, 11, 3); // 2026年12月3日
  const validSizes: readonly PaperSize[] = [
    "a4",
    "flyer",
    "slip",
    "receipt",
    "memo"
  ];

  it("基準日からのオフセット日付が正しく整形される", () => {
    expect(formatOffsetDate(fixedDate, 0)).toBe("12月3日");
    expect(formatOffsetDate(fixedDate, 7)).toBe("12月10日");
    expect(formatLastYearDate(fixedDate, 0)).toBe("2025年12月3日");
  });

  it("60秒3フェーズの難易度フェーズとティア出現確率が仕様通りである", () => {
    expect(getDifficultyPhase(0)).toBe(1);
    expect(getDifficultyPhase(19.9)).toBe(1);
    expect(getDifficultyPhase(20)).toBe(2);
    expect(getDifficultyPhase(44.9)).toBe(2);
    expect(getDifficultyPhase(45)).toBe(3);
    expect(getDifficultyPhase(60)).toBe(3);

    expect(getTierWeights(5)).toEqual({ basic: 0.8, tricky: 0.2, subtle: 0 });
    expect(getTierWeights(30)).toEqual({
      basic: 0.4,
      tricky: 0.45,
      subtle: 0.15
    });
    expect(getTierWeights(50)).toEqual({
      basic: 0.15,
      tricky: 0.5,
      subtle: 0.35
    });
  });

  it("序盤（0〜20秒）では subtle が出題されず、終盤（45〜60秒）では subtle が出題される", () => {
    for (let i = 0; i < 40; i += 1) {
      const early = generateNextPrint(fixedDate, i, null, Math.random, 10);
      expect(early.tier).not.toBe("subtle");
    }

    // rng が 0.9 を返すとき終盤(45秒以降)は必ず subtle が選ばれる
    const late = generateNextPrint(fixedDate, 20, null, () => 0.9, 50);
    expect(late.tier).toBe("subtle");
  });

  it("読み飛ばしメタ対策プリントを含め、全プリントが有効な構造と tier を持つ", () => {
    const all = generateAllPrints(fixedDate);
    expect(all.length).toBeGreaterThanOrEqual(38);

    const flyerKeepCount = all.filter(
      (item) => item.theme === "theme-flyer" && item.answer === "keep"
    ).length;
    expect(flyerKeepCount).toBeGreaterThanOrEqual(6);

    const subtleKeepCount = all.filter(
      (item) => item.tier === "subtle" && item.answer === "keep"
    ).length;
    expect(subtleKeepCount).toBeGreaterThanOrEqual(5);

    for (const item of all) {
      expect(validSizes).toContain(item.size);
      expect(item.bodyLines.length).toBeGreaterThanOrEqual(1);
      expect(item.visual).toBeDefined();
      expect(item.tier).toBeDefined();
    }
  });

  it("19コンボ目でミスしてもFEVERゲージは0にリセットされ、次の1正解で即FEVER回復しない", () => {
    const sampleKeep: PrintItem = {
      id: "exploit-check",
      answer: "keep",
      tricky: false,
      tier: "basic",
      theme: "theme-official",
      size: "a4",
      headerMeta: null,
      title: "テスト書類",
      metaLines: [],
      bodyLines: ["本文"],
      footer: "発行元",
      missMsg: "ミス"
    };

    // 19コンボ・FEVERゲージ9の状態でわざとミス
    const missEval = evaluateChoice("trash", sampleKeep, 19, false, 9);
    expect(missEval.nextCombo).toBe(9);
    expect(missEval.nextFeverGauge).toBe(0);

    // 次の1枚を正解してコンボ10になっても、FEVERゲージは1のため即FEVER発動しない
    const nextEval = evaluateChoice(
      "keep",
      sampleKeep,
      missEval.nextCombo,
      false,
      missEval.nextFeverGauge
    );
    expect(nextEval.nextCombo).toBe(10);
    expect(nextEval.nextFeverGauge).toBe(1);
    expect(nextEval.justEnteredFever).toBe(false);
    expect(nextEval.timeBonusSec).toBe(0);
  });

  it("履歴配列を渡すと直近の複数タイトルを回避して出題する", () => {
    const first = generateNextPrint(fixedDate, 0, null, () => 0.1, 0);
    const second = generateNextPrint(fixedDate, 1, [first.title], () => 0.1, 0);
    expect(second.title).not.toBe(first.title);
  });

  it("同じタイトルでも必要と不要が切り替わる対比パターンが存在する", () => {
    const all = generateAllPrints(fixedDate);
    const byTitle = new Map<string, Set<string>>();
    for (const item of all) {
      const set = byTitle.get(item.title) ?? new Set<string>();
      set.add(item.answer);
      byTitle.set(item.title, set);
    }
    const flippableTitles = Array.from(byTitle.values()).filter(
      (answers) => answers.has("keep") && answers.has("trash")
    );
    expect(flippableTitles.length).toBeGreaterThanOrEqual(8);
  });
});

describe("share ドメインロジック", () => {
  const sampleResult: GameResult = {
    score: 4820,
    totalSorted: 24,
    correctCount: 23,
    mistakeCount: 1,
    maxCombo: 14,
    trickyCorrectCount: 6,
    mistakes: [
      {
        printId: "p-1",
        title: "診療明細書（控）",
        answer: "trash",
        chosen: "keep",
        tricky: true,
        missMsg: "領収証と間違えて『診療明細書』を保管してしまった…"
      }
    ],
    mistakesLog: ["領収証と間違えて『診療明細書』を保管してしまった…"]
  };

  it("戦績に応じた称号が正しく決定される", () => {
    expect(
      determinePlayerTitle({
        ...sampleResult,
        mistakeCount: 0,
        correctCount: 24
      }).title
    ).toBe("神速のパーフェクト整理士");

    expect(
      determinePlayerTitle({
        ...sampleResult,
        trickyCorrectCount: 9
      }).title
    ).toBe("ひっかけ見破りの達人");

    expect(determinePlayerTitle(sampleResult).title).toBe(
      "伝説の整理整頓マスター"
    );
  });

  it("X共有テキストとインテントURLに必要情報が含まれる", () => {
    const picked = sampleResult.mistakes[0]?.missMsg ?? null;
    const text = buildShareText(sampleResult, picked);
    expect(text).toContain("ランクS");
    expect(text).toContain("4,820pt");
    expect(text).toContain("最大14コンボ");
    expect(text).toContain(picked ?? "");
    expect(text).toContain(SHARE_HASHTAG);
    expect(text).toContain(SHARE_APP_URL);

    const url = buildTwitterIntentUrl(sampleResult, picked);
    expect(url.startsWith("https://twitter.com/intent/tweet?text=")).toBe(true);
    expect(decodeURIComponent(url)).toContain(SHARE_HASHTAG);
  });
});
