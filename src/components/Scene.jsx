import { Canvas } from "@react-three/fiber";
import { OrbitControls, Grid, Environment } from "@react-three/drei";
import { VRMAvatar } from "./VRMAvatar";

export function Scene({ vrm }) {
  return (
    <Canvas
      camera={{ position: [0, 1.4, 1.2], fov: 35 }}
      style={{ background: "#111" }}
      gl={{ antialias: true, alpha: false }}
    >
      {/* Lighting */}
      <ambientLight intensity={0.4} />
      <directionalLight position={[2, 3, 4]} intensity={1.2} castShadow />
      <directionalLight position={[-2, 1, -2]} intensity={0.3} color="#aaccff" />

      {/* Environment for reflections on VRM materials */}
      <Environment preset="studio" />

      {/* Avatar */}
      <VRMAvatar vrm={vrm} />

      {/* Controls — orbit around head height */}
      <OrbitControls
        target={[0, 1.3, 0]}
        minDistance={0.5}
        maxDistance={4}
        enablePan={false}
      />

      {/* Ground reference */}
      <Grid
        args={[10, 10]}
        position={[0, 0, 0]}
        cellSize={0.5}
        cellThickness={0.5}
        cellColor="#333"
        sectionSize={2}
        sectionThickness={1}
        sectionColor="#444"
        fadeDistance={8}
        infiniteGrid
      />
    </Canvas>
  );
}
