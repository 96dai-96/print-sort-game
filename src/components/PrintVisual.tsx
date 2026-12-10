import type { PrintVisualBlock } from "../types/game";

interface PrintVisualProps {
  readonly visual: PrintVisualBlock;
}

/** バーコードSVG（コンビニ払込票・レシート用） */
function BarcodeSvg({ compact = false }: { readonly compact?: boolean }) {
  const bars = [
    2, 1, 3, 1, 1, 2, 3, 1, 2, 1, 1, 3, 2, 1, 2, 2, 1, 3, 1, 2, 1, 1, 2, 3, 1,
    2, 1, 2, 3, 1, 1, 2, 1, 3, 2, 1, 2, 1, 1, 2
  ];
  let x = 2;
  const rects = bars.map((w, idx) => {
    const rect =
      idx % 2 === 0 ? (
        <rect
          key={idx}
          x={x}
          y={0}
          width={w * 1.4}
          height={compact ? 20 : 26}
          fill="#1f1d1b"
        />
      ) : null;
    x += w * 1.5;
    return rect;
  });

  return (
    <svg
      viewBox={`0 0 ${Math.ceil(x + 2)} ${compact ? 20 : 26}`}
      className={compact ? "h-5 w-full" : "h-6.5 w-full"}
      aria-hidden="true"
    >
      {rects}
    </svg>
  );
}

/** QRコード風SVG（不在連絡票用） */
function QrCodeSvg() {
  const cells = [
    "1111101011111",
    "1000100110001",
    "1010101010101",
    "1000101110001",
    "1111101011111",
    "0000001000000",
    "1011010110101",
    "0100101001010",
    "1111101101101",
    "1000100100110",
    "1010101011001",
    "1000101100101",
    "1111100110111"
  ];
  return (
    <svg
      viewBox="0 0 13 13"
      className="h-12 w-12 shrink-0 border border-[#cfc7ba] bg-white p-0.5"
      aria-hidden="true"
    >
      {cells.map((row, y) =>
        row.split("").map((cell, x) =>
          cell === "1" ? (
            <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill="#1f1d1b" />
          ) : null
        )
      )}
    </svg>
  );
}

/** チラシ用の簡易モノライン／カラーSVGイラスト */
function FlyerIllustration({
  kind
}: {
  readonly kind: "pizza" | "ramen" | "mart" | "festival" | "stone" | "water";
}) {
  switch (kind) {
    case "pizza":
      return (
        <svg viewBox="0 0 40 40" className="h-9 w-9 shrink-0" aria-hidden="true">
          <path d="M6 12 Q20 3 34 12 L20 36 Z" fill="#f7c873" stroke="#b85d19" strokeWidth="2" />
          <path d="M6 12 Q20 3 34 12" fill="none" stroke="#c0392b" strokeWidth="3.5" strokeLinecap="round" />
          <circle cx="17" cy="18" r="2.5" fill="#c0392b" />
          <circle cx="24" cy="17" r="2.2" fill="#c0392b" />
          <circle cx="20" cy="25" r="2.3" fill="#c0392b" />
        </svg>
      );
    case "ramen":
      return (
        <svg viewBox="0 0 40 40" className="h-9 w-9 shrink-0" aria-hidden="true">
          <path d="M13 11 Q15 7 13 4 M20 11 Q22 7 20 4 M27 11 Q29 7 27 4" fill="none" stroke="#b85d19" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M6 16 H34 C34 27 28 33 20 33 C12 33 6 27 6 16 Z" fill="#c0392b" stroke="#782016" strokeWidth="1.6" />
          <line x1="12" y1="35" x2="28" y2="35" stroke="#782016" strokeWidth="2.5" strokeLinecap="round" />
          <ellipse cx="20" cy="16" rx="13" ry="3" fill="#f5deb3" stroke="#782016" strokeWidth="1.2" />
        </svg>
      );
    case "mart":
      return (
        <svg viewBox="0 0 40 40" className="h-9 w-9 shrink-0" aria-hidden="true">
          <circle cx="20" cy="20" r="16" fill="#e67e22" />
          <text x="20" y="18" textAnchor="middle" fill="#fff" fontSize="9" fontWeight="900">特売</text>
          <text x="20" y="29" textAnchor="middle" fill="#fff380" fontSize="9" fontWeight="900">市！</text>
        </svg>
      );
    case "festival":
      return (
        <svg viewBox="0 0 40 40" className="h-9 w-9 shrink-0" aria-hidden="true">
          <rect x="11" y="9" width="18" height="22" rx="7" fill="#e74c3c" stroke="#922b21" strokeWidth="1.8" />
          <line x1="11" y1="15" x2="29" y2="15" stroke="#f9e79f" strokeWidth="1.4" />
          <line x1="11" y1="25" x2="29" y2="25" stroke="#f9e79f" strokeWidth="1.4" />
          <rect x="15" y="6" width="10" height="3" fill="#2c2a29" />
          <rect x="15" y="31" width="10" height="3" fill="#2c2a29" />
          <text x="20" y="23" textAnchor="middle" fill="#fff" fontSize="9" fontWeight="900">祭</text>
        </svg>
      );
    case "stone":
      return (
        <svg viewBox="0 0 40 40" className="h-9 w-9 shrink-0" aria-hidden="true">
          <polygon points="20,4 33,16 20,36 7,16" fill="#f4d03f" stroke="#b7950b" strokeWidth="1.8" />
          <polyline points="7,16 20,20 33,16" fill="none" stroke="#b7950b" strokeWidth="1.3" />
          <line x1="20" y1="4" x2="20" y2="36" stroke="#fff9c4" strokeWidth="1.2" />
        </svg>
      );
    case "water":
      return (
        <svg viewBox="0 0 40 40" className="h-9 w-9 shrink-0" aria-hidden="true">
          <path d="M20 5 C20 5 31 18 31 25 A11 11 0 1 1 9 25 C9 18 20 5 20 5 Z" fill="#3498db" stroke="#1b4f72" strokeWidth="1.8" />
          <path d="M15 26 A5 5 0 0 0 19 30" fill="none" stroke="#ebf5fb" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
  }
}

/** プリント内の実物パーツ（記入欄・表・図・バーコード・落書き等）を描画する */
export function PrintVisual({ visual }: PrintVisualProps) {
  switch (visual.kind) {
    case "form-cutout":
      return (
        <div className="mt-2 pt-1.5">
          <div className="mb-1.5 flex items-center gap-1 text-[9px] font-bold text-[#787168]">
            <span>✂</span>
            <div className="flex-1 border-t border-dashed border-[#8c857b]" />
            <span>{visual.cutLabel}</span>
            <div className="flex-1 border-t border-dashed border-[#8c857b]" />
          </div>
          <div className="rounded border border-[#8c857b] bg-white/80 p-2 text-[10.5px] text-[#2c2a29]">
            {visual.checkboxes && visual.checkboxes.length > 0 && (
              <div className="mb-1.5 flex flex-wrap gap-3 font-bold">
                {visual.checkboxes.map((label, idx) => (
                  <span key={idx} className="inline-flex items-center gap-1">
                    <span className="inline-block h-3 w-3 border border-[#4a4540] bg-white" />
                    {label}
                  </span>
                ))}
              </div>
            )}
            <div className="flex items-end justify-between gap-2">
              <div className="flex flex-1 flex-col gap-1.5">
                {visual.fields.map((field, idx) => (
                  <div key={idx} className="flex items-end gap-1.5">
                    <span className="shrink-0 text-[10px] font-bold text-[#554f47]">
                      {field}
                    </span>
                    <span className="flex-1 border-b border-[#8c857b]" />
                  </div>
                ))}
              </div>
              {visual.showSeal && (
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-dashed border-[#8c857b] text-[10px] font-bold text-[#8c857b]">
                  印
                </div>
              )}
            </div>
          </div>
        </div>
      );

    case "barcode-slip":
      return (
        <div className="relative mt-2 rounded border border-[#2471a3]/60 bg-white p-2">
          <div className="mb-1.5 flex items-center justify-between border-b border-[#d4e6f1] pb-1">
            <span className="text-[10px] font-bold text-[#2471a3]">
              {visual.amountLabel}
            </span>
            <span className="text-sm font-black tracking-wider text-[#1f1d1b]">
              {visual.amountValue}
            </span>
          </div>
          {visual.paidStamp ? (
            <div className="flex items-center justify-between py-1">
              <span className="font-mono text-[9px] tracking-wider text-[#6b655e]">
                {visual.codeText}
              </span>
              <span className="flex h-9 w-9 rotate-[-10deg] items-center justify-center rounded-full border-2 border-[#c93b2b]/85 bg-white text-[9px] font-black text-[#c93b2b]">
                {visual.paidStamp}
              </span>
            </div>
          ) : (
            <>
              <BarcodeSvg />
              <div className="mt-0.5 text-center font-mono text-[8.5px] tracking-widest text-[#554f47]">
                {visual.codeText}
              </div>
            </>
          )}
        </div>
      );

    case "qr-notice":
      return (
        <div className="mt-2 flex items-center gap-2.5 rounded border border-[#2471a3]/50 bg-white p-2">
          <div className="flex flex-col items-center">
            <QrCodeSvg />
            <span className="mt-0.5 text-[8px] font-bold text-[#554f47]">
              {visual.qrCaption}
            </span>
          </div>
          <div className="flex flex-1 flex-col gap-1 text-[10px] text-[#2c2a29]">
            <div className="font-bold text-[#2471a3]">ご不在連絡チェック</div>
            {visual.checkItems.map((item, idx) => (
              <div key={idx} className="flex items-center gap-1">
                <span className="inline-flex h-3 w-3 items-center justify-center border border-[#4a4540] text-[8px] font-black">
                  {idx === 0 ? "✓" : ""}
                </span>
                <span>{item}</span>
              </div>
            ))}
          </div>
        </div>
      );

    case "table":
      return (
        <div className="relative mt-2">
          <table className="w-full border-collapse border border-[#9e978e] bg-white/90 text-[10px]">
            <thead>
              <tr className="bg-[#efebe3]">
                {visual.headers.map((h, idx) => (
                  <th
                    key={idx}
                    className="border border-[#9e978e] px-1.5 py-0.5 text-left font-bold text-[#2c2a29]"
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visual.rows.map((row, rIdx) => (
                <tr key={rIdx}>
                  {row.map((cell, cIdx) => (
                    <td
                      key={cIdx}
                      className="border border-[#c7bfb2] px-1.5 py-0.5 text-[#3c3834]"
                    >
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          {visual.sealText && (
            <div className="pointer-events-none absolute -bottom-1.5 right-1 flex h-9 w-9 rotate-[-10deg] items-center justify-center rounded-full border-2 border-[#c93b2b]/80 bg-white/75 text-[9px] font-black text-[#c93b2b]/85">
              {visual.sealText}
            </div>
          )}
        </div>
      );

    case "map-diagram":
      return (
        <div className="mt-2 grid grid-cols-[1.15fr_1fr] gap-2 rounded border border-[#cfc7ba] bg-white p-2">
          {/* 簡易アクセスマップ SVG */}
          <svg
            viewBox="0 0 120 68"
            className="h-16 w-full rounded bg-[#f8f6f2]"
            aria-hidden="true"
          >
            <line x1="10" y1="50" x2="110" y2="50" stroke="#95a5a6" strokeWidth="6" />
            <line x1="65" y1="12" x2="65" y2="50" stroke="#bdc3c7" strokeWidth="4" />
            <rect x="14" y="42" width="28" height="14" rx="2" fill="#34495e" />
            <text x="28" y="51.5" textAnchor="middle" fill="#fff" fontSize="7" fontWeight="bold">
              {visual.stationLabel}
            </text>
            <rect x="52" y="10" width="56" height="18" rx="2" fill="#e74c3c" />
            <text x="80" y="21.5" textAnchor="middle" fill="#fff" fontSize="6.5" fontWeight="bold">
              {visual.venueLabel}
            </text>
            <path d="M44 48 H63 V30" fill="none" stroke="#c0392b" strokeWidth="1.5" strokeDasharray="3 2" />
          </svg>
          <div className="flex flex-col justify-center gap-0.5 text-[9.5px] text-[#3c3834]">
            <div className="font-bold text-[#2c2a29]">当日持ち物</div>
            {visual.checklist.map((item, idx) => (
              <div key={idx}>□ {item}</div>
            ))}
          </div>
        </div>
      );

    case "floorplan":
      return (
        <div className="mt-1.5 flex items-center gap-2 rounded border border-[#b5afa5] bg-[#faf8f4] p-2">
          {/* 白黒コピー風の1K簡易間取り図 SVG */}
          <svg
            viewBox="0 0 120 64"
            className="h-14 w-28 shrink-0 border border-[#666] bg-white"
            aria-hidden="true"
          >
            {/* バルコニー */}
            <rect x="2" y="2" width="16" height="60" fill="#eee" stroke="#666" strokeWidth="1" />
            <text x="10" y="34" textAnchor="middle" fill="#555" fontSize="6" transform="rotate(-90 10 34)">バルコニー</text>
            {/* 洋室 */}
            <rect x="18" y="2" width="54" height="60" fill="#fff" stroke="#444" strokeWidth="1.2" />
            <text x="45" y="34" textAnchor="middle" fill="#333" fontSize="8" fontWeight="bold">洋室 6帖</text>
            {/* K / 水回り */}
            <rect x="72" y="2" width="46" height="30" fill="#f5f5f5" stroke="#444" strokeWidth="1" />
            <text x="95" y="19" textAnchor="middle" fill="#444" fontSize="7">UB</text>
            <rect x="72" y="32" width="46" height="30" fill="#fff" stroke="#444" strokeWidth="1" />
            <text x="95" y="49" textAnchor="middle" fill="#444" fontSize="7">K / 玄関</text>
          </svg>
          <div className="text-[10px] leading-snug text-[#4a4540]">
            <div className="font-bold text-[#2c2a29]">間取り図（1K）</div>
            <div>{visual.specLabel}</div>
          </div>
        </div>
      );

    case "gift-voucher":
      return (
        <div className="mt-2 rounded border-2 border-double border-[#d35400] bg-gradient-to-r from-[#fff8e1] via-[#fffdf7] to-[#fff8e1] px-3 py-2">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-[9px] font-bold tracking-widest text-[#b85d19]">
                GIFT VOUCHER / 商品券
              </div>
              <div className="text-2xl font-black tracking-tight text-[#b83227]">
                {visual.amountText}
              </div>
            </div>
            <div className="flex flex-col items-end">
              <div className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-[#c93b2b] text-[8.5px] font-black text-[#c93b2b]">
                {visual.issuerSeal}
              </div>
              <span className="mt-0.5 font-mono text-[8.5px] text-[#787168]">
                {visual.serialNo}
              </span>
            </div>
          </div>
        </div>
      );

    case "coupon-box":
      return (
        <div className="mt-2 flex items-center gap-2.5 rounded border-2 border-dashed border-[#e67e22] bg-[#fff9eb] px-2.5 py-2">
          <FlyerIllustration kind={visual.illustration} />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              {visual.badge && (
                <span className="rounded bg-[#c0392b] px-1.5 py-0.5 text-[9px] font-black text-white">
                  {visual.badge}
                </span>
              )}
              <span className="truncate text-xs font-black text-[#c0392b]">
                {visual.headline}
              </span>
            </div>
            <div className="mt-0.5 text-[10px] font-bold text-[#5c3c00]">
              {visual.subline}
            </div>
          </div>
        </div>
      );

    case "contract-seal":
      return (
        <div className="mt-2 grid grid-cols-2 gap-2 rounded border border-[#9e978e] bg-white p-2 text-[10px]">
          <div className="flex items-center justify-between border-r border-[#d5cfc5] pr-2">
            <div>
              <div className="text-[9px] font-bold text-[#6b655e]">貸主（甲）</div>
              <div className="font-bold text-[#2c2a29]">{visual.landlord}</div>
            </div>
            <div className="flex h-6 w-6 items-center justify-center rounded-full border border-[#c93b2b] text-[8px] font-black text-[#c93b2b]">
              社印
            </div>
          </div>
          <div className="flex items-center justify-between pl-1">
            <div>
              <div className="text-[9px] font-bold text-[#6b655e]">借主（乙）</div>
              <div className="font-bold text-[#2c2a29]">{visual.tenantLabel}</div>
            </div>
            <div className="flex h-6 w-6 items-center justify-center rounded-full border border-dashed border-[#8c857b] text-[8px] font-bold text-[#8c857b]">
              印
            </div>
          </div>
        </div>
      );

    case "receipt-barcode":
      return (
        <div className="mt-2 pt-1">
          <BarcodeSvg compact />
          <div className="mt-0.5 text-center font-mono text-[8px] tracking-widest text-[#6b655e]">
            {visual.codeText}
          </div>
        </div>
      );

    case "doodle-svg":
      return (
        <div className="my-1.5 flex items-center justify-center rounded bg-[#e8e5de]/60 p-2">
          <svg
            viewBox="0 0 180 78"
            className="h-18 w-full"
            fill="none"
            stroke="#524d47"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            {/* うずまき落書き */}
            <path d="M36 42 C36 35 45 35 45 42 C45 52 28 52 28 40 C28 26 53 26 53 42 C53 59 20 59 20 39" />
            {/* 謎のネコの顔落書き */}
            <path d="M108 26 L114 14 L122 23 Q132 20 142 23 L150 14 L156 26 C161 36 158 54 132 55 C106 54 103 36 108 26 Z" />
            <circle cx="122" cy="36" r="1.8" fill="#524d47" />
            <circle cx="142" cy="36" r="1.8" fill="#524d47" />
            <path d="M127 42 Q132 46 137 42" />
            <line x1="98" y1="38" x2="110" y2="39" />
            <line x1="99" y1="44" x2="110" y2="43" />
            <line x1="154" y1="39" x2="166" y2="38" />
            <line x1="154" y1="43" x2="165" y2="44" />
            {/* 波線 */}
            <path d="M22 68 Q34 62 46 68 T70 68 T94 68" strokeDasharray="2 3" />
          </svg>
        </div>
      );

    case "account-box":
      return (
        <div className="mt-2 rounded border border-[#c9b458] bg-[#fffef2] p-2 text-[10.5px]">
          <div className="flex flex-col gap-1 font-mono">
            {visual.rows.map((r, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between gap-2 border-b border-dotted border-[#d8cfa8] pb-0.5"
              >
                <span className="font-sans text-[9.5px] font-bold text-[#6b655e]">
                  {r.label}
                </span>
                <span className="font-bold text-[#2b241d]">{r.value}</span>
              </div>
            ))}
          </div>

          {/* 初回設定チェックリスト */}
          <div className="mt-1.5 border-t border-[#e2d8aa] pt-1.5">
            <div className="mb-1 text-[9px] font-bold text-[#7c6514]">
              初回設定チェック欄
            </div>
            <div className="flex flex-col gap-1 text-[10px] text-[#2c2a29]">
              {visual.steps.map((step, idx) => (
                <div key={idx} className="flex items-center gap-1.5">
                  <span className="inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center border border-[#6b655e] bg-white text-[9px] font-black text-[#c93b2b]">
                    {visual.completed ? "✓" : ""}
                  </span>
                  <span
                    className={
                      visual.completed ? "line-through opacity-70" : "font-semibold"
                    }
                  >
                    {step}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      );
  }
}
