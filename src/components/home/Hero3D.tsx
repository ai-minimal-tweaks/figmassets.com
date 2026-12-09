"use client";
/**
 * The Figma Assets crew: six 3D characters extruded from the pieces of the
 * logo. They drop in, assemble into the mark, follow your cursor with their
 * eyes, blink, bounce when poked and periodically break into a wave.
 */
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { ContactShadows, Environment, Float, Lightformer } from "@react-three/drei";
import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { LogoMark } from "../shell/Logo";

type PieceKind = "left" | "right" | "sparkle" | "drop" | "gem";
type CharacterDef = { kind: PieceKind; color: string; cell: [number, number]; scatter: [number, number, number]; name: string };

const CELL = 1.22;
const CREW: CharacterDef[] = [
  { kind: "left", color: "#F24E1E", cell: [-0.5, 1], scatter: [-2.6, 1.5, -0.6], name: "Red" },
  { kind: "right", color: "#FF7262", cell: [0.5, 1], scatter: [2.5, 1.9, -1.2], name: "Coral" },
  { kind: "left", color: "#A259FF", cell: [-0.5, 0], scatter: [-3.0, -0.6, 0.4], name: "Violet" },
  { kind: "sparkle", color: "#1ABCFE", cell: [0.5, 0], scatter: [0.1, 0.6, 1.2], name: "Spark" },
  { kind: "drop", color: "#0ACF83", cell: [-0.5, -1], scatter: [-1.1, -1.8, 0.6], name: "Mint" },
  { kind: "gem", color: "#FFC83D", cell: [0.5, -1], scatter: [2.4, -1.3, 0.2], name: "Gem" },
];

function makeShape(kind: PieceKind): THREE.Shape {
  const s = new THREE.Shape();
  const r = 0.5;
  switch (kind) {
    case "left":
      s.moveTo(0.5, -0.5);
      s.lineTo(0, -0.5);
      s.absarc(0, 0, r, -Math.PI / 2, Math.PI / 2, true);
      s.lineTo(0.5, 0.5);
      s.closePath();
      break;
    case "right":
      s.moveTo(-0.5, -0.5);
      s.lineTo(0, -0.5);
      s.absarc(0, 0, r, -Math.PI / 2, Math.PI / 2, false);
      s.lineTo(-0.5, 0.5);
      s.closePath();
      break;
    case "drop":
      s.moveTo(0.5, 0.5);
      s.lineTo(0, 0.5);
      s.absarc(0, 0, r, Math.PI / 2, Math.PI * 2, false);
      s.lineTo(0.5, 0.5);
      s.closePath();
      break;
    case "sparkle": {
      const k = 0.1, R = 0.62;
      s.moveTo(0, R);
      s.quadraticCurveTo(k, k, R, 0);
      s.quadraticCurveTo(k, -k, 0, -R);
      s.quadraticCurveTo(-k, -k, -R, 0);
      s.quadraticCurveTo(-k, k, 0, R);
      break;
    }
    case "gem": {
      const w = 0.62, rr = 0.14;
      s.moveTo(-w / 2 + rr, -w / 2);
      s.lineTo(w / 2 - rr, -w / 2);
      s.quadraticCurveTo(w / 2, -w / 2, w / 2, -w / 2 + rr);
      s.lineTo(w / 2, w / 2 - rr);
      s.quadraticCurveTo(w / 2, w / 2, w / 2 - rr, w / 2);
      s.lineTo(-w / 2 + rr, w / 2);
      s.quadraticCurveTo(-w / 2, w / 2, -w / 2, w / 2 - rr);
      s.lineTo(-w / 2, -w / 2 + rr);
      s.quadraticCurveTo(-w / 2, -w / 2, -w / 2 + rr, -w / 2);
      break;
    }
  }
  return s;
}

const DEPTH = 0.42;

function useGeometry(kind: PieceKind) {
  return useMemo(() => {
    const g = new THREE.ExtrudeGeometry(makeShape(kind), {
      depth: DEPTH,
      bevelEnabled: true,
      bevelThickness: 0.09,
      bevelSize: 0.07,
      bevelSegments: 8,
      curveSegments: 48,
    });
    g.center();
    g.computeVertexNormals();
    return g;
  }, [kind]);
}

const easeOutBack = (x: number) => 1 + 2.4 * Math.pow(x - 1, 3) + 1.4 * Math.pow(x - 1, 2);
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

export type CrewHandle = { wave: () => void; toggle: () => void };

type CharacterProps = {
  def: CharacterDef;
  index: number;
  assembled: boolean;
  reduced: boolean;
  waveAt: React.MutableRefObject<number>;
};

function Character({ def, index, assembled, reduced, waveAt }: CharacterProps) {
  const geom = useGeometry(def.kind);
  const group = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const pupils = useRef<THREE.Group[]>([]);
  const eyes = useRef<THREE.Group>(null);
  const jump = useRef({ start: -10, spin: 0 });
  const poked = useRef(false);
  const lastWave = useRef(-100);
  const blink = useRef({ next: 1.5 + ((index * 1.37) % 4), until: 0 });
  const [hovered, setHovered] = useState(false);
  const vecs = useRef({ target: new THREE.Vector3(), look: new THREE.Vector3() });
  const { viewport } = useThree();

  const formation = useMemo(() => new THREE.Vector3(def.cell[0] * CELL * 1.1, def.cell[1] * CELL * 1.07, 0), [def.cell]);
  const scatter = useMemo(() => new THREE.Vector3(...def.scatter), [def.scatter]);
  const faceZ = DEPTH / 2 + 0.1;
  const eyeY = def.kind === "drop" ? 0.06 : def.kind === "sparkle" ? 0.08 : def.kind === "gem" ? 0.05 : 0.06;
  const eyeX = def.kind === "sparkle" || def.kind === "gem" ? 0.1 : def.kind === "left" ? 0.02 : def.kind === "right" ? -0.02 : 0;
  const eyeGap = def.kind === "sparkle" || def.kind === "gem" ? 0.085 : 0.13;
  const eyeR = def.kind === "sparkle" || def.kind === "gem" ? 0.06 : 0.085;

  useFrame((state, dt) => {
    const g = group.current, b = body.current;
    if (!g || !b) return;
    const { target, look } = vecs.current;
    const t = state.clock.elapsedTime;
    // Drop-in entrance
    const entry = reduced ? 1 : clamp01((t - 0.25 - index * 0.14) / 0.9);
    const base = assembled ? formation : scatter;
    target.copy(base);
    if (!reduced) {
      target.y += Math.sin(t * 1.4 + index * 1.1) * (assembled ? 0.05 : 0.18);
      if (!assembled) target.x += Math.cos(t * 0.6 + index) * 0.15;
    }
    if (poked.current) {
      poked.current = false;
      jump.current = { start: t, spin: 1 };
    }
    // Wave: periodic jump in sequence
    if (waveAt.current !== lastWave.current && t >= waveAt.current + index * 0.11) {
      lastWave.current = waveAt.current;
      if (t - waveAt.current < 1.5) jump.current = { start: t, spin: index % 3 === 1 ? 1 : 0 };
    }
    const jt = (t - jump.current.start) / 0.75;
    let squash = 1;
    if (jt >= 0 && jt <= 1) {
      target.y += Math.sin(Math.PI * jt) * 0.9;
      squash = jt < 0.12 ? 1 - jt * 1.5 : jt > 0.88 ? 1 - (1 - jt) * 1.5 : 1 + Math.sin(Math.PI * jt) * 0.08;
    }
    const k = 1 - Math.pow(0.0015, dt);
    g.position.lerp(target, entry < 1 ? 1 : k * 0.9);
    if (entry < 1) g.position.y = THREE.MathUtils.lerp(9 + index * 0.6, target.y, easeOutBack(entry));
    // Body tilts toward the pointer; spin on flips.
    const px = state.pointer.x, py = state.pointer.y;
    const spin = jt >= 0 && jt <= 1 && jump.current.spin ? jt * Math.PI * 2 : 0;
    b.rotation.y = THREE.MathUtils.lerp(b.rotation.y, px * 0.45 + (hovered ? 0.2 : 0), k);
    b.rotation.x = THREE.MathUtils.lerp(b.rotation.x, -py * 0.3, k);
    b.rotation.z = spin ? spin : THREE.MathUtils.lerp(b.rotation.z, hovered ? Math.sin(t * 12) * 0.06 : 0, k);
    const sy = squash, sx = 1 + (1 - squash) * 0.6;
    b.scale.set(THREE.MathUtils.lerp(b.scale.x, sx * (hovered ? 1.06 : 1), 0.3), THREE.MathUtils.lerp(b.scale.y, sy * (hovered ? 1.06 : 1), 0.3), b.scale.z);
    // Eyes follow pointer
    look.set((px * viewport.width) / 2 - g.position.x, (py * viewport.height) / 2 - g.position.y, 4);
    look.normalize();
    pupils.current.forEach((p) => {
      if (!p) return;
      p.position.x = THREE.MathUtils.lerp(p.position.x, look.x * eyeR * 0.45, 0.2);
      p.position.y = THREE.MathUtils.lerp(p.position.y, look.y * eyeR * 0.45, 0.2);
    });
    // Blink
    if (!reduced && eyes.current) {
      if (t > blink.current.next) {
        blink.current.until = t + 0.12;
        blink.current.next = t + 2 + Math.random() * 5;
      }
      const closed = t < blink.current.until;
      eyes.current.scale.y = THREE.MathUtils.lerp(eyes.current.scale.y, closed ? 0.08 : 1, 0.5);
    }
  });

  return (
    <group ref={group} position={[scatter.x, 9, scatter.z]}>
      <group
        ref={body}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHovered(true);
          document.body.style.cursor = "pointer";
        }}
        onPointerOut={() => {
          setHovered(false);
          document.body.style.cursor = "";
        }}
        onClick={(e) => {
          e.stopPropagation();
          poked.current = true;
        }}
      >
        <mesh geometry={geom} castShadow rotation={[0, 0, def.kind === "gem" ? Math.PI / 4 : 0]}>
          <meshPhysicalMaterial color={def.color} roughness={0.28} metalness={0.02} clearcoat={1} clearcoatRoughness={0.18} sheen={0.4} sheenColor="#ffffff" />
        </mesh>
        {/* Face */}
        <group position={[eyeX, eyeY, faceZ]}>
          <group ref={eyes}>
            {[-1, 1].map((side, i) => (
              <group key={side} position={[side * eyeGap, 0, 0]}>
                <mesh>
                  <sphereGeometry args={[eyeR, 24, 24]} />
                  <meshStandardMaterial color="#ffffff" roughness={0.15} />
                </mesh>
                <group
                  ref={(n) => {
                    if (n) pupils.current[i] = n;
                  }}
                >
                  <mesh position={[0, 0, eyeR * 0.72]}>
                    <sphereGeometry args={[eyeR * 0.52, 20, 20]} />
                    <meshStandardMaterial color="#0b0b10" roughness={0.1} />
                  </mesh>
                  <mesh position={[eyeR * 0.18, eyeR * 0.2, eyeR * 1.15]}>
                    <sphereGeometry args={[eyeR * 0.14, 10, 10]} />
                    <meshBasicMaterial color="#ffffff" />
                  </mesh>
                </group>
              </group>
            ))}
          </group>
          {/* Smile */}
          <mesh position={[0, -eyeR * 1.7, 0.02]} rotation={[0, 0, Math.PI]}>
            <torusGeometry args={[eyeR * 0.75, eyeR * 0.18, 8, 24, Math.PI]} />
            <meshStandardMaterial color="#0b0b10" roughness={0.3} />
          </mesh>
          {/* Cheeks */}
          {def.kind !== "sparkle" && def.kind !== "gem" &&
            [-1, 1].map((side) => (
              <mesh key={side} position={[side * eyeGap * 1.9, -eyeR * 1.2, -0.01]}>
                <circleGeometry args={[eyeR * 0.55, 20]} />
                <meshBasicMaterial color="#ff9ab3" transparent opacity={0.55} />
              </mesh>
            ))}
        </group>
      </group>
    </group>
  );
}

/** Deterministic pseudo-random in [0, 1) so renders stay pure. */
const rand = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

const CONFETTI = Array.from({ length: 14 }, (_, i) => ({
  pos: [(rand(i) - 0.5) * 9, (rand(i + 50) - 0.5) * 6, -2 - rand(i + 99) * 3] as [number, number, number],
  color: ["#F24E1E", "#FF7262", "#A259FF", "#1ABCFE", "#0ACF83", "#FFC83D"][i % 6],
  kind: i % 3,
  s: 0.08 + rand(i + 7) * 0.14,
}));

function Confetti() {
  const items = CONFETTI;
  return (
    <>
      {items.map((c, i) => (
        <Float key={i} speed={1 + (i % 4) * 0.4} rotationIntensity={2} floatIntensity={1.5}>
          <mesh position={c.pos} scale={c.s}>
            {c.kind === 0 ? <torusGeometry args={[1, 0.35, 12, 32]} /> : c.kind === 1 ? <icosahedronGeometry args={[1, 0]} /> : <boxGeometry args={[1.4, 1.4, 1.4]} />}
            <meshStandardMaterial color={c.color} roughness={0.4} transparent opacity={0.85} />
          </mesh>
        </Float>
      ))}
    </>
  );
}

function Scene({ assembled, reduced, waveAt }: { assembled: boolean; reduced: boolean; waveAt: React.MutableRefObject<number> }) {
  const root = useRef<THREE.Group>(null);
  useFrame((state) => {
    // Frame the crew tighter on landscape canvases; leave room on narrow ones.
    const targetZ = state.size.width / state.size.height >= 1 ? 7.9 : 9.5;
    state.camera.position.z = THREE.MathUtils.lerp(state.camera.position.z, targetZ, 0.1);
    if (!root.current || reduced) return;
    root.current.rotation.y = THREE.MathUtils.lerp(root.current.rotation.y, state.pointer.x * 0.12, 0.05);
    root.current.rotation.x = THREE.MathUtils.lerp(root.current.rotation.x, -state.pointer.y * 0.06, 0.05);
  });
  return (
    <>
      <ambientLight intensity={0.55} />
      <directionalLight position={[4, 6, 6]} intensity={1.6} />
      <pointLight position={[-5, -2, 4]} intensity={30} color="#A259FF" />
      <pointLight position={[5, -3, 3]} intensity={20} color="#1ABCFE" />
      <Environment resolution={128}>
        <Lightformer intensity={2.2} position={[0, 4, 4]} scale={[8, 2, 1]} />
        <Lightformer intensity={1.2} color="#ffd6f6" position={[-5, 0, 2]} scale={[2, 6, 1]} />
        <Lightformer intensity={1.2} color="#bfe9ff" position={[5, 0, 2]} scale={[2, 6, 1]} />
      </Environment>
      <group ref={root}>
        {CREW.map((d, i) => (
          <Character key={d.name} def={d} index={i} assembled={assembled} reduced={reduced} waveAt={waveAt} />
        ))}
      </group>
      {!reduced && <Confetti />}
      <ContactShadows position={[0, -2.35, 0]} opacity={0.55} scale={12} blur={2.6} far={4} resolution={512} color="#000000" />
    </>
  );
}

const Hero3D = forwardRef<CrewHandle, { className?: string; onAssembledChange?: (a: boolean) => void }>(function Hero3D({ className, onAssembledChange }, ref) {
  const wrap = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(true);
  const [assembled, setAssembled] = useState(true);
  const [ready, setReady] = useState(false);
  const reduced = useMediaQuery("(prefers-reduced-motion: reduce)", false);
  const waveAt = useRef(-100);
  const clockRef = useRef<THREE.Clock | null>(null);

  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting));
    if (wrap.current) io.observe(wrap.current);
    return () => io.disconnect();
  }, []);

  // Periodic wave
  useEffect(() => {
    if (reduced) return;
    const id = setInterval(() => {
      if (clockRef.current) waveAt.current = clockRef.current.elapsedTime;
    }, 7000);
    return () => clearInterval(id);
  }, [reduced]);

  useImperativeHandle(ref, () => ({
    wave: () => {
      if (clockRef.current) waveAt.current = clockRef.current.elapsedTime;
    },
    toggle: () =>
      setAssembled((a) => {
        onAssembledChange?.(!a);
        return !a;
      }),
  }));

  return (
    <div ref={wrap} className={className}>
      <div className={`pointer-events-none absolute inset-0 grid place-items-center transition-opacity duration-700 ${ready ? "opacity-0" : "opacity-100"}`} aria-hidden>
        <div className="animate-pulse">
          <LogoMark size={200} animated={false} />
        </div>
      </div>
      <Canvas
        dpr={[1, 1.75]}
        camera={{ position: [0, 0, 9.5], fov: 38 }}
        frameloop={visible ? "always" : "never"}
        gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
        onCreated={(state) => {
          const { clock } = state;
          setReady(true);
          clockRef.current = clock;
          setTimeout(() => {
            waveAt.current = clock.elapsedTime;
          }, 2200);
        }}
        aria-label="Six playful 3D characters shaped like the Figma Assets logo pieces"
        role="img"
      >
        <Scene assembled={assembled} reduced={reduced} waveAt={waveAt} />
      </Canvas>
    </div>
  );
});

export default Hero3D;
