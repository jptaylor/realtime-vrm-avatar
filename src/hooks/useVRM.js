import { useState, useEffect, useCallback } from "react";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { VRMLoaderPlugin, VRMUtils } from "@pixiv/three-vrm";
import { VRMAnimationLoaderPlugin, createVRMAnimationClip } from "@pixiv/three-vrm-animation";

/**
 * useVRM
 *
 * Loads a .vrm file from a URL or File object.
 * Returns { vrm, loading, error, loadFromUrl, loadFromFile }.
 */
export function useVRM(initialUrl = null) {
  const [vrm, setVrm] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const load = useCallback((urlOrBlob) => {
    setLoading(true);
    setError(null);

    // Dispose previous VRM scene
    if (vrm) {
      vrm.scene?.traverse?.((child) => {
        if (child.geometry) child.geometry.dispose();
        if (child.material) {
          const materials = Array.isArray(child.material)
            ? child.material
            : [child.material];
          materials.forEach((m) => m.dispose());
        }
      });
    }

    const loader = new GLTFLoader();
    loader.register((parser) => new VRMLoaderPlugin(parser));
    loader.register((parser) => new VRMAnimationLoaderPlugin(parser));

    const url =
      typeof urlOrBlob === "string"
        ? urlOrBlob
        : URL.createObjectURL(urlOrBlob);

    loader.load(
      url,
      (gltf) => {
        const loadedVrm = gltf.userData.vrm;

        if (loadedVrm) {
          // Performance optimisations recommended by @pixiv/three-vrm
          VRMUtils.removeUnnecessaryVertices(gltf.scene);
          VRMUtils.combineSkeletons(gltf.scene);
          VRMUtils.combineMorphs(loadedVrm);

          // Disable frustum culling so the avatar never disappears at frame edges
          loadedVrm.scene.traverse((obj) => { obj.frustumCulled = false; });

          // Rotate to face camera (+Z by default)
          loadedVrm.scene.rotation.y = Math.PI;

          // Convert VRM-format animations (from .vrma or VRM with baked anims)
          // to proper AnimationClips that target the humanoid bones correctly.
          // Fall back to raw gltf.animations for non-VRM baked clips.
          const vrmAnims = gltf.userData.vrmAnimations ?? [];
          const vrmClips = vrmAnims.map((a) => createVRMAnimationClip(a, loadedVrm));
          loadedVrm._animations = vrmClips.length > 0 ? vrmClips : (gltf.animations ?? []);

          setVrm(loadedVrm);
          setLoading(false);

          if (loadedVrm.expressionManager) {
            const names = loadedVrm.expressionManager.expressions.map(
              (e) => e.expressionName
            );
            console.log("[VRM] Available expressions:", names);
          }
          if (loadedVrm._animations.length) {
            console.log("[VRM] Available animations:", loadedVrm._animations.map((a) => a.name));
          }
        } else {
          // Plain GLB — wrap scene so VRMAvatar renders without crashing
          console.log("[VRM] No VRM data found; rendering as plain GLB.");
          setVrm({
            scene: gltf.scene,
            expressionManager: null,
            humanoid: null,
            update: () => {},
            _animations: gltf.animations,
          });
          setLoading(false);
        }
      },
      undefined,
      (err) => {
        console.error("[VRM] Load error:", err);
        setError(err.message || "Failed to load model");
        setLoading(false);
      }
    );
  }, [vrm]);

  const loadFromUrl = useCallback((url) => load(url), [load]);
  const loadFromFile = useCallback((file) => load(file), [load]);

  // Auto-load initial URL
  useEffect(() => {
    if (initialUrl) loadFromUrl(initialUrl);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return { vrm, loading, error, loadFromUrl, loadFromFile };
}
