import * as THREE from "three";
import { VRMExpressionPresetName } from "@pixiv/three-vrm";

/**
 * AnimationController
 *
 * Pure-JS class that owns all VRM animation logic: clip playback, crossfading,
 * blink, breathing, head sway, visemes, and emotions. Reads settings from the
 * Zustand store each frame via the `getState` function passed at construction.
 *
 * Dependencies (mixer, actions, vrm, lipsyncNode) are synced lazily in tick()
 * via _syncDeps — no React effects needed for wiring these up.
 */
export class AnimationController {
  constructor(getState) {
    this._getState = getState;

    // Runtime refs (set via _syncDeps)
    this._mixer = null;
    this._actions = null;
    this._vrm = null;
    this._lipsyncNode = null;

    // Previous dep values for change detection
    this._prevMixer = null;
    this._prevActions = null;
    this._prevVrm = null;
    this._prevLipsyncNode = null;

    // Playback state
    this._currentAction = null;
    this._baseName = null;
    this._bufferClip = null;

    // Blink state
    this._blinkPhase = 0; // 0=waiting, 1=closing, 2=opening
    this._blinkTimer = 0;
    this._blinkWeight = 0;
    this._nextBlink = 2;

    // Breathing
    this._breathPhase = 0;
    this._spineBaseRotation = null;

    // Head sway
    this._swayPhase = 0;
    this._headBaseRotation = null;

    // Finished callback (bound once)
    this._finishedCb = (e) => this._onFinished(e);
  }

  // ---------------------------------------------------------------------------
  // Frame-driven dependency sync (replaces useEffects)
  // ---------------------------------------------------------------------------

  _syncDeps(deps) {
    const { mixer, actions, vrm } = deps;

    // Detect mixer/actions/vrm changes → (re-)init
    if (mixer && vrm && actions && Object.keys(actions).length > 0) {
      if (
        mixer !== this._prevMixer ||
        actions !== this._prevActions ||
        vrm !== this._prevVrm
      ) {
        this._init(mixer, actions, vrm);
        this._prevMixer = mixer;
        this._prevActions = actions;
        this._prevVrm = vrm;

        // Auto-play first clip as base
        const firstName = Object.keys(actions)[0];
        if (firstName) {
          this._getState().setBase(firstName, 0);
        }
      }
    }

    // Read lipsyncNode from store (bypasses R3F Canvas boundary)
    const lipsyncNode = this._getState().lipsyncNode;
    if (lipsyncNode !== this._prevLipsyncNode) {
      this._lipsyncNode = lipsyncNode;
      this._prevLipsyncNode = lipsyncNode;
    }
  }

  _init(mixer, actions, vrm) {
    this._teardown();
    this._mixer = mixer;
    this._actions = actions;
    this._vrm = vrm;

    // Configure all actions for one-shot playback
    for (const action of Object.values(actions)) {
      action.setLoop(THREE.LoopOnce, 1);
      action.clampWhenFinished = true;
    }

    this._mixer.addEventListener("finished", this._finishedCb);
  }

  _teardown() {
    if (this._mixer) {
      this._mixer.removeEventListener("finished", this._finishedCb);
    }
    this._mixer = null;
    this._actions = null;
    this._vrm = null;
    this._currentAction = null;
    this._baseName = null;
    this._bufferClip = null;
    this._headBaseRotation = null;
    this._spineBaseRotation = null;
  }

  dispose() {
    this._teardown();
    this._lipsyncNode = null;
    this._prevMixer = null;
    this._prevActions = null;
    this._prevVrm = null;
    this._prevLipsyncNode = null;
  }

  // ---------------------------------------------------------------------------
  // Playback
  // ---------------------------------------------------------------------------

  setBase(name, fadeDuration = 0.4) {
    this._baseName = name;
    this._play(name, fadeDuration);
  }

  emote(name, fadeDuration = 0.25) {
    this._play(name, fadeDuration);
  }

  stopAll() {
    if (this._mixer) this._mixer.stopAllAction();
    this._currentAction = null;
    this._baseName = null;
  }

  _play(name, fadeDuration = 0.4) {
    if (!this._actions) return;
    const next = this._actions[name];
    if (!next) return;

    const prev = this._currentAction;

    // Same-clip crossfade: clone into buffer, crossfade buffer → original
    if (prev && prev === next && fadeDuration > 0) {
      this._crossfadeSame(next, fadeDuration);
      return;
    }

    next.reset();
    next.play();

    if (fadeDuration > 0) {
      if (prev && prev !== next) prev.fadeOut(fadeDuration);
      next.fadeIn(fadeDuration);
    } else {
      if (prev && prev !== next) prev.setEffectiveWeight(0);
      next.setEffectiveWeight(1);
    }

    this._currentAction = next;
  }

  _crossfadeSame(action, fadeDuration) {
    if (!this._mixer) return;

    // Clean up previous buffer
    if (this._bufferClip) {
      const old = this._mixer.clipAction(this._bufferClip);
      old.stop();
      this._mixer.uncacheAction(this._bufferClip);
      this._mixer.uncacheClip(this._bufferClip);
      this._bufferClip = null;
    }

    // Clone the clip into a buffer at the current time
    const srcClip = action.getClip();
    const bufferClip = srcClip.clone();
    bufferClip.name = srcClip.name + "_buffer";
    this._bufferClip = bufferClip;

    const bufferAction = this._mixer.clipAction(bufferClip);
    bufferAction.setLoop(THREE.LoopOnce, 1);
    bufferAction.clampWhenFinished = true;
    bufferAction.time = action.time;
    bufferAction.play();
    bufferAction.fadeOut(fadeDuration);

    // Reset and fade in the original
    action.reset();
    action.play();
    action.fadeIn(fadeDuration);

    this._currentAction = action;
  }

  _onFinished(e) {
    const { action } = e;

    // Clean up buffer actions silently
    if (this._bufferClip && action.getClip() === this._bufferClip) {
      action.stop();
      this._mixer.uncacheAction(this._bufferClip);
      this._mixer.uncacheClip(this._bufferClip);
      this._bufferClip = null;
      return;
    }

    // If a non-base action finishes, crossfade back to base
    if (
      this._baseName &&
      this._actions &&
      action !== this._actions[this._baseName]
    ) {
      this._play(this._baseName, 0.4);
    }
  }

  // ---------------------------------------------------------------------------
  // Per-frame tick
  // ---------------------------------------------------------------------------

  tick(delta, deps) {
    if (deps) this._syncDeps(deps);
    if (!this._vrm || !this._mixer) return;

    const s = this._getState();

    this._tickBlink(delta, s);
    this._tickBreathing(delta, s);
    this._tickHeadSway(delta, s);
    this._tickVisemes(s);
    this._tickEmotions(s);

    this._vrm.update(delta);
  }

  // ---------------------------------------------------------------------------
  // Blink
  // ---------------------------------------------------------------------------

  _tickBlink(delta, s) {
    if (!s.enableBlink) return;
    const expr = this._vrm.expressionManager;
    if (!expr) return;

    this._blinkTimer += delta;

    switch (this._blinkPhase) {
      case 0: // waiting
        if (this._blinkTimer >= this._nextBlink) {
          this._blinkPhase = 1;
          this._blinkTimer = 0;
        }
        break;
      case 1: // closing
        this._blinkWeight = Math.min(1, this._blinkWeight + delta * 15);
        if (this._blinkWeight >= 1) {
          this._blinkPhase = 2;
        }
        break;
      case 2: // opening
        this._blinkWeight = Math.max(0, this._blinkWeight - delta * 8);
        if (this._blinkWeight <= 0) {
          this._blinkPhase = 0;
          this._blinkTimer = 0;
          this._nextBlink =
            s.blinkMinInterval +
            Math.random() * (s.blinkMaxInterval - s.blinkMinInterval);
        }
        break;
    }

    expr.setValue(VRMExpressionPresetName.Blink, this._blinkWeight);
  }

  // ---------------------------------------------------------------------------
  // Breathing
  // ---------------------------------------------------------------------------

  _tickBreathing(delta, s) {
    if (!s.enableBreathing) return;

    const chest =
      this._vrm.humanoid?.getNormalizedBoneNode("chest") ??
      this._vrm.humanoid?.getNormalizedBoneNode("spine");
    if (!chest) return;

    this._breathPhase += delta * s.breathSpeed;
    const t = Math.sin(this._breathPhase) * s.breathAmount;

    chest.scale.set(1 + t, 1 + t * 0.5, 1 + t);
  }

  // ---------------------------------------------------------------------------
  // Head sway
  // ---------------------------------------------------------------------------

  _tickHeadSway(delta, s) {
    if (!s.enableHeadSway) return;

    const head = this._vrm.humanoid?.getNormalizedBoneNode("head");
    if (!head) return;

    // Capture the post-animation base rotation once per init
    if (!this._headBaseRotation) {
      this._headBaseRotation = {
        x: head.rotation.x,
        z: head.rotation.z,
      };
    }

    this._swayPhase += delta * s.headSwaySpeed;
    const swayX = Math.sin(this._swayPhase * 0.7) * s.headSwayAmount;
    const swayZ = Math.sin(this._swayPhase * 0.5) * s.headSwayAmount * 0.5;

    head.rotation.x = this._headBaseRotation.x + swayX;
    head.rotation.z = this._headBaseRotation.z + swayZ;
  }

  // ---------------------------------------------------------------------------
  // Visemes
  // ---------------------------------------------------------------------------

  _tickVisemes(s) {
    const expr = this._vrm.expressionManager;
    if (!expr) return;

    // Preview viseme (button-triggered, time-limited)
    if (s.previewViseme && performance.now() < s.previewViseme.resetAt) {
      expr.setValue(VRMExpressionPresetName.Aa, 0);
      expr.setValue(VRMExpressionPresetName.Ih, 0);
      expr.setValue(VRMExpressionPresetName.Ou, 0);
      expr.setValue(VRMExpressionPresetName.Ee, 0);
      expr.setValue(VRMExpressionPresetName.Oh, 0);
      expr.setValue(s.previewViseme.name, 0.8);
      return;
    }

    let aa = 0,
      ih = 0,
      ou = 0,
      ee = 0,
      oh = 0;

    // Audio-driven visemes (wLipSync MFCC/WASM)
    if (s.useAudioVisemes && this._lipsyncNode) {
      const w = this._lipsyncNode.weights;
      const vol = this._lipsyncNode.volume;
      if (w) {
        aa = (w.A || 0) * vol * s.visemeGain;
        ih = (w.I || 0) * vol * s.visemeGain;
        ou = (w.U || 0) * vol * s.visemeGain;
        ee = (w.E || 0) * vol * s.visemeGain;
        oh = (w.O || 0) * vol * s.visemeGain;

        // Happy bias when speaking
        if (vol > 0.01 && s.happyBias > 0) {
          const current =
            expr.getValue(VRMExpressionPresetName.Happy) || 0;
          expr.setValue(
            VRMExpressionPresetName.Happy,
            Math.max(current, s.happyBias)
          );
        }
      }
    }

    // Manual viseme overrides (take the max of audio vs manual)
    aa = Math.max(aa, s.manualVisemes.aa);
    ih = Math.max(ih, s.manualVisemes.ih);
    ou = Math.max(ou, s.manualVisemes.ou);
    ee = Math.max(ee, s.manualVisemes.ee);
    oh = Math.max(oh, s.manualVisemes.oh);

    expr.setValue(VRMExpressionPresetName.Aa, Math.min(1, aa));
    expr.setValue(VRMExpressionPresetName.Ih, Math.min(1, ih));
    expr.setValue(VRMExpressionPresetName.Ou, Math.min(1, ou));
    expr.setValue(VRMExpressionPresetName.Ee, Math.min(1, ee));
    expr.setValue(VRMExpressionPresetName.Oh, Math.min(1, oh));
  }

  // ---------------------------------------------------------------------------
  // Emotions
  // ---------------------------------------------------------------------------

  _tickEmotions(s) {
    const expr = this._vrm.expressionManager;
    if (!expr) return;

    const map = {
      happy: VRMExpressionPresetName.Happy,
      angry: VRMExpressionPresetName.Angry,
      sad: VRMExpressionPresetName.Sad,
      relaxed: VRMExpressionPresetName.Relaxed,
      surprised: VRMExpressionPresetName.Surprised,
    };

    for (const [key, preset] of Object.entries(map)) {
      expr.setValue(preset, s.emotions[key] || 0);
    }
  }
}
