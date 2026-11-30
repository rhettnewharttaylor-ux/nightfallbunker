import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { buildMesh, TERRAIN_CHUNK, type World } from "@/game/world";

function updateGeometry(geometry: THREE.BufferGeometry, mesh: ReturnType<typeof buildMesh>) {
  geometry.setAttribute("position", new THREE.BufferAttribute(mesh.pos, 3));
  geometry.setAttribute("normal", new THREE.BufferAttribute(mesh.nor, 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(mesh.col, 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(mesh.uv, 2));
  geometry.setIndex(new THREE.BufferAttribute(mesh.ind, 1));
  geometry.computeBoundingSphere();
}

/** Share materials, cull chunks, and rebuild only the blocks touched by an edit. */
export function Terrain({ world, texture, time, onReady }: { world: World; texture: THREE.Texture; time: () => number; onReady: () => void }) {
  const ready = useRef(false);
  const chunks = useMemo(() => {
    const result = [];
    for (let x = 0; x < world.w; x += TERRAIN_CHUNK) for (let z = 0; z < world.d; z += TERRAIN_CHUNK) {
      result.push({ key: `${x / TERRAIN_CHUNK},${z / TERRAIN_CHUNK}`, bounds: { x, z, width: TERRAIN_CHUNK, depth: TERRAIN_CHUNK }, version: -1, solid: new THREE.BufferGeometry(), water: new THREE.BufferGeometry(), glass: new THREE.BufferGeometry() });
    }
    return result;
  }, [world, world.w, world.d]);
  const solid = useMemo(() => new THREE.MeshLambertMaterial({ vertexColors: true, map: texture }), [texture]);
  const water = useMemo(() => new THREE.MeshPhongMaterial({ vertexColors: true, map: texture, transparent: true, opacity: 0.66, shininess: 95, depthWrite: false, side: THREE.DoubleSide }), [texture]);
  const glass = useMemo(() => new THREE.MeshPhongMaterial({ vertexColors: true, map: texture, transparent: true, opacity: 0.28, shininess: 110, depthWrite: false, side: THREE.DoubleSide }), [texture]);
  useEffect(() => () => { for (const chunk of chunks) { chunk.solid.dispose(); chunk.water.dispose(); chunk.glass.dispose(); } }, [chunks]);
  useEffect(() => () => { solid.dispose(); water.dispose(); glass.dispose(); }, [solid, water, glass]);
  useFrame(() => {
    for (const chunk of chunks) {
      const version = world.chunkVersions.get(chunk.key) ?? 0;
      if (chunk.version === version) continue;
      chunk.version = version;
      updateGeometry(chunk.solid, buildMesh(world, "solid", chunk.bounds));
      updateGeometry(chunk.water, buildMesh(world, "water", chunk.bounds));
      updateGeometry(chunk.glass, buildMesh(world, "glass", chunk.bounds));
    }
    water.opacity = 0.66 + Math.sin(time() * 1.5) * 0.04;
    if (!ready.current && chunks.some((chunk) => (chunk.solid.index?.count ?? 0) > 0)) { ready.current = true; onReady(); }
  });
  return <>{chunks.map((chunk) => <group key={chunk.key}>
    <mesh geometry={chunk.solid} material={solid} />
    <mesh geometry={chunk.water} material={water} />
    <mesh geometry={chunk.glass} material={glass} />
  </group>)}</>;
}