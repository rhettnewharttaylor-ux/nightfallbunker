import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { BLOCKS, SAND, STEEL, STONE } from "@/game/world";
import type { Game } from "@/game/sim";

export function FishSchool({ game }: { game: Game }) {
  const refs = useRef(new Map<number, THREE.Group>());
  const colors = useMemo(() => ({
    body: new THREE.Color(...(BLOCKS[STEEL]?.color ?? [0.62, 0.68, 0.74])),
    fin: new THREE.Color(...(BLOCKS[SAND]?.color ?? [0.86, 0.8, 0.56])),
    eye: new THREE.Color(...(BLOCKS[STONE]?.color ?? [0.5, 0.5, 0.52])).multiplyScalar(0.15),
  }), []);
  useFrame(() => {
    for (const fish of game.fish) {
      const group = refs.current.get(fish.id);
      if (!group) continue;
      group.position.set(fish.x, fish.y, fish.z);
      group.rotation.y = fish.yaw;
      const tail = group.children[1];
      if (tail) tail.rotation.y = Math.sin(game.time * 12 + fish.id) * 0.5;
    }
  });
  return <>{game.fish.map((fish) => <group key={fish.id} name="river-fish" position={[fish.x, fish.y, fish.z]} ref={(group) => { if (group) refs.current.set(fish.id, group); else refs.current.delete(fish.id); }}>
    <mesh><boxGeometry args={[0.22, 0.25, 0.52]} /><meshLambertMaterial color={colors.body} /></mesh>
    <group position={[0, 0, -0.29]}><mesh><boxGeometry args={[0.06, 0.32, 0.19]} /><meshLambertMaterial color={colors.fin} /></mesh></group>
    <mesh position={[0, 0.16, -0.04]}><boxGeometry args={[0.04, 0.1, 0.2]} /><meshLambertMaterial color={colors.fin} /></mesh>
    <mesh position={[0, -0.02, 0.02]}><boxGeometry args={[0.4, 0.04, 0.15]} /><meshLambertMaterial color={colors.fin} /></mesh>
    {[-1, 1].map((side) => <mesh key={side} position={[side * 0.115, 0.04, 0.18]}><boxGeometry args={[0.025, 0.05, 0.06]} /><meshBasicMaterial color={colors.eye} /></mesh>)}
  </group>)}</>;
}