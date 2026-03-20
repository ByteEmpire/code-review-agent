import { useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip,
  ResponsiveContainer, CartesianGrid, Cell,
} from "recharts";
import { format, parseISO } from "date-fns";
import StatCard from "../components/StatCard";
import { StatusBadge, SeverityBadge } from "../components/StatusBadge";
import { getReviews, getStats, getHealth, triggerReview, exportReviewsCSV } from "../api/client";

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div style={{
      background: "var(--bg-elevated)", border: "1px solid var(--border-bright)",
      borderRadius: 6, padding: "8px 14px",
      fontFamily: "var(--font-mono)", fontSize: 12, color: "var(--text-primary)",
    }}>
      <div style={{ color: "var(--text-secondary)", marginBottom: 2 }}>{label}</div>
      <div style={{ fontWeight: 600 }}>{payload[0].value}</div>
    </div>
  );
};

export default function Dashboard() {
  const navigate = useNavigate();
  const [reviews, setReviews] = useState([]);
  const [stats, setStats] = useState(null);
  const [health, setHealth] = useState(null);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("all");
  const [trigger, setTrigger] = useState({ repo: "", pr: "", persona: "mentor", loading: false, msg: "", ok: false });

  const load = useCallback(async () => {
    try {
      const [r, s, h] = await Promise.all([getReviews({ limit: 50 }), getStats(), getHealth()]);
      setReviews(r); setStats(s); setHealth(h);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); const t = setInterval(load, 8000); return () => clearInterval(t); }, [load]);

  const handleTrigger = async () => {
    if (!trigger.repo || !trigger.pr) return;
    setTrigger(p => ({ ...p, loading: true, msg: "", ok: false }));
    try {
      const res = await triggerReview(trigger.repo, parseInt(trigger.pr), trigger.persona);
      setTrigger(p => ({ ...p, loading: false, ok: true, msg: `queued · review_id=${res.review_id}` }));
      setTimeout(load, 2000);
    } catch {
      setTrigger(p => ({ ...p, loading: false, ok: false, msg: "error · check repo and pr number" }));
    }
  };

  const filtered = filter === "all" ? reviews : reviews.filter(r => r.status === filter);

  const chartData = stats ? [
    { name: "critical", value: stats.total_critical, fill: "var(--red)" },
    { name: "warning", value: stats.total_warnings, fill: "var(--amber)" },
    { name: "suggestion", value: stats.total_suggestions, fill: "var(--blue)" },
  ] : [];

  if (loading) return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "100vh", fontFamily: "var(--font-mono)", color: "var(--text-muted)", fontSize: 13 }}>
      initializing...
    </div>
  );

  return (
    <div style={{ minHeight: "100vh", background: "var(--bg-base)" }}>

      {/* Top nav */}
      <nav style={{
        borderBottom: "1px solid var(--border)",
        padding: "0 32px",
        display: "flex", alignItems: "center", justifyContent: "space-between",
        height: 52, position: "sticky", top: 0,
        background: "rgba(10,11,14,0.92)", backdropFilter: "blur(12px)",
        zIndex: 100,
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div style={{
            width: 26, height: 26,
            border: "1px solid var(--accent)",
            borderRadius: 5,
            display: "flex", alignItems: "center", justifyContent: "center",
          }}>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" strokeWidth="2.5">
              <polyline points="16 18 22 12 16 6" /><polyline points="8 6 2 12 8 18" />
            </svg>
          </div>
          <span style={{ fontFamily: "var(--font-mono)", fontSize: 13, fontWeight: 600, color: "var(--text-primary)", letterSpacing: "0.02em" }}>
            code-review-agent
          </span>
          <span style={{ fontFamily: "var(--font-mono)", fontSize: 11, color: "var(--text-muted)" }}>v1.0.0</span>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          {/* Service indicators */}
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            {health && Object.entries(health.services)
              .filter(([k]) => k !== "ollama_models")
              .map(([k, v]) => (
                <div key={k} style={{ display: "flex", alignItems: "center", gap: 5 }}>
                  <span style={{
                    width: 6, height: 6, borderRadius: "50%",
                    background: v === "ok" ? "var(--accent)" : "var(--red)",
                    animation: v === "ok" ? "pulse-dot 2.5s ease-in-out infinite" : "none",
                  }} />
                  <span style={{ fontFamily: "var(--font-mono)", fontSize: 11, color: "var(--text-secondary)" }}>{k}</span>
                </div>
              ))}
          </div>
          <div style={{ width: 1, height: 16, background: "var(--border)" }} />
          <span
            onClick={() => navigate("/helpfulness")}
            style={{
              fontFamily: "var(--font-mono)", fontSize: 11,
              color: "var(--text-secondary)", cursor: "pointer",
              letterSpacing: "0.04em", transition: "color 0.15s",
            }}
            onMouseEnter={e => e.currentTarget.style.color = "var(--accent)"}
            onMouseLeave={e => e.currentTarget.style.color = "var(--text-secondary)"}
          >
            helpfulness →
          </span>
          <button onClick={load} style={{
            fontFamily: "var(--font-mono)", fontSize: 11, color: "var(--text-secondary)",
            background: "none", border: "none", cursor: "pointer", letterSpacing: "0.04em",
            padding: "4px 8px", borderRadius: 4,
            transition: "color 0.15s",
          }}
            onMouseEnter={e => e.currentTarget.style.color = "var(--accent)"}
            onMouseLeave={e => e.currentTarget.style.color = "var(--text-secondary)"}
          >
            ↻ sync
          </button>
        </div>
      </nav>

      <div style={{ maxWidth: 1280, margin: "0 auto", padding: "28px 32px" }}>

        {/* Stat cards */}
        {stats && (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0,1fr))", gap: 12, marginBottom: 24 }}>
            <StatCard index={0} label="total_reviews" value={stats.total_reviews} accent="var(--accent)" />
            <StatCard index={1} label="completed" value={stats.completed}
              sub={`${stats.failed} failed · ${stats.skipped} skipped`} accent="var(--accent)" />
            <StatCard index={2} label="avg_latency" value={`${(stats.avg_latency_ms / 1000).toFixed(1)}s`}
              sub="per review" accent="var(--amber)" />
            <StatCard index={3} label="issues_found" value={stats.total_critical + stats.total_warnings + stats.total_suggestions}
              sub={`${stats.total_critical} critical`} accent="var(--red)" />
          </div>
        )}

        {/* Middle row */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 340px", gap: 12, marginBottom: 24 }}>

          {/* Chart */}
          <div style={{
            background: "var(--bg-surface)", border: "1px solid var(--border)",
            borderRadius: 8, padding: "20px 24px",
          }}>
            <div style={{ fontFamily: "var(--font-mono)", fontSize: 11, color: "var(--text-muted)", letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 16 }}>
              issue_breakdown
            </div>
            <ResponsiveContainer width="100%" height={160}>
              <BarChart data={chartData} barSize={40}>
                <CartesianGrid strokeDasharray="2 4" vertical={false} stroke="var(--border)" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: "var(--text-muted)", fontFamily: "var(--font-mono)" }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: "var(--text-muted)", fontFamily: "var(--font-mono)" }} axisLine={false} tickLine={false} allowDecimals={false} />
                <Tooltip content={<CustomTooltip />} cursor={{ fill: "var(--bg-hover)" }} />
                <Bar dataKey="value" radius={[3, 3, 0, 0]}>
                  {chartData.map((e, i) => <Cell key={i} fill={e.fill} opacity={0.85} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Trigger panel */}
          <div style={{
            background: "var(--bg-surface)", border: "1px solid var(--border)",
            borderRadius: 8, padding: "20px 22px",
            display: "flex", flexDirection: "column", gap: 10,
          }}>
            <div style={{ fontFamily: "var(--font-mono)", fontSize: 11, color: "var(--text-muted)", letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 4 }}>
              trigger_review
            </div>

            {[
              { key: "repo", placeholder: "owner/repo", type: "text" },
              { key: "pr", placeholder: "pr_number", type: "number", min: "1" },
            ].map(({ key, placeholder, type, min }) => (
              <input key={key}
                type={type}
                min={min}
                placeholder={placeholder}
                value={trigger[key]}
                onChange={e => setTrigger(p => ({ ...p, [key]: e.target.value }))}
                style={{
                  background: "var(--bg-base)", border: "1px solid var(--border)",
                  borderRadius: 5, padding: "8px 12px",
                  fontFamily: "var(--font-mono)", fontSize: 12,
                  color: "var(--text-primary)", outline: "none", width: "100%",
                  transition: "border-color 0.15s",
                }}
                onFocus={e => e.target.style.borderColor = "var(--accent)"}
                onBlur={e => e.target.style.borderColor = "var(--border)"}
              />
            ))}

            <select
              value={trigger.persona}
              onChange={e => setTrigger(p => ({ ...p, persona: e.target.value }))}
              style={{
                background: "var(--bg-base)", border: "1px solid var(--border)",
                borderRadius: 5, padding: "8px 12px",
                fontFamily: "var(--font-mono)", fontSize: 12,
                color: "var(--text-primary)", outline: "none", width: "100%",
                cursor: "pointer",
              }}
            >
              <option value="mentor">mentor</option>
              <option value="strict">strict</option>
              <option value="security">security</option>
            </select>

            <button
              onClick={handleTrigger}
              disabled={trigger.loading || !trigger.repo || !trigger.pr}
              style={{
                background: trigger.loading ? "var(--bg-elevated)" : "var(--accent-dim)",
                border: `1px solid ${trigger.loading ? "var(--border)" : "var(--accent)"}`,
                color: trigger.loading ? "var(--text-muted)" : "var(--accent)",
                borderRadius: 5, padding: "9px 0",
                fontFamily: "var(--font-mono)", fontSize: 12, fontWeight: 600,
                cursor: trigger.loading ? "not-allowed" : "pointer",
                letterSpacing: "0.04em", transition: "all 0.15s",
                width: "100%",
              }}
            >
              {trigger.loading ? "queuing..." : "$ run --review"}
            </button>

            {trigger.msg && (
              <div style={{
                fontFamily: "var(--font-mono)", fontSize: 11,
                color: trigger.ok ? "var(--accent)" : "var(--red)",
                letterSpacing: "0.02em", paddingTop: 2,
              }}>
                {trigger.ok ? "✓" : "✗"} {trigger.msg}
              </div>
            )}
          </div>
        </div>

        {/* Reviews table */}
        <div style={{
          background: "var(--bg-surface)", border: "1px solid var(--border)",
          borderRadius: 8, overflow: "hidden",
        }}>
          {/* Table header */}
          <div style={{
            padding: "14px 24px",
            borderBottom: "1px solid var(--border)",
            display: "flex", alignItems: "center", justifyContent: "space-between",
          }}>
            <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
              <span style={{ fontFamily: "var(--font-mono)", fontSize: 11, color: "var(--text-muted)", letterSpacing: "0.08em", textTransform: "uppercase" }}>
                recent_reviews
              </span>
              <button
                onClick={() => exportReviewsCSV()}
                style={{
                  fontFamily: "var(--font-mono)", fontSize: 11,
                  color: "var(--text-secondary)", background: "transparent",
                  border: "1px solid var(--border)", borderRadius: 4,
                  padding: "3px 10px", cursor: "pointer",
                  letterSpacing: "0.04em", transition: "all 0.15s",
                }}
                onMouseEnter={e => {
                  e.currentTarget.style.color = "var(--accent)";
                  e.currentTarget.style.borderColor = "var(--accent)";
                }}
                onMouseLeave={e => {
                  e.currentTarget.style.color = "var(--text-secondary)";
                  e.currentTarget.style.borderColor = "var(--border)";
                }}
              >
                ↓ export csv
              </button>
            </div>
            <div style={{ display: "flex", gap: 4 }}>
              {["all", "completed", "pending", "failed"].map(s => (
                <button key={s} onClick={() => setFilter(s)} style={{
                  fontFamily: "var(--font-mono)", fontSize: 11,
                  padding: "3px 10px", borderRadius: 3,
                  border: "1px solid",
                  borderColor: filter === s ? "var(--accent)" : "var(--border)",
                  background: filter === s ? "var(--accent-dim)" : "transparent",
                  color: filter === s ? "var(--accent)" : "var(--text-muted)",
                  cursor: "pointer", letterSpacing: "0.03em",
                  transition: "all 0.15s",
                }}>
                  {s}
                </button>
              ))}
            </div>
          </div>

          {/* Column headers */}
          <div style={{
            display: "grid",
            gridTemplateColumns: "80px 1fr 130px 220px 90px 110px",
            padding: "8px 24px",
            borderBottom: "1px solid var(--border)",
          }}>
            {["pr", "repository", "status", "issues", "latency", "date"].map(h => (
              <span key={h} style={{
                fontFamily: "var(--font-mono)", fontSize: 10,
                color: "var(--text-muted)", letterSpacing: "0.08em", textTransform: "uppercase",
              }}>{h}</span>
            ))}
          </div>

          {/* Rows */}
          {filtered.length === 0 ? (
            <div style={{ padding: "48px 24px", textAlign: "center", fontFamily: "var(--font-mono)", fontSize: 12, color: "var(--text-muted)" }}>
              no reviews found
            </div>
          ) : filtered.map((r, i) => (
            <div key={r.id}
              onClick={() => navigate(`/review/${r.id}`)}
              style={{
                display: "grid",
                gridTemplateColumns: "80px 1fr 130px 220px 90px 110px",
                padding: "13px 24px",
                borderBottom: i < filtered.length - 1 ? "1px solid var(--border)" : "none",
                cursor: "pointer",
                transition: "background 0.1s",
                animation: `fadeUp 0.3s ease both`,
                animationDelay: `${i * 30}ms`,
              }}
              onMouseEnter={e => e.currentTarget.style.background = "var(--bg-hover)"}
              onMouseLeave={e => e.currentTarget.style.background = "transparent"}
            >
              <span style={{ fontFamily: "var(--font-mono)", fontSize: 13, fontWeight: 600, color: "var(--accent)", alignSelf: "center" }}>
                #{r.pr_id}
              </span>

              <div style={{ alignSelf: "center", minWidth: 0 }}>
                <div style={{ fontFamily: "var(--font-mono)", fontSize: 12, color: "var(--text-primary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {r.repo_full_name}
                </div>
                {r.pr_title && (
                  <div style={{ fontFamily: "var(--font-sans)", fontSize: 11, color: "var(--text-muted)", marginTop: 2, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {r.pr_title.slice(0, 55)}
                  </div>
                )}
              </div>

              <div style={{ alignSelf: "center" }}>
                <StatusBadge status={r.status} />
              </div>

              <div style={{ display: "flex", gap: 4, alignItems: "center", flexWrap: "wrap", alignSelf: "center" }}>
                <SeverityBadge severity="critical" count={r.critical_count} />
                <SeverityBadge severity="warning" count={r.warning_count} />
                <SeverityBadge severity="suggestion" count={r.suggestion_count} />
                {!r.critical_count && !r.warning_count && !r.suggestion_count && (
                  <span style={{ fontFamily: "var(--font-mono)", fontSize: 11, color: "var(--text-muted)" }}>—</span>
                )}
              </div>

              <span style={{ fontFamily: "var(--font-mono)", fontSize: 12, color: "var(--text-secondary)", alignSelf: "center" }}>
                {r.latency_ms > 0 ? `${(r.latency_ms / 1000).toFixed(1)}s` : "—"}
              </span>

              <span style={{ fontFamily: "var(--font-mono)", fontSize: 11, color: "var(--text-muted)", alignSelf: "center" }}>
                {r.created_at ? format(parseISO(r.created_at), "MMM d, HH:mm") : "—"}
              </span>
            </div>
          ))}
        </div>

        {/* Footer */}
        <div style={{ marginTop: 20, textAlign: "center", fontFamily: "var(--font-mono)", fontSize: 10, color: "var(--text-muted)", letterSpacing: "0.06em" }}>
          code-review-agent · ollama + langgraph + fastapi · auto-refresh every 8s
        </div>
      </div>
    </div>
  );
}