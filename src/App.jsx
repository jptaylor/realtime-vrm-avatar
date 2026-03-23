import { Leva } from "leva";
import { Scene } from "./components/Scene";
import { DropZone } from "./components/DropZone";
import { AudioTestPanel } from "./components/AudioTestPanel";
import { useVRM } from "./hooks/useVRM";
import { useLipSync } from "./hooks/useLipSync";
import { useAnimationStore } from "./store/useAnimationStore";

/**
 * Entry points for WebRTC integration:
 *
 * 1. Import { useLipSync } from "./hooks/useLipSync"
 * 2. Call connectStream(remoteMediaStream) when you have the remote audio
 *
 * Example with Daily:
 *   const { connectStream } = useLipSync();
 *
 *   // When remote participant audio is available:
 *   const track = participant.tracks.audio.persistentTrack;
 *   connectStream(new MediaStream([track]));
 *
 * Example with RTVI:
 *   rtviClient.on("trackStarted", (track, participant) => {
 *     if (participant.isBot && track.kind === "audio") {
 *       connectStream(new MediaStream([track]));
 *     }
 *   });
 */

export default function App() {
  // VRM model loading — auto-loads the bundled default model
  const { vrm, loading, error, loadFromFile } = useVRM("/models/default.glb");

  // Lip sync (wLipSync MFCC/WASM AudioWorklet)
  const {
    lipsyncNode,
    analyser,
    connectStream: rawConnect,
    disconnect: rawDisconnect,
    isConnected,
  } = useLipSync();

  // Wrap connect/disconnect to sync into the animation store
  const connectStream = (stream) => {
    rawConnect(stream);
  };
  const disconnect = () => {
    rawDisconnect();
    useAnimationStore.getState().setOption("lipsyncNode", null);
    useAnimationStore.getState().setOption("analyser", null);
  };

  // Push lipsyncNode + analyser to store whenever they become available
  if (lipsyncNode && useAnimationStore.getState().lipsyncNode !== lipsyncNode) {
    useAnimationStore.getState().setOption("lipsyncNode", lipsyncNode);
  }
  if (analyser && useAnimationStore.getState().analyser !== analyser) {
    useAnimationStore.getState().setOption("analyser", analyser);
  }

  return (
    <div style={{ width: "100vw", height: "100vh", position: "relative" }}>
      {/* Leva controls panel */}
      <Leva
        collapsed={false}
        flat={false}
        theme={{
          sizes: { rootWidth: "320px" },
          colors: {
            elevation1: "rgba(0,0,0,0.85)",
            elevation2: "rgba(20,20,30,0.9)",
          },
        }}
      />

      {/* 3D Scene */}
      <Scene vrm={vrm} />

      {/* Drop zone for loading VRM (hidden once model is loaded) */}
      <DropZone onFile={loadFromFile} hasModel={!!vrm} />

      {/* Loading / error overlay */}
      {loading && (
        <div style={overlayStyle}>
          <div style={{ color: "#8af", fontFamily: "monospace" }}>
            Loading model…
          </div>
        </div>
      )}
      {error && (
        <div style={overlayStyle}>
          <div style={{ color: "#f66", fontFamily: "monospace" }}>
            Error: {error}
          </div>
        </div>
      )}

      {/* Audio test panel — for testing without WebRTC */}
      {vrm && (
        <AudioTestPanel
          analyser={analyser}
          connectStream={connectStream}
          isConnected={isConnected}
          disconnect={disconnect}
        />
      )}

      {/* WebRTC integration hint */}
      {vrm && (
        <div
          style={{
            position: "absolute",
            bottom: 20,
            right: 20,
            background: "rgba(0,0,0,0.6)",
            border: "1px solid rgba(255,255,255,0.08)",
            borderRadius: 10,
            padding: "10px 14px",
            color: "#666",
            fontFamily: "'JetBrains Mono', monospace",
            fontSize: 10,
            maxWidth: 220,
            lineHeight: 1.6,
            zIndex: 20,
          }}
        >
          <span style={{ color: "#8af" }}>WebRTC:</span> Import useLipSync,
          call connectStream() with your remote MediaStream. See App.jsx
          comments.
        </div>
      )}
    </div>
  );
}

const overlayStyle = {
  position: "absolute",
  top: 20,
  left: "50%",
  transform: "translateX(-50%)",
  zIndex: 30,
  background: "rgba(0,0,0,0.7)",
  padding: "12px 24px",
  borderRadius: 8,
};
