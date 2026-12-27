import { useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";

export const RING_COLOURS = ["#f2b035", "#e4674a", "#2c9c8a", "#5566cc", "#d98aa6", "#8fae4b"];
export interface RingsProps {
  years: number[];
  /** 0 looks straight down at the rings; 1 stands beside them. Read every frame, so scrolling never re-renders React. */
  progress: { current: number };
  selected: number | null;
  dark: boolean;
  /** False when off screen, so the scene costs nothing. */
  active: boolean;
  still: boolean;
}

const INNER = 1.35, GAP = 0.66, SPACING = 0.52;

/** A wooden peg doll: the simplest shape that still reads as a person. */
function pegGeometry() {
  const p: [number, number][] = [[0, 0], [0.17, 0], [0.185, 0.03], [0.165, 0.3], [0.1, 0.42], [0.075, 0.45], [0.12, 0.49], [0.142, 0.56], [0.13, 0.63], [0.085, 0.69], [0, 0.71]];
  return new THREE.LatheGeometry(p.map(([x, y]) => new THREE.Vector2(x, y)), 14);
}

function Crowd({ years, progress, selected, still }: Pick<RingsProps, "years" | "progress" | "selected" | "still">) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const geometry = useMemo(pegGeometry, []);
  const pointer = useRef(new THREE.Vector3(99, 0, 99));
  const { camera, invalidate } = useThree();

  const pegs = useMemo(() => years.flatMap((year, ring) => {
    const r = INNER + ring * GAP;
    const n = Math.floor((2 * Math.PI * r) / SPACING);
    return Array.from({ length: n }, (_, i) => {
      const a = (i / n) * Math.PI * 2 + ring * 0.37;
      const jitter = Math.sin(ring * 91.7 + i * 47.3);
      return { year, ring, x: Math.cos(a) * r, z: Math.sin(a) * r, a, size: 1 + jitter * 0.09, tint: jitter };
    });
  }), [years]);
  const lift = useMemo(() => new Float32Array(pegs.length), [pegs]);

  useEffect(() => {
    const m = mesh.current!;
    const c = new THREE.Color();
    pegs.forEach((p, i) => {
      c.set(RING_COLOURS[p.ring % RING_COLOURS.length]).offsetHSL(p.tint * 0.012, 0, p.tint * 0.045);
      if (selected !== null && p.year !== selected) c.lerp(new THREE.Color("#8d9a94"), 0.72);
      m.setColorAt(i, c);
    });
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    invalidate();
  }, [pegs, selected, invalidate]);

  useEffect(() => {
    if (still || !matchMedia("(hover: hover)").matches) return;
    const ray = new THREE.Raycaster(), floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), at = new THREE.Vector2();
    const move = (e: PointerEvent) => {
      at.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
      ray.setFromCamera(at, camera);
      if (!ray.ray.intersectPlane(floor, pointer.current)) pointer.current.set(99, 0, 99);
    };
    addEventListener("pointermove", move, { passive: true });
    return () => removeEventListener("pointermove", move);
  }, [camera, still]);

  const dummy = useMemo(() => new THREE.Object3D(), []);
  const born = useRef<number | null>(null);
  useFrame(({ clock }, dt) => {
    const m = mesh.current!;
    born.current ??= clock.elapsedTime;
    const t = still ? 0 : clock.elapsedTime, age = still ? 99 : clock.elapsedTime - born.current;
    const ease = still ? 1 : 1 - Math.exp(-dt * 7);
    const p = progress.current;
    const spin = t * 0.035;
    const [cos, sin] = [Math.cos(spin), Math.sin(spin)];
    for (let i = 0; i < pegs.length; i++) {
      const g = pegs[i];
      const x = g.x * cos - g.z * sin, z = g.x * sin + g.z * cos;
      const near = Math.max(0, 1 - Math.hypot(x - pointer.current.x, z - pointer.current.z) / 1.7);
      const target = (g.year === selected ? 0.75 : 0) + near * near * 0.7 + (still ? 0 : Math.sin(t * 1.3 - g.ring * 0.75) * 0.05);
      lift[i] += (target - lift[i]) * ease;
      // Rings arrive from the centre outwards, oldest batch first.
      const k = Math.min(1, Math.max(0, (age - g.ring * 0.09) / 0.7));
      const pop = k === 1 ? 1 : 1 - Math.pow(1 - k, 3) * Math.cos(k * 5);
      dummy.position.set(x, g.ring * 0.3 * p + lift[i], z);
      dummy.scale.setScalar(Math.max(0.0001, g.size * pop));
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh key={pegs.length} ref={mesh} args={[geometry, undefined, pegs.length]} castShadow receiveShadow frustumCulled={false}>
      <meshStandardMaterial roughness={0.55} metalness={0} />
    </instancedMesh>
  );
}

function Rig({ progress, still, outer }: { progress: { current: number }; still: boolean; outer: number }) {
  const { camera, size } = useThree();
  const now = useRef(progress.current);
  useFrame((_, dt) => {
    now.current += (progress.current - now.current) * (still ? 1 : 1 - Math.exp(-dt * 5));
    const p = now.current;
    const wide = size.width / size.height;
    // Keep the rings large on a phone by letting them run off the sides.
    const far = outer * (wide > 1.15 ? THREE.MathUtils.lerp(2.35, 2, p) : wide > 0.7 ? 2.05 : 2.5);
    const tilt = THREE.MathUtils.lerp(1.12, 0.36, p);
    camera.position.set(0, Math.sin(tilt) * far, Math.cos(tilt) * far);
    camera.lookAt(0, p * 1.3, 0);
    // On wide screens the text sits at the left, so shift the scene to the right.
    const shift = wide > 1.15 ? -0.26 : 0, down = wide > 1.15 ? 0 : -0.2;
    (camera as THREE.PerspectiveCamera).setViewOffset(size.width, size.height, size.width * shift, size.height * down, size.width, size.height);
  });
  return null;
}

export default function Rings({ years, progress, selected, dark, active, still }: RingsProps) {
  const outer = INNER + years.length * GAP;
  const ground = dark ? "#0f1916" : "#f3f6f3";
  return (
    <Canvas aria-hidden shadows="percentage" dpr={[1, 1.75]} frameloop={still ? "demand" : active ? "always" : "never"} camera={{ fov: 32, near: 0.1, far: 120 }} gl={{ antialias: true, powerPreference: "high-performance" }}>
      <color attach="background" args={[ground]} />
      <fog attach="fog" args={[ground, outer * 2.1, outer * 4.2]} />
      <hemisphereLight args={[dark ? "#bcd8cd" : "#ffffff", dark ? "#0f1916" : "#b9c8bf", dark ? 1.1 : 1.9]} />
      <directionalLight castShadow position={[outer * 0.7, outer * 1.3, outer * 0.5]} intensity={dark ? 2.1 : 2.4} color="#fff1d6" shadow-mapSize={[1536, 1536]} shadow-bias={-0.0006}
        shadow-camera-left={-outer} shadow-camera-right={outer} shadow-camera-top={outer} shadow-camera-bottom={-outer} shadow-camera-far={outer * 4} />
      <Crowd years={years} progress={progress} selected={selected} still={still} />
      <mesh rotation-x={-Math.PI / 2} receiveShadow><planeGeometry args={[300, 300]} /><shadowMaterial opacity={dark ? 0.45 : 0.16} /></mesh>
      <Rig progress={progress} still={still} outer={outer} />
    </Canvas>
  );
}
