import { describe, expect, it } from "vitest";
import {
  aggregateBestScoresPerUser,
  calculateTopPercent,
  formatScoreDateLabel
} from "../src/services/scoreService";
import type { ScoreEntry } from "../src/types/game";

function makeEntry(overrides: Partial<ScoreEntry> & { id: number; userId: string; score: number }): ScoreEntry {
  return {
    playerName: `Player-${overrides.userId}`,
    totalSorted: 20,
    correctCount: 18,
    maxCombo: 10,
    endingId: "standard",
    createdAt: "2026-12-18T05:00:00.000Z",
    ...overrides
  };
}

describe("ランキング集計・表示ユーティリティ", () => {
  it("同一ユーザーの複数スコアから自己ベスト1件のみを採用してランキング化する", () => {
    const entries: ScoreEntry[] = [
      makeEntry({ id: 1, userId: "u1", score: 3000 }),
      makeEntry({ id: 2, userId: "u1", score: 4800, playerName: "最強u1" }),
      makeEntry({ id: 3, userId: "u1", score: 4200 }),
      makeEntry({ id: 4, userId: "u2", score: 4500 }),
      makeEntry({ id: 5, userId: "u3", score: 2000 })
    ];

    const summary = aggregateBestScoresPerUser(entries, 10, "u3");
    expect(summary.totalPlayers).toBe(3);
    expect(summary.scores.map((s) => s.userId)).toEqual(["u1", "u2", "u3"]);
    expect(summary.scores[0]?.score).toBe(4800);
    expect(summary.myRank?.rank).toBe(3);
    expect(summary.myRank?.pointsToTop10).toBeNull();
  });

  it("TOP 10 圏外のユーザーには全体順位・上位%・TOP 10 までのスコア差を算出する", () => {
    const entries: ScoreEntry[] = Array.from({ length: 12 }, (_, idx) =>
      makeEntry({
        id: idx + 1,
        userId: `u${idx + 1}`,
        score: 5000 - idx * 200
      })
    );

    // u12 は 12位（score: 2800）、10位の u10 は 3200 → 抜き返すには +401pt
    const summary = aggregateBestScoresPerUser(entries, 10, "u12");
    expect(summary.scores).toHaveLength(10);
    expect(summary.totalPlayers).toBe(12);
    expect(summary.myRank?.rank).toBe(12);
    expect(summary.myRank?.topPercent).toBe(100);
    expect(summary.myRank?.pointsToTop10).toBe(401);
  });

  it("上位%を1〜100の整数で正しく算出する", () => {
    expect(calculateTopPercent(1, 100)).toBe(1);
    expect(calculateTopPercent(10, 100)).toBe(10);
    expect(calculateTopPercent(24, 82)).toBe(30);
  });

  it("達成日を『今日』『昨日』『M/D』へ正しく整形する", () => {
    const now = new Date(2026, 11, 18, 15, 0, 0); // 2026-12-18
    expect(formatScoreDateLabel(new Date(2026, 11, 18, 9, 0, 0).toISOString(), now)).toBe("今日");
    expect(formatScoreDateLabel(new Date(2026, 11, 17, 22, 0, 0).toISOString(), now)).toBe("昨日");
    expect(formatScoreDateLabel(new Date(2026, 11, 10, 12, 0, 0).toISOString(), now)).toBe("12/10");
  });
});
