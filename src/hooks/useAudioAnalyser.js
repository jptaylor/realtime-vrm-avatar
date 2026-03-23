import { useRef, useCallback, useState } from "react";

/**
 * useAudioAnalyser
 *
 * Manages an AudioContext + AnalyserNode. Returns:
 *   - analyser:  the AnalyserNode (null until audio is connected)
 *   - connectStream: (MediaStream) => void  — wire up a WebRTC / mic stream
 *   - connectElement: (HTMLAudioElement | HTMLVideoElement) => void
 *   - disconnect: () => void
 *   - isConnected: boolean
 *
 * The analyser is configured for viseme analysis (small FFT, moderate smoothing).
 */
export function useAudioAnalyser() {
  const ctxRef = useRef(null);
  const analyserRef = useRef(null);
  const sourceRef = useRef(null);
  const streamRef = useRef(null);
  const [isConnected, setIsConnected] = useState(false);

  const ensureContext = useCallback(() => {
    if (!ctxRef.current) {
      ctxRef.current = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (!analyserRef.current) {
      const a = ctxRef.current.createAnalyser();
      a.fftSize = 512;
      a.smoothingTimeConstant = 0.4;
      // Route through silent gain to keep AudioContext alive
      const keepAlive = ctxRef.current.createGain();
      keepAlive.gain.value = 0;
      a.connect(keepAlive);
      keepAlive.connect(ctxRef.current.destination);
      analyserRef.current = a;
    }
    return { ctx: ctxRef.current, analyser: analyserRef.current };
  }, []);

  const disconnect = useCallback(() => {
    if (sourceRef.current) {
      try { sourceRef.current.disconnect(); } catch (_) {}
      sourceRef.current = null;
    }
    // Stop mic/stream tracks so the browser releases the mic
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setIsConnected(false);
  }, []);

  /**
   * Connect a MediaStream (e.g. from WebRTC remote track).
   *
   * Example with Daily:
   *   const track = participant.tracks.audio.persistentTrack;
   *   connectStream(new MediaStream([track]));
   */
  const connectStream = useCallback(
    (stream) => {
      disconnect();
      const { ctx, analyser } = ensureContext();
      if (ctx.state === "suspended") ctx.resume();
      const source = ctx.createMediaStreamSource(stream);
      source.connect(analyser);
      sourceRef.current = source;
      streamRef.current = stream;
      setIsConnected(true);
    },
    [disconnect, ensureContext]
  );

  /**
   * Connect an <audio> or <video> element (useful for testing with a file).
   */
  const connectElement = useCallback(
    (element) => {
      disconnect();
      const { ctx, analyser } = ensureContext();
      const source = ctx.createMediaElementSource(element);
      source.connect(analyser);
      source.connect(ctx.destination); // so we can still hear it
      sourceRef.current = source;
      setIsConnected(true);
    },
    [disconnect, ensureContext]
  );

  return {
    analyser: analyserRef.current,
    connectStream,
    connectElement,
    disconnect,
    isConnected,
  };
}
