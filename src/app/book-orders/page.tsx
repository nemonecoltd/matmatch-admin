"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useSession, signIn } from "next-auth/react";

const BLUE = "#4a9eff";
const GOLD = "#D4AF37";

interface Order {
  id: string;
  user_id: string;
  product_id: string;
  amount: number;
  status: string;
  method: string | null;
  approved_at: string | null;
  refunded_at: string | null;
  refund_amount: number;
  receipt_url: string | null;
  created_at: string;
  first_accessed_at: string | null;
}

const STATUS_LABEL: Record<string, string> = {
  paid: "결제완료", refunded: "환불", pending: "대기", confirming: "확인중", failed: "실패", expired: "만료",
};
const STATUS_COLOR: Record<string, string> = {
  paid: "#27c93f", refunded: "#e0a800", pending: "#888", confirming: "#4a9eff", failed: "#ff6b6b", expired: "#555",
};
const FILTERS = ["", "paid", "pending", "confirming", "failed", "refunded"];

const fmt = (s: string | null) =>
  s ? new Date(s).toLocaleString("ko-KR", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" }) : "-";

export default function BookOrders() {
  const { data: session, status } = useSession();
  const [items, setItems] = useState<Order[]>([]);
  const [filter, setFilter] = useState("");
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState("");
  // 정책 밖 환불 확인(브라우저 confirm 대신 화면 안에서): 첫 요청이 409 경고를 받으면 여기에 담아 두고 한 번 더 누르게 한다
  const [warn, setWarn] = useState<{ id: string; warnings: string[] } | null>(null);

  const load = useCallback(() => {
    const qs = new URLSearchParams();
    if (filter) qs.set("status", filter);
    if (q.trim()) qs.set("q", q.trim());
    fetch(`/api/book-orders?${qs.toString()}`)
      .then((r) => r.json())
      .then((d) => setItems(Array.isArray(d) ? d : []))
      .catch(() => setItems([]))
      .finally(() => setLoading(false));
  }, [filter, q]);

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

  const refund = async (id: string, force: boolean) => {
    setBusy(id);
    setMsg("");
    try {
      const res = await fetch(`/api/book-orders/${encodeURIComponent(id)}/refund?reason=${encodeURIComponent("관리자 환불")}&force=${force}`, { method: "POST" });
      const body = await res.json().catch(() => ({}));
      if (res.status === 409 && body?.detail?.warnings) {
        setWarn({ id, warnings: body.detail.warnings });
        return;
      }
      if (!res.ok) throw new Error(typeof body?.detail === "string" ? body.detail : body?.detail?.message || `HTTP ${res.status}`);
      setWarn(null);
      setMsg(`환불 처리됨: ${id}`);
      load();
    } catch (e) {
      setMsg(`환불 실패: ${e instanceof Error ? e.message : e}`);
    } finally {
      setBusy(null);
    }
  };

  const regrant = async (id: string) => {
    setBusy(id);
    setMsg("");
    try {
      const res = await fetch(`/api/book-orders/${encodeURIComponent(id)}/regrant`, { method: "POST" });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(typeof body?.detail === "string" ? body.detail : `HTTP ${res.status}`);
      setMsg(`권한 재처리 완료: ${id}`);
      load();
    } catch (e) {
      setMsg(`재처리 실패: ${e instanceof Error ? e.message : e}`);
    } finally {
      setBusy(null);
    }
  };

  const btn = (color: string) => ({
    background: "transparent", border: `1px solid ${color}`, borderRadius: 6, padding: "0.25rem 0.7rem",
    color, fontSize: "0.75rem", cursor: "pointer", fontWeight: 700,
  } as const);

  return (
    <div style={{ minHeight: "100vh", background: "#0c0c0c", color: "#eee", padding: "2rem 1.2rem" }}>
      <div style={{ maxWidth: 1100, margin: "0 auto" }}>
        <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12, marginBottom: 20 }}>
          <h1 style={{ fontSize: "1.4rem", fontWeight: 900, color: GOLD, margin: 0 }}>BOOK ORDERS</h1>
          <Link href="/" style={{ color: BLUE, fontSize: "0.85rem" }}>← 홈</Link>
        </header>

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 14 }}>
          {FILTERS.map((f) => (
            <button key={f || "all"} onClick={() => setFilter(f)} style={{ ...btn(filter === f ? GOLD : "#666"), background: filter === f ? "#D4AF3722" : "transparent" }}>
              {f ? STATUS_LABEL[f] : "전체"}
            </button>
          ))}
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && load()}
            placeholder="주문번호·회원ID·결제키 검색"
            style={{ flex: 1, minWidth: 200, background: "#161616", border: "1px solid #333", borderRadius: 6, padding: "0.35rem 0.7rem", color: "#eee", fontSize: "0.8rem" }}
          />
        </div>

        {msg && <p style={{ color: msg.includes("실패") ? "#ff6b6b" : "#27c93f", fontSize: "0.85rem" }}>{msg}</p>}
        {loading ? <p style={{ color: "#777" }}>불러오는 중…</p> : items.length === 0 ? <p style={{ color: "#777" }}>주문이 없습니다.</p> : (
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.8rem" }}>
              <thead>
                <tr style={{ color: "#888", textAlign: "left", borderBottom: "1px solid #333" }}>
                  {["상태", "주문번호", "회원", "금액", "결제", "열람 시작", "작업"].map((h) => <th key={h} style={{ padding: "0.5rem 0.4rem", fontWeight: 600 }}>{h}</th>)}
                </tr>
              </thead>
              <tbody>
                {items.map((o) => (
                  <tr key={o.id} style={{ borderBottom: "1px solid #1d1d1d", verticalAlign: "top" }}>
                    <td style={{ padding: "0.5rem 0.4rem", color: STATUS_COLOR[o.status] || "#aaa", fontWeight: 700, whiteSpace: "nowrap" }}>{STATUS_LABEL[o.status] || o.status}</td>
                    <td style={{ padding: "0.5rem 0.4rem", fontFamily: "monospace", fontSize: "0.72rem", wordBreak: "break-all" }}>{o.id}</td>
                    <td style={{ padding: "0.5rem 0.4rem", fontFamily: "monospace", fontSize: "0.72rem", color: "#999" }}>{o.user_id.slice(0, 8)}…</td>
                    <td style={{ padding: "0.5rem 0.4rem", whiteSpace: "nowrap" }}>{o.amount.toLocaleString()}원{o.refund_amount ? ` (환불 ${o.refund_amount.toLocaleString()})` : ""}</td>
                    <td style={{ padding: "0.5rem 0.4rem", whiteSpace: "nowrap", color: "#999" }}>{fmt(o.approved_at || o.created_at)}{o.method ? ` · ${o.method}` : ""}</td>
                    <td style={{ padding: "0.5rem 0.4rem", whiteSpace: "nowrap", color: o.first_accessed_at ? "#e0a800" : "#555" }}>{o.first_accessed_at ? fmt(o.first_accessed_at) : "미열람"}</td>
                    <td style={{ padding: "0.5rem 0.4rem" }}>
                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                        {o.status === "paid" && <button disabled={busy === o.id} onClick={() => refund(o.id, false)} style={btn("#ff6b6b")}>환불</button>}
                        {o.status === "paid" && <button disabled={busy === o.id} onClick={() => regrant(o.id)} style={btn(BLUE)}>권한 재처리</button>}
                        {(o.status === "pending" || o.status === "confirming") && <button disabled={busy === o.id} onClick={() => regrant(o.id)} style={btn(BLUE)}>토스 조회·반영</button>}
                        {o.receipt_url && <a href={o.receipt_url} target="_blank" rel="noopener noreferrer" style={{ ...btn("#888"), textDecoration: "none" }}>영수증</a>}
                      </div>
                      {warn?.id === o.id && (
                        <div style={{ marginTop: 8, padding: 8, border: "1px solid #e0a800", borderRadius: 6, color: "#e0a800" }}>
                          {warn.warnings.map((w) => <div key={w}>⚠ {w}</div>)}
                          <div style={{ marginTop: 6, display: "flex", gap: 6 }}>
                            <button onClick={() => refund(o.id, true)} style={btn("#ff6b6b")}>그래도 환불</button>
                            <button onClick={() => setWarn(null)} style={btn("#888")}>취소</button>
                          </div>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
