import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { buildMesh } from "@/game/world";
import type { Game } from "@/game/sim";
import { playEvent } from "./audio";

function makeTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 16;
  const g = c.getContext("2d")!;
  for (let x = 0; x < 16; x++) for (let y = 0; y < 16; y++) {
    const v = 200 + Math.floor(Math.random() * 55);
    g.fillStyle = `rgb(${v},${v},${v})`;
    g.fillRect(x, y, 1, 1);
  }
  g.fillStyle = "rgba(0,0,0,0.18)";
  g.fillRect(0, 15, 16, 1); g.fillRect(15, 0, 1, 16);
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const DAY_SKY = new THREE.Color("#9cc7e8"), DUSK = new THREE.Color("#d98a5b"), NIGHT_SKY = new THREE.Color("#0b1020");

export function Scene({ game, onReady }: { game: Game; onReady: () => void }) {
  const { camera, scene } = useThree();
  const meshRef = useRef<THREE.Mesh>(null);
  const geo = useMemo(() => new THREE.BufferGeometry(), []);
  const tex = useMemo(() => makeTexture(), []);
  const version = useRef(-1);
  const sun = useRef<THREE.DirectionalLight>(null);
  const amb = useRef<THREE.AmbientLight>(null);
  const lamp = useRef<THREE.PointLight>(null);
  const hl = useRef<THREE.Mesh>(null);
  const zRefs = useRef<(THREE.Group | null)[]>([]);
  const ready = useRef(false);
  const sky = useMemo(() => new THREE.Color(), []);

  useEffect(() => {
    scene.fog = new THREE.Fog("#9cc7e8", 20, 60);
    camera.rotation.order = "YXZ";
  }, [scene, camera]);

  useFrame((_, delta) => {
    game.step(delta);
    if (game.events.length) { for (const e of game.events) playEvent(e); game.events.length = 0; }
    const w = game.world;
    if (w.version !== version.current) {
      version.current = w.version;
      const m = buildMesh(w);
      geo.setAttribute("position", new THREE.BufferAttribute(m.pos, 3));
      geo.setAttribute("normal", new THREE.BufferAttribute(m.nor, 3));
      geo.setAttribute("color", new THREE.BufferAttribute(m.col, 3));
      geo.setAttribute("uv", new THREE.BufferAttribute(m.uv, 2));
      geo.setIndex(new THREE.BufferAttribute(m.ind, 1));
      geo.computeBoundingSphere();
    }
    const [ex, ey, ez] = game.eye();
    camera.position.set(ex, ey, ez);
    camera.rotation.set(game.p.pitch, game.p.yaw, 0);

    const dk = game.darkness;
    const t = (game.time % game.cycle) / game.dayLen;
    if (dk > 0 && dk < 1) sky.copy(DAY_SKY).lerp(DUSK, Math.sin(dk * Math.PI)).lerp(NIGHT_SKY, dk);
    else sky.copy(dk >= 1 ? NIGHT_SKY : DAY_SKY);
    scene.background = sky;
    if (scene.fog) (scene.fog as THREE.Fog).color.copy(sky);
    if (sun.current) {
      sun.current.intensity = 2.2 * (1 - dk) + 0.15;
      sun.current.position.set(24 + Math.cos(t * Math.PI) * 30, 40, 24 + Math.sin(t * Math.PI) * 10);
      sun.current.color.set(dk > 0.95 ? "#8fa3d9" : "#fff1d6");
    }
    if (amb.current) amb.current.intensity = 0.9 * (1 - dk) + 0.25;
    if (lamp.current) { lamp.current.position.set(ex, ey, ez); lamp.current.intensity = dk * 18; }

    const tg = game.target;
    if (hl.current) {
      hl.current.visible = !!tg;
      if (tg) hl.current.position.set(tg.x + 0.5, tg.y + 0.5, tg.z + 0.5);
    }
    zRefs.current.forEach((g, i) => {
      if (!g) return;
      const z = game.zombies[i];
      g.visible = !!z;
      if (z) {
        g.position.set(z.x, z.y, z.z);
        g.rotation.y = z.yaw;
        const s = 1 + (z.hurt > 0 ? 0.08 : 0);
        g.scale.set(s, s, s);
        g.children[2]!.rotation.x = -Math.PI / 2 + Math.sin(game.time * 8 + i) * 0.15;
        g.children[3]!.rotation.x = -Math.PI / 2 - Math.sin(game.time * 8 + i) * 0.15;
      }
    });
    if (!ready.current && geo.index) { ready.current = true; onReady(); }
  });

  return (
    <>
      <ambientLight ref={amb} intensity={0.8} color="#cfd8ff" />
      <hemisphereLight args={["#bfdcff", "#4a3b2a", 0.5]} />
      <directionalLight ref={sun} position={[40, 40, 20]} intensity={2} />
      <pointLight ref={lamp} distance={12} decay={1.4} color="#ffc27a" />
      <mesh ref={meshRef} geometry={geo}>
        <meshLambertMaterial vertexColors map={tex} />
      </mesh>
      <mesh ref={hl}>
        <boxGeometry args={[1.01, 1.01, 1.01]} />
        <meshBasicMaterial color="#111" wireframe transparent opacity={0.6} />
      </mesh>
      {Array.from({ length: 40 }, (_, i) => (
        <group key={i} ref={(el) => { zRefs.current[i] = el; }} visible={false}>
          <mesh position={[0, 0.95, 0]}><boxGeometry args={[0.55, 0.75, 0.32]} /><meshLambertMaterial color="#3d5a6b" /></mesh>
          <mesh position={[0, 1.55, 0]}><boxGeometry args={[0.45, 0.45, 0.45]} /><meshLambertMaterial color="#5f8a4a" emissive="#1c2a10" /></mesh>
          <mesh position={[-0.37, 1.25, 0.25]} rotation={[-Math.PI / 2, 0, 0]}><boxGeometry args={[0.18, 0.6, 0.18]} /><meshLambertMaterial color="#5f8a4a" /></mesh>
          <mesh position={[0.37, 1.25, 0.25]} rotation={[-Math.PI / 2, 0, 0]}><boxGeometry args={[0.18, 0.6, 0.18]} /><meshLambertMaterial color="#5f8a4a" /></mesh>
          <mesh position={[0, 0.3, 0]}><boxGeometry args={[0.5, 0.6, 0.3]} /><meshLambertMaterial color="#2b2f3a" /></mesh>
          <mesh position={[-0.1, 1.6, 0.23]}><boxGeometry args={[0.08, 0.06, 0.02]} /><meshBasicMaterial color="#ff4a2a" /></mesh>
          <mesh position={[0.1, 1.6, 0.23]}><boxGeometry args={[0.08, 0.06, 0.02]} /><meshBasicMaterial color="#ff4a2a" /></mesh>
        </group>
      ))}
    </>
  );
}
