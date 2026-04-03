import { useState } from "react";

/**
 * Btn — reusable orange call-to-action button with hover lift effect.
 */
export default function Btn({ children, onClick }) {
  const [hover, setHover] = useState(false);

  return (
    <button
      onClick={onClick}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      style={{
        background: "linear-gradient(135deg, #ff7c1e, #ff3d00)",
        color: "#fff",
        border: "none",
        padding: "12px 46px",
        fontFamily: "Impact, sans-serif",
        fontSize: 24,
        letterSpacing: 2,
        borderRadius: 60,
        cursor: "pointer",
        boxShadow: "0 6px 28px rgba(255,90,10,0.55)",
        transform: hover ? "scale(1.07) translateY(-2px)" : "scale(1)",
        transition: "transform 0.15s",
      }}
    >
      {children}
    </button>
  );
}