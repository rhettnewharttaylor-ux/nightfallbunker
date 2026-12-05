import type { GamePreferences } from "@/game/preferences";
import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { WATER, BARRIER } from "@/game/world";
import type { Game } from "@/game/sim";
import { playEvent } from "./audio";
import { DefenseParts } from "./DefenseParts";
import { Terrain } from "./Terrain";
import { FishSchool } from "./Fish";
import { KeypadParts } from "./KeypadParts";
import { cameraPose } from "@/game/camera";
import { WorldDetails, LocalSurvivor, SurvivorBody } from "./WorldDetails";

function makeTexture() {
  const c = document.createElement("canvas");
  c.width = 272; c.height = 16;
  const g = c.getContext("2d");
  if (!g) return new THREE.Texture();
  for (let x = 0; x < 272; x++) for (let y = 0; y < 16; y++) {
    const v = 200 + Math.floor(Math.random() * 55);
    g.fillStyle = `rgb(${v},${v},${v})`;
    g.fillRect(x, y, 1, 1);
  }
  g.fillStyle = "rgba(0,0,0,0.18)";
  for (let tile = 0; tile < 17; tile++) { g.fillRect(tile * 16, 15, 16, 1); g.fillRect(tile * 16 + 15, 0, 1, 16); }
  // Grilles, door braces, and panel seams share a compact voxel texture atlas.
  g.fillStyle = "rgba(0,0,0,0.72)";
  for (let y = 3; y <= 12; y += 3) g.fillRect(19, y, 10, 2);
  g.fillStyle = "rgba(0,0,0,0.4)";
  g.fillRect(39, 1, 2, 14); g.fillRect(33, 4, 14, 2); g.fillRect(33, 11, 14, 2);
  g.fillRect(48, 7, 16, 1); g.fillRect(55, 0, 1, 7); g.fillRect(60, 8, 1, 8);
  g.fillStyle = "rgba(0,0,0,0.38)";
  for (let x = 65; x < 80; x += 3) g.fillRect(x, 0, 1, 16);
  for (let y = 0; y < 16; y += 4) for (let x = 80; x < 96; x += 4) g.fillRect(x + (y % 8 ? 1 : 0), y, 2, 2);
  for (let x = 96; x < 112; x++) { g.fillRect(x, (x * 7) % 16, 1, 2); }
  g.fillStyle = "rgba(255,255,255,0.36)";
  for (let y = 3; y < 16; y += 5) g.fillRect(113, y, 12, 1);
  // Grass blades, soil speckles, plank boards, brick mortar.
  g.fillStyle = "rgba(0,0,0,0.3)";
  for (let x = 128; x < 144; x += 2) g.fillRect(x, (x * 5) % 7 + 2, 1, 4);
  for (let i = 0; i < 26; i++) g.fillRect(144 + ((i * 7) % 16), (i * 11) % 16, 1, 1);
  g.fillRect(160, 4, 16, 1); g.fillRect(160, 9, 16, 1); g.fillRect(160, 14, 16, 1); g.fillRect(166, 0, 1, 4); g.fillRect(171, 5, 1, 4);
  g.fillStyle = "rgba(255,255,255,0.4)";
  for (const y of [3, 7, 11, 15]) g.fillRect(176, y, 16, 1);
  for (let y = 0; y < 16; y += 4) g.fillRect(176 + (y % 8 ? 4 : 11), y, 1, 3);
  // Generator: dark housing, vent slats, glowing status light.
  g.fillStyle = "rgba(0,0,0,0.55)"; g.fillRect(192, 0, 16, 3); g.fillRect(192, 13, 16, 3);
  for (let y = 5; y <= 10; y += 2) g.fillRect(195, y, 7, 1);
  g.fillStyle = "rgba(255,255,140,0.95)"; g.fillRect(204, 5, 2, 2);
  g.fillStyle = "rgba(255,255,255,0.5)"; g.fillRect(204, 9, 2, 3);
  // Shock fence: posts with taut lines and warning stripe.
  g.fillStyle = "rgba(0,0,0,0.65)"; g.fillRect(208, 0, 2, 16); g.fillRect(222, 0, 2, 16);
  g.fillStyle = "rgba(255,255,255,0.75)"; for (const y of [3, 7, 11]) g.fillRect(210, y, 12, 1);
  g.fillStyle = "rgba(255,230,0,0.85)"; g.fillRect(213, 13, 6, 2);
  // Copper wire: coiled cable lines.
  g.fillStyle = "rgba(0,0,0,0.35)"; for (let y = 1; y < 16; y += 3) g.fillRect(224, y, 16, 1);
  g.fillStyle = "rgba(255,255,255,0.35)"; for (let y = 2; y < 16; y += 3) g.fillRect(224, y, 16, 1);
  // Clear window border and pale stone-brick mortar.
  g.fillStyle = "rgba(255,255,255,0.85)";
  g.fillRect(240, 0, 16, 1); g.fillRect(240, 15, 16, 1); g.fillRect(240, 0, 1, 16); g.fillRect(255, 0, 1, 16);
  g.fillRect(243, 3, 2, 5); g.fillRect(246, 9, 3, 1);
  g.fillStyle = "rgba(0,0,0,0.45)";
  for (const y of [3, 7, 11, 15]) g.fillRect(256, y, 16, 1);
  for (let y = 0; y < 16; y += 4) g.fillRect(256 + (y % 8 ? 4 : 11), y, 1, 3);
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const DAY_SKY = new THREE.Color("#9cc7e8"), DUSK = new THREE.Color("#d98a5b"), NIGHT_SKY = new THREE.Color("#0b1020");

export function Scene({ game, onReady, prefs, onFps }: { game: Game; onReady: () => void; prefs?: GamePreferences; onFps?: (fps: number) => void }) {
  const { camera, scene } = useThree();
  useEffect(() => {
    if (!prefs) return;
    const cam = camera as THREE.PerspectiveCamera; cam.fov = prefs.fov; cam.updateProjectionMatrix();
    if (scene.fog) { (scene.fog as THREE.Fog).near = prefs.renderDistance * 0.4; (scene.fog as THREE.Fog).far = prefs.renderDistance; }
  }, [prefs, camera, scene]);

  const tex = useMemo(() => makeTexture(), []);
  useEffect(() => () => tex.dispose(), [tex]);
  const frameStats = useRef({ frames: 0, elapsed: 0 });
  const sun = useRef<THREE.DirectionalLight>(null);
  const amb = useRef<THREE.AmbientLight>(null);
  const lamp = useRef<THREE.PointLight>(null);
  const hl = useRef<THREE.Mesh>(null);
  const zRefs = useRef<(THREE.Group | null)[]>([]);

  const sky = useMemo(() => new THREE.Color(), []);

  useEffect(() => {
    scene.fog = new THREE.Fog("#9cc7e8", 20, 60);
    camera.rotation.order = "YXZ";
  }, [scene, camera]);

  useFrame((_, delta) => {
    game.step(delta);
    if (game.events.length) { for (const e of game.events) playEvent(e); game.events.length = 0; }
    frameStats.current.frames++; frameStats.current.elapsed += delta;
    if (frameStats.current.elapsed >= 1) { onFps?.(Math.round(frameStats.current.frames / frameStats.current.elapsed)); frameStats.current = { frames: 0, elapsed: 0 }; }
    const [ex, ey, ez] = game.eye();
    const view = prefs?.cameraView ?? "first";
    const pose = cameraPose(game.world, [ex, ey, ez], game.look(), view);
    camera.position.set(...pose.position);
    if (view === "first" || pose.distance < 0.3) camera.rotation.set(game.p.pitch, game.p.yaw, 0);
    else camera.lookAt(...pose.target);

    const dk = game.darkness;
    const t = (game.time % game.cycle) / game.dayLen;
    if (dk > 0 && dk < 1) sky.copy(DAY_SKY).lerp(DUSK, Math.sin(dk * Math.PI)).lerp(NIGHT_SKY, dk);
    else sky.copy(dk >= 1 ? NIGHT_SKY : DAY_SKY);
    scene.background = sky;
    if (scene.fog) {
      const fog = scene.fog as THREE.Fog;
      const wet = game.world.get(Math.floor(ex), Math.floor(ey), Math.floor(ez)) === WATER;
      fog.color.copy(wet ? DAY_SKY : sky);
      fog.near = wet ? 1 : (prefs?.renderDistance ?? 48) * 0.4;
      fog.far = wet ? 14 : prefs?.renderDistance ?? 48;
    }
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
        const s = (z.kind === "brute" ? 1.35 : z.kind === "runner" ? 0.9 : 1) + (z.hurt > 0 ? 0.08 : 0);
        const tint = z.kind === "brute" ? "#7a5a3c" : z.kind === "runner" ? "#8a9b5a" : "#5f8a4a";
        for (const idx of [1, 2, 3]) { const m = (g.children[idx] as THREE.Mesh | undefined)?.material as THREE.MeshLambertMaterial | undefined; if (m) m.color.set(z.hurt > 0 ? "#d4553a" : tint); }
        const stride = Math.sin(game.time * (z.kind === "runner" ? 14 : 8) + i) * 0.5;
        const ll = g.children[7], rl = g.children[8];
        if (ll) ll.rotation.x = stride; if (rl) rl.rotation.x = -stride;
        g.scale.set(s, s, s);
        const left = g.children[2], right = g.children[3];
        if (left) left.rotation.x = -Math.PI / 2 + Math.sin(game.time * 8 + i) * 0.15;
        if (right) right.rotation.x = -Math.PI / 2 - Math.sin(game.time * 8 + i) * 0.15;
      }
    });

  });

  return (
    <>
      <DefenseParts game={game} />
      <WorldDetails game={game} />
      <KeypadParts game={game} />
      <LocalSurvivor game={game} view={prefs?.cameraView ?? "first"} />
      {game.decoys.map((decoy) => <group key={decoy.id} position={[decoy.x, decoy.y, decoy.z]} rotation={[0, decoy.yaw + Math.PI, 0]}><SurvivorBody /></group>)}
      <ambientLight ref={amb} intensity={0.8} color="#cfd8ff" />
      <hemisphereLight args={["#bfdcff", "#4a3b2a", 0.5]} />
      <directionalLight ref={sun} position={[40, 40, 20]} intensity={2} />
      <pointLight ref={lamp} distance={12} decay={1.4} color="#ffc27a" />
      <Terrain world={game.world} texture={tex} time={() => game.time} onReady={onReady} showBarriers={() => game.sandbox && game.hotbar[game.selected] === BARRIER} />
      <FishSchool game={game} />
      {game.bombs.map((bomb, i) => <mesh key={i} position={[bomb.x, bomb.y, bomb.z]}><boxGeometry args={[0.45, 0.45, 0.45]} /><meshLambertMaterial color={bomb.fuse % 0.5 < 0.25 ? "#ef553b" : "#454c40"} emissive="#451509" /></mesh>)}
      {game.mobCharges.map((charge, i) => <mesh key={`charge-${i}`} position={[charge.x, charge.y, charge.z]}><boxGeometry args={[0.45, 0.45, 0.45]} /><meshLambertMaterial color={new THREE.Color(...(charge.fuse % 0.5 < 0.25 ? [0.9, 0.7, 0.2] as const : [0.2, 0.5, 0.3] as const))} /></mesh>)}
      {game.world.bunkers.flatMap((bunker, i) => [[bunker.x + 1.5, bunker.y + 2.5, bunker.z + 1.5], [bunker.x + 6.5, bunker.y + 2.5, bunker.z + 6.5]].map((position, j) => <pointLight key={`${i}-${j}`} position={position as [number, number, number]} intensity={12} distance={9} decay={1.5} color="#ffe0a2" />))}
      <mesh ref={hl}>
        <boxGeometry args={[1.01, 1.01, 1.01]} />
        <meshBasicMaterial color="#111" wireframe transparent opacity={0.6} />
      </mesh>
      {Array.from({ length: 100 }, (_, i) => (
        <group key={i} ref={(el) => { zRefs.current[i] = el; }} visible={false}>
          <mesh position={[0, 0.95, 0]}><boxGeometry args={[0.55, 0.75, 0.32]} /><meshLambertMaterial color="#3d5a6b" /></mesh>
          <mesh position={[0, 1.55, 0]}><boxGeometry args={[0.45, 0.45, 0.45]} /><meshLambertMaterial color="#5f8a4a" emissive="#1c2a10" /></mesh>
          <mesh position={[-0.37, 1.25, 0.25]} rotation={[-Math.PI / 2, 0, 0]}><boxGeometry args={[0.18, 0.6, 0.18]} /><meshLambertMaterial color="#5f8a4a" /></mesh>
          <mesh position={[0.37, 1.25, 0.25]} rotation={[-Math.PI / 2, 0, 0]}><boxGeometry args={[0.18, 0.6, 0.18]} /><meshLambertMaterial color="#5f8a4a" /></mesh>
          <mesh position={[0, 0.62, 0]}><boxGeometry args={[0.5, 0.06, 0.3]} /><meshLambertMaterial color="#2b2f3a" /></mesh>
          <mesh position={[-0.1, 1.6, 0.23]}><boxGeometry args={[0.08, 0.06, 0.02]} /><meshBasicMaterial color="#ff4a2a" /></mesh>
          <mesh position={[0.1, 1.6, 0.23]}><boxGeometry args={[0.08, 0.06, 0.02]} /><meshBasicMaterial color="#ff4a2a" /></mesh>
          <group position={[-0.13, 0.6, 0]}><mesh position={[0, -0.3, 0]}><boxGeometry args={[0.22, 0.6, 0.26]} /><meshLambertMaterial color="#2b2f3a" /></mesh></group>
          <group position={[0.13, 0.6, 0]}><mesh position={[0, -0.3, 0]}><boxGeometry args={[0.22, 0.6, 0.26]} /><meshLambertMaterial color="#2b2f3a" /></mesh></group>
          <mesh position={[0, 1.2, 0.17]}><boxGeometry args={[0.3, 0.2, 0.02]} /><meshLambertMaterial color="#6b3a2c" /></mesh>
        </group>
      ))}
      {game.animals.map((a) => (
        <group key={a.id} position={[a.x, a.y, a.z]} rotation={[0, a.yaw, 0]}>
          <mesh position={[0, 0.65, 0]}><boxGeometry args={a.kind === "deer" ? [0.45, 0.45, 0.95] : [0.6, 0.5, 0.85]} /><meshLambertMaterial color={a.hurt > 0 ? "#d4553a" : a.kind === "deer" ? "#9a6b3f" : "#5a4636"} /></mesh>
          <mesh position={[0, a.kind === "deer" ? 1.05 : 0.75, 0.55]}><boxGeometry args={[0.32, 0.32, 0.36]} /><meshLambertMaterial color={a.kind === "deer" ? "#a87a4c" : "#6b5444"} /></mesh>
          {a.kind === "deer" && <mesh position={[0, 1.32, 0.5]}><boxGeometry args={[0.5, 0.18, 0.05]} /><meshLambertMaterial color="#e5d6b4" /></mesh>}
          {[[-0.15, -0.3], [0.15, -0.3], [-0.15, 0.3], [0.15, 0.3]].map(([lx, lz], j) => <mesh key={j} position={[lx ?? 0, 0.2, lz ?? 0]}><boxGeometry args={[0.12, 0.42, 0.12]} /><meshLambertMaterial color="#3b2c20" /></mesh>)}
        </group>
      ))}
    </>
  );
}
