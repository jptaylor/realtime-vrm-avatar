import { useCallback, useState } from "react";

export function DropZone({ onFile, hasModel }) {
  const [isDragging, setIsDragging] = useState(false);

  const isSupported = (file) =>
    file && (file.name.endsWith(".vrm") || file.name.endsWith(".glb"));

  const handleDrop = useCallback(
    (e) => {
      e.preventDefault();
      setIsDragging(false);
      const file = e.dataTransfer?.files?.[0];
      if (isSupported(file)) {
        onFile(file);
      }
    },
    [onFile]
  );

  const handleDragOver = useCallback((e) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback(() => {
    setIsDragging(false);
  }, []);

  // Also support click to file input
  const handleClick = useCallback(() => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".vrm,.glb";
    input.onchange = (e) => {
      const file = e.target.files?.[0];
      if (file) onFile(file);
    };
    input.click();
  }, [onFile]);

  if (hasModel) return null;

  return (
    <div
      onDrop={handleDrop}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onClick={handleClick}
      style={{
        position: "absolute",
        inset: 0,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 10,
        cursor: "pointer",
        background: isDragging
          ? "rgba(100, 140, 255, 0.15)"
          : "rgba(0,0,0,0.6)",
        backdropFilter: "blur(4px)",
        transition: "background 0.2s",
      }}
    >
      <div
        style={{
          textAlign: "center",
          color: "#ccc",
          fontFamily: "'JetBrains Mono', monospace",
          fontSize: 14,
          lineHeight: 1.8,
          padding: 40,
          border: "2px dashed rgba(255,255,255,0.2)",
          borderRadius: 16,
          maxWidth: 420,
        }}
      >
        <div style={{ fontSize: 40, marginBottom: 12 }}>🧑‍🎤</div>
        <div style={{ fontSize: 16, color: "#fff", marginBottom: 8 }}>
          Drop a <strong>.vrm</strong> or <strong>.glb</strong> model here
        </div>
        <div style={{ opacity: 0.5 }}>
          or click to browse
        </div>
        <div style={{ marginTop: 16, fontSize: 12, opacity: 0.4 }}>
          Free models at{" "}
          <span style={{ color: "#8af" }}>hub.vroid.com</span>
        </div>
      </div>
    </div>
  );
}
