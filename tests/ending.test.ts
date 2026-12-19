import { describe, expect, it } from "vitest";
import { ENDING_CATALOG, evaluateEnding } from "../src/domain/ending";
import type { GameResult, MistakeRecord } from "../src/types/game";

function createBaseResult(overrides: Partial<GameResult> = {}): GameResult {
  return {
    score: 2200,
    totalSorted: 18,
    correctCount: 16,
    mistakeCount: 2,
    maxCombo: 8,
    trickyCorrectCount: 2,
    trickyEncountered: 3,
    trashChosenCount: 9,
    keepChosenCount: 9,
    mistakes: [],
    mistakesLog: [],
    ...overrides
  };
}

function makeMistake(overrides: Partial<MistakeRecord> = {}): MistakeRecord {
  return {
    printId: "p-1",
    title: "進路希望調査票",
    answer: "keep",
    chosen: "trash",
    tricky: false,
    missMsg: "大事な書類を捨ててしまった！",
    ...overrides
  };
}

describe("evaluateEnding（マルチエンディング判定）", () => {
  it("全9種のエンディングがカタログに登録されている", () => {
    expect(ENDING_CATALOG).toHaveLength(9);
  });

  it("10枚以上かつ全て『必要』を選ぶと『捨てられない人エンド』になる", () => {
    const res = evaluateEnding(
      createBaseResult({
        totalSorted: 12,
        keepChosenCount: 12,
        trashChosenCount: 0,
        score: 600
      })
    );
    expect(res.id).toBe("hoarder");
  });

  it("10枚以上かつ全て『不要』を選ぶと『断捨離しすぎエンド』になる", () => {
    const res = evaluateEnding(
      createBaseResult({
        totalSorted: 10,
        keepChosenCount: 0,
        trashChosenCount: 10,
        score: 500
      })
    );
    expect(res.id).toBe("minimalist");
  });

  it("Aランク以下で公共料金の請求書を誤破棄すると『突然の停電エンド』になる", () => {
    const res = evaluateEnding(
      createBaseResult({
        score: 3200,
        mistakes: [
          makeMistake({
            title: "電気料金 払込取扱票",
            answer: "keep",
            chosen: "trash"
          })
        ]
      })
    );
    expect(res.id).toBe("blackout");
  });

  it("Sランクまたは15枚以上ノーミスなら『完璧な机エンド』が hawkeye より優先される", () => {
    const byRank = evaluateEnding(
      createBaseResult({
        score: 4600,
        totalSorted: 20,
        correctCount: 19,
        mistakeCount: 1,
        trickyCorrectCount: 4,
        trickyEncountered: 4
      })
    );
    expect(byRank.id).toBe("perfect");

    const byNoMiss = evaluateEnding(
      createBaseResult({
        score: 2600,
        totalSorted: 15,
        correctCount: 15,
        mistakeCount: 0,
        trickyCorrectCount: 4,
        trickyEncountered: 4
      })
    );
    expect(byNoMiss.id).toBe("perfect");
  });

  it("ひっかけ3問以上遭遇・全問正解・正確率90%以上で『鷹の目マスターエンド』になる", () => {
    const res = evaluateEnding(
      createBaseResult({
        totalSorted: 20,
        correctCount: 19,
        mistakeCount: 1,
        trickyCorrectCount: 4,
        trickyEncountered: 4,
        mistakes: [makeMistake({ tricky: false })]
      })
    );
    expect(res.id).toBe("hawkeye");
  });

  it("必要書類を3枚以上誤破棄すると『シュレッダー惨事エンド』になる", () => {
    const res = evaluateEnding(
      createBaseResult({
        mistakes: [
          makeMistake({ title: "進路希望調査票" }),
          makeMistake({ title: "定期健康診断のご案内" }),
          makeMistake({ title: "賃貸借契約書" })
        ]
      })
    );
    expect(res.id).toBe("shredder");
  });

  it("不要プリントを3枚以上誤保管すると『ファイル大爆発エンド』になる", () => {
    const res = evaluateEnding(
      createBaseResult({
        mistakes: [
          makeMistake({ title: "宅配ピザ半額チラシ", answer: "trash", chosen: "keep" }),
          makeMistake({ title: "ラーメン屋クーポン", answer: "trash", chosen: "keep" }),
          makeMistake({ title: "水道修理マグネット広告", answer: "trash", chosen: "keep" })
        ]
      })
    );
    expect(res.id).toBe("explosion");
  });

  it("通常A/Bランクは『ひと休みエンド』、Cランクは『プリントの雪崩エンド』になる", () => {
    const standard = evaluateEnding(createBaseResult({ score: 2500, trickyCorrectCount: 1 }));
    expect(standard.id).toBe("standard");

    const avalanche = evaluateEnding(createBaseResult({ score: 900, trickyCorrectCount: 0 }));
    expect(avalanche.id).toBe("avalanche");
  });
});
