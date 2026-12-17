import { ENDING_CATALOG } from "../domain/ending";
import type { EndingId, EndingInfo } from "../types/game";

interface EndingCollectionModalProps {
  readonly discovered: readonly EndingId[];
  readonly currentEndingId: EndingId;
  readonly onReplayEnding: (ending: EndingInfo) => void;
  readonly onClose: () => void;
}

/** 発見済みマルチエンディング図鑑＆未発見ヒント＋演出再再生モーダル */
export function EndingCollectionModal({
  discovered,
  currentEndingId,
  onReplayEnding,
  onClose
}: EndingCollectionModalProps) {
  const discoveredSet = new Set(discovered);
  const ratio = Math.round((discovered.length / ENDING_CATALOG.length) * 100);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="エンディング図鑑"
      onClick={onClose}
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="paper-shadow flex max-h-[85dvh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border-2 border-[#e6dccd] bg-[#fffdf9]"
      >
        <div className="flex items-center justify-between border-b border-[#e7dfd2] px-4 py-3">
          <div>
            <h3 className="text-base font-black text-[#2b241d]">
              📖 エンディング図鑑
            </h3>
            <p className="text-[11px] font-bold text-[#6b655e]">
              発見済み：{discovered.length} / {ENDING_CATALOG.length}（{ratio}%）
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-full border border-[#d5ccbe] bg-white px-3 py-1 text-xs font-black text-[#524b43] hover:bg-[#f5f0e6]"
          >
            ✕ 閉じる
          </button>
        </div>

        {/* コンプリート進捗バー */}
        <div className="h-1.5 w-full bg-[#efe8dc]">
          <div
            className="h-full bg-[#1f7a5c] transition-all duration-300"
            style={{ width: `${ratio}%` }}
          />
        </div>

        <div className="flex-1 space-y-2 overflow-y-auto p-4">
          {ENDING_CATALOG.map((end) => {
            const isFound = discoveredSet.has(end.id);
            const isCurrent = end.id === currentEndingId;
            return (
              <div
                key={end.id}
                className={`rounded-xl border p-3 transition ${
                  isFound
                    ? "border-[#1f7a5c]/35 bg-[#f2faf6]"
                    : "border-[#e5ddd0] bg-[#faf7f2]"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-black text-[#2b241d]">
                    {isFound ? `${end.icon} ${end.name}` : "🔒 ？？？エンド"}
                    {isCurrent && (
                      <span className="ml-1.5 rounded-full bg-[#e67e22] px-1.5 py-0.5 text-[9px] font-black text-white">
                        今回
                      </span>
                    )}
                  </div>
                  {isFound && (
                    <button
                      type="button"
                      onClick={() => onReplayEnding(end)}
                      className="shrink-0 cursor-pointer rounded-full bg-[#1f7a5c] px-2.5 py-1 text-[10px] font-black text-white hover:bg-[#176048]"
                    >
                      ▶ 演出を見る
                    </button>
                  )}
                </div>
                <p className="mt-1 text-[11px] font-bold leading-snug text-[#524b43]">
                  {isFound ? end.aftermath : `💡 ヒント：${end.hint}`}
                </p>
                {isFound && (
                  <div className="mt-1 text-[10px] font-bold text-[#1f7a5c]">
                    達成条件：{end.conditionLabel}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
