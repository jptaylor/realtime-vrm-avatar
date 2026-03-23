import { useRef, useCallback, useState, useEffect } from "react";
import { createWLipSyncNode } from "wlipsync";

/**
 * useLipSync
 *
 * Manages an AudioContext + wLipSync AudioWorklet node (MFCC/WASM).
 * Also keeps an AnalyserNode for optional frequency visualization.
 *
 * Returns:
 *   - lipsyncNode: the wLipSync AudioWorkletNode (null until ready)
 *   - analyser:    AnalyserNode for frequency visualization (null until ready)
 *   - connectStream: (MediaStream) => void
 *   - connectElement: (HTMLAudioElement | HTMLVideoElement) => void
 *   - disconnect: () => void
 *   - isConnected: boolean
 */
export function useLipSync() {
  const ctxRef = useRef(null);
  const lipsyncNodeRef = useRef(null);
  const analyserRef = useRef(null);
  const sourceRef = useRef(null);
  const streamRef = useRef(null);
  const [isConnected, setIsConnected] = useState(false);
  const [ready, setReady] = useState(false);

  // Initialize AudioContext + wLipSync node (async, runs once)
  useEffect(() => {
    let cancelled = false;

    async function init() {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      ctxRef.current = ctx;

      // Load profile and create WASM AudioWorklet node
      const profile = await fetch("/models/lipsync-profile.json").then((r) =>
        r.json()
      );
      if (cancelled) return;

      const node = await createWLipSyncNode(ctx, profile);
      if (cancelled) return;
      lipsyncNodeRef.current = node;

      // AnalyserNode for frequency visualization
      const a = ctx.createAnalyser();
      a.fftSize = 512;
      a.smoothingTimeConstant = 0.4;
      analyserRef.current = a;

      // Keep AudioContext alive via silent gain
      const keepAlive = ctx.createGain();
      keepAlive.gain.value = 0;
      a.connect(keepAlive);
      keepAlive.connect(ctx.destination);

      setReady(true);
    }

    init();
    return () => {
      cancelled = true;
    };
  }, []);

  const disconnect = useCallback(() => {
    if (sourceRef.current) {
      try {
        sourceRef.current.disconnect();
      } catch (_) {}
      sourceRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setIsConnected(false);
  }, []);

  const connectStream = useCallback(
    (stream) => {
      disconnect();
      const ctx = ctxRef.current;
      if (!ctx || !lipsyncNodeRef.current) return;

      if (ctx.state === "suspended") ctx.resume();
      const source = ctx.createMediaStreamSource(stream);
      source.connect(lipsyncNodeRef.current);
      if (analyserRef.current) source.connect(analyserRef.current);
      sourceRef.current = source;
      streamRef.current = stream;
      setIsConnected(true);
    },
    [disconnect]
  );

  const connectElement = useCallback(
    (element) => {
      disconnect();
      const ctx = ctxRef.current;
      if (!ctx || !lipsyncNodeRef.current) return;

      const source = ctx.createMediaElementSource(element);
      source.connect(lipsyncNodeRef.current);
      if (analyserRef.current) source.connect(analyserRef.current);
      source.connect(ctx.destination); // so we can still hear it
      sourceRef.current = source;
      setIsConnected(true);
    },
    [disconnect]
  );

  return {
    lipsyncNode: ready ? lipsyncNodeRef.current : null,
    analyser: ready ? analyserRef.current : null,
    connectStream,
    connectElement,
    disconnect,
    isConnected,
  };
}
