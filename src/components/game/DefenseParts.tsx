import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { Game } from "@/game/sim";
import { BED, BLOCKS, STEEL, STEEL_BARRICADE, TURRET, WOOD_BARRICADE, LAMP } from "@/game/world";

const color = (block: number) => new THREE.Color(...(BLOCKS[block]?.color ?? [0.5, 0.5, 0.5]));

function Turret({ game, part }: { game: Game; part: Game["defenseParts"][number] }) {
  const head = useRef<THREE.Group>(null);
  const indicator = useRef<THREE.MeshBasicMaterial>(null);
  useFrame(() => {
    if (head.current) {
      const goal = game.turretAim.get(part.key) ?? head.current.rotation.y;
      const diff = Math.atan2(Math.sin(goal - head.current.rotation.y), Math.cos(goal - head.current.rotation.y));
      head.current.rotation.y += diff * 0.25;
    }
    if (indicator.current) indicator.current.color.copy(color(game.powered.has(part.key) ? LAMP : STEEL));
  });
  return <group position={[part.x + 0.5, part.y, part.z + 0.5]}>
    <mesh position={[0, 0.12, 0]}><boxGeometry args={[0.8, 0.24, 0.8]} /><meshLambertMaterial color={color(STEEL)} /></mesh>
    <mesh position={[0, 0.35, 0]}><boxGeometry args={[0.24, 0.3, 0.24]} /><meshLambertMaterial color={color(STEEL)} /></mesh>
    <group ref={head} position={[0, 0.65, 0]}>
      <mesh><boxGeometry args={[0.6, 0.35, 0.45]} /><meshLambertMaterial color={color(TURRET)} /></mesh>
      <mesh position={[0, 0, 0.42]}><boxGeometry args={[0.14, 0.14, 0.55]} /><meshLambertMaterial color={color(STEEL)} /></mesh>
      <mesh position={[0.22, 0, 0.23]}><boxGeometry args={[0.08, 0.08, 0.025]} /><meshBasicMaterial ref={indicator} color={color(LAMP)} /></mesh>
    </group>
  </group>;
}

export function DefenseParts({ game }: { game: Game }) {
  return <>
    {game.defenseParts.map((part) => part.block === TURRET ? <Turret key={part.key} game={game} part={part} /> :
      <group key={part.key} position={[part.x + 0.5, part.y, part.z + 0.5]}>
        {part.block === BED ? <>
          <mesh position={[0, 0.32, 0]}><boxGeometry args={[0.92, 0.18, 0.92]} /><meshLambertMaterial color={color(STEEL)} /></mesh>
          <mesh position={[0, 0.47, 0.08]}><boxGeometry args={[0.85, 0.16, 0.68]} /><meshLambertMaterial color={color(BED)} /></mesh>
          <mesh position={[0, 0.5, -0.32]}><boxGeometry args={[0.75, 0.2, 0.22]} /><meshLambertMaterial color={color(LAMP)} /></mesh>
          {([-0.34, 0.34] as const).flatMap((x) => ([-0.34, 0.34] as const).map((z) => <mesh key={`${x}-${z}`} position={[x, 0.15, z]}><boxGeometry args={[0.1, 0.3, 0.1]} /><meshLambertMaterial color={color(STEEL)} /></mesh>))}
        </> : <>
          {([-0.43, 0.43] as const).map((x) => <mesh key={x} position={[x, 0.5, 0]}><boxGeometry args={[0.14, 1, 0.22]} /><meshLambertMaterial color={color(part.block)} /></mesh>)}
          {([0.12, 0.4, 0.86] as const).map((y) => <mesh key={y} position={[0, y, 0]}><boxGeometry args={[0.95, 0.2, 0.15]} /><meshLambertMaterial color={color(part.block === STEEL_BARRICADE ? STEEL_BARRICADE : WOOD_BARRICADE)} /></mesh>)}
        </>}
      </group>)}
    <Bullets game={game} />
  </>;
}
const SHOT_LIFE = 0.25;
function Bullets({ game }: { game: Game }) {
  const refs = useRef<(THREE.Group | null)[]>([]);
  useFrame(() => {
    refs.current.forEach((g, i) => {
      if (!g) return;
      const shot = game.shots[i];
      g.visible = !!shot;
      if (!shot) return;
      const k = Math.min(1, 1 - shot.t / SHOT_LIFE);
      g.position.set(shot.from[0] + (shot.to[0] - shot.from[0]) * k, shot.from[1] + (shot.to[1] - shot.from[1]) * k, shot.from[2] + (shot.to[2] - shot.from[2]) * k);
      g.lookAt(shot.to[0], shot.to[1], shot.to[2]);
    });
  });
  return <>{Array.from({ length: 24 }, (_, i) => <group key={i} ref={(el) => { refs.current[i] = el; }} visible={false}>
    <mesh><boxGeometry args={[0.09, 0.09, 0.3]} /><meshBasicMaterial color="#ffd166" /></mesh>
    <mesh position={[0, 0, -0.35]}><boxGeometry args={[0.04, 0.04, 0.5]} /><meshBasicMaterial color="#ff8c42" transparent opacity={0.6} /></mesh>
  </group>)}</>;
}
