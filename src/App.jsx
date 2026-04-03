import { useState, useCallback, useRef } from "react";
import { MAX_LIVES } from "./game/constants";
import { useGameLoop } from "./hooks/useGameLoop";
import { useCamera } from "./hooks/useCamera";
import HUD from "./components/HUD";
import Overlay from "./components/Overlay";
import Btn from "./components/Btn";

const titleStyle = {
  fontFamily: "Impact, sans-serif",
  fontWeight: 900,
  fontSize: "clamp(48px, 10vw, 88px)",
  color: "#fff",
  letterSpacing: 4,
  textShadow: "0 0 50px rgba(255,130,0,.8), 0 3px 0 rgba(200,60,0,.7)",
  lineHeight: 1,
};

/**
 * App — root component.
 *
 * Both canvasRef and videoRef live here so both hooks share the exact same
 * DOM elements. Hook order:
 *
 *   1. useGameLoop — needs canvasRef, produces injectPointer
 *   2. useCamera   — needs canvasRef + injectPointer, produces sendFrame
 *
 * sendFrame is passed to useGameLoop as a prop and kept fresh via a useEffect
 * ref pattern inside that hook — no stale closures, no re-renders needed.
 *
 * The previous version passed { current: null } as canvasRef to useCamera,
 * so initMediaPipe always bailed out silently and the camera prompt never
 * fired. This version passes the real ref to both hooks.
 */
export default function App() {
  const [phase, setPhase] = useState("start");
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(MAX_LIVES);

  // Shared DOM refs — created once here, passed to both hooks
  const videoRef  = useRef(null);
  const canvasRef = useRef(null);

  const handleScore    = useCallback((s) => setScore(s), []);
  const handleLives    = useCallback((l) => setLives(l), []);
  const handleGameOver = useCallback(() => setPhase("gameover"), []);

  // Step 1 — game loop. Needs canvasRef. Produces injectPointer.
  // sendFrame isn't available yet here, but useGameLoop stores it in a ref
  // via useEffect so it will always be current by the time the tick fires.
  const { startGame, injectPointer } = useGameLoop({
    onScore:    handleScore,
    onLives:    handleLives,
    onGameOver: handleGameOver,
    videoRef,
    canvasRef,
    sendFrame:  null, // will be patched in via the ref pattern below
  });

  // Step 2 — camera. Gets the real canvasRef and the stable injectPointer.
  const { cameraError, usingCamera, startCamera, sendFrame } = useCamera({
    onPointer: injectPointer,
    canvasRef,
    videoRef,
  });

  // Patch sendFrame into the game loop each render via a ref so the RAF tick
  // always calls the latest version — no stale closure, no extra re-render.
  // useGameLoop reads sendFrameRef.current inside its tick callback.
  const sendFrameRef = useRef(sendFrame);
  sendFrameRef.current = sendFrame;

  const handleStart = useCallback(async () => {
    setScore(0);
    setLives(MAX_LIVES);
    await startCamera(); // asks for permission + inits MediaPipe
    setPhase("playing");
    startGame();
  }, [startCamera, startGame]);

  const handleRestart = useCallback(async () => {
    setScore(0);
    setLives(MAX_LIVES);
    setPhase("playing");
    startGame();
  }, [startGame]);

  return (
    <div
      style={{
        position: "relative",
        width: "100%",
        height: 560,
        borderRadius: 12,
        overflow: "hidden",
        background: "#0a0a18",
        cursor: "none",
        userSelect: "none",
      }}
    >
      {/* Hidden video — fed by getUserMedia, drawn onto canvas by the game loop */}
      <video ref={videoRef} playsInline muted style={{ display: "none" }} />

      {/* Canvas — always mounted so ResizeObserver stays active */}
      <canvas ref={canvasRef} style={{ display: "block", width: "100%", height: "100%" }} />

      {phase === "playing" && <HUD score={score} lives={lives} />}

      {/* Input mode badge */}
      {phase === "playing" && (
        <div
          style={{
            position: "absolute",
            bottom: 10,
            right: 14,
            fontSize: 11,
            color: "rgba(255,255,255,0.35)",
            fontFamily: "monospace",
            letterSpacing: 1,
            pointerEvents: "none",
            zIndex: 5,
          }}
        >
          {usingCamera ? "✋ HAND TRACKING" : "🖱️ MOUSE MODE"}
        </div>
      )}

      {/* Camera error toast */}
      {phase === "playing" && cameraError && (
        <div
          style={{
            position: "absolute",
            bottom: 28,
            left: "50%",
            transform: "translateX(-50%)",
            background: "rgba(255,80,0,0.18)",
            border: "1px solid rgba(255,120,0,0.3)",
            backdropFilter: "blur(8px)",
            color: "rgba(255,200,100,0.85)",
            fontSize: 12,
            padding: "6px 16px",
            borderRadius: 20,
            pointerEvents: "none",
            zIndex: 5,
            whiteSpace: "nowrap",
          }}
        >
          {cameraError}
        </div>
      )}

      {/* ── Start screen ───────────────────────────────────────────────── */}
      {phase === "start" && (
        <Overlay>
          <div style={{ fontSize: 38, letterSpacing: 8 }}>🍉 🍊 🍋 🍎 🍇</div>
          <div style={titleStyle}>FRUIT SLICER</div>

          <p
            style={{
              color: "rgba(255,255,255,.6)",
              fontSize: "clamp(13px, 1.8vw, 15px)",
              textAlign: "center",
              maxWidth: 400,
              lineHeight: 1.85,
              margin: 0,
            }}
          >
            Hold up your <strong style={{ color: "#ffe066" }}>index finger</strong> and
            swipe it through the fruits to slice them.
            <br />
            No camera? Mouse works too. Miss 3 fruits — game over!
          </p>

          <div style={{ display: "flex", gap: 24, marginTop: 4 }}>
            {[
              { icon: "✋", label: "Index finger" },
              { icon: "🖱️", label: "Mouse swipe" },
              { icon: "👆", label: "Touch screen" },
            ].map(({ icon, label }) => (
              <div
                key={label}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: 4,
                  color: "rgba(255,255,255,0.45)",
                  fontSize: 12,
                  letterSpacing: 0.5,
                }}
              >
                <span style={{ fontSize: 26 }}>{icon}</span>
                {label}
              </div>
            ))}
          </div>

          <Btn onClick={handleStart}>▶&nbsp; START GAME</Btn>

          <p style={{ fontSize: 11, color: "rgba(255,255,255,0.2)", margin: 0 }}>
            Browser will ask for camera permission — you can deny it and still play
          </p>
        </Overlay>
      )}

      {/* ── Game Over screen ─────────────────────────────────────────────── */}
      {phase === "gameover" && (
        <Overlay>
          <div style={{ fontSize: 36, letterSpacing: 6 }}>💔 💔 💔</div>
          <div
            style={{
              fontFamily: "Impact, sans-serif",
              fontSize: "clamp(52px, 11vw, 100px)",
              color: "#ff4040",
              textShadow: "0 0 45px rgba(255,40,0,.7)",
              letterSpacing: 4,
            }}
          >
            GAME OVER
          </div>
          <div
            style={{
              fontFamily: "Impact, sans-serif",
              fontSize: 48,
              color: "#ffe066",
              textShadow: "0 0 30px rgba(255,190,0,.6)",
              letterSpacing: 2,
            }}
          >
            SCORE: {score}
          </div>
          <Btn onClick={handleRestart}>↺&nbsp; PLAY AGAIN</Btn>
        </Overlay>
      )}
    </div>
  );
}