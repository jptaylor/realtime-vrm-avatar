import { useState, useEffect } from "react";
import { useFrame } from "@react-three/fiber";
import { useAnimations } from "@react-three/drei";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import {
  VRMAnimationLoaderPlugin,
  createVRMAnimationClip,
} from "@pixiv/three-vrm-animation";
import { useAnimationStore } from "../store/useAnimationStore";

const VRMA_URLS = [
  "/models/VRMA_01.vrma",
  "/models/VRMA_02.vrma",
  "/models/VRMA_03.vrma",
  "/models/VRMA_04.vrma",
  "/models/VRMA_05.vrma",
  "/models/VRMA_06.vrma",
  "/models/VRMA_07.vrma",
];

export const VRMA_NAMES = VRMA_URLS.map((u) =>
  u.split("/").pop().replace(".vrma", "")
);

/**
 * useAnimationController
 *
 * Bridges React/R3F lifecycle with the AnimationController stored in Zustand.
 * Only two effects remain:
 *   1. Clip loading (genuinely async)
 *   2. Unmount cleanup
 *
 * Init and analyser wiring are handled frame-by-frame inside the controller's
 * tick() via _syncDeps — no effects needed.
 */
export function useAnimationController(vrm, groupRef) {
  const [clips, setClips] = useState([]);
  const controller = useAnimationStore((s) => s.controller);

  // ---- Load VRMA clips (genuine async side effect) ----
  useEffect(() => {
    if (!vrm?.scene) {
      setClips([]);
      return;
    }

    let cancelled = false;
    const loader = new GLTFLoader();
    loader.register((parser) => new VRMAnimationLoaderPlugin(parser));

    Promise.all(
      VRMA_URLS.map((url) =>
        new Promise((resolve, reject) =>
          loader.load(url, resolve, undefined, reject)
        )
          .then((gltf) => {
            const vrmAnim = gltf.userData.vrmAnimations?.[0];
            if (!vrmAnim) return null;
            const clip = createVRMAnimationClip(vrmAnim, vrm);
            clip.name = url.split("/").pop().replace(".vrma", "");
            return clip;
          })
          .catch((err) => {
            console.warn(`[VRMA] Failed to load ${url}:`, err);
            return null;
          })
      )
    ).then((results) => {
      if (cancelled) return;
      const valid = results.filter(Boolean);
      console.log("[VRMA] Loaded:", valid.map((c) => c.name));
      setClips(valid);
    });

    return () => {
      cancelled = true;
      setClips([]);
    };
  }, [vrm]);

  // ---- Drei useAnimations: creates mixer + AnimationActions ----
  const { actions, mixer } = useAnimations(clips, groupRef);

  // ---- Per-frame tick with deps (handles init + animation) ----
  // Analyser is read from the store inside tick (bypasses R3F Canvas boundary)
  useFrame((_, delta) => {
    controller.tick(delta, { mixer, actions, vrm });
  });

  // ---- Cleanup on unmount only ----
  useEffect(() => {
    return () => controller.dispose();
  }, [controller]);
}
