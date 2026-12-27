import { useEffect, useLayoutEffect, useMemo, useRef, type MutableRefObject, type ReactNode } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";
import * as THREE from "three";

/* ------------------------------------------------------------------ */
/* Easing helpers                                                      */
/* ------------------------------------------------------------------ */
export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const easeOutCubic = (t: number) => 1 - Math.pow(1 - clamp01(t), 3);
export const easeInCubic = (t: number) => Math.pow(clamp01(t), 3);
export const easeOutQuart = (t: number) => 1 - Math.pow(1 - clamp01(t), 4);
export const easeOutExpo = (t: number) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * clamp01(t)));
export const easeInOutCubic = (t: number) => {
  t = clamp01(t);
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
};
export const easeOutBack = (t: number, s = 1.70158) => {
  t = clamp01(t);
  return 1 + (s + 1) * Math.pow(t - 1, 3) + s * Math.pow(t - 1, 2);
};
export const easeOutElastic = (t: number) => {
  t = clamp01(t);
  if (t === 0 || t === 1) return t;
  return Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * ((2 * Math.PI) / 3)) + 1;
};
export const smoothstep = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

type V3 = [number, number, number];

/* ------------------------------------------------------------------ */
/* Stage : canvas + lumières studio + post-processing                  */
/* ------------------------------------------------------------------ */
export function Stage({
  bg,
  cameraPosition,
  fov = 40,
  bloom = 0.9,
  children,
}: {
  bg: string;
  cameraPosition: V3;
  fov?: number;
  bloom?: number;
  children: ReactNode;
}) {
  return (
    <Canvas
      dpr={[1, 1.25]}
      camera={{ position: cameraPosition, fov, near: 0.1, far: 60 }}
      gl={{ antialias: false, powerPreference: "high-performance" }}
    >
      <color attach="background" args={[bg]} />
      <fog attach="fog" args={[bg, 12, 32]} />
      <Environment resolution={64} frames={1}>
        <Lightformer form="rect" intensity={4} position={[0, 6, -2]} scale={[12, 4, 1]} color="#fff2dc" />
        <Lightformer form="rect" intensity={2.2} position={[-6, 1, 3]} scale={[4, 7, 1]} color="#8fa8ff" />
        <Lightformer form="rect" intensity={2.8} position={[6, 2, 3]} scale={[4, 7, 1]} color="#ffb070" />
        <Lightformer form="ring" intensity={3} position={[0, 1, -7]} scale={7} color="#ffffff" />
        <Lightformer form="rect" intensity={1.2} position={[0, -3, 4]} scale={[10, 2, 1]} color="#ff80c0" />
      </Environment>
      {children}
    </Canvas>
  );
}

/* ------------------------------------------------------------------ */
/* Caméra : parallaxe pointeur + adaptation responsive + tremblement   */
/* ------------------------------------------------------------------ */
export function CameraRig({
  base,
  target,
  needWidth = 4,
  parallax = 0.6,
  shake,
}: {
  base: V3;
  target: V3;
  needWidth?: number;
  parallax?: number;
  shake?: MutableRefObject<number>;
}) {
  const dir = useMemo(() => new THREE.Vector3(...base).sub(new THREE.Vector3(...target)), [base, target]);
  const tgt = useMemo(() => new THREE.Vector3(...target), [target]);
  const cur = useRef(new THREE.Vector3(...base));
  useFrame((state) => {
    const cam = state.camera as THREE.PerspectiveCamera;
    const aspect = state.size.width / state.size.height;
    const baseDist = dir.length();
    const need = needWidth / aspect / 2 / Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2);
    const dist = Math.max(baseDist, need);
    const wanted = tgt.clone().addScaledVector(dir.clone().normalize(), dist);
    wanted.x += state.pointer.x * parallax;
    wanted.y += state.pointer.y * parallax * 0.5;
    cur.current.lerp(wanted, 0.06);
    cam.position.copy(cur.current);
    const s = shake?.current ?? 0;
    if (s > 0.001) {
      const t = state.clock.elapsedTime;
      cam.position.x += (Math.sin(t * 61) + Math.sin(t * 37.3)) * 0.5 * s;
      cam.position.y += (Math.sin(t * 53.7) + Math.cos(t * 41)) * 0.5 * s;
    }
    cam.lookAt(tgt);
  });
  return null;
}

/* ------------------------------------------------------------------ */
/* Particules instanciées (confettis, étincelles, pièces, poussière)   */
/* ------------------------------------------------------------------ */
export function ParticleBurst({
  trigger,
  origin = [0, 0, 0],
  count = 100,
  colors = ["#ffd54a"],
  speed = [2, 6],
  gravity = 8,
  drag = 0.5,
  size = 0.08,
  life = [1, 2],
  kind = "spark",
  glow = false,
  floorY,
  direction = [0, 1, 0],
  spread = 1,
  delay = 0,
  flutter = false,
}: {
  trigger: number;
  origin?: V3;
  count?: number;
  colors?: string[];
  speed?: [number, number];
  gravity?: number;
  drag?: number;
  size?: number;
  life?: [number, number];
  kind?: "spark" | "confetti" | "coin";
  glow?: boolean;
  floorY?: number;
  direction?: V3;
  spread?: number;
  delay?: number;
  flutter?: boolean;
}) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const alive = useRef(false);
  const data = useMemo(
    () => ({
      p: new Float32Array(count * 3),
      v: new Float32Array(count * 3),
      r: new Float32Array(count * 3),
      w: new Float32Array(count * 3),
      age: new Float32Array(count).fill(1e9),
      max: new Float32Array(count).fill(1),
      sc: new Float32Array(count).fill(1),
      ph: new Float32Array(count),
    }),
    [count]
  );
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const tmpColor = useMemo(() => new THREE.Color(), []);

  useLayoutEffect(() => {
    const m = mesh.current!;
    for (let i = 0; i < count; i++) {
      m.setColorAt(i, tmpColor.set("#ffffff"));
      dummy.scale.setScalar(0);
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [count, dummy, tmpColor]);

  useEffect(() => {
    if (trigger === 0) return;
    const m = mesh.current!;
    const d = data;
    const dirV = new THREE.Vector3(...direction);
    const u = new THREE.Vector3();
    for (let i = 0; i < count; i++) {
      u.set(Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1);
      if (u.lengthSq() < 0.0001) u.set(0, 1, 0);
      u.normalize();
      const dd = dirV.clone().multiplyScalar(1 - spread).addScaledVector(u, spread);
      if (dd.lengthSq() < 0.0001) dd.copy(u);
      dd.normalize();
      const sp = lerp(speed[0], speed[1], Math.random());
      d.p[i * 3] = origin[0];
      d.p[i * 3 + 1] = origin[1];
      d.p[i * 3 + 2] = origin[2];
      d.v[i * 3] = dd.x * sp;
      d.v[i * 3 + 1] = dd.y * sp;
      d.v[i * 3 + 2] = dd.z * sp;
      d.r[i * 3] = Math.random() * 6.28;
      d.r[i * 3 + 1] = Math.random() * 6.28;
      d.r[i * 3 + 2] = Math.random() * 6.28;
      d.w[i * 3] = (Math.random() - 0.5) * 14;
      d.w[i * 3 + 1] = (Math.random() - 0.5) * 14;
      d.w[i * 3 + 2] = (Math.random() - 0.5) * 14;
      d.age[i] = -delay - Math.random() * 0.08;
      d.max[i] = lerp(life[0], life[1], Math.random());
      d.sc[i] = size * lerp(0.55, 1.25, Math.random());
      d.ph[i] = Math.random() * 10;
      tmpColor.set(colors[Math.floor(Math.random() * colors.length)]);
      if (glow) tmpColor.multiplyScalar(3);
      m.setColorAt(i, tmpColor);
    }
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    alive.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trigger]);

  useFrame((_, delta) => {
    if (!alive.current) return;
    const m = mesh.current!;
    const dt = Math.min(delta, 0.04);
    const d = data;
    let aliveCount = 0;
    const damp = Math.exp(-drag * dt);
    for (let i = 0; i < count; i++) {
      d.age[i] += dt;
      const a = d.age[i];
      if (a < 0 || a >= d.max[i]) {
        dummy.scale.setScalar(0);
        dummy.updateMatrix();
        m.setMatrixAt(i, dummy.matrix);
        if (a < 0) aliveCount++;
        continue;
      }
      aliveCount++;
      const i3 = i * 3;
      d.v[i3] *= damp;
      d.v[i3 + 1] = d.v[i3 + 1] * damp - gravity * dt;
      d.v[i3 + 2] *= damp;
      if (flutter) {
        d.v[i3] += Math.sin(a * 6 + d.ph[i]) * 0.04;
        d.v[i3 + 2] += Math.cos(a * 5 + d.ph[i]) * 0.04;
        d.v[i3 + 1] = Math.max(d.v[i3 + 1], -2.2);
      }
      d.p[i3] += d.v[i3] * dt;
      d.p[i3 + 1] += d.v[i3 + 1] * dt;
      d.p[i3 + 2] += d.v[i3 + 2] * dt;
      if (floorY !== undefined && d.p[i3 + 1] < floorY) {
        d.p[i3 + 1] = floorY;
        d.v[i3 + 1] *= -0.35;
        d.v[i3] *= 0.7;
        d.v[i3 + 2] *= 0.7;
        d.w[i3] *= 0.5;
        d.w[i3 + 1] *= 0.5;
        d.w[i3 + 2] *= 0.5;
      }
      d.r[i3] += d.w[i3] * dt;
      d.r[i3 + 1] += d.w[i3 + 1] * dt;
      d.r[i3 + 2] += d.w[i3 + 2] * dt;
      const f = clamp01((1 - a / d.max[i]) * 3.5) * clamp01(a * 14);
      dummy.position.set(d.p[i3], d.p[i3 + 1], d.p[i3 + 2]);
      dummy.rotation.set(d.r[i3], d.r[i3 + 1], d.r[i3 + 2]);
      dummy.scale.setScalar(d.sc[i] * f);
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
    if (aliveCount === 0) alive.current = false;
  });

  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, count]} frustumCulled={false}>
      {kind === "confetti" ? (
        <boxGeometry args={[1, 0.55, 0.06]} />
      ) : kind === "coin" ? (
        <cylinderGeometry args={[1, 1, 0.16, 20]} />
      ) : (
        <icosahedronGeometry args={[1, 0]} />
      )}
      {glow ? (
        <meshBasicMaterial toneMapped={false} />
      ) : (
        <meshStandardMaterial metalness={kind === "coin" ? 1 : 0.35} roughness={kind === "coin" ? 0.25 : 0.45} side={THREE.DoubleSide} />
      )}
    </instancedMesh>
  );
}

/* ------------------------------------------------------------------ */
/* Onde de choc (anneau ou sphère additive)                            */
/* ------------------------------------------------------------------ */
export function Shockwave({
  trigger,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  color = "#ffffff",
  maxScale = 4,
  duration = 0.9,
  delay = 0,
  kind = "ring",
  thickness = 0.06,
  strength = 2,
}: {
  trigger: number;
  position?: V3;
  rotation?: V3;
  color?: string;
  maxScale?: number;
  duration?: number;
  delay?: number;
  kind?: "ring" | "shell";
  thickness?: number;
  strength?: number;
}) {
  const ref = useRef<THREE.Mesh>(null);
  const start = useRef(-1e9);
  const { clock } = useThree();
  const col = useMemo(() => new THREE.Color(color).multiplyScalar(strength), [color, strength]);
  useEffect(() => {
    if (trigger > 0) start.current = clock.elapsedTime + delay;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trigger]);
  useFrame(({ clock }) => {
    const m = ref.current!;
    const t = (clock.elapsedTime - start.current) / duration;
    if (t < 0 || t > 1) {
      m.visible = false;
      return;
    }
    m.visible = true;
    m.scale.setScalar(Math.max(0.001, maxScale * easeOutCubic(t)));
    (m.material as THREE.MeshBasicMaterial).opacity = Math.pow(1 - t, 1.6) * (kind === "shell" ? 0.35 : 1);
  });
  return (
    <mesh ref={ref} position={position} rotation={rotation} visible={false}>
      {kind === "ring" ? <ringGeometry args={[1 - thickness, 1, 96]} /> : <sphereGeometry args={[1, 40, 40]} />}
      <meshBasicMaterial
        color={col}
        transparent
        opacity={0}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        side={THREE.DoubleSide}
        toneMapped={false}
      />
    </mesh>
  );
}

/* ------------------------------------------------------------------ */
/* Flash de lumière ponctuel                                           */
/* ------------------------------------------------------------------ */
export function FlashLight({
  trigger,
  position,
  color = "#ffffff",
  peak = 60,
  decay = 4,
  distance = 14,
}: {
  trigger: number;
  position: V3;
  color?: string;
  peak?: number;
  decay?: number;
  distance?: number;
}) {
  const ref = useRef<THREE.PointLight>(null);
  const start = useRef(-1e9);
  const { clock } = useThree();
  useEffect(() => {
    if (trigger > 0) start.current = clock.elapsedTime;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trigger]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime - start.current;
    ref.current!.intensity = t < 0 ? 0 : peak * Math.exp(-t * decay);
  });
  return <pointLight ref={ref} position={position} color={color} intensity={0} distance={distance} decay={2} />;
}

/* ------------------------------------------------------------------ */
/* Rayons de lumière rotatifs (god rays) – shader additif              */
/* ------------------------------------------------------------------ */
export function Rays({
  opacity,
  color = "#ffd166",
  size = 12,
  position = [0, 0, -2],
  count = 14,
  speed = 0.25,
}: {
  opacity: MutableRefObject<number>;
  color?: string;
  size?: number;
  position?: V3;
  count?: number;
  speed?: number;
}) {
  const mat = useRef<THREE.ShaderMaterial>(null);
  const ref = useRef<THREE.Mesh>(null);
  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uCount: { value: count },
      uSpeed: { value: speed },
      uColor: { value: new THREE.Color(color) },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );
  useEffect(() => {
    uniforms.uColor.value.set(color);
  }, [color, uniforms]);
  useFrame(({ clock, camera }) => {
    uniforms.uTime.value = clock.elapsedTime;
    uniforms.uOpacity.value = opacity.current;
    ref.current!.quaternion.copy(camera.quaternion);
    ref.current!.visible = opacity.current > 0.002;
  });
  return (
    <mesh ref={ref} position={position} renderOrder={-1}>
      <planeGeometry args={[size, size]} />
      <shaderMaterial
        ref={mat}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        vertexShader={`varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`}
        fragmentShader={`
          varying vec2 vUv;
          uniform float uTime, uOpacity, uCount, uSpeed;
          uniform vec3 uColor;
          void main(){
            vec2 p = vUv - 0.5;
            float r = length(p) * 2.0;
            float a = atan(p.y, p.x);
            float r1 = pow(abs(sin(a * uCount * 0.5 + uTime * uSpeed)), 10.0);
            float r2 = pow(abs(sin(a * uCount * 0.85 - uTime * uSpeed * 1.4 + 1.3)), 16.0);
            float rays = r1 * 0.6 + r2 * 0.5;
            float fall = smoothstep(1.0, 0.02, r);
            float core = exp(-r * r * 9.0) * 0.9;
            float alpha = (rays * fall * fall + core) * uOpacity;
            gl_FragColor = vec4(uColor * 1.7, alpha);
          }
        `}
      />
    </mesh>
  );
}

/* ------------------------------------------------------------------ */
/* Plateforme circulaire avec anneau lumineux                          */
/* ------------------------------------------------------------------ */
export function Platform({
  y = -0.1,
  radius = 3.4,
  ringColor = "#ffcc55",
  intensity,
}: {
  y?: number;
  radius?: number;
  ringColor?: string;
  intensity: MutableRefObject<number>;
}) {
  const mat = useRef<THREE.MeshStandardMaterial>(null);
  useFrame(() => {
    if (mat.current) mat.current.emissiveIntensity = intensity.current;
  });
  return (
    <group position={[0, y, 0]}>
      <mesh>
        <cylinderGeometry args={[radius, radius + 0.25, 0.2, 96]} />
        <meshStandardMaterial color="#17122b" metalness={0.85} roughness={0.32} envMapIntensity={0.9} />
      </mesh>
      <mesh position={[0, 0.101, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[radius - 0.22, radius - 0.12, 128]} />
        <meshStandardMaterial ref={mat} color="#000000" emissive={ringColor} emissiveIntensity={1} toneMapped={false} />
      </mesh>
      <mesh position={[0, 0.101, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[radius * 0.55, radius * 0.555, 128]} />
        <meshBasicMaterial color={ringColor} transparent opacity={0.25} toneMapped={false} />
      </mesh>
    </group>
  );
}
