import { useRef, useCallback, useEffect, useState } from "react";

/**
 * useCamera
 *
 * KEY FIX: onPointer is stored in a ref (onPointerRef) immediately on every
 * render. The hands.onResults closure reads onPointerRef.current — so it
 * always calls the latest version of injectPointer, never a stale closure.
 *
 * Other optimisations retained:
 *  - canvas dims cached via ResizeObserver (no layout reflow in hot path)
 *  - minDetectionConfidence 0.5 (was 0.7)
 *  - camera_utils wrapper removed; MediaPipe driven by sendFrame() from RAF
 *
 * Returns { cameraError, usingCamera, startCamera, sendFrame }
 */
export function useCamera({ onPointer, canvasRef, videoRef }) {
  const handsRef      = useRef(null);
  const onPointerRef  = useRef(onPointer); // ← always current, never stale
  const roRef         = useRef(null);
  const cwRef         = useRef(0);
  const chRef         = useRef(0);

  const [cameraError, setCameraError] = useState(null);
  const [usingCamera, setUsingCamera] = useState(false);

  // Keep the ref fresh every render — zero cost, fixes stale closure entirely
  useEffect(() => {
    onPointerRef.current = onPointer;
  });

  // ── Dynamically load a CDN script (idempotent) ───────────────────────────
  const loadScript = (src) =>
    new Promise((resolve, reject) => {
      if (document.querySelector(`script[src="${src}"]`)) { resolve(); return; }
      const s = document.createElement("script");
      s.src = src;
      s.crossOrigin = "anonymous";
      s.onload = resolve;
      s.onerror = reject;
      document.head.appendChild(s);
    });

  // ── Initialise MediaPipe Hands ───────────────────────────────────────────
  const initMediaPipe = useCallback(async (videoEl, canvas) => {
    try {
      await loadScript(
        "https://cdn.jsdelivr.net/npm/@mediapipe/hands/hands.js"
      );

      // Cache canvas dimensions — updated by ResizeObserver, never read via
      // offsetWidth inside the hot path (that causes layout reflow every frame)
      cwRef.current = canvas.offsetWidth;
      chRef.current = canvas.offsetHeight;
      roRef.current = new ResizeObserver(() => {
        cwRef.current = canvas.offsetWidth;
        chRef.current = canvas.offsetHeight;
      });
      roRef.current.observe(canvas);

      // eslint-disable-next-line no-undef
      const hands = new Hands({
        locateFile: (file) =>
          `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`,
      });

      hands.setOptions({
        maxNumHands:            1,
        modelComplexity:        0,    // lite model — fastest
        minDetectionConfidence: 0.5,  // was 0.7; lower = fewer missed frames
        minTrackingConfidence:  0.5,
      });

      hands.onResults((results) => {
        if (!results.multiHandLandmarks?.length) return;
        const tip = results.multiHandLandmarks[0][8]; // index fingertip
        // Read ref — ALWAYS the current injectPointer, never stale
        onPointerRef.current?.({
          x: (1 - tip.x) * cwRef.current, // mirror X for selfie view
          y:       tip.y  * chRef.current,
        });
      });

      handsRef.current = hands;
      setUsingCamera(true);
    } catch (err) {
      console.warn("MediaPipe init failed — falling back to mouse:", err);
      setCameraError("Hand tracking unavailable — using mouse instead");
      setUsingCamera(false);
    }
  }, []); // no deps — reads everything through refs

  // ── Request camera permission and start the pipeline ────────────────────
  const startCamera = useCallback(async () => {
    const video  = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) {
      console.warn("startCamera: video or canvas ref not ready", { video, canvas });
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 640, height: 480, facingMode: "user" },
        audio: false,
      });
      video.srcObject = stream;
      await video.play();
      await initMediaPipe(video, canvas);
    } catch (err) {
      console.warn("Camera access denied:", err);
      setCameraError("Camera access denied — using mouse instead");
      setUsingCamera(false);
    }
  }, [videoRef, canvasRef, initMediaPipe]);

  /**
   * sendFrame — called once per RAF tick by useGameLoop.
   * Pushes the current video frame into MediaPipe asynchronously.
   * No-ops safely when hands model isn't initialised yet.
   */
  const sendFrame = useCallback(async () => {
    const video = videoRef.current;
    if (video && handsRef.current) {
      await handsRef.current.send({ image: video });
    }
  }, [videoRef]);

  // ── Cleanup ──────────────────────────────────────────────────────────────
  useEffect(() => {
    return () => {
      roRef.current?.disconnect();
      handsRef.current?.close?.();
      const video = videoRef.current;
      if (video?.srcObject) {
        video.srcObject.getTracks().forEach((t) => t.stop());
      }
    };
  }, [videoRef]);

  return { cameraError, usingCamera, startCamera, sendFrame };
}