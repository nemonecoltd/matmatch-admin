"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useSession, signIn } from "next-auth/react";

const BLUE = "#4a9eff";
const GOLD = "#D4AF37";

interface Cand {
  keyword: string;
  total: number;
  pc: number;
  mobile: number;
  comp: string | null;
  first_seen: string;
}
interface Recent {
  keyword: string;
  status: string;
  done_by: string | null;
  at: string;
}
interface Counts {
  manual: number;
  auto: number;
  open: number;
  done: number;
  skip: number;
  candidates: number;
  last_measured: string | null;
  seeds_left: number;
}

const COMP_COLOR: Record<string, string> = { 낮음: "#27c93f", 중간: "#e0a800" };

// 미식(맛매치 글감, 매일 갱신)·식물(식물 매거진 글감 — 정원·식물 키우기·조경, 매주 월요일 갱신) 두 레이더를 한 화면에서 전환한다(2026-12-14).
type Domain = "food" | "plant";
const DOMAIN: Record<Domain, { api: string; label: string; sub: string; criteria: string; manualHelp: string; placeholder: string }> = {
  food: {
    api: "/api/keyword-radar",
    label: "미식",
    sub: "미식 글감 후보 · 네이버 월 검색 수 · 매일 갱신",
    criteria: "기준: 월 검색 400~30,000회 · 광고 경쟁 '낮음'(직접 추가한 키워드는 예외) · 월 검색 큰 순.",
    manualHelp: "직접 고른 음식명입니다(초기 목록 + 아래에서 추가한 것).",
    placeholder: "예: 슈니첼, 타진, 락사",
  },
  plant: {
    api: "/api/plant-radar",
    label: "식물",
    sub: "식물 매거진 글감 후보 · 정원·식물 키우기·조경 · 매주 월요일 갱신",
    criteria: "기준: 월 검색 400~30,000회 · 광고 경쟁 '낮음·중간'(원예는 쇼핑 광고가 많아 '낮음'만으로는 후보가 거의 없음) · 월 검색 큰 순. 먹거리·쇼핑·선물(꽃다발) 관련어는 걸러집니다.",
    manualHelp: "식물 서비스의 식물 이름과 정원·텃밭·조경 용어입니다(초기 목록 + 아래에서 추가한 것). 먹거리로 더 많이 검색되는 작물은 '…키우기' 형태로 자동 탭에 있습니다.",
    placeholder: "예: 몬스테라 분갈이, 겨울 베란다 월동",
  },
};

export default function KeywordRadar() {
  const { data: session, status } = useSession();
  const [items, setItems] = useState<Cand[]>([]);
  const [counts, setCounts] = useState<Counts | null>(null);
  const [recent, setRecent] = useState<Recent[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState("");
  const [tier, setTier] = useState<"manual" | "auto">("manual");
  const [domain, setDomain] = useState<Domain>("food");
  const D = DOMAIN[domain];

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("domain") === "plant") setDomain("plant");
  }, []);

  const switchDomain = (d: Domain) => {
    setDomain(d);
    setAddResult([]);
    setMsg("");
    const u = new URL(window.location.href);
    if (d === "plant") u.searchParams.set("domain", "plant");
    else u.searchParams.delete("domain");
    window.history.replaceState(null, "", u.toString());
  };
  const [addText, setAddText] = useState("");
  const [addResult, setAddResult] = useState<{ keyword: string; total: number; comp: string | null; measured: boolean }[]>([]);

  const load = useCallback(() => {
    fetch(`${D.api}?limit=20&tier=${tier}`)
      .then((r) => r.json())
      .then((d) => {
        setItems(Array.isArray(d.items) ? d.items : []);
        setCounts(d.counts ?? null);
        setRecent(Array.isArray(d.recent) ? d.recent : []);
      })
      .catch(() => setItems([]))
      .finally(() => setLoading(false));
  }, [tier, D.api]);

  useEffect(() => {
    if (status === "authenticated") {
      setLoading(true);
      load();
    }
  }, [status, load]);

  useEffect(() => {
    if (status === "loading") return;
    if (!session) signIn("google");
  }, [session, status]);

  const setStatus = async (keyword: string, next: "done" | "skip" | "open") => {
    setBusy(keyword);
    try {
      const res = await fetch(`${D.api}/status`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ keyword, status: next }),
      });
      if (!res.ok) throw new Error(await res.text());
      load();
    } catch (e) {
      setMsg(`처리 실패: ${e instanceof Error ? e.message : e}`);
    } finally {
      setBusy(null);
    }
  };

  const addKeywords = async () => {
    const list = addText.split(/[,\n]/).map((k) => k.trim()).filter(Boolean);
    if (list.length === 0) return;
    setBusy("__add");
    setMsg("");
    try {
      const res = await fetch(`${D.api}/add`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ keywords: list }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.detail || "추가 실패");
      setAddResult(d.results ?? []);
      setAddText("");
      load();
    } catch (e) {
      setMsg(`추가 실패: ${e instanceof Error ? e.message : e}`);
    } finally {
      setBusy(null);
    }
  };

  const runNow = async () => {
    setBusy("__run");
    try {
      const res = await fetch(`${D.api}/run`, { method: "POST" });
      const d = await res.json();
      setMsg(d.started ? "갱신을 시작했습니다. 1~2분 뒤 새로고침하면 반영됩니다." : d.detail || "이미 실행 중입니다.");
    } catch {
      setMsg("갱신 요청에 실패했습니다.");
    } finally {
      setBusy(null);
    }
  };

  if (status === "loading" || !session) {
    return (
      <div style={{ minHeight: "100vh", background: "#0c0c0c", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <p style={{ color: GOLD, fontStyle: "italic", letterSpacing: "0.2em" }}>{status === "loading" ? "Authenticating..." : "Access Denied. Please sign in as an admin."}</p>
      </div>
    );
  }

  const btn = (color: string): React.CSSProperties => ({
    background: "transparent", border: `1.5px solid ${color}`, borderRadius: 8, padding: "0.35rem 0.8rem", color, fontWeight: 700, fontSize: 12, cursor: "pointer",
  });

  return (
    <div style={{ fontFamily: "'Georgia', serif", background: "#e8e8e8", minHeight: "100vh", padding: "2rem" }}>
      <header style={{ background: "#0c0c0c", borderBottom: `4px solid ${BLUE}`, borderRadius: "16px 16px 0 0", padding: "1.25rem 1.75rem", display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "1rem" }}>
        <div>
          <h1 style={{ color: "#fff", fontSize: 32, fontWeight: 900, fontStyle: "italic", letterSpacing: "-0.05em", margin: 0, lineHeight: 1 }}>Keyword Radar.</h1>
          <p style={{ color: BLUE, fontSize: 10, letterSpacing: "0.28em", textTransform: "uppercase", margin: "0.4rem 0 0" }}>{D.sub}</p>
        </div>
        <div style={{ display: "flex", gap: "0.75rem" }}>
          <button onClick={runNow} disabled={busy === "__run"} style={{ ...btn(BLUE), padding: "0.6rem 1.2rem" }}>지금 갱신</button>
          <Link href="/"><button style={{ ...btn("#ccc"), padding: "0.6rem 1.2rem" }}>BACK TO HOME</button></Link>
        </div>
      </header>

      <main style={{ background: "#f5f5f0", borderRadius: "0 0 16px 16px", padding: "2rem", boxShadow: "0 8px 40px rgba(0,0,0,0.18)" }}>
        {counts && (
          <p style={{ fontSize: 12, color: "#555", marginBottom: "1rem", lineHeight: 1.7 }}>
            후보 {counts.candidates.toLocaleString()}개 · 작성함 {counts.done} · 제외 {counts.skip} · 확장 대기 {counts.seeds_left.toLocaleString()}
            {counts.last_measured ? ` · 마지막 측정 ${counts.last_measured}` : ""}
            <br />
            {D.criteria} 맛매치 글 제목에 키워드가 들어가면 자동으로 &apos;작성함&apos; 처리됩니다. 광고 경쟁은 유료 광고(파워링크) 입찰 경쟁이며 글 순위 경쟁이 아닙니다.
          </p>
        )}
        {msg && <p style={{ fontSize: 13, color: "#a33", marginBottom: "1rem" }}>{msg}</p>}

        <div style={{ display: "flex", gap: "0.5rem", marginBottom: "1rem", flexWrap: "wrap" }}>
          {(["food", "plant"] as const).map((d) => (
            <button key={d} onClick={() => switchDomain(d)} style={{ background: domain === d ? "#1a1a1a" : "transparent", color: domain === d ? "#fff" : "#555", border: `1.5px solid ${domain === d ? "#1a1a1a" : "#bbb"}`, borderRadius: 8, padding: "0.45rem 1.3rem", fontWeight: 800, fontSize: 14, cursor: "pointer" }}>
              {d === "food" ? "🍽 미식" : "🌿 식물"}
            </button>
          ))}
        </div>

        <div style={{ display: "flex", gap: "0.5rem", marginBottom: "1rem", flexWrap: "wrap" }}>
          {([["manual", "수동", counts?.manual], ["auto", "자동(연관 확장)", counts?.auto]] as const).map(([k, label, n]) => (
            <button key={k} onClick={() => setTier(k)} style={{ background: tier === k ? BLUE : "transparent", color: tier === k ? "#fff" : "#555", border: `1.5px solid ${tier === k ? BLUE : "#bbb"}`, borderRadius: 999, padding: "0.4rem 1.1rem", fontWeight: 700, fontSize: 13, cursor: "pointer" }}>
              {label}{typeof n === "number" ? ` ${n.toLocaleString()}` : ""}
            </button>
          ))}
        </div>

        {tier === "manual" && (
          <div style={{ border: "1.5px dashed #bbb", borderRadius: 8, padding: "1rem 1.25rem", marginBottom: "1.25rem" }}>
            <p style={{ fontSize: 12, color: "#666", marginBottom: "0.6rem", lineHeight: 1.6 }}>
              {D.manualHelp} 키워드를 쉼표나 줄바꿈으로 구분해 한 번에 20개까지 넣으면 네이버 월 검색 수를 재서 추가합니다. 추가한 키워드는 검색 수·경쟁과 상관없이 이 탭에 항상 보이고, 연관 키워드도 함께 가져옵니다.
            </p>
            <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
              <input
                value={addText}
                onChange={(e) => setAddText(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") addKeywords(); }}
                placeholder={D.placeholder}
                style={{ flex: "1 1 260px", background: "#fff", border: "1.5px solid #ccc", borderRadius: 8, padding: "0.55rem 0.8rem", fontSize: 14 }}
              />
              <button onClick={addKeywords} disabled={busy === "__add" || !addText.trim()} style={{ ...btn(BLUE), padding: "0.55rem 1.2rem" }}>
                {busy === "__add" ? "측정 중..." : "추가"}
              </button>
            </div>
            {addResult.length > 0 && (
              <p style={{ fontSize: 12, color: "#444", marginTop: "0.6rem", lineHeight: 1.7 }}>
                {addResult.map((r) => `${r.keyword} ${r.measured ? `월 ${r.total.toLocaleString()}회·경쟁 ${r.comp ?? "-"}` : "측정값 없음(검색 수 매우 적음)"}`).join("  /  ")}
              </p>
            )}
          </div>
        )}

        <div style={{ border: `1.5px solid ${BLUE}`, borderRadius: 8, padding: "1.25rem", marginBottom: "1.5rem", overflowX: "auto" }}>
          <h3 style={{ fontSize: 13, fontWeight: 700, letterSpacing: "0.1em", color: "#1a1a1a", marginBottom: "1rem", textTransform: "uppercase" }}>TOP 20 · {D.label} · {tier === "manual" ? "수동" : "자동"}</h3>
          {loading ? (
            <p style={{ textAlign: "center", color: "#999", fontStyle: "italic", padding: "40px" }}>Fetching Database...</p>
          ) : items.length === 0 ? (
            <p style={{ textAlign: "center", color: "#999", padding: "40px" }}>{tier === "manual" ? "후보가 없습니다. 위에서 키워드를 추가해 보세요." : "후보가 없습니다."}</p>
          ) : (
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14 }}>
              <thead>
                <tr style={{ textAlign: "left", color: "#888", fontSize: 11, letterSpacing: "0.1em" }}>
                  <th style={{ padding: "0.4rem" }}>#</th>
                  <th>키워드</th>
                  <th style={{ textAlign: "right" }}>월 검색</th>
                  <th style={{ textAlign: "right" }}>PC / 모바일</th>
                  <th style={{ textAlign: "center" }}>경쟁</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {items.map((c, i) => (
                  <tr key={c.keyword} style={{ borderTop: "1px solid #ddd" }}>
                    <td style={{ padding: "0.55rem 0.4rem", color: "#999" }}>{i + 1}</td>
                    <td>
                      <a href={`https://search.naver.com/search.naver?query=${encodeURIComponent(c.keyword)}`} target="_blank" rel="noopener noreferrer" style={{ color: "#1a1a1a", fontWeight: 700, textDecoration: "none" }}>
                        {c.keyword}
                      </a>
                    </td>
                    <td style={{ textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{c.total.toLocaleString()}</td>
                    <td style={{ textAlign: "right", color: "#888", fontSize: 12, fontVariantNumeric: "tabular-nums" }}>{c.pc.toLocaleString()} / {c.mobile.toLocaleString()}</td>
                    <td style={{ textAlign: "center", color: COMP_COLOR[c.comp ?? ""] ?? "#888", fontWeight: 700, fontSize: 12 }}>{c.comp ?? "-"}</td>
                    <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                      <button disabled={busy === c.keyword} onClick={() => setStatus(c.keyword, "done")} style={{ ...btn("#27c93f"), marginRight: 6 }}>작성함</button>
                      <button disabled={busy === c.keyword} onClick={() => setStatus(c.keyword, "skip")} style={btn("#999")}>제외</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {recent.length > 0 && (
          <div style={{ border: "1.5px solid #ccc", borderRadius: 8, padding: "1rem 1.25rem" }}>
            <h3 style={{ fontSize: 12, fontWeight: 700, letterSpacing: "0.1em", color: "#555", marginBottom: "0.6rem" }}>RECENTLY CHECKED</h3>
            {recent.map((r) => (
              <div key={r.keyword} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "0.3rem 0", fontSize: 13, color: "#444" }}>
                <span>
                  {r.keyword} <span style={{ color: "#999", fontSize: 11 }}>· {r.status === "done" ? (r.done_by === "auto" ? "자동 작성함" : "작성함") : "제외"} · {r.at}</span>
                </span>
                <button disabled={busy === r.keyword} onClick={() => setStatus(r.keyword, "open")} style={{ ...btn("#888"), padding: "0.15rem 0.6rem" }}>되돌리기</button>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
