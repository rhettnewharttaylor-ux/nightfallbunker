import type { World } from "./world";

export const CAMERA_VIEWS = ["first", "third-back", "third-front"] as const;
export type CameraView = typeof CAMERA_VIEWS[number];
export function nextCameraView(view: CameraView): CameraView {
  return CAMERA_VIEWS[(CAMERA_VIEWS.indexOf(view) + 1) % CAMERA_VIEWS.length] ?? "first";
}
export function cameraPose(world: World, eye: [number, number, number], look: [number, number, number], view: CameraView) {
  if (view === "first") return { position: eye, target: eye.map((v, i) => v + (look[i] ?? 0)) as [number, number, number], distance: 0 };
  const sign = view === "third-back" ? -1 : 1;
  const desired: [number, number, number] = [look[0] * sign * 4, look[1] * sign * 4 + 0.5, look[2] * sign * 4];
  const length = Math.hypot(...desired);
  const direction = desired.map((v) => v / length) as [number, number, number];
  let distance = length;
  for (let t = 0.15; t <= length + 0.2; t += 0.1) {
    const p = eye.map((v, i) => v + (direction[i] ?? 0) * t);
    if (world.solid(Math.floor(p[0] ?? 0), Math.floor(p[1] ?? 0), Math.floor(p[2] ?? 0))) { distance = Math.max(0, t - 0.25); break; }
  }
  const position = eye.map((v, i) => v + (direction[i] ?? 0) * distance) as [number, number, number];
  const target = view === "third-front" ? eye : eye.map((v, i) => v + (look[i] ?? 0) * 5.5) as [number, number, number];
  return { position, target, distance };
}