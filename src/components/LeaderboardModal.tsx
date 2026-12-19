import type { ScoreEntry, UserRankSummary } from "../types/game";
import { Leaderboard } from "./Leaderboard";

interface LeaderboardModalProps {
  readonly open: boolean;
  readonly localHighscore: number;
  readonly scores: readonly ScoreEntry[];
  readonly totalPlayers: number;
  readonly myRank: UserRankSummary | null;
  readonly loading: boolean;
  readonly error: string | null;
  readonly currentUserId: string | null;
  readonly onClose: () => void;
}

/** 🏆ボタンから開くゲーム風ランキングモーダル */
export function LeaderboardModal({
  open,
  localHighscore,
  scores,
  totalPlayers,
  myRank,
  loading,
  error,
  currentUserId,
  onClose
}: LeaderboardModalProps) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="オンラインランキング"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="paper-shadow w-full max-w-md rounded-2xl border-2 border-[#e6dccd] bg-[#fffdf9] p-4"
      >
        <div className="mb-3 flex items-center justify-between">
          <div>
            <div className="text-[11px] font-bold text-[#787168]">
              自己ベスト：{localHighscore.toLocaleString()} pt
            </div>
            <h2 className="text-lg font-black text-[#2b241d]">
              🏆 ランキング TOP 10
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-xl border border-[#d6c9b4] bg-[#f7f3ec] px-3 py-1 text-xs font-extrabold text-[#2b241d] hover:bg-[#ede6d8]"
          >
            ✕ 閉じる
          </button>
        </div>

        <Leaderboard
          scores={scores}
          totalPlayers={totalPlayers}
          myRank={myRank}
          loading={loading}
          error={error}
          currentUserId={currentUserId}
        />
      </div>
    </div>
  );
}
