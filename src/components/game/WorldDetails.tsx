import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { Game } from "@/game/sim";
import type { CameraView } from "@/game/camera";
import { BLOCKS, IRON_BARS, TORCH, PLANKS, STEEL, DIRT, POWER_DOOR, LAMP } from "@/game/world";

const color = (id: number) => new THREE.Color(...(BLOCKS[id]?.color ?? [0.5, 0.5, 0.5]));

export function WorldDetails({ game }: { game: Game }) {
  return <>{game.decorParts.map((part) => <group key={part.key} position={[part.x + 0.5, part.y, part.z + 0.5]}>
    {part.block === IRON_BARS ? <>
      {[-0.4, 0, 0.4].map((x) => <mesh key={x} position={[x, 0.5, 0]}><boxGeometry args={[0.075, 1, 0.08]} /><meshLambertMaterial color={color(IRON_BARS)} /></mesh>)}
      {[0.15, 0.85].map((y) => <mesh key={y} position={[0, y, 0]}><boxGeometry args={[1, 0.08, 0.08]} /><meshLambertMaterial color={color(IRON_BARS)} /></mesh>)}
    </> : <>
      <mesh position={[0, 0.3, 0]}><boxGeometry args={[0.13, 0.6, 0.13]} /><meshLambertMaterial color={color(PLANKS)} /></mesh>
      <mesh position={[0, 0.67, 0]}><boxGeometry args={[0.21, 0.24, 0.21]} /><meshBasicMaterial color={color(TORCH)} /></mesh>
      <mesh position={[0, 0.76, 0]}><boxGeometry args={[0.1, 0.14, 0.1]} /><meshBasicMaterial color={color(LAMP)} /></mesh>
    </>}
  </group>)}
  {game.decorParts.filter((p) => p.block === TORCH).slice(0, 8).map((p) => <pointLight key={`light-${p.key}`} position={[p.x + 0.5, p.y + 0.8, p.z + 0.5]} color={color(TORCH)} intensity={10} distance={9} decay={1.5} />)}
  </>;
}

export function LocalSurvivor({ game, view }: { game: Game; view: CameraView }) {
  const group = useRef<THREE.Group>(null);
  const legs = useRef<(THREE.Group | null)[]>([]);
  const last = useRef({ x: game.p.x, z: game.p.z, stride: 0 });
  useFrame((_, dt) => {
    const g = group.current;
    if (!g) return;
    g.visible = view !== "first" && game.status === "playing" && !game.invisible;
    g.scale.setScalar(game.mini ? 0.4 : 1);
    g.position.set(game.p.x, game.p.y, game.p.z); g.rotation.y = game.p.yaw + Math.PI;
    const moved = Math.hypot(game.p.x - last.current.x, game.p.z - last.current.z);
    last.current.stride = moved > 0.001 ? last.current.stride + moved * 4 : last.current.stride * Math.exp(-10 * dt);
    legs.current.forEach((leg, i) => { if (leg) leg.rotation.x = Math.sin(last.current.stride) * 0.5 * (i ? -1 : 1); });
    last.current.x = game.p.x; last.current.z = game.p.z;
  });
  return <group ref={group} visible={false}><SurvivorBody legs={legs} /></group>;
}

export function SurvivorBody({ legs }: { legs?: React.RefObject<(THREE.Group | null)[]> }) {
  return <>
    <mesh position={[0, 1.5, 0]}><boxGeometry args={[0.42, 0.42, 0.42]} /><meshLambertMaterial color={color(DIRT)} /></mesh>
    <mesh position={[0, 1.57, 0.215]}><boxGeometry args={[0.27, 0.07, 0.025]} /><meshLambertMaterial color={color(STEEL)} /></mesh>
    <mesh position={[0, 1, 0]}><boxGeometry args={[0.52, 0.7, 0.3]} /><meshLambertMaterial color={color(POWER_DOOR)} /></mesh>
    {[-0.35, 0.35].map((x) => <mesh key={x} position={[x, 1, 0]}><boxGeometry args={[0.16, 0.6, 0.16]} /><meshLambertMaterial color={color(POWER_DOOR)} /></mesh>)}
    {[-0.13, 0.13].map((x, i) => <group key={x} ref={(el) => { if (legs) legs.current[i] = el; }} position={[x, 0.65, 0]}><mesh position={[0, -0.32, 0]}><boxGeometry args={[0.22, 0.64, 0.25]} /><meshLambertMaterial color={color(STEEL)} /></mesh></group>)}
  </>;
}