import { useState, useEffect } from "react";
import { getFeedback, submitFeedback } from "../api/client";

export default function FeedbackWidget({ reviewId, status }) {
  const [vote, setVote]         = useState(null);
  const [comment, setComment]   = useState("");
  const [showInput, setShowInput] = useState(false);
  const [saving, setSaving]     = useState(false);
  const [saved, setSaved]       = useState(false);

  useEffect(() => {
    if (status !== "completed") return;
    getFeedback(reviewId).then(d => {
      if (d.vote) { setVote(d.vote); setComment(d.comment || ""); }
    });
  }, [reviewId, status]);

  if (status !== "completed") return null;

  const handleVote = async (v) => {
    const newVote = vote === v ? null : v;
    setVote(newVote);
    setSaved(false);
    if (newVote) {
      setSaving(true);
      try {
        await submitFeedback(reviewId, newVote, comment);
        setSaved(true);
        setTimeout(() => setSaved(false), 2000);
      } finally { setSaving(false); }
    }
    setShowInput(newVote === "down");
  };

  const handleCommentSave = async () => {
    if (!vote || !comment.trim()) return;
    setSaving(true);
    try {
      await submitFeedback(reviewId, vote, comment);
      setSaved(true);
      setShowInput(false);
      setTimeout(() => setSaved(false), 2000);
    } finally { setSaving(false); }
  };

  return (
    <div style={{
      background: "var(--bg-surface)",
      border: "1px solid var(--border)",
      borderRadius: 8,
      padding: "16px 20px",
      marginBottom: 16,
      animation: "fadeUp 0.3s ease 0.2s both",
    }}>
      <div style={{
        fontFamily: "var(--font-mono)", fontSize: 10,
        color: "var(--text-muted)", letterSpacing: "0.08em",
        textTransform: "uppercase", marginBottom: 12,
      }}>
        review_quality_feedback
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
        <span style={{ fontFamily: "var(--font-sans)", fontSize: 13, color: "var(--text-secondary)" }}>
          Was this review helpful?
        </span>

        {/* Thumbs up */}
        <button
          onClick={() => handleVote("up")}
          disabled={saving}
          style={{
            display: "flex", alignItems: "center", gap: 6,
            padding: "6px 14px", borderRadius: 5,
            border: `1px solid ${vote === "up" ? "var(--accent)" : "var(--border)"}`,
            background: vote === "up" ? "var(--accent-dim)" : "transparent",
            color: vote === "up" ? "var(--accent)" : "var(--text-secondary)",
            fontFamily: "var(--font-mono)", fontSize: 12,
            cursor: saving ? "not-allowed" : "pointer",
            transition: "all 0.15s",
          }}
          onMouseEnter={e => { if (vote !== "up") e.currentTarget.style.borderColor = "var(--accent)"; }}
          onMouseLeave={e => { if (vote !== "up") e.currentTarget.style.borderColor = "var(--border)"; }}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill={vote === "up" ? "var(--accent)" : "none"}
            stroke="currentColor" strokeWidth="2">
            <path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3H14z"/>
            <path d="M7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3"/>
          </svg>
          helpful
        </button>

        {/* Thumbs down */}
        <button
          onClick={() => handleVote("down")}
          disabled={saving}
          style={{
            display: "flex", alignItems: "center", gap: 6,
            padding: "6px 14px", borderRadius: 5,
            border: `1px solid ${vote === "down" ? "var(--red)" : "var(--border)"}`,
            background: vote === "down" ? "var(--red-dim)" : "transparent",
            color: vote === "down" ? "var(--red)" : "var(--text-secondary)",
            fontFamily: "var(--font-mono)", fontSize: 12,
            cursor: saving ? "not-allowed" : "pointer",
            transition: "all 0.15s",
          }}
          onMouseEnter={e => { if (vote !== "down") e.currentTarget.style.borderColor = "var(--red)"; }}
          onMouseLeave={e => { if (vote !== "down") e.currentTarget.style.borderColor = "var(--border)"; }}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill={vote === "down" ? "var(--red)" : "none"}
            stroke="currentColor" strokeWidth="2">
            <path d="M10 15v4a3 3 0 0 0 3 3l4-9V2H5.72a2 2 0 0 0-2 1.7l-1.38 9a2 2 0 0 0 2 2.3H10z"/>
            <path d="M17 2h2.67A2.31 2.31 0 0 1 22 4v7a2.31 2.31 0 0 1-2.33 2H17"/>
          </svg>
          not helpful
        </button>

        {saved && (
          <span style={{
            fontFamily: "var(--font-mono)", fontSize: 11,
            color: "var(--accent)", letterSpacing: "0.04em",
          }}>
            ✓ saved
          </span>
        )}
        {saving && (
          <span style={{
            fontFamily: "var(--font-mono)", fontSize: 11,
            color: "var(--text-muted)", letterSpacing: "0.04em",
          }}>
            saving...
          </span>
        )}
      </div>

      {/* Comment box — appears on downvote */}
      {showInput && (
        <div style={{ marginTop: 12, animation: "fadeUp 0.2s ease both" }}>
          <textarea
            placeholder="What was wrong with this review? (optional)"
            value={comment}
            onChange={e => setComment(e.target.value)}
            rows={2}
            style={{
              width: "100%", background: "var(--bg-base)",
              border: "1px solid var(--border)", borderRadius: 5,
              padding: "8px 12px", fontFamily: "var(--font-mono)", fontSize: 12,
              color: "var(--text-primary)", outline: "none", resize: "vertical",
              transition: "border-color 0.15s",
            }}
            onFocus={e => e.target.style.borderColor = "var(--red)"}
            onBlur={e => e.target.style.borderColor = "var(--border)"}
          />
          <div style={{ display: "flex", gap: 8, marginTop: 6 }}>
            <button onClick={handleCommentSave} disabled={saving} style={{
              background: "var(--red-dim)", border: "1px solid var(--red)",
              color: "var(--red)", borderRadius: 5, padding: "6px 14px",
              fontFamily: "var(--font-mono)", fontSize: 11, cursor: "pointer",
              transition: "opacity 0.15s",
            }}>
              {saving ? "saving..." : "$ submit"}
            </button>
            <button onClick={() => setShowInput(false)} style={{
              background: "transparent", border: "1px solid var(--border)",
              color: "var(--text-muted)", borderRadius: 5, padding: "6px 14px",
              fontFamily: "var(--font-mono)", fontSize: 11, cursor: "pointer",
            }}>
              cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}