import { useCallback, useEffect, useState } from "react";
import { LeaderboardModal } from "./components/LeaderboardModal";
import { PlayScreen } from "./components/PlayScreen";
import { ResultScreen } from "./components/ResultScreen";
import { soundEngine } from "./domain/sound";
import {
  ensureAnonymousSession,
  fetchTopScores,
  loadLocalHighscore,
  saveLocalHighscore
} from "./services/scoreService";
import type { GameResult, ScoreEntry } from "./types/game";

/** アプリケーションのルートコンポーネント（起動直後から机のゲーム画面を表示） */
export function App() {
  const [screen, setScreen] = useState<"play" | "result">("play");
  const [playSessionKey, setPlaySessionKey] = useState(0);
  const [autoStartPlay, setAutoStartPlay] = useState(false);

  const [soundEnabled, setSoundEnabled] = useState(true);
  const [localHighscore, setLocalHighscore] = useState(() =>
    loadLocalHighscore()
  );
  const [lastResult, setLastResult] = useState<GameResult | null>(null);
  const [isNewLocalRecord, setIsNewLocalRecord] = useState(false);

  // Supabase 匿名ユーザーIDとオンラインランキング状態
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [scores, setScores] = useState<ScoreEntry[]>([]);
  const [scoresLoading, setScoresLoading] = useState(true);
  const [scoresError, setScoresError] = useState<string | null>(null);
  const [leaderboardOpen, setLeaderboardOpen] = useState(false);

  const refreshScores = useCallback(async () => {
    setScoresLoading(true);
    const res = await fetchTopScores(10);
    setScores(res.scores);
    setScoresError(res.error ?? null);
    setScoresLoading(false);
  }, []);

  // 起動時に裏側で匿名認証セッションを確保し、ランキングを読み込む
  useEffect(() => {
    void (async () => {
      const auth = await ensureAnonymousSession();
      if (auth.userId) {
        setCurrentUserId(auth.userId);
      }
      await refreshScores();
    })();
  }, [refreshScores]);

  const handleToggleSound = useCallback(() => {
    setSoundEnabled((prev) => {
      const next = !prev;
      soundEngine.setEnabled(next);
      if (next) {
        soundEngine.playCorrect(0);
      }
      return next;
    });
  }, []);

  const handleFinish = useCallback(
    (result: GameResult) => {
      const isNew = result.score > localHighscore && result.score > 0;
      if (isNew) {
        saveLocalHighscore(result.score);
        setLocalHighscore(result.score);
      }
      setIsNewLocalRecord(isNew);
      setLastResult(result);
      setScreen("result");
      void refreshScores();
    },
    [localHighscore, refreshScores]
  );

  const handleRetryImmediate = useCallback(() => {
    soundEngine.ensureContext();
    setAutoStartPlay(true);
    setPlaySessionKey((k) => k + 1);
    setScreen("play");
  }, []);

  const handleBackToCover = useCallback(() => {
    setAutoStartPlay(false);
    setPlaySessionKey((k) => k + 1);
    setScreen("play");
    void refreshScores();
  }, [refreshScores]);

  const handleScoreSubmitted = useCallback(
    (entry: ScoreEntry) => {
      setCurrentUserId(entry.userId);
      void refreshScores();
    },
    [refreshScores]
  );

  return (
    <div className="mx-auto flex h-[100dvh] w-full max-w-[960px] flex-col overflow-hidden">
      {screen === "play" && (
        <PlayScreen
          key={playSessionKey}
          autoStart={autoStartPlay}
          localHighscore={localHighscore}
          soundEnabled={soundEnabled}
          onToggleSound={handleToggleSound}
          onOpenLeaderboard={() => {
            setLeaderboardOpen(true);
            void refreshScores();
          }}
          onFinish={handleFinish}
        />
      )}

      {screen === "result" && lastResult && (
        <ResultScreen
          result={lastResult}
          isNewLocalRecord={isNewLocalRecord}
          scores={scores}
          scoresLoading={scoresLoading}
          scoresError={scoresError}
          currentUserId={currentUserId}
          onScoreSubmitted={handleScoreSubmitted}
          onRetry={handleRetryImmediate}
          onBackTitle={handleBackToCover}
        />
      )}

      <LeaderboardModal
        open={leaderboardOpen}
        localHighscore={localHighscore}
        scores={scores}
        loading={scoresLoading}
        error={scoresError}
        currentUserId={currentUserId}
        onClose={() => setLeaderboardOpen(false)}
      />
    </div>
  );
}
