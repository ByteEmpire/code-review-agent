export default function StatCard({ label, value, sub, accent = "var(--accent)", index = 0 }) {
  return (
    <div style={{
      background: "var(--bg-surface)",
      border: "1px solid var(--border)",
      borderRadius: 8,
      padding: "20px 22px",
      position: "relative",
      overflow: "hidden",
      animation: `fadeUp 0.4s ease both`,
      animationDelay: `${index * 80}ms`,
      transition: "border-color 0.2s, background 0.2s",
      cursor: "default",
    }}
    onMouseEnter={e => e.currentTarget.style.borderColor = "var(--border-bright)"}
    onMouseLeave={e => e.currentTarget.style.borderColor = "var(--border)"}
    >
      {/* Top accent bar */}
      <div style={{
        position: "absolute", top: 0, left: 0, right: 0,
        height: 2, background: accent, opacity: 0.8,
      }}/>

      <div style={{
        fontFamily: "var(--font-mono)",
        fontSize: 11,
        color: "var(--text-muted)",
        letterSpacing: "0.08em",
        textTransform: "uppercase",
        marginBottom: 10,
      }}>
        {label}
      </div>

      <div style={{
        fontFamily: "var(--font-mono)",
        fontSize: 30,
        fontWeight: 600,
        color: "var(--text-primary)",
        lineHeight: 1,
        letterSpacing: "-0.02em",
      }}>
        {value}
      </div>

      {sub && (
        <div style={{
          fontFamily: "var(--font-mono)",
          fontSize: 11,
          color: "var(--text-muted)",
          marginTop: 8,
          letterSpacing: "0.02em",
        }}>
          {sub}
        </div>
      )}
    </div>
  );
}