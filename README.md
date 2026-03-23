# VRM Avatar — Lip Sync Test Harness

R3F + three-vrm character viewer with real-time audio-driven lip sync via frequency analysis. Designed as a starting point for Pipecat / RTVI voice agent UIs.

## Quick Start

```bash
pnpm install
pnpm dev
```

1. Open http://localhost:5173
2. Drag & drop a `.vrm` model (get free ones from [VRoid Hub](https://hub.vroid.com))
3. Use the **Leva controls** (top-right) to manually test expressions
4. Use the **Audio Test** panel (bottom-left) to load a speech audio file and see lip sync in action

## Project Structure

```
src/
├── App.jsx                    # Main app + WebRTC integration entry points
├── components/
│   ├── Scene.jsx              # R3F Canvas, lighting, camera
│   ├── VRMAvatar.jsx          # Avatar + expression driving + idle anims
│   ├── DropZone.jsx           # Drag-and-drop VRM loader
│   └── AudioTestPanel.jsx     # Test audio playback panel
├── hooks/
│   ├── useVRM.js              # VRM model loading
│   └── useAudioAnalyser.js    # Web Audio API analyser management
└── lib/
    └── AudioVisemeAnalyser.js # Frequency → viseme weight engine
```

## Leva Controls

| Panel | Controls |
|---|---|
| **Manual Expressions** | Aa/Ih/Ou/Ee/Oh sliders — directly set VRM mouth shapes |
| **Idle Animations** | Blink timing, breathing, head sway |
| **Expression** | Happy bias when speaking |
| **Audio Visemes** | Enable/disable, gain, silence threshold |
| **Debug** | Log viseme weights to console |

## Wiring Up WebRTC (Pipecat / RTVI / Daily)

The audio analyser hook provides a `connectStream()` function. Pass it a `MediaStream` containing the remote audio track:

### With Daily

```js
import { useAudioAnalyser } from "./hooks/useAudioAnalyser";

const { connectStream, analyser } = useAudioAnalyser();

// When the bot's audio track is available:
const participant = callObject.participants()["bot-participant-id"];
const track = participant.tracks.audio.persistentTrack;
connectStream(new MediaStream([track]));
```

### With RTVI

```js
rtviClient.on("trackStarted", (track, participant) => {
  if (participant.isBot && track.kind === "audio") {
    connectStream(new MediaStream([track]));
  }
});
```

The `analyser` is already passed into the `VRMAvatar` component via `App.jsx`, so once you call `connectStream`, the mouth animations will start automatically.

## Tuning Viseme Thresholds

The `AudioVisemeAnalyser` class normalises frequency band energies to 0–1. The default thresholds work reasonably well for most TTS voices, but you may want to:

1. Enable **Debug** → **Log Viseme Debug** in Leva
2. Observe the logged `f1`, `f2`, `totalEnergy` values while audio plays
3. Adjust the normalisation ranges in `AudioVisemeAnalyser.js` to match your voice

The **Gain** slider in Audio Visemes is a quick way to amplify the entire viseme output if your TTS is quiet.

## Getting VRM Models

- [VRoid Hub](https://hub.vroid.com) — Free community models (many CC0/CC-BY)
- [VRoid Studio](https://vroid.com/studio) — Create your own character
- [Ready Player Me](https://readyplayer.me) — Export as VRM from their avatar creator

## License

MIT
