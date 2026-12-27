import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Sparkles } from "@react-three/drei";
import * as THREE from "three";
import {
  CameraRig,
  FlashLight,
  ParticleBurst,
  Rays,
  Shockwave,
  Stage,
  clamp01,
  easeOutBack,
  easeOutCubic,
  easeOutQuart,
  lerp,
  smoothstep,
} from "./common";

const TIERS = {
  or: { label: "Or", title: "Maître Explorateur", metal: "#f2b632", face: "#3a1c8c", gem: "#58e6ff", ribbon: "#c4163a", glow: "#ffcf5a", star: "#ffd45e", dot: "#f2b632" },
  argent: { label: "Argent", title: "Éclaireur Confirmé", metal: "#d6dce8", face: "#16335c", gem: "#9ff0ff", ribbon: "#2455d6", glow: "#a9ccff", star: "#f4f7fc", dot: "#c8d3e6" },
  rubis: { label: "Rubis", title: "Champion Écarlate", metal: "#f0c24a", face: "#7a0c25", gem: "#ff7fb0", ribbon: "#1c4fd1", glow: "#ff6b8e", star: "#ffd978", dot: "#f0c24a" },
  emeraude: { label: "Émeraude", title: "Gardien de la Forêt", metal: "#e9c65a", face: "#0b5d46", gem: "#7dffb6", ribbon: "#6b1fd1", glow: "#5dffa8", star: "#ffe27a", dot: "#e9c65a" },
} as const;
type TierKey = keyof typeof TIERS;
type Tier = (typeof TIERS)[TierKey];

/* ---------- géométries ---------- */
function scallopShape(R: number, n: number, amp: number) {
  const s = new THREE.Shape();
  const steps = 240;
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const r = R * (1 + amp * Math.cos(n * a));
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) s.moveTo(x, y);
    else s.lineTo(x, y);
  }
  return s;
}
function starShape(outer: number, inner: number, points = 5) {
  const s = new THREE.Shape();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = (i / (points * 2)) * Math.PI * 2 + Math.PI / 2;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) s.moveTo(x, y);
    else s.lineTo(x, y);
  }
  s.closePath();
  return s;
}
function ribbonShape() {
  const s = new THREE.Shape();
  s.moveTo(-0.46, 0);
  s.lineTo(0.46, 0);
  s.lineTo(0.46, -1.05);
  s.lineTo(0, -0.8);
  s.lineTo(-0.46, -1.05);
  s.closePath();
  return s;
}

/* ---------- shader du reflet qui balaye ---------- */
function Shine({ progress }: { progress: React.MutableRefObject<number> }) {
  const uniforms = useMemo(() => ({ uProg: { value: 0 } }), []);
  useFrame(() => {
    uniforms.uProg.value = progress.current;
  });
  return (
    <mesh position={[0, 0, 0.56]}>
      <circleGeometry args={[1.5, 64]} />
      <shaderMaterial
        uniforms={uniforms}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        vertexShader={`varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`}
        fragmentShader={`
          varying vec2 vUv; uniform float uProg;
          void main(){
            vec2 p = vUv - 0.5;
            float d = p.x + p.y * 0.55;
            float pos = mix(-0.9, 0.9, uProg);
            float band = exp(-pow((d - pos) / 0.07, 2.0));
            float band2 = exp(-pow((d - pos + 0.16) / 0.025, 2.0)) * 0.6;
            float a = (band * 0.55 + band2) * step(0.001, uProg) * step(uProg, 0.999);
            gl_FragColor = vec4(vec3(1.0, 0.96, 0.85) * 1.6, a);
          }
        `}
      />
    </mesh>
  );
}

/* ---------- le badge ---------- */
function BadgeModel({ tier, play, onImpact }: { tier: Tier; play: number; onImpact: (t: number) => void }) {
  const { clock } = useThree();
  const root = useRef<THREE.Group>(null);
  const tilt = useRef<THREE.Group>(null);
  const orb = useRef<THREE.Mesh>(null);
  const orbLight = useRef<THREE.PointLight>(null);
  const start = useRef(0);
  const fired = useRef(false);
  const shine = useRef(0);
  const idle = useRef({ x: 0, y: 0 });
  const impactCount = useRef(0);

  useEffect(() => {
    start.current = clock.elapsedTime;
    fired.current = false;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [play]);

  const geo = useMemo(() => {
    const outer = new THREE.ExtrudeGeometry(scallopShape(1.5, 28, 0.028), {
      depth: 0.2, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.04, bevelSegments: 5, curveSegments: 6,
    });
    outer.translate(0, 0, -0.1);
    const star = new THREE.ExtrudeGeometry(starShape(0.78, 0.34), {
      depth: 0.1, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 5,
    });
    const ribbon = new THREE.ExtrudeGeometry(ribbonShape(), { depth: 0.05, bevelEnabled: true, bevelSize: 0.01, bevelThickness: 0.01, bevelSegments: 2 });
    return { outer, star, ribbon };
  }, []);

  const dots = useMemo(
    () =>
      Array.from({ length: 11 }, (_, i) => {
        const a = (-0.9 + (i / 10) * 1.8) * 1 - Math.PI / 2 + 0; // arc inférieur
        const ang = a;
        return [Math.cos(ang) * 1.09, Math.sin(ang) * 1.09] as [number, number];
      }),
    []
  );

  useFrame((state, dt) => {
    const t = state.clock.elapsedTime - start.current;
    const p = clamp01((t - 0.55) / 1.6);
    const r = root.current!;
    const scale = easeOutBack(p, 2.2);
    r.visible = p > 0;
    r.scale.setScalar(Math.max(0.0001, scale));
    r.position.z = lerp(-5, 0, easeOutQuart(p));
    r.position.y = Math.sin(t * 1.3) * 0.07 * smoothstep(0.7, 1, p) + (1 - easeOutCubic(p)) * 0.4;
    r.rotation.y = -(1 - easeOutCubic(p)) * Math.PI * 5;
    r.rotation.z = (1 - easeOutCubic(p)) * 0.9;

    // inclinaison douce suivant le pointeur
    const k = 1 - Math.exp(-dt * 4);
    idle.current.y = lerp(idle.current.y, state.pointer.x * 0.55, k);
    idle.current.x = lerp(idle.current.x, -state.pointer.y * 0.35, k);
    const amt = smoothstep(0.75, 1, p);
    tilt.current!.rotation.y = idle.current.y * amt + Math.sin(t * 0.8) * 0.06 * amt;
    tilt.current!.rotation.x = idle.current.x * amt;

    // orbe d'énergie avant l'apparition
    const o = orb.current!;
    const orbT = t / 0.75;
    o.visible = orbT > 0 && orbT < 1.15;
    const growth = orbT < 0.85 ? easeOutCubic(orbT / 0.85) : 1 - Math.pow((orbT - 0.85) / 0.3, 2);
    o.scale.setScalar(Math.max(0.0001, 0.62 * growth * (1 + Math.sin(t * 60) * 0.06)));
    orbLight.current!.intensity = 40 * Math.max(0, growth);

    // reflet
    const sweepT = t - 1.9;
    shine.current = sweepT < 0 ? 0 : (sweepT % 4.5) / 1.3;
    if (shine.current > 1) shine.current = 0;

    if (!fired.current && p > 0.5) {
      fired.current = true;
      impactCount.current += 1;
      onImpact(impactCount.current);
    }
  });

  return (
    <>
      {/* orbe */}
      <group position={[0, 0, -3.2]}>
        <mesh ref={orb} visible={false}>
          <sphereGeometry args={[1, 32, 32]} />
          <meshBasicMaterial color={new THREE.Color(tier.glow).multiplyScalar(4)} toneMapped={false} />
        </mesh>
        <pointLight ref={orbLight} color={tier.glow} intensity={0} distance={14} decay={2} />
      </group>

      <group ref={root} visible={false}>
        <group ref={tilt}>
          {/* rubans */}
          <group position={[0, -0.95, -0.14]}>
            <mesh geometry={geo.ribbon} position={[-0.42, 0, 0]} rotation={[0, 0, 0.2]}>
              <meshStandardMaterial color={tier.ribbon} roughness={0.55} metalness={0.1} />
            </mesh>
            <mesh geometry={geo.ribbon} position={[0.42, 0, -0.05]} rotation={[0, 0, -0.2]}>
              <meshStandardMaterial color={tier.ribbon} roughness={0.55} metalness={0.1} />
            </mesh>
          </group>

          {/* corps du badge */}
          <mesh geometry={geo.outer} castShadow>
            <meshStandardMaterial color={tier.metal} metalness={1} roughness={0.22} envMapIntensity={1.6} />
          </mesh>
          {/* anneau relief */}
          <mesh position={[0, 0, 0.17]}>
            <torusGeometry args={[1.27, 0.05, 24, 128]} />
            <meshStandardMaterial color={tier.metal} metalness={1} roughness={0.15} envMapIntensity={2} />
          </mesh>
          {/* disque central */}
          <mesh position={[0, 0, 0.17]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[1.22, 1.22, 0.05, 96]} />
            <meshPhysicalMaterial color={tier.face} metalness={0.55} roughness={0.28} clearcoat={1} clearcoatRoughness={0.08} envMapIntensity={1.4} />
          </mesh>
          <mesh position={[0, 0, 0.2]}>
            <torusGeometry args={[1.0, 0.022, 16, 128]} />
            <meshStandardMaterial color={tier.metal} metalness={1} roughness={0.2} />
          </mesh>
          {/* petits points */}
          {dots.map((d, i) => (
            <mesh key={i} position={[d[0], d[1], 0.22]}>
              <sphereGeometry args={[0.04, 16, 16]} />
              <meshStandardMaterial color={tier.dot} metalness={1} roughness={0.2} />
            </mesh>
          ))}
          {/* étoile */}
          <mesh geometry={geo.star} position={[0, 0.02, 0.2]}>
            <meshStandardMaterial color={tier.star} metalness={1} roughness={0.14} envMapIntensity={2.2} />
          </mesh>
          {/* gemme centrale */}
          <mesh position={[0, 0.05, 0.4]} scale={[1, 1.15, 0.7]}>
            <icosahedronGeometry args={[0.17, 1]} />
            <meshPhysicalMaterial
              color={tier.gem}
              emissive={tier.gem}
              emissiveIntensity={1.4}
              roughness={0.05}
              metalness={0.1}
              clearcoat={1}
              flatShading
              toneMapped={false}
            />
          </mesh>
          <Shine progress={shine} />
        </group>
      </group>
    </>
  );
}

function BadgeWorld({ tier, play, onImpact }: { tier: Tier; play: number; onImpact: () => void }) {
  const [burst, setBurst] = useState(0);
  const rayOpacity = useRef(0);
  const impactAt = useRef(-1);
  const shake = useRef(0);
  const { clock } = useThree();
  const bgRings = useRef<THREE.Group>(null);

  useEffect(() => {
    impactAt.current = -1;
    rayOpacity.current = 0;
  }, [play]);

  useFrame((state, dt) => {
    if (impactAt.current >= 0) {
      const s = clock.elapsedTime - impactAt.current;
      rayOpacity.current = smoothstep(0, 0.35, s) * (0.55 + 0.1 * Math.sin(s * 2));
      shake.current = 0.22 * Math.exp(-s * 5.5);
    } else {
      rayOpacity.current = Math.max(0, rayOpacity.current - dt * 2);
      shake.current = 0;
    }
    if (bgRings.current) {
      bgRings.current.rotation.z += dt * 0.08;
      bgRings.current.rotation.x = Math.sin(state.clock.elapsedTime * 0.3) * 0.15 + 0.3;
    }
  });

  const base = useMemo<[number, number, number]>(() => [0, -0.5, 8.6], []);
  const target = useMemo<[number, number, number]>(() => [0, -0.75, 0], []);

  return (
    <>
      <CameraRig base={base} target={target} needWidth={4.4} shake={shake} />
      <ambientLight intensity={0.25} />
      <directionalLight position={[3, 5, 6]} intensity={1.6} color="#fff0d8" />
      <pointLight position={[-4, -1, 3]} intensity={25} color={tier.glow} distance={14} decay={2} />

      <BadgeModel
        tier={tier}
        play={play}
        onImpact={(n) => {
          impactAt.current = clock.elapsedTime;
          setBurst(n);
          onImpact();
        }}
      />

      <Rays opacity={rayOpacity} color={tier.glow} size={15} position={[0, -0.1, -2.2]} />

      {/* décor : anneaux orbitaux */}
      <group ref={bgRings} position={[0, -0.1, -3.5]}>
        <mesh>
          <torusGeometry args={[4.6, 0.012, 8, 200]} />
          <meshBasicMaterial color={tier.glow} transparent opacity={0.4} toneMapped={false} />
        </mesh>
        <mesh scale={0.78}>
          <torusGeometry args={[4.6, 0.02, 8, 200]} />
          <meshBasicMaterial color={tier.metal} transparent opacity={0.25} toneMapped={false} />
        </mesh>
      </group>

      <Sparkles count={24} scale={[9, 6, 4]} size={3.2} speed={0.35} color={tier.glow} position={[0, 0, -0.5]} opacity={0.8} />

      {/* effets d'impact */}
      <FlashLight trigger={burst} position={[0, 0, 2.5]} color={tier.glow} peak={160} decay={4.5} distance={18} />
      <Shockwave trigger={burst} position={[0, 0, 0.3]} color={tier.glow} maxScale={7.5} duration={1.1} thickness={0.035} strength={3} />
      <Shockwave trigger={burst} position={[0, 0, 0.3]} color="#ffffff" maxScale={4.4} duration={0.75} thickness={0.07} strength={2.5} delay={0.06} />
      <Shockwave trigger={burst} position={[0, 0, 0.2]} color={tier.glow} maxScale={3.4} duration={0.6} kind="shell" strength={2.5} />
      <ParticleBurst
        trigger={burst}
        origin={[0, 0, 0.4]}
        count={56}
        colors={[tier.glow, "#ffffff", tier.metal]}
        speed={[3, 11]}
        gravity={2}
        drag={1.6}
        size={0.055}
        life={[0.9, 1.9]}
        glow
      />
      <ParticleBurst
        trigger={burst}
        origin={[0, 0.2, 0.6]}
        count={38}
        colors={[tier.metal, tier.glow, "#ffffff", tier.ribbon, tier.gem]}
        kind="confetti"
        speed={[3, 8]}
        gravity={5}
        drag={1.2}
        size={0.11}
        life={[2.2, 3.6]}
        direction={[0, 1, 0]}
        spread={0.7}
        flutter
        delay={0.05}
      />
    </>
  );
}

/* ------------------------------------------------------------------ */
export default function BadgeExperience() {
  const [tierKey, setTierKey] = useState<TierKey>("or");
  const [play, setPlay] = useState(1);
  const [revealed, setRevealed] = useState(false);
  const [flash, setFlash] = useState(0);
  const tier = TIERS[tierKey];

  const replay = (k?: TierKey) => {
    if (k) setTierKey(k);
    setRevealed(false);
    setPlay((p) => p + 1);
  };

  return (
    <div className="absolute inset-0">
      <Stage bg="#07050f" cameraPosition={[0, -0.5, 8.6]} fov={38} bloom={1.0}>
        <BadgeWorld
          tier={tier}
          play={play}
          onImpact={() => {
            setRevealed(true);
            setFlash((f) => f + 1);
          }}
        />
      </Stage>

      {flash > 0 && <div key={flash} className="pointer-events-none absolute inset-0 animate-flash" style={{ background: `radial-gradient(circle at 50% 45%, ${tier.glow}, transparent 65%)` }} />}

      {/* titre */}
      <div className="pointer-events-none absolute inset-x-0 bottom-[9.5rem] flex flex-col items-center px-4 text-center">
        {revealed && (
          <div key={play} className="animate-rise">
            <div className="text-xs font-semibold uppercase tracking-[0.5em] text-white/60">Succès débloqué</div>
            <div className="mt-2 bg-clip-text text-3xl font-black tracking-tight text-transparent sm:text-5xl" style={{ backgroundImage: `linear-gradient(180deg, #fff, ${tier.glow})` }}>
              {tier.title}
            </div>
          </div>
        )}
      </div>

      {/* contrôles */}
      <div className="pointer-events-none absolute inset-x-0 bottom-6 flex flex-col items-center gap-3 px-4 [&>*]:pointer-events-auto">
        <div className="flex flex-wrap justify-center gap-2 rounded-full border border-white/10 bg-white/5 p-1.5 backdrop-blur-md">
          {(Object.keys(TIERS) as TierKey[]).map((k) => (
            <button
              key={k}
              onClick={() => replay(k)}
              className={`flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition ${tierKey === k ? "bg-white text-black shadow-lg" : "text-white/70 hover:bg-white/10"}`}
            >
              <span className="h-3 w-3 rounded-full" style={{ background: TIERS[k].metal, boxShadow: `0 0 10px ${TIERS[k].glow}` }} />
              {TIERS[k].label}
            </button>
          ))}
        </div>
        <button onClick={() => replay()} className="rounded-full border border-white/20 bg-white/10 px-6 py-2.5 text-sm font-semibold text-white backdrop-blur-md transition hover:bg-white/20 active:scale-95">
          ↻ Rejouer l'apparition
        </button>
      </div>
    </div>
  );
}
