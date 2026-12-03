import { useCallback, useEffect, useState } from "react";
import { PlayScreen } from "./components/PlayScreen";
import { ResultScreen } from "./components/ResultScreen";
import { TitleScreen } from "./components/TitleScreen";
import { soundEngine } from "./domain/sound";
import {
  ensureAnonymousSession,
  fetchTopScores,
  loadLocalHighscore,
  saveLocalHighscore
} from "./services/scoreService";
import type { GameResult, ScoreEntry, ScreenType } from "./types/game";

/** アプリケーションのルートコンポーネント */
export function App() {
  const [screen, setScreen] = useState<ScreenType>("title");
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

  const handleStart = useCallback(() => {
    soundEngine.ensureContext();
    setScreen("play");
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

  const handleScoreSubmitted = useCallback(
    (entry: ScoreEntry) => {
      setCurrentUserId(entry.userId);
      void refreshScores();
    },
    [refreshScores]
  );

  return (
    <div className="mx-auto flex h-[100dvh] w-full max-w-[960px] flex-col overflow-hidden">
      {screen === "title" && (
        <TitleScreen
          localHighscore={localHighscore}
          soundEnabled={soundEnabled}
          scores={scores}
          scoresLoading={scoresLoading}
          scoresError={scoresError}
          currentUserId={currentUserId}
          onStart={handleStart}
          onToggleSound={handleToggleSound}
        />
      )}

      {screen === "play" && (
        <PlayScreen
          soundEnabled={soundEnabled}
          onToggleSound={handleToggleSound}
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
          onRetry={handleStart}
          onBackTitle={() => {
            setScreen("title");
            void refreshScores();
          }}
        />
      )}
    </div>
  );
}
