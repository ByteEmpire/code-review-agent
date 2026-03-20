const STATUS = {
  completed:   { bg: "var(--accent-dim)",  color: "var(--accent)", dot: "var(--accent)",  label: "completed"    },
  pending:     { bg: "var(--amber-dim)",   color: "var(--amber)",  dot: "var(--amber)",   label: "pending"      },
  in_progress: { bg: "var(--blue-dim)",    color: "var(--blue)",   dot: "var(--blue)",    label: "in progress"  },
  failed:      { bg: "var(--red-dim)",     color: "var(--red)",    dot: "var(--red)",     label: "failed"       },
  skipped:     { bg: "#1a1e2a",            color: "var(--text-secondary)", dot: "var(--text-muted)", label: "skipped" },
};

const SEVERITY = {
  critical:   { bg: "var(--red-dim)",   color: "var(--red)",   dot: "var(--red)"   },
  warning:    { bg: "var(--amber-dim)", color: "var(--amber)", dot: "var(--amber)" },
  suggestion: { bg: "var(--blue-dim)",  color: "var(--blue)",  dot: "var(--blue)"  },
};

export function StatusBadge({ status }) {
  const s = STATUS[status] || STATUS.pending;
  const isActive = status === "in_progress";
  return (
    <span style={{
      display: "inline-flex", alignItems: "center", gap: 6,
      background: s.bg, color: s.color,
      padding: "3px 10px", borderRadius: 4,
      fontFamily: "var(--font-mono)",
      fontSize: 11, fontWeight: 500, letterSpacing: "0.04em",
    }}>
      <span style={{
        width: 6, height: 6, borderRadius: "50%",
        background: s.dot, display: "inline-block",
        animation: isActive ? "pulse-dot 1.2s ease-in-out infinite" : "none",
      }}/>
      {s.label}
    </span>
  );
}

export function SeverityBadge({ severity, count }) {
  if (!count || count === 0) return null;
  const s = SEVERITY[severity] || SEVERITY.suggestion;
  return (
    <span style={{
      display: "inline-flex", alignItems: "center", gap: 5,
      background: s.bg, color: s.color,
      padding: "2px 8px", borderRadius: 4,
      fontFamily: "var(--font-mono)",
      fontSize: 11, fontWeight: 500,
    }}>
      <span style={{ width: 5, height: 5, borderRadius: "50%", background: s.dot }}/>
      {count} {severity}
    </span>
  );
}