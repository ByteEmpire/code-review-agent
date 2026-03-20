import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { getReview } from "../api/client";
import { StatusBadge, SeverityBadge } from "../components/StatusBadge";
import { format, parseISO } from "date-fns";
import FeedbackWidget from "../components/FeedbackWidget";

const MetaItem = ({ label, value }) => (
  <div>
    <div style={{ fontFamily: "var(--font-mono)", fontSize: 10, color: "var(--text-muted)", letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 4 }}>{label}</div>
    <div style={{ fontFamily: "var(--font-mono)", fontSize: 13, color: "var(--text-primary)", fontWeight: 500 }}>{value || "—"}</div>
  </div>
);

export default function ReviewDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [review, setReview] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => { getReview(id).then(setReview).finally(() => setLoading(false)); }, [id]);

  if (loading) return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "100vh", fontFamily: "var(--font-mono)", color: "var(--text-muted)", fontSize: 13 }}>
      loading review...
    </div>
  );
  if (!review) return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "100vh", fontFamily: "var(--font-mono)", color: "var(--red)", fontSize: 13 }}>
      review not found
    </div>
  );

  const output = review.review_output || {};
  const issues = output.issues || [];
  const positives = output.positives || [];
  const order = { critical: 0, warning: 1, suggestion: 2 };
  const sorted = [...issues].sort((a, b) => (order[a.severity] ?? 3) - (order[b.severity] ?? 3));

  const severityColor = { critical: "var(--red)", warning: "var(--amber)", suggestion: "var(--blue)" };

  return (
    <div style={{ minHeight: "100vh", background: "var(--bg-base)" }}>

      {/* Nav */}
      <nav style={{
        borderBottom: "1px solid var(--border)", padding: "0 32px",
        display: "flex", alignItems: "center", gap: 14, height: 52,
        position: "sticky", top: 0,
        background: "rgba(10,11,14,0.92)", backdropFilter: "blur(12px)", zIndex: 100,
      }}>
        <button onClick={() => navigate("/")} style={{
          fontFamily: "var(--font-mono)", fontSize: 11, color: "var(--text-secondary)",
          background: "none", border: "none", cursor: "pointer",
          display: "flex", alignItems: "center", gap: 6, letterSpacing: "0.04em",
          transition: "color 0.15s", padding: 0,
        }}
          onMouseEnter={e => e.currentTarget.style.color = "var(--accent)"}
          onMouseLeave={e => e.currentTarget.style.color = "var(--text-secondary)"}
        >
          ← dashboard
        </button>
        <span style={{ color: "var(--border-bright)" }}>/</span>
        <span style={{ fontFamily: "var(--font-mono)", fontSize: 12, color: "var(--text-secondary)" }}>
          {review.repo_full_name}
        </span>
        <span style={{ color: "var(--border-bright)" }}>/</span>
        <span style={{ fontFamily: "var(--font-mono)", fontSize: 12, fontWeight: 600, color: "var(--accent)" }}>
          pr#{review.pr_id}
        </span>
        <StatusBadge status={review.status} />
      </nav>

      <div style={{ maxWidth: 960, margin: "0 auto", padding: "28px 32px" }}>

        {/* Meta grid */}
        <div style={{
          background: "var(--bg-surface)", border: "1px solid var(--border)",
          borderRadius: 8, padding: "22px 26px", marginBottom: 16,
          animation: "fadeUp 0.3s ease both",
        }}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0,1fr))", gap: "18px 24px" }}>
            <MetaItem label="pr_title" value={review.pr_title} />
            <MetaItem label="author" value={review.pr_author} />
            <MetaItem label="persona" value={review.persona} />
            <MetaItem label="date" value={review.created_at ? format(parseISO(review.created_at), "MMM d yyyy, HH:mm") : null} />
            <MetaItem label="base" value={review.base_branch} />
            <MetaItem label="head" value={review.head_branch} />
            <MetaItem label="files" value={review.files_changed} />
            <MetaItem label="lines" value={review.lines_changed} />
            <MetaItem label="latency" value={review.latency_ms ? `${(review.latency_ms / 1000).toFixed(1)}s` : null} />
            <MetaItem label="tokens_est" value={review.llm_tokens_estimated || null} />
            <MetaItem label="review_id" value={`#${review.id}`} />
            <div style={{ display: "flex", alignItems: "flex-end" }}>
              {review.pr_url && (
                <a href={review.pr_url} target="_blank" rel="noreferrer" style={{
                  fontFamily: "var(--font-mono)", fontSize: 11, color: "var(--accent)",
                  textDecoration: "none", letterSpacing: "0.04em",
                  borderBottom: "1px solid var(--accent-dim)", paddingBottom: 1,
                  transition: "opacity 0.15s",
                }}>
                  view on github →
                </a>
              )}
            </div>
          </div>
        </div>

        {/* Summary */}
        {output.summary && (
          <div style={{
            background: "var(--bg-surface)", border: "1px solid var(--border)",
            borderLeft: "3px solid var(--accent)",
            borderRadius: 8, padding: "16px 20px", marginBottom: 16,
            animation: "fadeUp 0.3s ease 0.05s both",
          }}>
            <div style={{ fontFamily: "var(--font-mono)", fontSize: 10, color: "var(--text-muted)", letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 8 }}>
              summary
            </div>
            <p style={{ fontFamily: "var(--font-sans)", fontSize: 14, color: "var(--text-secondary)", lineHeight: 1.7, margin: 0 }}>
              {output.summary}
            </p>
          </div>
        )}

        {/* Severity counts */}
        <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
          <SeverityBadge severity="critical" count={review.critical_count} />
          <SeverityBadge severity="warning" count={review.warning_count} />
          <SeverityBadge severity="suggestion" count={review.suggestion_count} />
        </div>

        {/* Issues */}
        {sorted.length > 0 && (
          <div style={{ marginBottom: 16, animation: "fadeUp 0.3s ease 0.1s both" }}>
            <div style={{ fontFamily: "var(--font-mono)", fontSize: 10, color: "var(--text-muted)", letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 10 }}>
              issues_{sorted.length}
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {sorted.map((issue, i) => (
                <div key={i} style={{
                  background: "var(--bg-surface)", border: "1px solid var(--border)",
                  borderLeft: `3px solid ${severityColor[issue.severity] || "var(--blue)"}`,
                  borderRadius: 8, padding: "14px 18px",
                  transition: "border-color 0.15s",
                }}
                  onMouseEnter={e => e.currentTarget.style.borderColor = "var(--border-bright)"}
                  onMouseLeave={e => e.currentTarget.style.borderColor = "var(--border)"}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8, flexWrap: "wrap" }}>
                    <SeverityBadge severity={issue.severity} count={issue.severity} />
                    <span style={{ fontFamily: "var(--font-sans)", fontSize: 14, fontWeight: 600, color: "var(--text-primary)" }}>
                      {issue.title}
                    </span>
                    <span style={{ marginLeft: "auto", fontFamily: "var(--font-mono)", fontSize: 11, color: "var(--text-muted)" }}>
                      {issue.filename}:{issue.line}
                    </span>
                  </div>
                  <p style={{ fontFamily: "var(--font-sans)", fontSize: 13, color: "var(--text-secondary)", lineHeight: 1.7, margin: 0 }}>
                    {issue.body}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Positives */}
        {positives.length > 0 && (
          <div style={{
            background: "var(--bg-surface)", border: "1px solid var(--border)",
            borderLeft: "3px solid var(--accent)",
            borderRadius: 8, padding: "16px 20px", marginBottom: 16,
            animation: "fadeUp 0.3s ease 0.15s both",
          }}>
            <div style={{ fontFamily: "var(--font-mono)", fontSize: 10, color: "var(--text-muted)", letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 10 }}>
              looks_good
            </div>
            <ul style={{ margin: 0, paddingLeft: 18 }}>
              {positives.map((p, i) => (
                <li key={i} style={{ fontFamily: "var(--font-sans)", fontSize: 13, color: "var(--accent)", marginBottom: 5, lineHeight: 1.6 }}>{p}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Feedback */}
        <FeedbackWidget reviewId={review.id} status={review.status} />

        {/* Error */}
        {review.status === "failed" && review.error_message && (
          <div style={{
            background: "var(--red-dim)", border: "1px solid var(--red)",
            borderRadius: 8, padding: "14px 18px",
            animation: "fadeUp 0.3s ease 0.1s both",
          }}>
            <div style={{ fontFamily: "var(--font-mono)", fontSize: 10, color: "var(--red)", letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 6 }}>error</div>
            <code style={{ fontFamily: "var(--font-mono)", fontSize: 12, color: "var(--red)" }}>{review.error_message}</code>
          </div>
        )}

      </div>
    </div>
  );
}