import { useCallback, useEffect, useState } from "react";
import { LeaderboardModal } from "./components/LeaderboardModal";
import { PlayScreen } from "./components/PlayScreen";
import { ResultScreen } from "./components/ResultScreen";
import { soundEngine } from "./domain/sound";
import {
  ensureAnonymousSession,
  fetchLeaderboardSummary,
  loadLocalHighscore,
  saveLocalHighscore
} from "./services/scoreService";
import type { GameResult, ScoreEntry, UserRankSummary } from "./types/game";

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

  // Supabase 匿名ユーザーIDとオンラインランキング状態（1人1自己ベスト＋全体順位）
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [scores, setScores] = useState<readonly ScoreEntry[]>([]);
  const [totalPlayers, setTotalPlayers] = useState(0);
  const [myRank, setMyRank] = useState<UserRankSummary | null>(null);
  const [scoresLoading, setScoresLoading] = useState(true);
  const [scoresError, setScoresError] = useState<string | null>(null);
  const [leaderboardOpen, setLeaderboardOpen] = useState(false);

  const refreshScores = useCallback(async (uidOverride?: string | null) => {
    setScoresLoading(true);
    const uid = uidOverride !== undefined ? uidOverride : currentUserId;
    const res = await fetchLeaderboardSummary(10, uid);
    setScores(res.scores);
    setTotalPlayers(res.totalPlayers);
    setMyRank(res.myRank);
    setScoresError(res.error ?? null);
    setScoresLoading(false);
  }, [currentUserId]);

  // 起動時に裏側で匿名認証セッションを確保し、ランキングを読み込む
  useEffect(() => {
    void (async () => {
      const auth = await ensureAnonymousSession();
      if (auth.userId) {
        setCurrentUserId(auth.userId);
      }
      await refreshScores(auth.userId);
    })();
    // 初回マウント時のみ実行
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
      void refreshScores(entry.userId);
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
          localHighscore={localHighscore}
          isNewLocalRecord={isNewLocalRecord}
          scores={scores}
          totalPlayers={totalPlayers}
          myRank={myRank}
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
        totalPlayers={totalPlayers}
        myRank={myRank}
        loading={scoresLoading}
        error={scoresError}
        currentUserId={currentUserId}
        onClose={() => setLeaderboardOpen(false)}
      />
    </div>
  );
}
