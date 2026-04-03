import { MAX_LIVES } from "../game/constants";

/**
 * HUD — pure display component.
 * Re-renders only when score or lives change.
 */
export default function HUD({ score, lives }) {
  return (
    <div
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        display: "flex",
        justifyContent: "space-between",
        alignItems: "flex-start",
        padding: "12px 18px",
        pointerEvents: "none",
        zIndex: 5,
      }}
    >
      {/* Score */}
      <div>
        <div
          style={{
            fontFamily: "Impact, sans-serif",
            fontSize: 44,
            color: "#fff",
            lineHeight: 1,
            textShadow: "0 2px 14px rgba(255,140,0,0.7)",
          }}
        >
          {score}
        </div>
        <div
          style={{
            fontSize: 11,
            color: "rgba(255,255,255,0.4)",
            letterSpacing: 1,
            marginTop: 2,
          }}
        >
          SCORE
        </div>
      </div>

      {/* Hearts */}
      <div style={{ display: "flex", gap: 5, paddingTop: 6 }}>
        {Array.from({ length: MAX_LIVES }).map((_, i) => (
          <span
            key={i}
            style={{
              fontSize: 24,
              opacity: i < lives ? 1 : 0.2,
              filter: i < lives ? "none" : "grayscale(1)",
              transition: "opacity 0.3s, filter 0.3s",
            }}
          >
            ❤️
          </span>
        ))}
      </div>
    </div>
  );
}