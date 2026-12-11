import { calculateAccuracy } from "../domain/judge";
import type { ScoreEntry } from "../types/game";

interface LeaderboardProps {
  readonly scores: readonly ScoreEntry[];
  readonly loading: boolean;
  readonly error: string | null;
  readonly currentUserId: string | null;
  readonly highlightScoreId?: number | null;
}

/** オンラインランキング一覧コンポーネント */
export function Leaderboard({
  scores,
  loading,
  error,
  currentUserId,
  highlightScoreId = null
}: LeaderboardProps) {
  return (
    <div className="rounded-2xl border border-[#e3d8c6] bg-[#faf6ef] p-3.5 text-left">
      <div className="mb-2 flex items-center justify-between">
        <h3 className="text-sm font-black tracking-wide text-[#2b241d]">
          🏆 オンラインランキング TOP 10
        </h3>
        <span className="text-[11px] font-bold text-[#7c746a]">
          Supabase 連携
        </span>
      </div>

      {loading ? (
        <p className="py-4 text-center text-xs font-bold text-[#7c746a]">
          ランキングを読み込み中...
        </p>
      ) : error ? (
        <p className="rounded-lg bg-[#fdecea] px-3 py-2 text-xs font-bold text-[#b83227]">
          {error}
        </p>
      ) : scores.length === 0 ? (
        <p className="py-4 text-center text-xs font-bold text-[#7c746a]">
          まだ記録がありません。最初の1位を目指そう！
        </p>
      ) : (
        <ol className="flex max-h-48 flex-col gap-1.5 overflow-y-auto pr-1">
          {scores.map((entry, idx) => {
            const rank = idx + 1;
            const isMine = currentUserId !== null && entry.userId === currentUserId;
            const isJustRegistered =
              highlightScoreId !== null && entry.id === highlightScoreId;
            const accuracy = calculateAccuracy(
              entry.correctCount,
              entry.totalSorted
            );

            return (
              <li
                key={entry.id}
                className={`flex items-center justify-between rounded-xl border px-3 py-1.5 text-xs ${
                  isJustRegistered
                    ? "border-[#e69d24] bg-[#fff4d4]"
                    : isMine
                      ? "border-[#9fd8c3] bg-[#eaf7f2]"
                      : "border-[#e7dfd2] bg-white"
                }`}
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-black ${
                      rank === 1
                        ? "bg-[#f5c542] text-[#3a2300]"
                        : rank === 2
                          ? "bg-[#cfd8dc] text-[#263238]"
                          : rank === 3
                            ? "bg-[#d7a078] text-[#3e2723]"
                            : "bg-[#ece6dc] text-[#5c554d]"
                    }`}
                  >
                    {rank}
                  </span>
                  <span className="truncate font-extrabold text-[#2b241d]">
                    {entry.playerName}
                  </span>
                  {isMine && (
                    <span className="shrink-0 rounded bg-[#1f7a5c] px-1.5 py-0.5 text-[10px] font-bold text-white">
                      あなた
                    </span>
                  )}
                </div>

                <div className="ml-2 flex shrink-0 items-baseline gap-2">
                  <span className="hidden text-[10px] font-bold text-[#7c746a] sm:inline">
                    {accuracy}% / {entry.maxCombo}C
                  </span>
                  <span className="font-black tabular-nums text-[#2b241d]">
                    {entry.score.toLocaleString()}
                    <span className="ml-0.5 text-[10px] font-bold text-[#7c746a]">
                      pt
                    </span>
                  </span>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
