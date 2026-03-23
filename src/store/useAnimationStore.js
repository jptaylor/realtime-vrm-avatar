import { create } from "zustand";
import { AnimationController } from "../lib/AnimationController";

export const useAnimationStore = create((set, get) => {
  // Controller is created once with the store. It reads settings via get()
  // during its per-frame tick — by that time the store is fully initialized.
  const controller = new AnimationController(get);

  return {
    controller,

    // --- Clip playback ---
    selectedClip: "VRMA_01",
    baseName: null,
    currentClipName: null,

    // --- Idle animation settings ---
    enableBlink: true,
    blinkMinInterval: 2,
    blinkMaxInterval: 5,

    enableBreathing: true,
    breathSpeed: 0.8,
    breathAmount: 0.012,

    enableHeadSway: true,
    headSwaySpeed: 0.3,
    headSwayAmount: 0.02,

    // --- Emotion weights ---
    emotions: {
      happy: 0,
      angry: 0,
      sad: 0,
      relaxed: 0,
      surprised: 0,
    },
    happyBias: 0.08,

    // --- Manual viseme weights (when audio is off) ---
    manualVisemes: {
      aa: 0,
      ih: 0,
      ou: 0,
      ee: 0,
      oh: 0,
    },

    // --- wLipSync node (set from App, read by controller) ---
    lipsyncNode: null,

    // --- AnalyserNode for frequency visualization ---
    analyser: null,

    // --- Audio viseme settings ---
    useAudioVisemes: true,
    visemeGain: 3.0,

    // --- Preview viseme (button-triggered) ---
    previewViseme: null,

    // --- Controller actions (delegate to the controller instance) ---
    setBase: (name, fadeDuration = 0.4) => {
      set({ baseName: name, currentClipName: name });
      controller.setBase(name, fadeDuration);
    },
    emote: (name, fadeDuration = 0.25) => {
      controller.emote(name, fadeDuration);
    },
    stopAll: () => {
      controller.stopAll();
    },

    // --- Settings actions ---
    setEmotion: (name, value) =>
      set((s) => ({ emotions: { ...s.emotions, [name]: value } })),

    setManualViseme: (name, value) =>
      set((s) => ({ manualVisemes: { ...s.manualVisemes, [name]: value } })),

    triggerPreviewViseme: (name) =>
      set({ previewViseme: { name, resetAt: performance.now() + 1500 } }),

    setOption: (key, value) => set({ [key]: value }),
  };
});
