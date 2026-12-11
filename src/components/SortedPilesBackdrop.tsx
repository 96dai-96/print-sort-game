import type { CSSProperties } from "react";
import type { PaperSize, PrintTheme, SortChoice } from "../types/game";

/** 背景のテーブル奥に積み上がる1枚のプリント情報 */
export interface SortedPaperRecord {
  readonly id: string;
  readonly side: SortChoice;
  readonly theme: PrintTheme;
  readonly size: PaperSize;
  readonly title: string;
  readonly rotation: number;
  readonly offsetX: number;
}

interface SortedPilesBackdropProps {
  readonly trashPile: readonly SortedPaperRecord[];
  readonly keepPile: readonly SortedPaperRecord[];
  readonly trashTotal: number;
  readonly keepTotal: number;
  readonly activeTrash: boolean;
  readonly activeKeep: boolean;
}

/** 机の奥に積まれる大きめサイズの3Dプリント（実物の縦横比を反映） */
const STACK_SIZE_CLASS: Record<PaperSize, string> = {
  a4: "h-[116px] w-[96px] sm:h-[138px] sm:w-[114px]",
  flyer: "h-[112px] w-[104px] sm:h-[132px] sm:w-[122px]",
  slip: "h-[88px] w-[112px] sm:h-[102px] sm:w-[132px]",
  receipt: "h-[114px] w-[68px] sm:h-[134px] sm:w-[78px]",
  memo: "h-[92px] w-[92px] sm:h-[106px] sm:w-[106px]"
};

/** 紙テーマごとの配色（下辺に厚めの断面エッジを付けて3Dのかさを強調） */
const STACK_THEME_CLASS: Record<PrintTheme, string> = {
  "theme-official":
    "bg-white border-t-[4px] border-t-[#34495e] border-b-[3px] border-b-[#c2b9aa]",
  "theme-invoice":
    "bg-[#fdfeff] border-t-[4px] border-t-[#2471a3] border-b-[3px] border-b-[#b1c5d6]",
  "theme-flyer":
    "bg-[#fffdf0] border-2 border-dashed border-[#e67e22] border-b-[3px] border-b-[#d49d5e]",
  "theme-memo":
    "bg-[#fffef5] border-l-[4px] border-l-[#d4ac0d] border-b-[3px] border-b-[#cfc286]",
  "theme-scrap":
    "bg-[#f0eee9] border-[#c5bfb5] border-b-[3px] border-b-[#a69f93]"
};

/**
 * 木目テーブルの奥側（左右）に3Dプリント紙束を直接積み上げ、
 * 各紙束の上部（奥側）に「不要」「必要」の紙札を常に見える位置で配置するレイヤー
 */
export function SortedPilesBackdrop({
  trashPile,
  keepPile,
  trashTotal,
  keepTotal,
  activeTrash,
  activeKeep
}: SortedPilesBackdropProps) {
  return (
    <div
      aria-hidden="true"
      className="desk-3d-stage pointer-events-none absolute inset-x-0 top-0 z-0 h-[270px] overflow-visible sm:h-[300px]"
    >
      {/* テーブルの奥の縁ライン（奥行き感を演出） */}
      <div className="absolute inset-x-0 top-0 h-5 bg-gradient-to-b from-[#4a3119]/35 to-transparent" />

      {/* 左奥：不要プリントの紙束（中央カードと紙札が被らない外寄り配置） */}
      <div className="absolute left-[3%] top-2.5 flex h-[230px] w-[142px] flex-col items-center justify-end sm:left-[5%] sm:top-3 sm:h-[255px] sm:w-[172px] md:left-[7%]">
        {/* 紙束の上部（奥側）に置かれた「不要」の紙札 */}
        <div
          className={`absolute top-0 z-40 flex min-w-[92px] -rotate-2 flex-col items-center rounded-[2px] border border-[#d6c9b4] bg-[#fffdf7] px-3 py-1 shadow-[0_4px_8px_rgba(40,24,10,0.26),0_1px_0_#c9baa2] transition-transform duration-150 sm:min-w-[114px] sm:px-4 ${
            activeTrash ? "scale-110 ring-2 ring-[#d94336]/75" : ""
          }`}
        >
          <span className="absolute -top-1.5 h-2.5 w-8 rotate-1 bg-[#e8d5b5]/85 shadow-2xs" />
          <span className="text-base font-black tracking-widest text-[#c93b2b] sm:text-lg">
            不要
          </span>
          <div className="flex items-center gap-1.5 text-[9.5px] font-bold text-[#7c7267]">
            <span>← / A</span>
            <span>·</span>
            <span className="tabular-nums">{trashTotal}枚</span>
          </div>
        </div>

        {/* テーブル上の落ち影 */}
        {trashPile.length > 0 && (
          <div className="desk-3d-tray absolute bottom-4 h-[104px] w-[110px] rounded-lg bg-[#3a220c]/28 blur-[6px] sm:h-[120px] sm:w-[130px]" />
        )}

        {/* 積み上がった不要プリント（紙札の下側空間でかさが増す） */}
        {trashPile.map((paper, idx) => {
          const stackHeight = -Math.min(idx * 3.4, 64);
          const style = {
            "--pile-x": `${paper.offsetX * 0.65}px`,
            "--pile-y": `${stackHeight}px`,
            "--pile-rot": `${paper.rotation}deg`,
            zIndex: idx + 2
          } as CSSProperties;

          return (
            <div
              key={paper.id}
              style={style}
              className={`animate-paper-drop-trash-3d ${STACK_SIZE_CLASS[paper.size]} ${STACK_THEME_CLASS[paper.theme]} absolute bottom-6 flex flex-col justify-between overflow-hidden rounded-[3px] border border-[#c9c0b1] p-2 shadow-[0_4px_7px_rgba(38,24,10,0.28)]`}
            >
              <div className="truncate text-[8px] font-extrabold text-[#4a433b] sm:text-[9px]">
                {paper.title}
              </div>
              <div className="flex flex-col gap-1 opacity-45">
                <span className="h-[2.5px] w-full rounded bg-[#8c857b]" />
                <span className="h-[2.5px] w-4/5 rounded bg-[#8c857b]" />
                <span className="h-[2.5px] w-3/4 rounded bg-[#8c857b]" />
                <span className="h-[2.5px] w-1/2 rounded bg-[#8c857b]" />
              </div>
            </div>
          );
        })}
      </div>

      {/* 右奥：必要プリントの紙束（中央カードと紙札が被らない外寄り配置） */}
      <div className="absolute right-[3%] top-2.5 flex h-[230px] w-[142px] flex-col items-center justify-end sm:right-[5%] sm:top-3 sm:h-[255px] sm:w-[172px] md:right-[7%]">
        {/* 紙束の上部（奥側）に置かれた「必要」の紙札 */}
        <div
          className={`absolute top-0 z-40 flex min-w-[92px] rotate-2 flex-col items-center rounded-[2px] border border-[#d6c9b4] bg-[#fffdf7] px-3 py-1 shadow-[0_4px_8px_rgba(40,24,10,0.26),0_1px_0_#c9baa2] transition-transform duration-150 sm:min-w-[114px] sm:px-4 ${
            activeKeep ? "scale-110 ring-2 ring-[#1f7a5c]/75" : ""
          }`}
        >
          <span className="absolute -top-1.5 h-2.5 w-8 -rotate-1 bg-[#cde3d8]/90 shadow-2xs" />
          <span className="text-base font-black tracking-widest text-[#1f7a5c] sm:text-lg">
            必要
          </span>
          <div className="flex items-center gap-1.5 text-[9.5px] font-bold text-[#7c7267]">
            <span>→ / D</span>
            <span>·</span>
            <span className="tabular-nums">{keepTotal}枚</span>
          </div>
        </div>

        {/* テーブル上の落ち影 */}
        {keepPile.length > 0 && (
          <div className="desk-3d-tray absolute bottom-4 h-[104px] w-[110px] rounded-lg bg-[#3a220c]/26 blur-[6px] sm:h-[120px] sm:w-[130px]" />
        )}

        {/* 積み上がった必要プリント（整然と高くなる書類の束） */}
        {keepPile.map((paper, idx) => {
          const stackHeight = -Math.min(idx * 2.9, 58);
          const style = {
            "--pile-x": `${paper.offsetX * 0.4}px`,
            "--pile-y": `${stackHeight}px`,
            "--pile-rot": `${paper.rotation}deg`,
            zIndex: idx + 2
          } as CSSProperties;

          return (
            <div
              key={paper.id}
              style={style}
              className={`animate-paper-drop-keep-3d ${STACK_SIZE_CLASS[paper.size]} ${STACK_THEME_CLASS[paper.theme]} absolute bottom-6 flex flex-col justify-between overflow-hidden rounded-[3px] border border-[#c2d4cc] p-2 shadow-[0_4px_7px_rgba(38,24,10,0.26)]`}
            >
              <div className="truncate text-[8px] font-extrabold text-[#234739] sm:text-[9px]">
                {paper.title}
              </div>
              <div className="flex flex-col gap-1 opacity-45">
                <span className="h-[2.5px] w-full rounded bg-[#5c8575]" />
                <span className="h-[2.5px] w-5/6 rounded bg-[#5c8575]" />
                <span className="h-[2.5px] w-2/3 rounded bg-[#5c8575]" />
                <span className="h-[2.5px] w-1/2 rounded bg-[#5c8575]" />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
