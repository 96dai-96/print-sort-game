import { getEndingById } from "../domain/ending";
import { calculateAccuracy } from "../domain/judge";
import { formatScoreDateLabel } from "../services/scoreService";
import type { ScoreEntry, UserRankSummary } from "../types/game";

interface LeaderboardProps {
  readonly scores: readonly ScoreEntry[];
  readonly totalPlayers?: number;
  readonly myRank?: UserRankSummary | null;
  readonly loading: boolean;
  readonly error: string | null;
  readonly currentUserId: string | null;
  readonly highlightScoreId?: number | null;
}

/** 1人1自己ベスト集計・達成日＆エンディングアイコン付きオンラインランキング一覧 */
export function Leaderboard({
  scores,
  totalPlayers = 0,
  myRank = null,
  loading,
  error,
  currentUserId,
  highlightScoreId = null
}: LeaderboardProps) {
  const isOutOfTop = myRank !== null && myRank.rank > scores.length;

  return (
    <div className="rounded-2xl border border-[#e3d8c6] bg-[#faf6ef] p-3.5 text-left">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h3 className="text-sm font-black tracking-wide text-[#2b241d]">
          🏆 ランキング TOP 10
        </h3>
        <span className="text-[10.5px] font-bold text-[#7c746a]">
          {totalPlayers > 0
            ? `全${totalPlayers.toLocaleString()}人（自己ベスト）`
            : "1人1記録・自己ベスト"}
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
        <>
          <ol className="flex max-h-52 flex-col gap-1.5 overflow-y-auto pr-1">
            {scores.map((entry, idx) => {
              const rank = idx + 1;
              const isMine =
                currentUserId !== null && entry.userId === currentUserId;
              const isJustRegistered =
                highlightScoreId !== null && entry.id === highlightScoreId;
              const accuracy = calculateAccuracy(
                entry.correctCount,
                entry.totalSorted
              );
              const dateLabel = formatScoreDateLabel(entry.createdAt);
              const endingInfo = entry.endingId
                ? getEndingById(entry.endingId)
                : null;

              return (
                <li
                  key={entry.id}
                  className={`flex items-center justify-between gap-2 rounded-xl border px-2.5 py-1.5 text-xs sm:px-3 ${
                    isJustRegistered
                      ? "border-[#e69d24] bg-[#fff4d4]"
                      : isMine
                        ? "border-[#9fd8c3] bg-[#eaf7f2]"
                        : "border-[#e7dfd2] bg-white"
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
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
                    {endingInfo && (
                      <span
                        title={endingInfo.name}
                        className="shrink-0 text-sm leading-none"
                      >
                        {endingInfo.icon}
                      </span>
                    )}
                    <span className="truncate font-extrabold text-[#2b241d]">
                      {entry.playerName}
                    </span>
                    {isMine && (
                      <span className="shrink-0 rounded bg-[#1f7a5c] px-1.5 py-0.5 text-[9.5px] font-bold text-white">
                        あなた
                      </span>
                    )}
                  </div>

                  {/* スマホは「達成日＋スコア」に絞り、PC幅で正確率・コンボも表示 */}
                  <div className="flex shrink-0 items-baseline gap-1.5 sm:gap-2">
                    <span className="hidden text-[10px] font-bold text-[#7c746a] sm:inline">
                      {accuracy}% / {entry.maxCombo}C
                    </span>
                    {dateLabel && (
                      <span className="text-[10px] font-bold text-[#9a9085]">
                        {dateLabel}
                      </span>
                    )}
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

          {/* TOP 10 圏外時：破線区切りの下に自分の全体順位＆TOP 10までの目標差を固定表示 */}
          {isOutOfTop && myRank && (
            <div className="mt-2 border-t border-dashed border-[#d5c8b5] pt-2">
              <div className="flex items-center justify-between gap-2 rounded-xl border border-[#9fd8c3] bg-[#eaf7f2] px-2.5 py-2 text-xs sm:px-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5 font-black text-[#18523e]">
                    <span>
                      あなた：{myRank.rank}位 / {myRank.totalPlayers}人中
                    </span>
                    <span className="rounded-full bg-[#1f7a5c] px-1.5 py-0.5 text-[10px] font-black text-white">
                      上位{myRank.topPercent}%
                    </span>
                  </div>
                  {myRank.pointsToTop10 !== null && (
                    <div className="mt-0.5 text-[10.5px] font-bold text-[#2f6f58]">
                      🔥 あと {myRank.pointsToTop10.toLocaleString()}pt で TOP 10！
                    </div>
                  )}
                </div>
                <div className="shrink-0 text-right">
                  <div className="font-black tabular-nums text-[#2b241d]">
                    {myRank.entry.score.toLocaleString()}
                    <span className="ml-0.5 text-[10px] font-bold text-[#6b655e]">
                      pt
                    </span>
                  </div>
                  <div className="text-[10px] font-bold text-[#7c746a]">
                    {formatScoreDateLabel(myRank.entry.createdAt)}
                  </div>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
