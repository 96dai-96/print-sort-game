import type { ScoreEntry } from "../types/game";
import { Leaderboard } from "./Leaderboard";

interface TitleScreenProps {
  readonly localHighscore: number;
  readonly soundEnabled: boolean;
  readonly scores: readonly ScoreEntry[];
  readonly scoresLoading: boolean;
  readonly scoresError: string | null;
  readonly currentUserId: string | null;
  readonly onStart: () => void;
  readonly onToggleSound: () => void;
}

/** タイトル画面コンポーネント */
export function TitleScreen({
  localHighscore,
  soundEnabled,
  scores,
  scoresLoading,
  scoresError,
  currentUserId,
  onStart,
  onToggleSound
}: TitleScreenProps) {
  return (
    <section className="flex h-full w-full p-2.5 sm:p-4">
      <div className="wood-table-surface flex h-full w-full flex-col overflow-y-auto rounded-2xl p-3 sm:p-5">
        <div className="paper-shadow m-auto grid w-full max-w-3xl shrink-0 grid-cols-1 items-center gap-4 rounded-2xl border-2 border-[#e6dccd] bg-[#fffdf9] p-4 sm:p-5 md:grid-cols-[1.1fr_0.9fr] md:gap-6">
          {/* 左カラム：タイトル・ルール・スタート操作 */}
          <div className="flex flex-col items-center text-center">
            <div className="mb-1.5 inline-block rounded-full bg-[#e69d24] px-3 py-0.5 text-[11px] font-extrabold tracking-wider text-white">
              60秒タイムアタック
            </div>

            <h1 className="mb-2 text-2xl font-black leading-tight text-[#2b241d] sm:text-3xl">
              <span className="mb-0.5 block text-xs font-bold text-[#d94336] sm:text-sm">
                カオスな机を片付けろ！
              </span>
              プリント仕分け大作戦！
              <span className="text-sm font-bold text-[#6b655e] sm:text-base">
                （仮）
              </span>
            </h1>

            <p className="mb-3 text-xs leading-relaxed text-[#6b655e] sm:text-sm">
              山積みのプリントから<strong>「必要」</strong>と
              <strong>「不要」</strong>を瞬時に見極めよう！
              <br />
              <span className="rounded bg-[#fff1b8] px-1.5 py-0.5 font-bold text-[#5c3c00]">
                期限切れ
              </span>
              や
              <span className="mx-1 rounded bg-[#fff1b8] px-1.5 py-0.5 font-bold text-[#5c3c00]">
                付箋メモ
              </span>
              のひっかけに注意！
            </p>

            <div className="mb-3 flex w-full flex-col gap-1.5 rounded-xl bg-[#f7f3ec] p-2.5 text-left text-xs">
              <div className="flex items-center gap-2">
                <span className="min-w-28 rounded-md border border-[#f4b7b2] bg-[#fdecea] px-2 py-0.5 text-center text-[11px] font-bold text-[#d94336]">
                  ← / A / 左スワイプ
                </span>
                <span>
                  <strong>不要</strong>（左の紙束へ）
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="min-w-28 rounded-md border border-[#9fd8c3] bg-[#e6f5ef] px-2 py-0.5 text-center text-[11px] font-bold text-[#1f7a5c]">
                  → / D / 右スワイプ
                </span>
                <span>
                  <strong>必要</strong>（右の紙束へ）
                </span>
              </div>
            </div>

            <div className="mb-3 inline-flex items-baseline gap-1.5 text-xs text-[#6b655e] sm:text-sm">
              <span>自己ベスト</span>
              <strong className="text-xl font-black tabular-nums text-[#2c2a29] sm:text-2xl">
                {localHighscore.toLocaleString()}
              </strong>
              <span>pt</span>
            </div>

            <button
              type="button"
              onClick={onStart}
              className="mb-2.5 w-full cursor-pointer rounded-2xl bg-gradient-to-b from-[#2d8f6d] to-[#1f7a5c] px-5 py-3 text-base font-extrabold text-white shadow-[0_5px_0_#14533e,0_8px_18px_rgba(31,122,92,0.28)] transition hover:brightness-105 active:translate-y-0.5 active:shadow-[0_2px_0_#14533e] sm:text-lg"
            >
              片付けスタート！
            </button>

            <button
              type="button"
              onClick={onToggleSound}
              className="cursor-pointer rounded-full border border-[#d7cbb8] bg-transparent px-4 py-1 text-xs font-bold text-[#6b655e] hover:bg-[#f7f3ec]"
            >
              {soundEnabled ? "🔊 サウンド ON" : "🔇 サウンド OFF"}
            </button>
          </div>

          {/* 右カラム：オンラインランキング */}
          <div className="w-full">
            <Leaderboard
              scores={scores}
              loading={scoresLoading}
              error={scoresError}
              currentUserId={currentUserId}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
