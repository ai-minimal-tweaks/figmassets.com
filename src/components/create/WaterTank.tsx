"use client";
/**
 * A glass tank of water simulated with a 2D wave equation on a height field.
 * The cursor stirs the surface, clicks throw splashes, droplets follow
 * ballistic physics and ripple the surface where they land, and the tank
 * leans toward the pointer so the water sloshes against the walls.
 */
import { Canvas, useFrame, type ThreeEvent } from "@react-three/fiber";
import { Edges, Environment, Lightformer } from "@react-three/drei";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useMediaQuery } from "@/hooks/useMediaQuery";

const W = 4.2; // tank width
const D = 2.4; // tank depth
const H = 2.4; // tank height
const LEVEL = -0.15; // resting water level (tank-local y)
const NX = 84;
const NZ = 48;
const MAX_DROPS = 160;

type Sim = { h: Float32Array; v: Float32Array };

function disturb(sim: Sim, col: number, row: number, radius: number, amount: number) {
  const r2 = radius * radius;
  for (let z = Math.max(1, Math.floor(row - radius)); z <= Math.min(NZ - 2, Math.ceil(row + radius)); z++) {
    for (let x = Math.max(1, Math.floor(col - radius)); x <= Math.min(NX - 2, Math.ceil(col + radius)); x++) {
      const d2 = (x - col) ** 2 + (z - row) ** 2;
      if (d2 < r2) sim.v[z * NX + x] += amount * (1 - d2 / r2);
    }
  }
}

const toGrid = (x: number, z: number) => ({ col: ((x + W / 2) / W) * (NX - 1), row: ((z + D / 2) / D) * (NZ - 1) });

function Tank({ reduced }: { reduced: boolean }) {
  const tank = useRef<THREE.Group>(null);
  const surface = useRef<THREE.Mesh>(null);
  const drops = useRef<THREE.InstancedMesh>(null);
  const state = useRef({
    sim: { h: new Float32Array(NX * NZ), v: new Float32Array(NX * NZ) } as Sim,
    drops: Array.from({ length: MAX_DROPS }, () => ({ alive: false, p: new THREE.Vector3(), v: new THREE.Vector3(), s: 1 })),
    last: null as THREE.Vector3 | null,
    lastRot: 0,
    nextAmbient: 1.2,
    dummy: new THREE.Object3D(),
  });

  const geometry = useMemo(() => {
    const g = new THREE.PlaneGeometry(W - 0.06, D - 0.06, NX - 1, NZ - 1);
    g.rotateX(-Math.PI / 2); // vertices now lie in x/z with y as height
    return g;
  }, []);

  const spawn = (x: number, y: number, z: number, count: number, power: number) => {
    const s = state.current;
    for (let i = 0, n = 0; i < MAX_DROPS && n < count; i++) {
      const d = s.drops[i];
      if (d.alive) continue;
      d.alive = true;
      d.p.set(x + (Math.random() - 0.5) * 0.15, y, z + (Math.random() - 0.5) * 0.15);
      const a = Math.random() * Math.PI * 2;
      const sp = (0.4 + Math.random() * 0.9) * power;
      d.v.set(Math.cos(a) * sp, (1.6 + Math.random() * 1.6) * power, Math.sin(a) * sp * 0.6);
      d.s = 0.5 + Math.random() * 0.9;
      n++;
    }
  };

  const splashAt = (local: THREE.Vector3, power: number) => {
    const { col, row } = toGrid(local.x, local.z);
    disturb(state.current.sim, col, row, 3.2, -0.22 * power);
    spawn(local.x, LEVEL + 0.05, local.z, Math.round(10 + power * 18), power);
  };

  const onMove = (e: ThreeEvent<PointerEvent>) => {
    if (!tank.current) return;
    const local = tank.current.worldToLocal(e.point.clone());
    const s = state.current;
    const speed = s.last ? s.last.distanceTo(local) : 0;
    s.last = local.clone();
    const { col, row } = toGrid(local.x, local.z);
    disturb(s.sim, col, row, 2.4, -Math.min(0.12, 0.02 + speed * 0.5));
    if (speed > 0.18) spawn(local.x, LEVEL + 0.05, local.z, Math.min(10, Math.round(speed * 20)), Math.min(1, speed * 2.5));
  };

  useFrame((frame, dtRaw) => {
    const dt = Math.min(dtRaw, 1 / 30);
    const t = frame.clock.elapsedTime;
    const s = state.current;
    const { h, v } = s.sim;

    // The tank leans toward the pointer; fast turns slosh water against the walls.
    if (tank.current && !reduced) {
      const targetY = frame.pointer.x * 0.35;
      const targetX = -frame.pointer.y * 0.08 + 0.05;
      tank.current.rotation.y += (targetY - tank.current.rotation.y) * 0.06;
      tank.current.rotation.x += (targetX - tank.current.rotation.x) * 0.06;
      const angular = tank.current.rotation.y - s.lastRot;
      s.lastRot = tank.current.rotation.y;
      if (Math.abs(angular) > 0.0008) {
        for (let z = 1; z < NZ - 1; z++) {
          v[z * NX + 2] += angular * 1.6;
          v[z * NX + NX - 3] -= angular * 1.6;
        }
      }
    }

    // Ambient drips keep the water alive when nobody is interacting.
    if (!reduced && t > s.nextAmbient) {
      s.nextAmbient = t + 0.9 + Math.random() * 1.4;
      const x = (Math.random() - 0.5) * (W - 0.8);
      const z = (Math.random() - 0.5) * (D - 0.6);
      for (const d of s.drops) {
        if (d.alive) continue;
        d.alive = true;
        d.p.set(x, H / 2 + 0.9, z);
        d.v.set(0, -0.5, 0);
        d.s = 1.4;
        break;
      }
    }

    // Wave equation, two sub-steps per frame for stability.
    if (!reduced)
      for (let step = 0; step < 2; step++) {
        for (let z = 1; z < NZ - 1; z++) {
          for (let x = 1; x < NX - 1; x++) {
            const i = z * NX + x;
            const avg = (h[i - 1] + h[i + 1] + h[i - NX] + h[i + NX]) * 0.25;
            v[i] += (avg - h[i]) * 0.9;
            v[i] *= 0.985;
          }
        }
        for (let i = 0; i < h.length; i++) h[i] += v[i];
        // Reflective walls
        for (let x = 0; x < NX; x++) {
          h[x] = h[NX + x];
          h[(NZ - 1) * NX + x] = h[(NZ - 2) * NX + x];
        }
        for (let z = 0; z < NZ; z++) {
          h[z * NX] = h[z * NX + 1];
          h[z * NX + NX - 1] = h[z * NX + NX - 2];
        }
      }

    // Push heights into the surface mesh.
    const geo = surface.current?.geometry;
    if (geo) {
      const pos = geo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) pos.setY(i, LEVEL + h[i] * 0.9);
      pos.needsUpdate = true;
      geo.computeVertexNormals();
    }

    // Droplets
    if (drops.current) {
      let n = 0;
      for (const d of s.drops) {
        if (!d.alive) continue;
        d.v.y -= 9.8 * dt;
        d.p.addScaledVector(d.v, dt);
        // bounce off glass walls
        if (Math.abs(d.p.x) > W / 2 - 0.05) {
          d.p.x = Math.sign(d.p.x) * (W / 2 - 0.05);
          d.v.x *= -0.4;
        }
        if (Math.abs(d.p.z) > D / 2 - 0.05) {
          d.p.z = Math.sign(d.p.z) * (D / 2 - 0.05);
          d.v.z *= -0.4;
        }
        const { col, row } = toGrid(d.p.x, d.p.z);
        const ci = Math.round(Math.min(NZ - 1, Math.max(0, row))) * NX + Math.round(Math.min(NX - 1, Math.max(0, col)));
        const surfaceY = LEVEL + h[ci] * 0.9;
        if (d.v.y < 0 && d.p.y < surfaceY) {
          d.alive = false;
          const impact = Math.min(1, -d.v.y / 6);
          disturb(s.sim, col, row, 1.8 + d.s, -0.05 * d.s * (0.4 + impact));
          if (d.s > 1.2 && impact > 0.5) spawn(d.p.x, LEVEL + 0.05, d.p.z, 6, 0.55);
          continue;
        }
        s.dummy.position.copy(d.p);
        const stretch = 1 + Math.min(1.5, d.v.length() * 0.12);
        s.dummy.scale.set(d.s * 0.045, d.s * 0.045 * stretch, d.s * 0.045);
        s.dummy.lookAt(d.p.x + d.v.x, d.p.y + d.v.y, d.p.z + d.v.z);
        s.dummy.rotateX(Math.PI / 2);
        s.dummy.updateMatrix();
        drops.current.setMatrixAt(n++, s.dummy.matrix);
      }
      drops.current.count = n;
      drops.current.instanceMatrix.needsUpdate = true;
    }
  });

  // Keep the body's top face well below the moving surface to avoid z-fighting.
  const waterBodyHeight = LEVEL - 0.14 + H / 2;

  return (
    <group ref={tank} position={[0, -0.35, 0]}>
      {/* Glass */}
      <mesh>
        <boxGeometry args={[W, H, D]} />
        <meshPhysicalMaterial color="#d8f3ff" transparent opacity={0.08} roughness={0.05} metalness={0} clearcoat={1} side={THREE.BackSide} />
        <Edges color="#bfe9ff" threshold={15} />
      </mesh>
      {/* Water body below the surface */}
      <mesh position={[0, -H / 2 + waterBodyHeight / 2, 0]}>
        <boxGeometry args={[W - 0.06, waterBodyHeight, D - 0.06]} />
        <meshPhysicalMaterial color="#0b8fd1" transparent opacity={0.55} roughness={0.15} />
      </mesh>
      {/* Animated surface */}
      <mesh
        ref={surface}
        geometry={geometry}
        onPointerMove={onMove}
        onPointerDown={(e) => tank.current && splashAt(tank.current.worldToLocal(e.point.clone()), 1)}
        onPointerLeave={() => (state.current.last = null)}
      >
        <meshPhysicalMaterial color="#1abcfe" transparent opacity={0.88} roughness={0.06} metalness={0.1} clearcoat={1} clearcoatRoughness={0.05} side={THREE.DoubleSide} />
      </mesh>
      {/* Droplets */}
      <instancedMesh ref={drops} args={[undefined, undefined, MAX_DROPS]} frustumCulled={false}>
        <sphereGeometry args={[1, 10, 10]} />
        <meshPhysicalMaterial color="#8fdcff" roughness={0.05} clearcoat={1} transparent opacity={0.95} />
      </instancedMesh>
      {/* Base */}
      <mesh position={[0, -H / 2 - 0.08, 0]}>
        <boxGeometry args={[W + 0.3, 0.16, D + 0.3]} />
        <meshStandardMaterial color="#26262c" roughness={0.6} />
      </mesh>
    </group>
  );
}

export default function WaterTank({ className }: { className?: string }) {
  const reduced = useMediaQuery("(prefers-reduced-motion: reduce)", false);
  return (
    <div className={className}>
      <Canvas dpr={[1, 1.75]} camera={{ position: [0, 2.4, 7.2], fov: 36 }} gl={{ antialias: true, alpha: true }} onCreated={({ camera }) => camera.lookAt(0, -0.4, 0)}>
        <ambientLight intensity={0.6} />
        <directionalLight position={[3, 6, 4]} intensity={1.8} />
        <pointLight position={[-4, 2, 3]} intensity={18} color="#a259ff" />
        <Environment resolution={128}>
          <Lightformer intensity={2.4} position={[0, 5, 2]} scale={[10, 2, 1]} />
          <Lightformer intensity={1.2} color="#bfe9ff" position={[-5, 1, 3]} scale={[2, 6, 1]} />
          <Lightformer intensity={1} color="#ffd8cc" position={[5, 1, 3]} scale={[2, 6, 1]} />
        </Environment>
        <Tank reduced={reduced} />
      </Canvas>
    </div>
  );
}
