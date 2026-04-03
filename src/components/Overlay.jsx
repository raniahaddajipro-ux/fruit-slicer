/**
 * Overlay — dark blurred backdrop used for Start and Game Over screens.
 */
export default function Overlay({ children }) {
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        background: "rgba(0,0,12,0.86)",
        backdropFilter: "blur(10px)",
        gap: 16,
        zIndex: 10,
      }}
    >
      {children}
    </div>
  );
}