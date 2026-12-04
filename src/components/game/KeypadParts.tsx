import * as THREE from 'three';
import { BLOCKS, KEYPAD_DOOR, STEEL } from '@/game/world';
import type { Game } from '@/game/sim';

const color = (block: number) => new THREE.Color(...(BLOCKS[block]?.color ?? [0.5,0.5,0.5]));
export function KeypadParts({ game }: { game: Game }) {
  return <>{[...game.world.keypadDoors.keys()].map((key) => {
    const [x,y,z] = key.split(',').map(Number);
    if (x === undefined || y === undefined || z === undefined) return null;
    return <group key={key} position={[x+0.5,y,z+0.5]}>
      {[-0.46,0.46].map((cx) => <mesh key={cx} position={[cx,1,0]}><boxGeometry args={[0.08,2,1]} /><meshLambertMaterial color={color(STEEL)} /></mesh>)}
      <mesh position={[0,1.96,0]}><boxGeometry args={[1,0.08,1]} /><meshLambertMaterial color={color(STEEL)} /></mesh>
      {[-0.515,0.515].map((cz) => <group key={cz} position={[0.3,1.35,cz]}>
        <mesh><boxGeometry args={[0.24,0.34,0.035]} /><meshLambertMaterial color={color(STEEL)} /></mesh>
        {Array.from({length:9},(_,i) => <mesh key={i} position={[(i%3-1)*0.06,(1-Math.floor(i/3))*0.075,cz<0?-0.025:0.025]}><boxGeometry args={[0.035,0.04,0.01]} /><meshBasicMaterial color={color(KEYPAD_DOOR)} /></mesh>)}
      </group>)}
    </group>;
  })}</>;
}