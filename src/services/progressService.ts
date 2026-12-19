import { ENDING_CATALOG } from "../domain/ending";
import type { EndingId } from "../types/game";

const DISCOVERED_ENDINGS_KEY = "print_sort_discovered_endings_v1";
const PLAY_COUNT_KEY = "print_sort_play_count_v1";

const VALID_ENDING_IDS = new Set<string>(ENDING_CATALOG.map((e) => e.id));

/** 発見済みエンディングID一覧を localStorage から読み込む */
export function loadDiscoveredEndings(): EndingId[] {
  try {
    const raw = localStorage.getItem(DISCOVERED_ENDINGS_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (id): id is EndingId => typeof id === "string" && VALID_ENDING_IDS.has(id)
    );
  } catch {
    return [];
  }
}

/**
 * エンディングを発見済みとして保存し、初発見かどうかと最新一覧を返す
 */
export function recordDiscoveredEnding(id: EndingId): {
  readonly isNew: boolean;
  readonly discovered: readonly EndingId[];
} {
  const current = loadDiscoveredEndings();
  if (current.includes(id)) {
    return { isNew: false, discovered: current };
  }
  const next: EndingId[] = [...current, id];
  try {
    localStorage.setItem(DISCOVERED_ENDINGS_KEY, JSON.stringify(next));
  } catch {
    // ストレージ制限時は無視
  }
  return { isNew: true, discovered: next };
}

/** 累計プレイ回数を読み込む */
export function loadPlayCount(): number {
  try {
    const raw = Number(localStorage.getItem(PLAY_COUNT_KEY) ?? "0");
    return Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : 0;
  } catch {
    return 0;
  }
}

/** 累計プレイ回数を1加算して保存し、更新後の回数を返す */
export function incrementPlayCount(): number {
  const next = loadPlayCount() + 1;
  try {
    localStorage.setItem(PLAY_COUNT_KEY, String(next));
  } catch {
    // ストレージ制限時は無視
  }
  return next;
}
