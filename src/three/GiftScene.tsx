import { useEffect, useMemo, useRef, useState, type MutableRefObject, type ReactNode } from "react";
import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { Sparkles } from "@react-three/drei";
import * as THREE from "three";
import {
  CameraRig,
  FlashLight,
  ParticleBurst,
  Platform,
  Rays,
  Shockwave,
  Stage,
  clamp01,
  easeOutBack,
  easeOutCubic,
  easeOutElastic,
  lerp,
  smoothstep,
} from "./common";

type Phase = "idle" | "charging" | "exploded";
type Sim = { phase: Phase; t0: number };
type V3 = [number, number, number];

const CHARGE = 1.5;
const FLOOR = -0.8;

/* ---------- pièce rigide qui vole en éclats ---------- */
function Debris({
  sim,
  position,
  rotation = [0, 0, 0],
  dir,
  power = 1,
  spin = 1,
  rest = 0.08,
  hidden = false,
  children,
}: {
  sim: MutableRefObject<Sim>;
  position: V3;
  rotation?: V3;
  dir: V3;
  power?: number;
  spin?: number;
  rest?: number;
  hidden?: boolean;
  children: ReactNode;
}) {
  const ref = useRef<THREE.Group>(null);
  const st = useRef({
    mode: "home" as "home" | "fly",
    pos: new THREE.Vector3(),
    v: new THREE.Vector3(),
    w: new THREE.Vector3(),
    flyStart: 0,
    popStart: 0.2,
  });

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.04);
    const time = state.clock.elapsedTime;
    const S = st.current;
    const g = ref.current!;
    const sm = sim.current;

    if (sm.phase === "exploded") {
      if (S.mode === "home") {
        S.mode = "fly";
        S.flyStart = time;
        S.pos.set(...position);
        S.v.set(...dir).normalize().multiplyScalar((4 + Math.random() * 5) * power);
        S.v.x += (Math.random() - 0.5) * 2;
        S.v.z += (Math.random() - 0.5) * 2;
        S.v.y += 4.5 + Math.random() * 5;
        S.w.set((Math.random() - 0.5) * 16 * spin, (Math.random() - 0.5) * 16 * spin, (Math.random() - 0.5) * 16 * spin);
        g.rotation.set(...rotation);
      }
      const age = time - S.flyStart;
      S.v.y -= 17 * dt;
      S.pos.addScaledVector(S.v, dt);
      if (S.pos.y < FLOOR + rest) {
        S.pos.y = FLOOR + rest;
        S.v.y *= -0.38;
        S.v.x *= 0.72;
        S.v.z *= 0.72;
        S.w.multiplyScalar(0.55);
        if (Math.abs(S.v.y) < 1) S.v.y = 0;
      }
      g.position.copy(S.pos);
      g.rotation.x += S.w.x * dt;
      g.rotation.y += S.w.y * dt;
      g.rotation.z += S.w.z * dt;
      const k = age > 4.8 ? 1 - clamp01((age - 4.8) / 0.7) : 1;
      g.scale.setScalar(Math.max(0.0001, k));
    } else {
      if (S.mode === "fly") {
        S.mode = "home";
        S.popStart = time + Math.random() * 0.25;
      }
      let amp = 0;
      if (sm.phase === "charging") {
        const p = clamp01((time - sm.t0) / CHARGE);
        amp = 0.003 + 0.035 * p * p;
      }
      g.position.set(
        position[0] + (Math.random() - 0.5) * amp * 2,
        position[1] + (Math.random() - 0.5) * amp * 2,
        position[2] + (Math.random() - 0.5) * amp * 2
      );
      g.rotation.set(...rotation);
      const pop = easeOutBack(clamp01((time - S.popStart) / 0.7), 2);
      g.scale.setScalar(hidden ? 0.0001 : Math.max(0.0001, pop));
    }
  });

  return <group ref={ref}>{children}</group>;
}

function makeHeart() {
  const s = new THREE.Shape();
  s.moveTo(0, -1);
  s.bezierCurveTo(-0.2, -0.8, -1, -0.2, -1, 0.3);
  s.bezierCurveTo(-1, 0.85, -0.3, 1.0, 0, 0.5);
  s.bezierCurveTo(0.3, 1.0, 1, 0.85, 1, 0.3);
  s.bezierCurveTo(1, -0.2, 0.2, -0.8, 0, -1);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.5, bevelEnabled: true, bevelThickness: 0.2, bevelSize: 0.16, bevelSegments: 8, curveSegments: 40 });
  g.center();
  return g;
}

const SHARD_DIRS = Array.from({ length: 26 }, (_, i) => {
  const a = (i / 26) * Math.PI * 2 + Math.random() * 0.5;
  return { dir: [Math.cos(a), Math.random() * 0.8, Math.sin(a)] as V3, pos: [(Math.random() - 0.5) * 0.8, (Math.random() - 0.5) * 0.8, (Math.random() - 0.5) * 0.8] as V3, rot: [Math.random() * 3, Math.random() * 3, Math.random() * 3] as V3, gold: i % 2 === 0, len: 0.2 + Math.random() * 0.35 };
});

function GiftWorld({ sim, onPhase, boom, setBoom, chargeN }: { sim: MutableRefObject<Sim>; onPhase: (p: Phase) => void; boom: number; setBoom: (n: number) => void; chargeN: number }) {
  const { clock } = useThree();
  const giftRoot = useRef<THREE.Group>(null);
  const chargeLight = useRef<THREE.PointLight>(null);
  const heart = useRef<THREE.Group>(null);
  const shake = useRef(0);
  const rayOpacity = useRef(0);
  const ringIntensity = useRef(1.2);
  const boomCount = useRef(0);
  const hover = useRef(false);

  const paper = useMemo(() => new THREE.MeshPhysicalMaterial({ color: "#d81b3c", roughness: 0.38, metalness: 0.05, clearcoat: 0.8, clearcoatRoughness: 0.25, emissive: "#ff5a2a", emissiveIntensity: 0 }), []);
  const lidPaper = useMemo(() => new THREE.MeshPhysicalMaterial({ color: "#e8264a", roughness: 0.35, metalness: 0.05, clearcoat: 0.8, clearcoatRoughness: 0.25, emissive: "#ff5a2a", emissiveIntensity: 0 }), []);
  const ribbon = useMemo(() => new THREE.MeshStandardMaterial({ color: "#ffc933", roughness: 0.25, metalness: 1, envMapIntensity: 1.6, emissive: "#ff9a1a", emissiveIntensity: 0 }), []);
  const heartGeo = useMemo(() => makeHeart(), []);

  useFrame((state, dt) => {
    const t = state.clock.elapsedTime;
    const s = sim.current;
    let p = 0;
    let age = -1;
    if (s.phase === "charging") {
      p = clamp01((t - s.t0) / CHARGE);
      if (p >= 1) {
        s.phase = "exploded";
        s.t0 = t;
        boomCount.current += 1;
        setBoom(boomCount.current);
        onPhase("exploded");
      }
    }
    if (s.phase === "exploded") age = t - s.t0;

    // émissivité (chauffe puis refroidit)
    let heat = p * p;
    if (age >= 0) heat = 1.2 * Math.exp(-age * 2.6);
    paper.emissiveIntensity = heat * 1.4;
    lidPaper.emissiveIntensity = heat * 1.4;
    ribbon.emissiveIntensity = heat * 3.2;
    chargeLight.current!.intensity = heat * 40;

    // le cadeau entier vibre / gonfle pendant la charge
    const g = giftRoot.current!;
    if (s.phase === "charging") {
      const pulse = 1 + p * p * 0.1 + Math.sin(t * 55) * 0.012 * p;
      g.scale.setScalar(pulse);
      g.rotation.z = Math.sin(t * 38) * 0.05 * p;
      g.rotation.x = Math.sin(t * 31 + 1) * 0.03 * p;
    } else {
      const hv = hover.current && s.phase === "idle" ? 1.04 : 1;
      const k = lerp(g.scale.x, hv, 0.15);
      g.scale.setScalar(k);
      g.rotation.z = lerp(g.rotation.z, 0, 0.2);
      g.rotation.x = lerp(g.rotation.x, 0, 0.2);
      if (s.phase === "idle") g.rotation.y = Math.sin(t * 0.7) * 0.25;
    }

    // tremblement de caméra + anneau + rayons
    shake.current = age >= 0 ? 0.4 * Math.exp(-age * 3.4) : p * p * 0.04;
    const ringT = s.phase === "charging" ? 1.2 + p * 3 : age >= 0 ? 2.2 + 5 * Math.exp(-age * 2.5) : 1.2;
    ringIntensity.current += (ringT - ringIntensity.current) * Math.min(1, dt * 8);
    rayOpacity.current = age > 0.3 ? smoothstep(0.3, 1.1, age) * 0.7 : Math.max(0, rayOpacity.current - dt * 4);

    // le cœur surgit
    const h = heart.current!;
    if (age > 0.4) {
      h.visible = true;
      const a = age - 0.4;
      const rise = easeOutCubic(a / 1.5);
      h.position.y = lerp(-0.4, 1.05, rise) + Math.sin(t * 2) * 0.07 * rise;
      h.scale.setScalar(Math.max(0.0001, easeOutElastic(a / 1.2) * 0.62));
      h.rotation.y = Math.sin(t * 1.1) * 0.5 + (1 - rise) * 7;
      h.rotation.z = Math.sin(t * 1.7) * 0.07;
    } else h.visible = false;
  });

  const handleDown = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    if (sim.current.phase !== "idle") return;
    sim.current.phase = "charging";
    sim.current.t0 = clock.elapsedTime;
    document.body.style.cursor = "";
    onPhase("charging");
  };

  const camBase = useMemo<V3>(() => [0, 1.9, 7.2], []);
  const camTarget = useMemo<V3>(() => [0, 0.2, 0], []);
  const o = 0.77;

  const strip = (size: V3, pos: V3) => (
    <mesh position={pos} material={ribbon}>
      <boxGeometry args={size} />
    </mesh>
  );

  return (
    <>
      <CameraRig base={camBase} target={camTarget} needWidth={5} shake={shake} parallax={0.8} />
      <ambientLight intensity={0.3} />
      <directionalLight position={[3, 6, 5]} intensity={1.8} color="#fff0e0" />
      <spotLight position={[-5, 5, 3]} intensity={80} angle={0.6} penumbra={1} color="#ff8fb4" distance={22} />

      <Platform y={-0.9} radius={3.6} intensity={ringIntensity} ringColor="#ff4f8b" />

      <group
        ref={giftRoot}
        onPointerDown={handleDown}
        onPointerOver={() => {
          hover.current = true;
          if (sim.current.phase === "idle") document.body.style.cursor = "pointer";
        }}
        onPointerOut={() => {
          hover.current = false;
          document.body.style.cursor = "";
        }}
      >
        <pointLight ref={chargeLight} color="#ff7a30" intensity={0} distance={9} decay={2} />

        {/* fond */}
        <Debris sim={sim} position={[0, -0.77, 0]} dir={[0, -0.2, 0]} power={0.5} rest={0.05}>
          <mesh material={paper}>
            <boxGeometry args={[1.6, 0.06, 1.6]} />
          </mesh>
          {strip([0.26, 0.07, 1.62], [0, 0, 0])}
        </Debris>
        {/* 4 parois */}
        <Debris sim={sim} position={[0, -0.175, o]} dir={[0, 0.2, 1]} rest={0.1}>
          <mesh material={paper}>
            <boxGeometry args={[1.6, 1.25, 0.06]} />
          </mesh>
          {strip([0.26, 1.25, 0.1], [0, 0, 0])}
        </Debris>
        <Debris sim={sim} position={[0, -0.175, -o]} dir={[0, 0.2, -1]} rest={0.1}>
          <mesh material={paper}>
            <boxGeometry args={[1.6, 1.25, 0.06]} />
          </mesh>
          {strip([0.26, 1.25, 0.1], [0, 0, 0])}
        </Debris>
        <Debris sim={sim} position={[o, -0.175, 0]} dir={[1, 0.2, 0]} rest={0.1}>
          <mesh material={paper}>
            <boxGeometry args={[0.06, 1.25, 1.48]} />
          </mesh>
          {strip([0.1, 1.25, 0.26], [0, 0, 0])}
        </Debris>
        <Debris sim={sim} position={[-o, -0.175, 0]} dir={[-1, 0.2, 0]} rest={0.1}>
          <mesh material={paper}>
            <boxGeometry args={[0.06, 1.25, 1.48]} />
          </mesh>
          {strip([0.1, 1.25, 0.26], [0, 0, 0])}
        </Debris>
        {/* couvercle */}
        <Debris sim={sim} position={[0, 0.625, 0]} dir={[0.15, 1, 0.3]} power={1.2} spin={0.6} rest={0.2}>
          <mesh material={lidPaper}>
            <boxGeometry args={[1.74, 0.35, 1.74]} />
          </mesh>
          {strip([0.27, 0.37, 1.76], [0, 0, 0])}
          {strip([1.76, 0.37, 0.27], [0, 0, 0])}
        </Debris>
        {/* nœud */}
        <Debris sim={sim} position={[0, 0.9, 0]} dir={[-0.2, 1, -0.2]} power={1.5} rest={0.2}>
          <mesh material={ribbon} scale={[1, 0.8, 1]}>
            <sphereGeometry args={[0.14, 24, 24]} />
          </mesh>
          <mesh material={ribbon} position={[-0.26, 0.14, 0]} rotation={[0, 0, 0.5]} scale={[1.1, 1.3, 0.8]}>
            <torusGeometry args={[0.2, 0.065, 16, 40]} />
          </mesh>
          <mesh material={ribbon} position={[0.26, 0.14, 0]} rotation={[0, 0, -0.5]} scale={[1.1, 1.3, 0.8]}>
            <torusGeometry args={[0.2, 0.065, 16, 40]} />
          </mesh>
          <mesh material={ribbon} position={[-0.14, -0.03, 0.12]} rotation={[0.4, 0, 0.4]}>
            <boxGeometry args={[0.12, 0.02, 0.36]} />
          </mesh>
          <mesh material={ribbon} position={[0.14, -0.03, 0.12]} rotation={[0.4, 0, -0.4]}>
            <boxGeometry args={[0.12, 0.02, 0.36]} />
          </mesh>
        </Debris>

        {/* éclats cachés à l'intérieur */}
        {SHARD_DIRS.map((s, i) => (
          <Debris key={i} sim={sim} position={s.pos} rotation={s.rot} dir={s.dir} power={1.3} spin={2} rest={0.04} hidden>
            <mesh material={s.gold ? ribbon : paper}>
              <boxGeometry args={[s.len, 0.035, 0.11]} />
            </mesh>
          </Debris>
        ))}
      </group>

      {/* cœur surprise */}
      <Rays opacity={rayOpacity} color="#ff7aa8" size={14} position={[0, 1.2, -1.8]} count={14} speed={0.3} />
      <group ref={heart} visible={false}>
        <mesh geometry={heartGeo}>
          <meshPhysicalMaterial color="#ff2a55" emissive="#ff1744" emissiveIntensity={0.55} roughness={0.12} metalness={0.2} clearcoat={1} envMapIntensity={2} />
        </mesh>
        <pointLight color="#ff4f7a" intensity={12} distance={7} decay={2} />
      </group>
      <Sparkles count={24} scale={[7, 5, 5]} position={[0, 1.2, 0]} size={4.5} speed={0.7} color="#ffb3c9" opacity={boom > 0 ? 1 : 0} />

      {/* effets de charge */}
      <ParticleBurst trigger={chargeN} origin={[0, 0.95, 0]} count={17} glow colors={["#ffb347", "#ffe08a"]} speed={[1.5, 4]} gravity={5} drag={1.2} size={0.035} life={[0.6, 1.2]} direction={[0, 1, 0]} spread={0.5} />
      <ParticleBurst trigger={chargeN} origin={[0, 0.95, 0]} count={21} glow colors={["#ffb347", "#ffe08a"]} speed={[2, 5]} gravity={5} drag={1.2} size={0.04} life={[0.6, 1.2]} direction={[0, 1, 0]} spread={0.6} delay={0.55} />
      <ParticleBurst trigger={chargeN} origin={[0, 0.95, 0]} count={28} glow colors={["#ffb347", "#ffffff"]} speed={[3, 7]} gravity={5} drag={1.2} size={0.045} life={[0.6, 1.2]} direction={[0, 1, 0]} spread={0.7} delay={1.0} />

      {/* explosion */}
      <FlashLight trigger={boom} position={[0, 0.2, 1.5]} color="#ffd9a0" peak={600} decay={5} distance={30} />
      <Shockwave trigger={boom} position={[0, FLOOR + 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]} color="#ffb55a" maxScale={10} duration={1.3} thickness={0.05} strength={3} />
      <Shockwave trigger={boom} position={[0, FLOOR + 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]} color="#ff4f8b" maxScale={7} duration={1.0} thickness={0.09} strength={2.5} delay={0.1} />
      <Shockwave trigger={boom} position={[0, 0.1, 0]} color="#ffffff" maxScale={7.5} duration={0.9} thickness={0.03} strength={3} />
      <Shockwave trigger={boom} position={[0, 0.1, 0]} color="#fff2c8" maxScale={4.5} duration={0.45} kind="shell" strength={3.2} />
      <Shockwave trigger={boom} position={[0, 0.1, 0]} color="#ff8a3a" maxScale={7} duration={0.7} kind="shell" strength={2.4} delay={0.05} />
      <ParticleBurst
        trigger={boom}
        origin={[0, 0.1, 0]}
        count={126}
        kind="confetti"
        colors={["#ff2e63", "#ffd23f", "#2ee6a6", "#3d8bff", "#b455ff", "#ff8a3a", "#ffffff"]}
        speed={[4, 15]}
        gravity={7}
        drag={1.0}
        size={0.13}
        life={[3.2, 5.2]}
        direction={[0, 1, 0]}
        spread={0.8}
        floorY={FLOOR + 0.02}
        flutter
      />
      <ParticleBurst trigger={boom} origin={[0, 0.1, 0]} count={91} glow colors={["#ffd54a", "#ffffff", "#ff9a3a"]} speed={[4, 18]} gravity={6} drag={1.3} size={0.05} life={[0.8, 1.9]} />
      <ParticleBurst trigger={boom} origin={[0, 0.2, 0]} count={31} glow colors={["#ff6b9a", "#ffffff"]} speed={[2, 7]} gravity={-1} drag={0.8} size={0.07} life={[1.6, 2.8]} direction={[0, 1, 0]} spread={0.9} delay={0.15} />
    </>
  );
}

/* ------------------------------------------------------------------ */
export default function GiftExperience() {
  const sim = useRef<Sim>({ phase: "idle", t0: 0 });
  const [phase, setPhase] = useState<Phase>("idle");
  const [boom, setBoom] = useState(0);
  const [chargeN, setChargeN] = useState(0);
  const [flash, setFlash] = useState(0);

  const onPhase = (p: Phase) => {
    setPhase(p);
    if (p === "charging") setChargeN((n) => n + 1);
  };
  useEffect(() => {
    if (boom > 0) setFlash((f) => f + 1);
  }, [boom]);

  const replay = () => {
    sim.current.phase = "idle";
    setPhase("idle");
  };

  return (
    <div className="absolute inset-0">
      <Stage bg="#0d0610" cameraPosition={[0, 1.9, 7.2]} fov={38} bloom={1.1}>
        <GiftWorld sim={sim} onPhase={onPhase} boom={boom} setBoom={setBoom} chargeN={chargeN} />
      </Stage>

      {flash > 0 && <div key={flash} className="pointer-events-none absolute inset-0 animate-flash-hard bg-white" />}

      <div className="pointer-events-none absolute inset-x-0 bottom-10 flex flex-col items-center gap-3 px-4 text-center">
        {phase === "idle" && (
          <>
            <div className="animate-rise text-lg font-semibold text-white/90 sm:text-xl">Touchez le cadeau pour l'ouvrir</div>
            <div className="animate-pulse text-xs uppercase tracking-[0.4em] text-pink-300/80">Attention… ça risque de sauter</div>
          </>
        )}
        {phase === "charging" && <div className="animate-pulse text-2xl font-black uppercase tracking-widest text-orange-300">Ça chauffe…</div>}
        {phase === "exploded" && (
          <div className="pointer-events-auto flex flex-col items-center gap-4">
            <div className="animate-rise-late">
              <div className="bg-gradient-to-b from-white to-pink-400 bg-clip-text text-5xl font-black tracking-tight text-transparent sm:text-6xl">Surprise !</div>
              <div className="mt-1 text-sm text-white/70">Un cadeau qui vous veut du bien</div>
            </div>
            <button onClick={replay} className="rounded-full border border-white/20 bg-white/10 px-6 py-2.5 text-sm font-semibold text-white backdrop-blur-md transition hover:bg-white/20 active:scale-95">
              ↻ Un nouveau cadeau
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
