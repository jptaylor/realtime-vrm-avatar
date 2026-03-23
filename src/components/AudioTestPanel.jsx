import { useState, useCallback, useRef, useEffect } from "react";
import { useAnimationStore } from "../store/useAnimationStore";

const VISEME_NAMES = ["aa", "ih", "ou", "ee", "oh"];
const VISEME_PRESETS = ["aa", "ih", "ou", "ee", "oh"];

export function AudioTestPanel({
  analyser,
  connectStream,
  isConnected,
  disconnect,
}) {
  const [error, setError] = useState(null);
  const canvasRef = useRef(null);
  const rafRef = useRef(null);
  const freqDataRef = useRef(null);

  const startMic = useCallback(async () => {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      connectStream(stream);
    } catch (err) {
      setError(
        err.name === "NotAllowedError" ? "Mic permission denied" : err.message
      );
    }
  }, [connectStream]);

  const stopMic = useCallback(() => {
    disconnect();
    setError(null);
  }, [disconnect]);

  // Live frequency visualizer + viseme display (runs in rAF, not React render)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    const controller = useAnimationStore.getState().controller;

    const draw = () => {
      rafRef.current = requestAnimationFrame(draw);

      const w = canvas.width;
      const h = canvas.height;
      const freqH = 40; // top portion for frequency bars
      const visemeY = freqH + 4; // viseme section starts below
      const visemeH = h - visemeY - 2;

      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = "rgba(0,0,0,0.3)";
      ctx.fillRect(0, 0, w, h);

      // --- Frequency bars (top portion) ---
      if (analyser) {
        if (!freqDataRef.current || freqDataRef.current.length !== analyser.frequencyBinCount) {
          freqDataRef.current = new Float32Array(analyser.frequencyBinCount);
        }

        analyser.getFloatFrequencyData(freqDataRef.current);

        const sampleRate = analyser.context.sampleRate;
        const binCount = analyser.frequencyBinCount;
        const maxBin = Math.min(
          Math.ceil(4000 / (sampleRate / (binCount * 2))),
          binCount
        );
        const barWidth = w / maxBin;

        for (let i = 0; i < maxBin; i++) {
          const db = freqDataRef.current[i];
          const normalized = Math.max(0, (db + 100) / 100);
          const barH = normalized * freqH;
          const hue = normalized > 0.15 ? 120 : 0;
          ctx.fillStyle = `hsla(${hue}, 80%, 60%, ${0.3 + normalized * 0.7})`;
          ctx.fillRect(i * barWidth, freqH - barH, Math.max(1, barWidth - 0.5), barH);
        }
      }

      // --- Viseme bars (bottom portion) ---
      const expr = controller._vrm?.expressionManager;
      const barGap = 4;
      const labelW = 22;
      const barMaxW = w - labelW - 8;
      const rowH = visemeH / VISEME_NAMES.length;

      let dominantIdx = -1;
      let dominantVal = 0;

      // Find dominant viseme
      if (expr) {
        for (let i = 0; i < VISEME_PRESETS.length; i++) {
          const val = expr.getValue(VISEME_PRESETS[i]) || 0;
          if (val > dominantVal) {
            dominantVal = val;
            dominantIdx = i;
          }
        }
      }

      for (let i = 0; i < VISEME_NAMES.length; i++) {
        const y = visemeY + i * rowH;
        const val = expr ? (expr.getValue(VISEME_PRESETS[i]) || 0) : 0;
        const isDominant = i === dominantIdx && dominantVal > 0.05;

        // Label
        ctx.font = "bold 9px monospace";
        ctx.fillStyle = isDominant ? "#fff" : "#888";
        ctx.fillText(VISEME_NAMES[i].toUpperCase(), 4, y + rowH - barGap);

        // Bar background
        ctx.fillStyle = "rgba(255,255,255,0.06)";
        ctx.fillRect(labelW, y + 2, barMaxW, rowH - barGap);

        // Bar fill
        const fillW = Math.min(1, val) * barMaxW;
        if (fillW > 0) {
          ctx.fillStyle = isDominant ? "rgba(100,220,140,0.8)" : "rgba(100,180,255,0.5)";
          ctx.fillRect(labelW, y + 2, fillW, rowH - barGap);
        }
      }
    };

    draw();
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [analyser]);

  return (
    <div
      style={{
        position: "absolute",
        bottom: 20,
        left: 20,
        background: "rgba(0,0,0,0.75)",
        backdropFilter: "blur(8px)",
        border: "1px solid rgba(255,255,255,0.1)",
        borderRadius: 12,
        padding: "14px 18px",
        color: "#ddd",
        fontFamily: "'JetBrains Mono', monospace",
        fontSize: 12,
        zIndex: 20,
        minWidth: 220,
      }}
    >
      <div
        style={{
          marginBottom: 8,
          opacity: 0.5,
          fontSize: 10,
          textTransform: "uppercase",
          letterSpacing: 1,
        }}
      >
        Audio Test
      </div>

      <button
        onClick={isConnected ? stopMic : startMic}
        style={{
          width: "100%",
          padding: "8px 0",
          border: "1px solid rgba(255,255,255,0.15)",
          borderRadius: 6,
          background: isConnected
            ? "rgba(255,80,80,0.2)"
            : "rgba(80,200,120,0.2)",
          color: isConnected ? "#f86" : "#6f8",
          fontFamily: "inherit",
          fontSize: 12,
          cursor: "pointer",
        }}
      >
        {isConnected ? "Stop Mic" : "Start Mic"}
      </button>

      <div
        style={{
          marginTop: 8,
          fontSize: 10,
          color: isConnected ? "#6f8" : error ? "#f86" : "#888",
        }}
      >
        {isConnected
          ? "● Mic connected — speak to test"
          : error
            ? `● ${error}`
            : "○ Mic not active"}
      </div>

      {/* Frequency + viseme visualizer */}
      <div style={{ marginTop: 10 }}>
        <canvas
          ref={canvasRef}
          width={220}
          height={100}
          style={{
            width: "100%",
            height: 100,
            borderRadius: 4,
            border: "1px solid rgba(255,255,255,0.08)",
          }}
        />
      </div>
    </div>
  );
}
