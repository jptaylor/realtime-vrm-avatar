import { useRef } from "react";
import { useControls, folder, button } from "leva";
import { VRMExpressionPresetName } from "@pixiv/three-vrm";
import {
  useAnimationController,
  VRMA_NAMES,
} from "../hooks/useAnimationController";
import { useAnimationStore } from "../store/useAnimationStore";

export function VRMAvatar({ vrm }) {
  const groupRef = useRef();
  useAnimationController(vrm, groupRef);

  // ---- Leva: main controls ----
  useControls({
    "Viseme Preview": folder(
      {
        "Aa — open": button(() =>
          useAnimationStore
            .getState()
            .triggerPreviewViseme(VRMExpressionPresetName.Aa),
        ),
        "Ih — wide": button(() =>
          useAnimationStore
            .getState()
            .triggerPreviewViseme(VRMExpressionPresetName.Ih),
        ),
        "Ou — round": button(() =>
          useAnimationStore
            .getState()
            .triggerPreviewViseme(VRMExpressionPresetName.Ou),
        ),
        "Ee — narrow": button(() =>
          useAnimationStore
            .getState()
            .triggerPreviewViseme(VRMExpressionPresetName.Ee),
        ),
        "Oh — pucker": button(() =>
          useAnimationStore
            .getState()
            .triggerPreviewViseme(VRMExpressionPresetName.Oh),
        ),
      },
      { collapsed: false },
    ),

    Emotions: folder(
      {
        manualHappy: {
          value: 0,
          min: 0,
          max: 1,
          step: 0.01,
          label: "Happy",
          onChange: (v) => useAnimationStore.getState().setEmotion("happy", v),
        },
        manualAngry: {
          value: 0,
          min: 0,
          max: 1,
          step: 0.01,
          label: "Angry",
          onChange: (v) => useAnimationStore.getState().setEmotion("angry", v),
        },
        manualSad: {
          value: 0,
          min: 0,
          max: 1,
          step: 0.01,
          label: "Sad",
          onChange: (v) => useAnimationStore.getState().setEmotion("sad", v),
        },
        manualRelaxed: {
          value: 0,
          min: 0,
          max: 1,
          step: 0.01,
          label: "Relaxed",
          onChange: (v) =>
            useAnimationStore.getState().setEmotion("relaxed", v),
        },
        manualSurprised: {
          value: 0,
          min: 0,
          max: 1,
          step: 0.01,
          label: "Surprised",
          onChange: (v) =>
            useAnimationStore.getState().setEmotion("surprised", v),
        },
      },
      { collapsed: false },
    ),

    "Manual Expressions": folder(
      {
        manualAa: {
          value: 0,
          min: 0,
          max: 1,
          step: 0.01,
          label: "Aa (open)",
          onChange: (v) =>
            useAnimationStore.getState().setManualViseme("aa", v),
        },
        manualIh: {
          value: 0,
          min: 0,
          max: 1,
          step: 0.01,
          label: "Ih (wide)",
          onChange: (v) =>
            useAnimationStore.getState().setManualViseme("ih", v),
        },
        manualOu: {
          value: 0,
          min: 0,
          max: 1,
          step: 0.01,
          label: "Ou (round)",
          onChange: (v) =>
            useAnimationStore.getState().setManualViseme("ou", v),
        },
        manualEe: {
          value: 0,
          min: 0,
          max: 1,
          step: 0.01,
          label: "Ee (narrow)",
          onChange: (v) =>
            useAnimationStore.getState().setManualViseme("ee", v),
        },
        manualOh: {
          value: 0,
          min: 0,
          max: 1,
          step: 0.01,
          label: "Oh (pucker)",
          onChange: (v) =>
            useAnimationStore.getState().setManualViseme("oh", v),
        },
      },
      { collapsed: true },
    ),

    "Idle Animations": folder(
      {
        enableBlink: {
          value: true,
          label: "Blink",
          onChange: (v) =>
            useAnimationStore.getState().setOption("enableBlink", v),
        },
        blinkMinInterval: {
          value: 2,
          min: 0.5,
          max: 5,
          step: 0.1,
          label: "Blink Min (s)",
          onChange: (v) =>
            useAnimationStore.getState().setOption("blinkMinInterval", v),
        },
        blinkMaxInterval: {
          value: 5,
          min: 2,
          max: 10,
          step: 0.1,
          label: "Blink Max (s)",
          onChange: (v) =>
            useAnimationStore.getState().setOption("blinkMaxInterval", v),
        },
        enableBreathing: {
          value: true,
          label: "Breathing",
          onChange: (v) =>
            useAnimationStore.getState().setOption("enableBreathing", v),
        },
        breathSpeed: {
          value: 0.8,
          min: 0.2,
          max: 3,
          step: 0.05,
          label: "Breath Speed",
          onChange: (v) =>
            useAnimationStore.getState().setOption("breathSpeed", v),
        },
        breathAmount: {
          value: 0.012,
          min: 0,
          max: 0.05,
          step: 0.001,
          label: "Breath Amount",
          onChange: (v) =>
            useAnimationStore.getState().setOption("breathAmount", v),
        },
        enableHeadSway: {
          value: true,
          label: "Head Sway",
          onChange: (v) =>
            useAnimationStore.getState().setOption("enableHeadSway", v),
        },
        headSwaySpeed: {
          value: 0.3,
          min: 0.05,
          max: 1,
          step: 0.01,
          label: "Sway Speed",
          onChange: (v) =>
            useAnimationStore.getState().setOption("headSwaySpeed", v),
        },
        headSwayAmount: {
          value: 0.02,
          min: 0,
          max: 0.1,
          step: 0.005,
          label: "Sway Amount",
          onChange: (v) =>
            useAnimationStore.getState().setOption("headSwayAmount", v),
        },
      },
      { collapsed: true },
    ),

    Expression: folder(
      {
        happyBias: {
          value: 0.08,
          min: 0,
          max: 0.5,
          step: 0.01,
          label: "Happy bias (speaking)",
          onChange: (v) =>
            useAnimationStore.getState().setOption("happyBias", v),
        },
      },
      { collapsed: true },
    ),

    "Audio Visemes": folder(
      {
        useAudioVisemes: {
          value: true,
          label: "Enable Audio Visemes",
          onChange: (v) =>
            useAnimationStore.getState().setOption("useAudioVisemes", v),
        },
        visemeGain: {
          value: 3.0,
          min: 0.1,
          max: 10.0,
          step: 0.05,
          label: "Gain",
          onChange: (v) =>
            useAnimationStore.getState().setOption("visemeGain", v),
        },
      },
      { collapsed: true },
    ),
  });

  // ---- Leva: animation clip controls ----
  useControls("Animations", {
    clip: {
      label: "Clip",
      value: VRMA_NAMES[0],
      options: VRMA_NAMES,
      onChange: (v) =>
        useAnimationStore.getState().setOption("selectedClip", v),
    },
    "Set Base": button(() => {
      const { selectedClip, setBase } = useAnimationStore.getState();
      setBase(selectedClip, 0.4);
    }),
    Emote: button(() => {
      const { selectedClip, emote } = useAnimationStore.getState();
      emote(selectedClip, 0.25);
    }),
    Stop: button(() => useAnimationStore.getState().stopAll()),
  });

  if (!vrm) return null;
  return (
    <group ref={groupRef}>
      <primitive object={vrm.scene} />
    </group>
  );
}
