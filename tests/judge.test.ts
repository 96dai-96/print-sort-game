import { describe, expect, it } from "vitest";
import {
  calculateAccuracy,
  calculateRank,
  evaluateChoice,
  FEVER_COMBO_THRESHOLD,
  getComboMultiplier,
  MISS_PENALTY_SEC,
  validatePlayerName
} from "../src/domain/judge";
import {
  formatLastYearDate,
  formatOffsetDate,
  generateAllPrints,
  generateNextPrint
} from "../src/domain/printGenerator";
import type { PaperSize, PrintItem } from "../src/types/game";

const sampleKeepPrint: PrintItem = {
  id: "test-1",
  answer: "keep",
  tricky: false,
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
  ...sampleKeepPrint,
  id: "test-2",
  tricky: true,
  size: "flyer",
  title: "ラーメンチラシ（裏にパスワード）"
};

describe("judge ドメインロジック", () => {
  it("コンボ数に応じた倍率が正しく返る", () => {
    expect(getComboMultiplier(0)).toBe(1.0);
    expect(getComboMultiplier(4)).toBe(1.0);
    expect(getComboMultiplier(5)).toBe(1.2);
    expect(getComboMultiplier(10)).toBe(1.5);
    expect(getComboMultiplier(15)).toBe(2.0);
  });

  it("正解時にコンボとスコアが加算される", () => {
    const result = evaluateChoice("keep", sampleKeepPrint, 0);
    expect(result.isCorrect).toBe(true);
    expect(result.nextCombo).toBe(1);
    expect(result.gainedScore).toBe(100);
    expect(result.timePenaltySec).toBe(0);
    expect(result.isFever).toBe(false);
  });

  it("10コンボ到達時にフィーバー突入しスコアが2倍になる", () => {
    const result = evaluateChoice(
      "keep",
      sampleKeepPrint,
      FEVER_COMBO_THRESHOLD - 1
    );
    expect(result.isCorrect).toBe(true);
    expect(result.nextCombo).toBe(FEVER_COMBO_THRESHOLD);
    expect(result.isFever).toBe(true);
    expect(result.justEnteredFever).toBe(true);
    // 100 * 1.5(10コンボ倍率) * 2(フィーバー) = 300
    expect(result.gainedScore).toBe(300);
  });

  it("ひっかけプリント正解時に専用フィードバックが返る", () => {
    const result = evaluateChoice("keep", sampleTrickyPrint, 0);
    expect(result.feedbackMessage).toContain("ナイス見極め！");
  });

  it("不正解時にコンボがリセットされ時間ペナルティが発生する", () => {
    const result = evaluateChoice("trash", sampleKeepPrint, 12);
    expect(result.isCorrect).toBe(false);
    expect(result.nextCombo).toBe(0);
    expect(result.isFever).toBe(false);
    expect(result.gainedScore).toBe(0);
    expect(result.timePenaltySec).toBe(MISS_PENALTY_SEC);
    expect(result.feedbackMessage).toContain(sampleKeepPrint.missMsg);
  });

  it("スコアに応じたランク評価が正しい", () => {
    expect(calculateRank(5000).rank).toBe("S");
    expect(calculateRank(3000).rank).toBe("A");
    expect(calculateRank(1500).rank).toBe("B");
    expect(calculateRank(1499).rank).toBe("C");
  });

  it("正確率の計算で0除算が起きない", () => {
    expect(calculateAccuracy(0, 0)).toBe(0);
    expect(calculateAccuracy(8, 10)).toBe(80);
  });

  it("ニックネームのバリデーションがDB制約（1〜20文字）と一致する", () => {
    expect(validatePlayerName("   ").valid).toBe(false);
    expect(validatePlayerName("テスト太郎").valid).toBe(true);
    expect(validatePlayerName("あ".repeat(21)).valid).toBe(false);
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

  it("序盤（4枚未満）はひっかけプリントが出題されない", () => {
    for (let i = 0; i < 20; i += 1) {
      const item = generateNextPrint(fixedDate, 0, null);
      expect(item.tricky).toBe(false);
    }
  });

  it("全34バリアントのプリントが有効なサイズ・複数行本文・ビジュアルパーツを持ち必要と不要の両方が存在する", () => {
    const all = generateAllPrints(fixedDate);
    expect(all.length).toBeGreaterThanOrEqual(30);
    const keepCount = all.filter((item) => item.answer === "keep").length;
    const trashCount = all.filter((item) => item.answer === "trash").length;
    expect(keepCount).toBeGreaterThanOrEqual(12);
    expect(trashCount).toBeGreaterThanOrEqual(15);

    for (const item of all) {
      expect(validSizes).toContain(item.size);
      expect(item.bodyLines.length).toBeGreaterThanOrEqual(2);
      expect(item.visual).toBeDefined();
    }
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
