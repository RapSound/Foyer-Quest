import { useEffect, useMemo, useRef, useState } from "react";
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
  easeOutCubic,
  easeOutElastic,
  lerp,
  smoothstep,
} from "./common";

/* ---------- textures / géométries procédurales ---------- */
function makeWoodTexture() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#7a4a24";
  ctx.fillRect(0, 0, 512, 512);
  const planks = 4;
  const h = 512 / planks;
  let seed = 7;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let i = 0; i < planks; i++) {
    const l = 30 + rnd() * 14;
    ctx.fillStyle = `hsl(25, 52%, ${l}%)`;
    ctx.fillRect(0, i * h, 512, h);
    for (let g = 0; g < 38; g++) {
      const y = i * h + rnd() * h;
      ctx.strokeStyle = `rgba(35,16,4,${0.08 + rnd() * 0.2})`;
      ctx.lineWidth = 0.6 + rnd() * 1.8;
      ctx.beginPath();
      ctx.moveTo(0, y);
      for (let x = 0; x <= 512; x += 32) ctx.lineTo(x, y + Math.sin(x * 0.02 + g) * 2.2 + (rnd() - 0.5) * 1.5);
      ctx.stroke();
    }
    // nœud
    if (rnd() > 0.3) {
      const kx = rnd() * 512;
      const ky = i * h + h / 2;
      for (let r = 14; r > 2; r -= 3) {
        ctx.strokeStyle = `rgba(30,12,2,${0.25})`;
        ctx.beginPath();
        ctx.ellipse(kx, ky, r * 1.8, r * 0.8, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.fillStyle = "rgba(15,6,0,0.85)";
    ctx.fillRect(0, i * h, 512, 3);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

function halfDisc(R: number, depth: number) {
  const s = new THREE.Shape();
  s.moveTo(-R, 0);
  s.absarc(0, 0, R, Math.PI, 0, true);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 2, curveSegments: 32 });
  g.translate(0, 0, -depth / 2);
  g.rotateY(Math.PI / 2);
  return g;
}

/* ---------- faisceau lumineux ---------- */
function Beam({ opacity, color }: { opacity: React.MutableRefObject<number>; color: string }) {
  const uniforms = useMemo(() => ({ uOpacity: { value: 0 }, uTime: { value: 0 }, uColor: { value: new THREE.Color(color) } }), [color]);
  const ref = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    uniforms.uOpacity.value = opacity.current;
    uniforms.uTime.value = clock.elapsedTime;
    ref.current!.visible = opacity.current > 0.003;
  });
  return (
    <mesh ref={ref} position={[0, 2.9, 0.05]} visible={false}>
      <cylinderGeometry args={[1.15, 0.8, 4, 48, 1, true]} />
      <shaderMaterial
        uniforms={uniforms}
        transparent
        depthWrite={false}
        side={THREE.DoubleSide}
        blending={THREE.AdditiveBlending}
        vertexShader={`varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`}
        fragmentShader={`
          varying vec2 vUv; uniform float uOpacity, uTime; uniform vec3 uColor;
          void main(){
            float v = pow(1.0 - vUv.y, 1.5) * smoothstep(0.0, 0.06, vUv.y);
            float streak = 0.65 + 0.35 * sin(vUv.x * 80.0 + uTime * 2.5) * sin(vUv.x * 23.0 - uTime);
            gl_FragColor = vec4(uColor * 1.5, v * streak * uOpacity * 0.6);
          }
        `}
      />
    </mesh>
  );
}

const GEM_COLORS = ["#ff2e63", "#2ee6a6", "#3d8bff", "#ffd23f", "#b455ff", "#ff2e63"];

type ChestWorldProps = {
  hits: number;
  onHit: () => void;
};

function ChestWorld({ hits, onHit }: ChestWorldProps) {
  const { clock } = useThree();
  const root = useRef<THREE.Group>(null);
  const lid = useRef<THREE.Group>(null);
  const light = useRef<THREE.PointLight>(null);
  const seam = useRef<THREE.Mesh>(null);
  const crack = useRef<THREE.Mesh>(null);
  const gem = useRef<THREE.Group>(null);
  const gemRing = useRef<THREE.Mesh>(null);
  const gemLight = useRef<THREE.PointLight>(null);

  const hitsRef = useRef(hits);
  const lidState = useRef({ ang: 0, vel: 0 });
  const lastHit = useRef(-10);
  const openAt = useRef(-10);
  const hover = useRef(false);
  const rayOpacity = useRef(0);
  const beamOpacity = useRef(0);
  const ringIntensity = useRef(1.2);
  const shake = useRef(0);

  const [dust, setDust] = useState<{ n: number; pos: [number, number, number] }>({ n: 0, pos: [0, 1, 0.7] });
  const [openBurst, setOpenBurst] = useState(0);
  const prevHits = useRef(hits);

  // réagit aux changements de "hits"
  useEffect(() => {
    hitsRef.current = hits;
    const prev = prevHits.current;
    prevHits.current = hits;
    if (hits > prev) {
      lastHit.current = clock.elapsedTime;
      lidState.current.vel += hits >= 3 ? 7 : 2.4;
      if (hits >= 3) {
        openAt.current = clock.elapsedTime;
        setOpenBurst((n) => n + 1);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hits]);

  const wood = useMemo(() => {
    const map = makeWoodTexture();
    const m = new THREE.MeshStandardMaterial({ map, bumpMap: map, bumpScale: 0.6, roughness: 0.72, metalness: 0.02, color: "#ffffff" });
    return m;
  }, []);
  const lidGeo = useMemo(() => halfDisc(0.7, 2.44), []);
  const bandGeo = useMemo(() => halfDisc(0.735, 0.2), []);
  const capGeo = useMemo(() => halfDisc(0.745, 0.07), []);

  const coins = useMemo(() => {
    let seed = 11;
    const rnd = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    return Array.from({ length: 150 }, () => {
      const x = (rnd() * 2 - 1) * 1.0;
      const z = (rnd() * 2 - 1) * 0.5;
      const mound = Math.max(0, 1 - (x / 1.1) ** 2) * Math.max(0, 1 - (z / 0.62) ** 2);
      const y = 0.5 + 0.22 * mound + rnd() * 0.07;
      return {
        p: [x, y, z] as [number, number, number],
        r: [(rnd() - 0.5) * 1.3 + (rnd() > 0.7 ? 1.4 : 0), rnd() * 6, (rnd() - 0.5) * 1.3] as [number, number, number],
      };
    });
  }, []);
  const gems = useMemo(
    () => [
      { p: [-0.55, 0.72, 0.1], s: 0.14, c: GEM_COLORS[0] },
      { p: [0.4, 0.78, -0.12], s: 0.16, c: GEM_COLORS[1] },
      { p: [0.8, 0.62, 0.25], s: 0.12, c: GEM_COLORS[2] },
      { p: [-0.1, 0.8, 0.28], s: 0.11, c: GEM_COLORS[3] },
      { p: [-0.85, 0.6, -0.2], s: 0.13, c: GEM_COLORS[4] },
      { p: [0.05, 0.82, -0.3], s: 0.1, c: GEM_COLORS[2] },
    ],
    []
  );

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.04);
    const t = state.clock.elapsedTime;
    const h = hitsRef.current;
    const open = h >= 3;

    // ressort du couvercle
    const L = lidState.current;
    const target = open ? 1.95 : [0, 0.07, 0.17][h];
    L.vel += ((target - L.ang) * 75 - L.vel * 7.5) * dt;
    L.ang += L.vel * dt;
    if (L.ang < 0) {
      L.ang = 0;
      L.vel = Math.abs(L.vel) * 0.25;
    }
    lid.current!.rotation.x = -L.ang;

    // secousse
    const tt = t - lastHit.current;
    const amp = Math.exp(-tt * 7) * (h >= 3 ? 0.03 : 0.045 + h * 0.015);
    const r = root.current!;
    r.rotation.z = Math.sin(tt * 48) * amp;
    r.rotation.x = Math.sin(tt * 41 + 1) * amp * 0.5;
    r.position.x = Math.sin(tt * 52) * amp * 0.9 + (h > 0 && !open ? Math.sin(t * 38) * 0.003 * h : 0);
    const squash = 1 - Math.exp(-tt * 9) * 0.05 * Math.cos(tt * 28);
    const hv = hover.current && !open ? 1.015 : 1;
    r.scale.set(lerp(r.scale.x, hv, 0.12), lerp(r.scale.y, squash * hv, 0.5), lerp(r.scale.z, hv, 0.12));

    // lumière intérieure
    const tI = [0, 5, 14, 46][h];
    const l = light.current!;
    l.intensity += (tI - l.intensity) * Math.min(1, dt * 7);
    const crackOp = [0, 0.55, 1, 1][h] * (h < 3 ? 0.85 + 0.15 * Math.sin(t * 25) : 0.6);
    const sm = seam.current!.material as THREE.MeshBasicMaterial;
    sm.opacity += (crackOp - sm.opacity) * Math.min(1, dt * 10);
    seam.current!.visible = sm.opacity > 0.01;
    crack.current!.visible = h >= 1;
    (crack.current!.material as THREE.MeshBasicMaterial).opacity = [0, 0.25, 0.55, 0.9][h];

    // anneau de la plateforme
    const ringT = 1.2 + h * 0.9 + (h >= 3 ? 1.2 * Math.sin(t * 2) : 0);
    ringIntensity.current += (ringT - ringIntensity.current) * Math.min(1, dt * 5);

    // révélation
    const ot = t - openAt.current;
    if (open && ot > 0) {
      rayOpacity.current = smoothstep(0.1, 1.0, ot) * 0.75;
      beamOpacity.current = smoothstep(0.0, 0.5, ot) * (0.85 + 0.15 * Math.sin(t * 3));
      shake.current = 0.12 * Math.exp(-ot * 4.5);
    } else {
      rayOpacity.current = Math.max(0, rayOpacity.current - dt * 3);
      beamOpacity.current = Math.max(0, beamOpacity.current - dt * 3);
      shake.current = 0;
    }
    const g = gem.current!;
    if (open && ot > 0.25) {
      g.visible = true;
      const rise = easeOutCubic((ot - 0.25) / 1.7);
      g.position.y = lerp(0.8, 2.75, rise) + Math.sin(t * 2) * 0.09 * rise;
      g.scale.setScalar(Math.max(0.0001, easeOutElastic((ot - 0.25) / 1.2)));
      g.rotation.y = t * 1.2 + (1 - rise) * 8;
      gemRing.current!.rotation.x = t * 0.9;
      gemRing.current!.rotation.z = t * 0.6;
      gemLight.current!.intensity = 14 * rise;
    } else {
      g.visible = false;
      gemLight.current!.intensity = 0;
    }
  });

  const handleDown = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    if (hitsRef.current >= 3) return;
    setDust((d) => ({ n: d.n + 1, pos: [e.point.x, e.point.y, e.point.z] }));
    onHit();
  };

  const metal = (
    <meshStandardMaterial color="#d4a23a" metalness={1} roughness={0.3} envMapIntensity={1.5} />
  );
  const rimY = 0.9;

  const camBase = useMemo<[number, number, number]>(() => [0, 3.1, 6.4], []);
  const camTarget = useMemo<[number, number, number]>(() => [0, 1.15, 0], []);

  return (
    <>
      <CameraRig base={camBase} target={camTarget} needWidth={4.2} shake={shake} parallax={0.9} />
      <ambientLight intensity={0.25} />
      <directionalLight position={[3, 6, 5]} intensity={1.8} color="#ffe9cc" />
      <spotLight position={[-4, 6, 2]} intensity={90} angle={0.6} penumbra={1} color="#7f9bff" distance={20} />

      <Platform radius={3.4} intensity={ringIntensity} ringColor="#ffb830" />

      {/* coffre */}
      <group
        ref={root}
        onPointerDown={handleDown}
        onPointerOver={() => {
          hover.current = true;
          if (hitsRef.current < 3) document.body.style.cursor = "pointer";
        }}
        onPointerOut={() => {
          hover.current = false;
          document.body.style.cursor = "";
        }}
      >
        {/* sol & parois */}
        <mesh position={[0, 0.05, 0]} material={wood}>
          <boxGeometry args={[2.4, 0.1, 1.4]} />
        </mesh>
        <mesh position={[0, 0.45, 0.65]} material={wood}>
          <boxGeometry args={[2.4, 0.9, 0.1]} />
        </mesh>
        <mesh position={[0, 0.45, -0.65]} material={wood}>
          <boxGeometry args={[2.4, 0.9, 0.1]} />
        </mesh>
        <mesh position={[-1.15, 0.45, 0]} material={wood}>
          <boxGeometry args={[0.1, 0.9, 1.2]} />
        </mesh>
        <mesh position={[1.15, 0.45, 0]} material={wood}>
          <boxGeometry args={[0.1, 0.9, 1.2]} />
        </mesh>

        {/* doublure velours */}
        {[
          { p: [0, 0.5, 0.595], r: [0, Math.PI, 0], s: [2.2, 0.8] },
          { p: [0, 0.5, -0.595], r: [0, 0, 0], s: [2.2, 0.8] },
          { p: [-1.095, 0.5, 0], r: [0, Math.PI / 2, 0], s: [1.2, 0.8] },
          { p: [1.095, 0.5, 0], r: [0, -Math.PI / 2, 0], s: [1.2, 0.8] },
        ].map((q, i) => (
          <mesh key={i} position={q.p as [number, number, number]} rotation={q.r as [number, number, number]}>
            <planeGeometry args={q.s as [number, number]} />
            <meshStandardMaterial color="#5c0f22" roughness={1} />
          </mesh>
        ))}

        {/* ferrures base */}
        {[-0.8, 0.8].map((x) => (
          <group key={x}>
            <mesh position={[x, 0.45, 0.715]}>
              <boxGeometry args={[0.24, 0.9, 0.03]} />
              {metal}
            </mesh>
            <mesh position={[x, 0.45, -0.715]}>
              <boxGeometry args={[0.24, 0.9, 0.03]} />
              {metal}
            </mesh>
            {[0.15, 0.75].map((y) => (
              <mesh key={y} position={[x, y, 0.74]}>
                <sphereGeometry args={[0.04, 12, 12]} />
                {metal}
              </mesh>
            ))}
          </group>
        ))}
        {[-1, 1].map((sx) =>
          [-1, 1].map((sz) => (
            <mesh key={`${sx}${sz}`} position={[sx * 1.2, 0.45, sz * 0.68]}>
              <boxGeometry args={[0.1, 0.92, 0.1]} />
              {metal}
            </mesh>
          ))
        )}
        <mesh position={[0, 0.06, 0.715]}>
          <boxGeometry args={[2.46, 0.1, 0.03]} />
          {metal}
        </mesh>
        <mesh position={[0, rimY - 0.02, 0.68]}>
          <boxGeometry args={[2.46, 0.05, 0.08]} />
          {metal}
        </mesh>
        <mesh position={[0, rimY - 0.02, -0.68]}>
          <boxGeometry args={[2.46, 0.05, 0.08]} />
          {metal}
        </mesh>

        {/* serrure */}
        <group position={[0, 0.72, 0.72]}>
          <mesh>
            <boxGeometry args={[0.3, 0.34, 0.08]} />
            {metal}
          </mesh>
          <mesh position={[0, 0.03, 0.045]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.04, 0.04, 0.02, 16]} />
            <meshStandardMaterial color="#120a04" roughness={0.9} />
          </mesh>
          <mesh position={[0, -0.04, 0.045]}>
            <boxGeometry args={[0.03, 0.09, 0.02]} />
            <meshStandardMaterial color="#120a04" roughness={0.9} />
          </mesh>
        </group>

        {/* contenu : trésor */}
        <mesh position={[0, 0.42, 0]} scale={[1.02, 0.27, 0.52]}>
          <sphereGeometry args={[1, 32, 24]} />
          <meshStandardMaterial color="#c9951c" metalness={1} roughness={0.35} />
        </mesh>
        {coins.map((c, i) => (
          <mesh key={i} position={c.p} rotation={c.r}>
            <cylinderGeometry args={[0.12, 0.12, 0.028, 20]} />
            <meshStandardMaterial color={i % 5 === 0 ? "#ffdf6e" : "#f2b92a"} metalness={1} roughness={0.22} envMapIntensity={1.6} />
          </mesh>
        ))}
        {gems.map((g, i) => (
          <mesh key={i} position={g.p as [number, number, number]} scale={g.s} rotation={[i, i * 2, 0]}>
            <octahedronGeometry args={[1, 0]} />
            <meshPhysicalMaterial color={g.c} emissive={g.c} emissiveIntensity={0.5} roughness={0.05} metalness={0.2} clearcoat={1} flatShading />
          </mesh>
        ))}

        {/* lueur à l'ouverture */}
        <mesh ref={crack} position={[0, 0.885, 0]} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
          <planeGeometry args={[2.2, 1.2]} />
          <meshBasicMaterial color={new THREE.Color("#ffb830").multiplyScalar(2.4)} transparent opacity={0} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
        </mesh>
        <mesh ref={seam} position={[0, 0.9, 0.708]} visible={false}>
          <planeGeometry args={[2.3, 0.07]} />
          <meshBasicMaterial color={new THREE.Color("#ffd870").multiplyScalar(4)} transparent opacity={0} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
        </mesh>
        <pointLight ref={light} position={[0, 1.0, 0]} color="#ffb830" intensity={0} distance={7} decay={2} />

        {/* couvercle */}
        <group ref={lid} position={[0, rimY, -0.7]}>
          <mesh geometry={lidGeo} position={[0, 0, 0.7]} material={wood} />
          {[-0.8, 0.8].map((x) => (
            <mesh key={x} geometry={bandGeo} position={[x, 0, 0.7]}>
              {metal}
            </mesh>
          ))}
          {[-1.235, 1.235].map((x) => (
            <mesh key={x} geometry={capGeo} position={[x, 0, 0.7]}>
              {metal}
            </mesh>
          ))}
          <mesh position={[0, 0.12, 1.43]}>
            <boxGeometry args={[0.26, 0.3, 0.06]} />
            {metal}
          </mesh>
          <mesh position={[0, -0.002, 0.7]} rotation={[Math.PI / 2, 0, 0]}>
            <planeGeometry args={[2.2, 1.2]} />
            <meshStandardMaterial color="#5c0f22" roughness={1} />
          </mesh>
        </group>
      </group>

      {/* récompense */}
      <Beam opacity={beamOpacity} color="#ffcf66" />
      <Rays opacity={rayOpacity} color="#ffd36a" size={13} position={[0, 2.5, -1.6]} count={12} speed={0.35} />
      <group ref={gem} visible={false}>
        <mesh>
          <icosahedronGeometry args={[0.55, 0]} />
          <meshPhysicalMaterial
            color="#4de1ff"
            emissive="#1696ff"
            emissiveIntensity={1.2}
            roughness={0.04}
            metalness={0.15}
            clearcoat={1}
            envMapIntensity={2.6}
            flatShading
            toneMapped={false}
          />
        </mesh>
        <mesh scale={1.35} rotation={[0.4, 0.3, 0]}>
          <icosahedronGeometry args={[0.55, 0]} />
          <meshBasicMaterial color="#6be8ff" wireframe transparent opacity={0.35} toneMapped={false} />
        </mesh>
        <mesh ref={gemRing}>
          <torusGeometry args={[0.95, 0.012, 8, 100]} />
          <meshBasicMaterial color={new THREE.Color("#ffe08a").multiplyScalar(3)} toneMapped={false} />
        </mesh>
        <pointLight ref={gemLight} color="#59d6ff" intensity={0} distance={7} decay={2} />
      </group>
      <Sparkles count={21} scale={[4, 4.5, 3]} position={[0, 2, 0]} size={4} speed={0.6} color="#ffd36a" opacity={hits >= 3 ? 1 : 0} />

      {/* effets */}
      <ParticleBurst
        trigger={dust.n}
        origin={dust.pos}
        count={8}
        colors={["#d9b27a", "#8a6a3a", "#ffd54a"]}
        speed={[0.8, 2.6]}
        gravity={4}
        drag={2}
        size={0.045}
        life={[0.4, 0.9]}
        direction={[0, 1, 0.5]}
        spread={0.8}
      />
      <ParticleBurst
        trigger={openBurst}
        origin={[0, 1.05, 0.05]}
        count={31}
        kind="coin"
        colors={["#ffd54a", "#f2b92a", "#ffe27a"]}
        speed={[4.5, 9.5]}
        gravity={14}
        drag={0.25}
        size={0.1}
        life={[2.2, 3.4]}
        direction={[0, 1, 0.15]}
        spread={0.35}
        floorY={0.03}
        delay={0.08}
      />
      <ParticleBurst
        trigger={openBurst}
        origin={[0, 1.0, 0.05]}
        count={70}
        glow
        colors={["#ffd54a", "#fff3b0", "#ffb830"]}
        speed={[2, 10]}
        gravity={3}
        drag={1.1}
        size={0.045}
        life={[1, 2.2]}
        direction={[0, 1, 0]}
        spread={0.55}
        delay={0.05}
      />
      <Shockwave trigger={openBurst} position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]} color="#ffc23a" maxScale={5.5} duration={1.2} thickness={0.04} strength={3} delay={0.05} />
      <Shockwave trigger={openBurst} position={[0, 1.0, 0]} color="#ffe9a0" maxScale={3} duration={0.7} kind="shell" strength={2.5} delay={0.05} />
      <FlashLight trigger={openBurst} position={[0, 2.2, 1.8]} color="#ffd070" peak={140} decay={3.5} distance={16} />
    </>
  );
}

/* ------------------------------------------------------------------ */
export default function ChestExperience() {
  const [hits, setHits] = useState(0);
  const [flash, setFlash] = useState(0);

  const hit = () => setHits((h) => Math.min(3, h + 1));
  useEffect(() => {
    if (hits === 3) setFlash((f) => f + 1);
  }, [hits]);

  const messages = ["Tapez sur le coffre pour le secouer", "Ça bouge… encore !", "Il cède ! Un dernier coup !", ""];

  return (
    <div className="absolute inset-0">
      <Stage bg="#0a0614" cameraPosition={[0, 3.1, 6.4]} fov={38} bloom={0.95}>
        <ChestWorld hits={hits} onHit={hit} />
      </Stage>

      {flash > 0 && <div key={flash} className="pointer-events-none absolute inset-0 animate-flash" style={{ background: "radial-gradient(circle at 50% 55%, #ffd36a, transparent 65%)" }} />}

      {/* indications */}
      {hits < 3 && (
        <div className="pointer-events-none absolute inset-x-0 bottom-10 flex flex-col items-center gap-4 px-4 text-center">
          <div key={hits} className="animate-rise text-lg font-semibold text-white/90 sm:text-xl">
            {messages[hits]}
          </div>
          <div className="flex gap-3">
            {[0, 1, 2].map((i) => (
              <span
                key={i}
                className={`h-3.5 w-3.5 rounded-full border transition-all duration-300 ${i < hits ? "scale-125 border-amber-300 bg-amber-300 shadow-[0_0_14px_#fbbf24]" : "border-white/40 bg-transparent"}`}
              />
            ))}
          </div>
          {hits === 0 && <div className="animate-pulse text-xs uppercase tracking-[0.4em] text-amber-300/80">3 coups pour l'ouvrir</div>}
        </div>
      )}

      {hits >= 3 && (
        <div className="pointer-events-none absolute inset-x-0 bottom-8 flex flex-col items-center gap-4 px-4 text-center [&>button]:pointer-events-auto">
          <div className="animate-rise-late rounded-2xl border border-white/15 bg-white/10 px-6 py-4 backdrop-blur-xl">
            <div className="text-[11px] font-semibold uppercase tracking-[0.45em] text-amber-300">Butin légendaire</div>
            <div className="mt-1 text-2xl font-black text-white sm:text-3xl">Gemme d'Aether + 1 250 pièces d'or</div>
          </div>
          <button onClick={() => setHits(0)} className="rounded-full border border-white/20 bg-white/10 px-6 py-2.5 text-sm font-semibold text-white backdrop-blur-md transition hover:bg-white/20 active:scale-95">
            ↻ Refermer le coffre
          </button>
        </div>
      )}
    </div>
  );
}
