"use client";

// 예약 발행 선택(2026-12-11). 값은 KST 정시 문자열 "YYYY-MM-DDTHH:00" — 백엔드가 UTC로 바꾼다.
// immediateValue: 즉시 발행을 뜻하는 값(새 글은 "", 예약 중인 글을 수정할 때는 "now").
import { useMemo } from "react";

const GOLD = "#D4AF37";

export const kstNow = () => new Date(Date.now() + 9 * 3600 * 1000);
/** 백엔드가 주는 UTC naive 시각("2026-12-12T00:00:00") → KST 정시 문자열 */
export const utcToKstSlot = (utc: string) => new Date(new Date(utc.endsWith("Z") ? utc : utc + "Z").getTime() + 9 * 3600 * 1000).toISOString().slice(0, 13) + ":00";
/** 백엔드가 주는 UTC naive 시각이 아직 미래인가(= 예약 중) */
export const isFutureUtc = (utc?: string | null) => !!utc && new Date(utc.endsWith("Z") ? utc : utc + "Z").getTime() > Date.now();
export const fmtKst = (slot: string) => slot.replace("T", " ").slice(0, 13) + "시";

export default function SchedulePicker({ value, onChange, immediateValue, editingScheduled = false }: {
  value: string; onChange: (v: string) => void; immediateValue: string; editingScheduled?: boolean;
}) {
  const scheduled = value !== immediateValue && value !== "";
  const today = useMemo(() => kstNow().toISOString().slice(0, 10), []);
  const [date, hour] = scheduled ? [value.slice(0, 10), value.slice(11, 13)] : [today, "09"];
  const past = scheduled && new Date(value + ":00+09:00").getTime() <= Date.now();
  const box = { border: "2px solid #ccc", borderRadius: 8, padding: "0.4rem 0.6rem", fontSize: 13, background: "#fff" } as const;
  const pick = (d: string, h: string) => onChange(`${d}T${h}:00`);

  return (
    <div>
      <label style={{ fontSize: 9, fontWeight: 700, color: "#555", textTransform: "uppercase", letterSpacing: "0.1em", display: "block", marginBottom: "0.4rem" }}>
        🕒 발행 시각 (한국시간, 정시 단위)
      </label>
      <div style={{ display: "flex", gap: "1rem", alignItems: "center", flexWrap: "wrap", marginBottom: "0.5rem" }}>
        <label style={{ fontSize: 13, cursor: "pointer" }}>
          <input type="radio" checked={!scheduled} onChange={() => onChange(immediateValue)} />{" "}
          {editingScheduled ? "지금 바로 공개" : "즉시 발행"}
        </label>
        <label style={{ fontSize: 13, cursor: "pointer" }}>
          <input type="radio" checked={scheduled} onChange={() => pick(today, "09")} />{" "}
          {editingScheduled ? "예약 시각 유지·변경" : "예약 발행"}
        </label>
        {scheduled && (
          <>
            <input type="date" min={today} value={date} onChange={(e) => e.target.value && pick(e.target.value, hour)} style={box} />
            <select value={hour} onChange={(e) => pick(date, e.target.value)} style={box}>
              {Array.from({ length: 24 }, (_, i) => String(i).padStart(2, "0")).map((h) => (
                <option key={h} value={h}>{h}시</option>
              ))}
            </select>
          </>
        )}
      </div>
      {scheduled && (
        <p style={{ margin: 0, fontSize: 12, color: past ? "#c00" : GOLD, fontWeight: 700 }}>
          {past
            ? "이미 지난 시각입니다. 이대로 저장하면 즉시 공개됩니다."
            : `${fmtKst(value)}에 자동 공개됩니다. 공개 전에는 사이트·검색·사이트맵 어디에도 보이지 않습니다. (매시 1분경 처리)`}
        </p>
      )}
    </div>
  );
}
