import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getHelpfulness } from "../api/client";

export default function Helpfulness() {
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getHelpfulness().then(setData).finally(() => setLoading(false));
  }, []);

  if (loading) return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "100vh", fontFamily: "var(--font-mono)", color: "var(--text-muted)", fontSize: 13 }}>
      loading...
    </div>
  );

  const score = data?.helpfulness_score;

  const scoreColor = score === null ? "var(--text-muted)"
    : score >= 75 ? "var(--accent)"
    : score >= 50 ? "var(--amber)"
    : "var(--red)";

  return (
    <div style={{ minHeight: "100vh", background: "var(--bg-base)" }}>
      <nav style={{
        borderBottom: "1px solid var(--border)", padding: "0 32px",
        display: "flex", alignItems: "center", gap: 14, height: 52,
        position: "sticky", top: 0,
        background: "rgba(10,11,14,0.92)", backdropFilter: "blur(12px)", zIndex: 100,
      }}>
        <button onClick={() => navigate("/")} style={{
          fontFamily: "var(--font-mono)", fontSize: 11, color: "var(--text-secondary)",
          background: "none", border: "none", cursor: "pointer",
          letterSpacing: "0.04em", transition: "color 0.15s", padding: 0,
        }}
        onMouseEnter={e => e.currentTarget.style.color = "var(--accent)"}
        onMouseLeave={e => e.currentTarget.style.color = "var(--text-secondary)"}
        >
          ← dashboard
        </button>
        <span style={{ color: "var(--border-bright)" }}>/</span>
        <span style={{ fontFamily: "var(--font-mono)", fontSize: 12, fontWeight: 600, color: "var(--accent)" }}>
          helpfulness_score
        </span>
      </nav>

      <div style={{ maxWidth: 800, margin: "0 auto", padding: "28px 32px" }}>

        {/* Score hero */}
        <div style={{
          background: "var(--bg-surface)", border: "1px solid var(--border)",
          borderRadius: 8, padding: "32px 36px", marginBottom: 16,
          display: "flex", alignItems: "center", justifyContent: "space-between",
          animation: "fadeUp 0.3s ease both",
        }}>
          <div>
            <div style={{ fontFamily: "var(--font-mono)", fontSize: 10, color: "var(--text-muted)", letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 10 }}>
              overall_helpfulness_score
            </div>
            <div style={{ fontFamily: "var(--font-mono)", fontSize: 56, fontWeight: 600, color: scoreColor, lineHeight: 1 }}>
              {score !== null ? `${score}%` : "—"}
            </div>
            <div style={{ fontFamily: "var(--font-mono)", fontSize: 11, color: "var(--text-muted)", marginTop: 10 }}>
              based on {data?.total_feedback || 0} feedback submissions
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 12, minWidth: 140 }}>
            {[
              { label: "upvotes",   value: data?.upvotes   || 0, color: "var(--accent)" },
              { label: "downvotes", value: data?.downvotes || 0, color: "var(--red)"    },
            ].map(({ label, value, color }) => (
              <div key={label} style={{
                background: "var(--bg-elevated)", border: "1px solid var(--border)",
                borderRadius: 6, padding: "12px 16px",
              }}>
                <div style={{ fontFamily: "var(--font-mono)", fontSize: 10, color: "var(--text-muted)", letterSpacing: "0.06em", marginBottom: 4 }}>{label}</div>
                <div style={{ fontFamily: "var(--font-mono)", fontSize: 22, fontWeight: 600, color }}>{value}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Score bar */}
        {score !== null && (
          <div style={{
            background: "var(--bg-surface)", border: "1px solid var(--border)",
            borderRadius: 8, padding: "18px 22px", marginBottom: 16,
            animation: "fadeUp 0.3s ease 0.05s both",
          }}>
            <div style={{ fontFamily: "var(--font-mono)", fontSize: 10, color: "var(--text-muted)", letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 10 }}>
              score_breakdown
            </div>
            <div style={{ height: 8, background: "var(--bg-elevated)", borderRadius: 4, overflow: "hidden" }}>
              <div style={{
                height: "100%", width: `${score}%`,
                background: scoreColor,
                borderRadius: 4,
                transition: "width 0.8s ease",
              }}/>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", marginTop: 6 }}>
              <span style={{ fontFamily: "var(--font-mono)", fontSize: 10, color: "var(--text-muted)" }}>0%</span>
              <span style={{ fontFamily: "var(--font-mono)", fontSize: 10, color: scoreColor }}>{score}%</span>
              <span style={{ fontFamily: "var(--font-mono)", fontSize: 10, color: "var(--text-muted)" }}>100%</span>
            </div>
          </div>
        )}

        {/* Per-repo breakdown */}
        {data?.by_repo?.length > 0 && (
          <div style={{
            background: "var(--bg-surface)", border: "1px solid var(--border)",
            borderRadius: 8, overflow: "hidden", marginBottom: 16,
            animation: "fadeUp 0.3s ease 0.1s both",
          }}>
            <div style={{ padding: "14px 22px", borderBottom: "1px solid var(--border)" }}>
              <span style={{ fontFamily: "var(--font-mono)", fontSize: 10, color: "var(--text-muted)", letterSpacing: "0.08em", textTransform: "uppercase" }}>
                per_repo_score
              </span>
            </div>
            {data.by_repo.map((r, i) => (
              <div key={i} style={{
                padding: "14px 22px",
                borderBottom: i < data.by_repo.length - 1 ? "1px solid var(--border)" : "none",
                display: "flex", alignItems: "center", gap: 16,
              }}>
                <span style={{ fontFamily: "var(--font-mono)", fontSize: 12, color: "var(--text-primary)", minWidth: 200 }}>{r.repo}</span>
                <div style={{ flex: 1, height: 4, background: "var(--bg-elevated)", borderRadius: 2, overflow: "hidden" }}>
                  <div style={{ height: "100%", width: `${r.score}%`, background: r.score >= 75 ? "var(--accent)" : r.score >= 50 ? "var(--amber)" : "var(--red)", borderRadius: 2 }}/>
                </div>
                <span style={{ fontFamily: "var(--font-mono)", fontSize: 12, color: "var(--text-secondary)", minWidth: 40, textAlign: "right" }}>{r.score}%</span>
                <span style={{ fontFamily: "var(--font-mono)", fontSize: 11, color: "var(--text-muted)", minWidth: 60, textAlign: "right" }}>{r.ups}/{r.total} up</span>
              </div>
            ))}
          </div>
        )}

        {/* Recent comments */}
        {data?.recent_comments?.length > 0 && (
          <div style={{
            background: "var(--bg-surface)", border: "1px solid var(--border)",
            borderRadius: 8, overflow: "hidden",
            animation: "fadeUp 0.3s ease 0.15s both",
          }}>
            <div style={{ padding: "14px 22px", borderBottom: "1px solid var(--border)" }}>
              <span style={{ fontFamily: "var(--font-mono)", fontSize: 10, color: "var(--text-muted)", letterSpacing: "0.08em", textTransform: "uppercase" }}>
                recent_comments
              </span>
            </div>
            {data.recent_comments.map((c, i) => (
              <div key={i} style={{
                padding: "14px 22px",
                borderBottom: i < data.recent_comments.length - 1 ? "1px solid var(--border)" : "none",
              }}>
                <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 6 }}>
                  <span style={{
                    fontFamily: "var(--font-mono)", fontSize: 11,
                    color: c.vote === "up" ? "var(--accent)" : "var(--red)",
                    background: c.vote === "up" ? "var(--accent-dim)" : "var(--red-dim)",
                    padding: "2px 8px", borderRadius: 3,
                  }}>
                    {c.vote === "up" ? "↑ helpful" : "↓ not helpful"}
                  </span>
                  <span style={{ fontFamily: "var(--font-mono)", fontSize: 11, color: "var(--text-muted)" }}>
                    {c.repo} · pr#{c.pr_id}
                  </span>
                </div>
                <p style={{ fontFamily: "var(--font-sans)", fontSize: 13, color: "var(--text-secondary)", margin: 0, lineHeight: 1.6 }}>
                  "{c.comment}"
                </p>
              </div>
            ))}
          </div>
        )}

        {/* Empty state */}
        {data?.total_feedback === 0 && (
          <div style={{
            background: "var(--bg-surface)", border: "1px solid var(--border)",
            borderRadius: 8, padding: "48px 24px", textAlign: "center",
          }}>
            <div style={{ fontFamily: "var(--font-mono)", fontSize: 13, color: "var(--text-muted)", marginBottom: 8 }}>
              no_feedback_yet
            </div>
            <div style={{ fontFamily: "var(--font-sans)", fontSize: 13, color: "var(--text-muted)" }}>
              Open a completed review and rate it with 👍 or 👎
            </div>
          </div>
        )}
      </div>
    </div>
  );
}