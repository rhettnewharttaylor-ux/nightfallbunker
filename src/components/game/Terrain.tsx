import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { buildMesh, BLOCKS, BARRIER, TERRAIN_CHUNK, type World } from "@/game/world";

function updateGeometry(geometry: THREE.BufferGeometry, mesh: ReturnType<typeof buildMesh>) {
  geometry.setAttribute("position", new THREE.BufferAttribute(mesh.pos, 3));
  geometry.setAttribute("normal", new THREE.BufferAttribute(mesh.nor, 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(mesh.col, 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(mesh.uv, 2));
  geometry.setIndex(new THREE.BufferAttribute(mesh.ind, 1));
  geometry.computeBoundingSphere();
}

/** Share materials, cull chunks, and rebuild only the blocks touched by an edit. */
export function Terrain({ world, texture, time, onReady, showBarriers = () => false }: { world: World; texture: THREE.Texture; time: () => number; onReady: () => void; showBarriers?: () => boolean }) {
  const ready = useRef(false);
  const barriers = useRef<THREE.Group>(null);
  const chunks = useMemo(() => {
    const result = [];
    for (let x = 0; x < world.w; x += TERRAIN_CHUNK) for (let z = 0; z < world.d; z += TERRAIN_CHUNK) {
      result.push({ key: `${x / TERRAIN_CHUNK},${z / TERRAIN_CHUNK}`, bounds: { x, z, width: TERRAIN_CHUNK, depth: TERRAIN_CHUNK }, version: -1, solid: new THREE.BufferGeometry(), water: new THREE.BufferGeometry(), glass: new THREE.BufferGeometry(), barrier: new THREE.BufferGeometry() });
    }
    return result;
  }, [world, world.w, world.d]);
  const solid = useMemo(() => new THREE.MeshLambertMaterial({ vertexColors: true, map: texture }), [texture]);
  const water = useMemo(() => new THREE.MeshPhongMaterial({ vertexColors: true, map: texture, transparent: true, opacity: 0.66, shininess: 95, depthWrite: false, side: THREE.DoubleSide }), [texture]);
  const glass = useMemo(() => new THREE.MeshPhongMaterial({ vertexColors: true, map: texture, transparent: true, opacity: 0.28, shininess: 110, depthWrite: false, side: THREE.DoubleSide }), [texture]);
  const barrierMaterial = useMemo(() => new THREE.LineBasicMaterial({ color: new THREE.Color(...(BLOCKS[BARRIER]?.color ?? [1,0,0])) }), []);
  useEffect(() => () => { for (const chunk of chunks) { chunk.solid.dispose(); chunk.water.dispose(); chunk.glass.dispose(); chunk.barrier.dispose(); } }, [chunks]);
  useEffect(() => () => { solid.dispose(); water.dispose(); glass.dispose(); }, [solid, water, glass]);
  useEffect(() => () => barrierMaterial.dispose(), [barrierMaterial]);
  useFrame(() => {
    if (barriers.current) barriers.current.visible = showBarriers();
    for (const chunk of chunks) {
      const version = world.chunkVersions.get(chunk.key) ?? 0;
      if (chunk.version === version) continue;
      chunk.version = version;
      updateGeometry(chunk.solid, buildMesh(world, "solid", chunk.bounds));
      updateGeometry(chunk.water, buildMesh(world, "water", chunk.bounds));
      updateGeometry(chunk.glass, buildMesh(world, "glass", chunk.bounds));
      const mesh = new THREE.BufferGeometry(); updateGeometry(mesh, buildMesh(world, "barrier", chunk.bounds));
      const edges = new THREE.EdgesGeometry(mesh); chunk.barrier.copy(edges); mesh.dispose(); edges.dispose();
    }
    water.opacity = 0.66 + Math.sin(time() * 1.5) * 0.04;
    if (!ready.current && chunks.some((chunk) => (chunk.solid.index?.count ?? 0) > 0)) { ready.current = true; onReady(); }
  });
  return <>{chunks.map((chunk) => <group key={chunk.key}>
    <mesh geometry={chunk.solid} material={solid} />
    <mesh geometry={chunk.water} material={water} />
    <mesh geometry={chunk.glass} material={glass} />
  </group>)}<group ref={barriers} visible={false}>{chunks.map((chunk) => <lineSegments key={chunk.key} geometry={chunk.barrier} material={barrierMaterial} />)}</group></>;
}