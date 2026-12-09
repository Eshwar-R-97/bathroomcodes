"use client";

import { Float, Outlines, PerspectiveCamera, RoundedBox } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";

const INK = "#0b0710";
const PORCELAIN = "#f5f0ff";
const GRAPE = "#7c3aed";
const ACID = "#39ff14";

const vert = /* glsl */ `
  varying vec3 vN;
  varying vec3 vView;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vN = normalize(normalMatrix * normal);
    vView = -mv.xyz;
    gl_Position = projectionMatrix * mv;
  }
`;

/**
 * Old-comic shading: flat cel bands + Ben-Day halftone dots that grow in the shadows,
 * plus a hard white specular "shine" blob.
 */
const frag = /* glsl */ `
  uniform vec3 uColor;
  uniform vec3 uInk;
  uniform vec3 uLight;
  uniform float uDot;
  uniform float uEmissive;
  varying vec3 vN;
  varying vec3 vView;

  void main() {
    vec3 n = normalize(vN);
    if (!gl_FrontFacing) n = -n;
    vec3 l = normalize(uLight);
    vec3 v = normalize(vView);
    float ndl = dot(n, l);

    // cel bands
    float band = ndl > 0.55 ? 1.0 : ndl > 0.0 ? 0.8 : 0.58;
    vec3 col = uColor * band;

    // halftone stipple, rotated 45deg like old print
    vec2 p = gl_FragCoord.xy / uDot;
    p = mat2(0.7071, -0.7071, 0.7071, 0.7071) * p;
    float d = length(fract(p) - 0.5);
    float shade = clamp((0.65 - ndl) / 1.3, 0.0, 1.0);
    float r = shade * 0.62;
    float dotMask = 1.0 - smoothstep(r - 0.05, r + 0.05, d);
    col = mix(col, uInk, dotMask * 0.8);

    // hard comic shine
    float spec = pow(max(dot(n, normalize(l + v)), 0.0), 60.0);
    if (spec > 0.55) col = vec3(1.0);

    col += uColor * uEmissive;
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`;

function Comic({
  color,
  emissive = 0,
  side = THREE.FrontSide,
}: {
  color: string;
  emissive?: number;
  side?: THREE.Side;
}) {
  const dpr = useThree((s) => s.viewport.dpr);
  const uniforms = useMemo(
    () => ({
      uColor: { value: new THREE.Color(color) },
      uInk: { value: new THREE.Color(INK) },
      uLight: { value: new THREE.Vector3(0.55, 0.75, 0.6) },
      uDot: { value: 6 * dpr },
      uEmissive: { value: emissive },
    }),
    [color, emissive, dpr],
  );
  return <shaderMaterial vertexShader={vert} fragmentShader={frag} uniforms={uniforms} side={side} />;
}

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

function Toilet({ flushAtRef, reduced }: { flushAtRef: React.RefObject<number>; reduced: boolean }) {
  const root = useRef<THREE.Group>(null!);
  const lid = useRef<THREE.Group>(null!);
  const handle = useRef<THREE.Mesh>(null!);

  const bowl = useMemo(() => {
    const pts = [
      [0.5, 0], [0.72, 0.12], [0.88, 0.36], [0.95, 0.6], [0.9, 0.66],
      [0.8, 0.62], [0.68, 0.42], [0.42, 0.22], [0.15, 0.12], [0, 0.1],
    ].map(([x, y]) => new THREE.Vector2(x, y));
    return new THREE.LatheGeometry(pts, 48);
  }, []);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const since = t - (flushAtRef.current ?? -99);
    const p = Math.min(Math.max(since / 1.6, 0), 1);
    const flushing = since >= 0 && since < 1.6;

    // Spin a full turn while flushing, otherwise follow the pointer a little.
    const targetY = -0.6 + (reduced ? 0 : state.pointer.x * 0.5) + (flushing ? ease(p) * Math.PI * 2 : 0);
    const targetX = reduced ? 0 : -state.pointer.y * 0.15;
    root.current.rotation.y = flushing ? targetY : THREE.MathUtils.lerp(root.current.rotation.y % (Math.PI * 2), targetY, 0.06);
    root.current.rotation.x = THREE.MathUtils.lerp(root.current.rotation.x, targetX, 0.06);

    // Lid flaps shut and open again on flush; idles with a tiny chatter.
    const flap = flushing ? Math.sin(p * Math.PI) * 1.6 : 0;
    const chatter = reduced ? 0 : Math.max(0, Math.sin(t * 2.2)) ** 8 * 0.18;
    lid.current.rotation.x = -1.75 + flap + chatter;
    handle.current.rotation.z = flushing && p < 0.3 ? -0.8 : 0;
  });

  return (
    <group ref={root} position={[0, -0.6, 0]} scale={1.05}>
      {/* pedestal */}
      <mesh position={[0, -0.3, -0.1]} scale={[1, 1, 1.2]}>
        <cylinderGeometry args={[0.45, 0.62, 0.62, 40]} />
        <Comic color={PORCELAIN} />
        <Outlines thickness={0.035} color={INK} />
      </mesh>
      {/* bowl */}
      <mesh geometry={bowl} scale={[1, 1, 1.25]}>
        <Comic color={PORCELAIN} side={THREE.DoubleSide} />
        <Outlines thickness={0.035} color={INK} />
      </mesh>
      {/* water */}
      <mesh position={[0, 0.36, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[1, 1.25, 1]}>
        <circleGeometry args={[0.66, 40]} />
        <Comic color={ACID} emissive={0.25} />
      </mesh>
      {/* seat */}
      <mesh position={[0, 0.68, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[1, 1.25, 1]}>
        <torusGeometry args={[0.82, 0.1, 16, 48]} />
        <Comic color={GRAPE} />
        <Outlines thickness={0.03} color={INK} />
      </mesh>
      {/* lid, hinged at the back */}
      <group ref={lid} position={[0, 0.74, -0.98]}>
        <mesh position={[0, 0, 1.0]} scale={[1, 1, 1.18]}>
          <cylinderGeometry args={[0.88, 0.88, 0.07, 40]} />
          <Comic color={GRAPE} />
          <Outlines thickness={0.03} color={INK} />
        </mesh>
      </group>
      {/* tank */}
      <RoundedBox args={[1.6, 1.15, 0.55]} radius={0.12} position={[0, 1.2, -1.32]}>
        <Comic color={PORCELAIN} />
        <Outlines thickness={0.035} color={INK} />
      </RoundedBox>
      <RoundedBox args={[1.75, 0.16, 0.68]} radius={0.06} position={[0, 1.83, -1.32]}>
        <Comic color={GRAPE} />
        <Outlines thickness={0.03} color={INK} />
      </RoundedBox>
      {/* flush handle */}
      <mesh ref={handle} position={[-0.5, 1.55, -1.02]}>
        <boxGeometry args={[0.34, 0.08, 0.08]} />
        <Comic color={ACID} />
        <Outlines thickness={0.02} color={INK} />
      </mesh>
    </group>
  );
}

function digitTexture(d: string) {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const ctx = c.getContext("2d")!;
  ctx.font = "900 92px Impact, 'Arial Black', sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineWidth = 12;
  ctx.strokeStyle = INK;
  ctx.strokeText(d, 64, 70);
  ctx.fillStyle = ACID;
  ctx.fillText(d, 64, 70);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "*", "0", "#"];

function Keypad({ flushAtRef, reduced }: { flushAtRef: React.RefObject<number>; reduced: boolean }) {
  const ring = useRef<THREE.Group>(null!);
  const keys = useRef<THREE.Group[]>([]);
  const textures = useMemo(() => KEYS.map(digitTexture), []);
  const speed = useRef(0.25);

  useFrame((state, dt) => {
    const since = state.clock.elapsedTime - (flushAtRef.current ?? -99);
    const target = reduced ? 0 : since >= 0 && since < 1.6 ? 3.5 : 0.25;
    speed.current = THREE.MathUtils.lerp(speed.current, target, 0.05);
    ring.current.rotation.y += dt * speed.current;
    // keep each key facing the camera
    for (const k of keys.current) k?.lookAt(state.camera.position);
  });

  return (
    <group rotation={[0.22, 0, -0.12]} position={[0, 0.2, 0]}>
      <group ref={ring}>
        {KEYS.map((k, i) => {
          const a = (i / KEYS.length) * Math.PI * 2;
          const r = 2.35;
          return (
            <group
              key={k}
              position={[Math.cos(a) * r, Math.sin(i * 1.7) * 0.35, Math.sin(a) * r]}
              ref={(el) => {
                if (el) keys.current[i] = el;
              }}
            >
              <Float speed={2} rotationIntensity={0.6} floatIntensity={0.6} enabled={!reduced}>
                <RoundedBox args={[0.46, 0.46, 0.14]} radius={0.06}>
                  <Comic color={GRAPE} />
                  <Outlines thickness={0.025} color={INK} />
                </RoundedBox>
                <mesh position={[0, 0, 0.075]}>
                  <planeGeometry args={[0.42, 0.42]} />
                  <meshBasicMaterial map={textures[i]} transparent />
                </mesh>
              </Float>
            </group>
          );
        })}
      </group>
    </group>
  );
}

/**
 * Back the camera off far enough that the whole scene (toilet + keypad ring,
 * a sphere of about FIT_RADIUS) fits inside the canvas at any aspect ratio,
 * so nothing ever gets cropped.
 */
const FIT_RADIUS = 3.05;
const FOV = 38;

function FitCamera() {
  const size = useThree((s) => s.size);
  const v = (FOV * Math.PI) / 180;
  const aspect = size.width / Math.max(size.height, 1);
  const h = 2 * Math.atan(Math.tan(v / 2) * aspect);
  const d = FIT_RADIUS / Math.sin(Math.min(v, h) / 2);
  return <PerspectiveCamera makeDefault fov={FOV} position={[0, 0.25, d]} near={0.1} far={100} />;
}

export default function ToiletScene({ onFlush, reduced = false }: { onFlush?: () => void; reduced?: boolean }) {
  const flushAtRef = useRef(-99);
  const pendingRef = useRef(false);
  return (
    <Canvas dpr={[1, 2]} gl={{ alpha: true, antialias: true }}>
      <FitCamera />
      <ambientLight intensity={1.1} />
      <directionalLight position={[3, 5, 4]} intensity={2.2} />
      <directionalLight position={[-4, 2, -2]} intensity={0.6} color={ACID} />
      <FlushClock flushAtRef={flushAtRef} pendingRef={pendingRef} onFlush={onFlush} />
      <group
        onPointerDown={(e) => {
          e.stopPropagation();
          pendingRef.current = true;
        }}
        onPointerOver={() => (document.body.style.cursor = "pointer")}
        onPointerOut={() => (document.body.style.cursor = "")}
      >
        <Float speed={1.4} rotationIntensity={0} floatIntensity={reduced ? 0 : 0.8}>
          <Toilet flushAtRef={flushAtRef} reduced={reduced} />
        </Float>
      </group>
      <Keypad flushAtRef={flushAtRef} reduced={reduced} />
    </Canvas>
  );
}

/** Turns a click into a flush on the R3F clock (ignored while one is already running). */
function FlushClock({
  flushAtRef,
  pendingRef,
  onFlush,
}: {
  flushAtRef: React.RefObject<number>;
  pendingRef: React.RefObject<boolean>;
  onFlush?: () => void;
}) {
  useFrame((state) => {
    if (!pendingRef.current) return;
    pendingRef.current = false;
    const t = state.clock.elapsedTime;
    if (t - flushAtRef.current < 1.6) return;
    flushAtRef.current = t;
    onFlush?.();
  });
  return null;
}
