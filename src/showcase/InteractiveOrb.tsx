"use client";
import { Canvas, useFrame } from "@react-three/fiber";
import { MeshDistortMaterial, OrbitControls } from "@react-three/drei";
import { useRef } from "react";
import type { Mesh } from "three";

export type InteractiveOrbProps = {
  color?: string;
  emissive?: string;
  distort?: number;
  speed?: number;
  metalness?: number;
  roughness?: number;
  wireframe?: boolean;
  autoRotate?: boolean;
  background?: string;
};

function Orb({ color, emissive, distort, speed, metalness, roughness, wireframe }: Required<Omit<InteractiveOrbProps, "autoRotate" | "background">>) {
  const ref = useRef<Mesh>(null);
  useFrame((state) => {
    if (!ref.current) return;
    ref.current.rotation.y += 0.003;
    const { x, y } = state.pointer;
    ref.current.position.x += (x * 0.3 - ref.current.position.x) * 0.05;
    ref.current.position.y += (y * 0.3 - ref.current.position.y) * 0.05;
  });
  return (
    <mesh ref={ref}>
      <icosahedronGeometry args={[1.25, 64]} />
      <MeshDistortMaterial color={color} emissive={emissive} emissiveIntensity={0.25} distort={distort} speed={speed} metalness={metalness} roughness={roughness} wireframe={wireframe} />
    </mesh>
  );
}

export default function InteractiveOrb({
  color = "#a259ff",
  emissive = "#1abcfe",
  distort = 0.45,
  speed = 2,
  metalness = 0.3,
  roughness = 0.15,
  wireframe = false,
  autoRotate = true,
  background = "#07070b",
}: InteractiveOrbProps) {
  return (
    <div style={{ width: "100%", height: "100%", background }}>
      <Canvas camera={{ position: [0, 0, 4.8], fov: 45 }} dpr={[1, 2]}>
        <ambientLight intensity={0.4} />
        <directionalLight position={[3, 3, 3]} intensity={2} />
        <pointLight position={[-3, -2, 2]} intensity={20} color={emissive} />
        <Orb color={color} emissive={emissive} distort={distort} speed={speed} metalness={metalness} roughness={roughness} wireframe={wireframe} />
        <OrbitControls enableZoom={false} enablePan={false} autoRotate={autoRotate} autoRotateSpeed={1.2} />
      </Canvas>
    </div>
  );
}
