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
    <section className="flex h-full w-full items-center justify-center overflow-y-auto p-4">
      <div className="paper-shadow w-full max-w-md rounded-2xl border-2 border-[#e6dccd] bg-[#fffdf9] p-6 text-center">
        <div className="mb-2 inline-block rounded-full bg-[#e69d24] px-3 py-1 text-xs font-extrabold tracking-wider text-white">
          60秒タイムアタック
        </div>

        <h1 className="mb-3 text-3xl font-black leading-tight text-[#2b241d]">
          <span className="mb-1 block text-sm font-bold text-[#d94336]">
            カオスな机を片付けろ！
          </span>
          プリント仕分け大作戦！
          <span className="text-base font-bold text-[#6b655e]">（仮）</span>
        </h1>

        <p className="mb-4 text-sm leading-relaxed text-[#6b655e]">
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

        <div className="mb-4 flex flex-col gap-2 rounded-xl bg-[#f7f3ec] p-3 text-left text-xs">
          <div className="flex items-center gap-2.5">
            <span className="min-w-32 rounded-md border border-[#f4b7b2] bg-[#fdecea] px-2 py-1 text-center font-bold text-[#d94336]">
              ← / A / 左スワイプ
            </span>
            <span>
              <strong>不要</strong>（シュレッダーへ）
            </span>
          </div>
          <div className="flex items-center gap-2.5">
            <span className="min-w-32 rounded-md border border-[#9fd8c3] bg-[#e6f5ef] px-2 py-1 text-center font-bold text-[#1f7a5c]">
              → / D / 右スワイプ
            </span>
            <span>
              <strong>必要</strong>（保管ファイルへ）
            </span>
          </div>
        </div>

        <div className="mb-4 inline-flex items-baseline gap-1.5 text-sm text-[#6b655e]">
          <span>自己ベスト</span>
          <strong className="text-2xl font-black tabular-nums text-[#2c2a29]">
            {localHighscore.toLocaleString()}
          </strong>
          <span>pt</span>
        </div>

        <button
          type="button"
          onClick={onStart}
          className="mb-4 w-full cursor-pointer rounded-2xl bg-gradient-to-b from-[#2d8f6d] to-[#1f7a5c] px-5 py-3.5 text-lg font-extrabold text-white shadow-[0_5px_0_#14533e,0_8px_18px_rgba(31,122,92,0.28)] transition hover:brightness-105 active:translate-y-0.5 active:shadow-[0_2px_0_#14533e]"
        >
          片付けスタート！
        </button>

        <Leaderboard
          scores={scores}
          loading={scoresLoading}
          error={scoresError}
          currentUserId={currentUserId}
        />

        <div className="mt-3">
          <button
            type="button"
            onClick={onToggleSound}
            className="cursor-pointer rounded-full border border-[#d7cbb8] bg-transparent px-4 py-1.5 text-xs font-bold text-[#6b655e] hover:bg-[#f7f3ec]"
          >
            {soundEnabled ? "🔊 サウンド ON" : "🔇 サウンド OFF"}
          </button>
        </div>
      </div>
    </section>
  );
}
