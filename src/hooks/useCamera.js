import { useRef, useCallback, useEffect, useState } from "react";

/**
 * useCamera
 *
 * Accepts a shared videoRef (created in App) so the game loop's drawBackground
 * can read the same HTMLVideoElement that MediaPipe Camera is feeding.
 *
 * @param {{ onPointer, canvasRef, videoRef }} params
 *   onPointer({ x, y }) — called every MediaPipe frame with fingertip coords
 *   canvasRef            — needed to map normalised coords → canvas pixels
 *   videoRef             — shared video element ref from App
 *
 * Returns { cameraError, usingCamera, startCamera }
 */
export function useCamera({ onPointer, canvasRef, videoRef }) {
  const handsRef = useRef(null);
  const cameraObjRef = useRef(null);

  const [cameraError, setCameraError] = useState(null);
  const [usingCamera, setUsingCamera] = useState(false);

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

  // ── Initialise MediaPipe Hands + Camera ──────────────────────────────────
  const initMediaPipe = useCallback(async (videoEl, canvas) => {
    try {
      await loadScript(
        "https://cdn.jsdelivr.net/npm/@mediapipe/camera_utils/camera_utils.js"
      );
      await loadScript(
        "https://cdn.jsdelivr.net/npm/@mediapipe/hands/hands.js"
      );

      // eslint-disable-next-line no-undef
      const hands = new Hands({
        locateFile: (file) =>
          `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`,
      });

      hands.setOptions({
        maxNumHands: 1,
        modelComplexity: 0,             // lite model — best for real-time
        minDetectionConfidence: 0.7,
        minTrackingConfidence: 0.5,
      });

      hands.onResults((results) => {
        if (!results.multiHandLandmarks?.length) return;
        // Landmark index 8 = index finger tip
        const tip = results.multiHandLandmarks[0][8];
        // tip.x / tip.y are normalised [0,1].
        // Mirror X because video is mirrored (selfie view).
        const x = (1 - tip.x) * canvas.offsetWidth;
        const y = tip.y * canvas.offsetHeight;
        onPointer({ x, y });
      });

      handsRef.current = hands;

      // eslint-disable-next-line no-undef
      const cam = new Camera(videoEl, {
        onFrame: async () => {
          await hands.send({ image: videoEl });
        },
        width: 640,
        height: 480,
        facingMode: "user",
      });

      cameraObjRef.current = cam;
      await cam.start();
      setUsingCamera(true);
    } catch (err) {
      console.warn("MediaPipe init failed — falling back to mouse:", err);
      setCameraError("Hand tracking unavailable — using mouse instead");
      setUsingCamera(false);
    }
  }, [onPointer]);

  // ── Public: request camera permission and start the pipeline ────────────
  const startCamera = useCallback(async () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;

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

  // ── Cleanup on unmount ───────────────────────────────────────────────────
  useEffect(() => {
    return () => {
      cameraObjRef.current?.stop?.();
      handsRef.current?.close?.();
      const video = videoRef.current;
      if (video?.srcObject) {
        video.srcObject.getTracks().forEach((t) => t.stop());
      }
    };
  }, [videoRef]);

  return { cameraError, usingCamera, startCamera };
}