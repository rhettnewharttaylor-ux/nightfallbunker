import { Button } from "@/components/ui/button";
import type { GamePreferences } from "@/game/preferences";

export function Preferences({ value, change }: { value: GamePreferences; change: (value: GamePreferences) => void }) {
  const ranges = [
    { key: "fov", label: "Field of view", min: 60, max: 100, step: 1 },
    { key: "sensitivity", label: "Look sensitivity", min: 0.5, max: 2.5, step: 0.1 },
    { key: "volume", label: "Sound volume", min: 0, max: 1, step: 0.05 },
    { key: "renderDistance", label: "View distance", min: 24, max: 80, step: 8 },
  ] as const;
  return <div className="space-y-4">
    <fieldset><legend className="mb-2">Camera view</legend><div className="flex flex-wrap gap-2">{(["first", "third-back", "third-front"] as const).map((cameraView) => <Button key={cameraView} size="sm" variant="ghost" aria-pressed={value.cameraView === cameraView} className={value.cameraView === cameraView ? "bg-primary text-primary-foreground" : "bg-hud-track text-hud-ink"} onClick={() => change({ ...value, cameraView })}>{cameraView === "first" ? "First person" : cameraView === "third-back" ? "Third person · back" : "Third person · front"}</Button>)}</div></fieldset>
    {ranges.map(({ key, label, min, max, step }) => <label key={key} className="block"><span className="flex justify-between gap-3">{label}<span>{key === "volume" ? `${Math.round(value[key] * 100)}%` : value[key]}</span></span><input aria-label={label} className="mt-2 w-full accent-primary" type="range" min={min} max={max} step={step} value={value[key]} onChange={(e) => change({ ...value, [key]: Number(e.target.value) })} /></label>)}
    <fieldset><legend className="mb-2">Graphics</legend><div className="flex gap-2">{(["eco", "balanced", "high"] as const).map((quality) => <Button key={quality} size="sm" variant="ghost" className={value.quality === quality ? "bg-primary text-primary-foreground" : "bg-hud-track text-hud-ink"} aria-pressed={value.quality === quality} onClick={() => change({ ...value, quality })}>{quality === "eco" ? "Eco" : quality === "balanced" ? "Balanced" : "High"}</Button>)}</div></fieldset>
    {([['showCoords', 'Coordinates'], ['showFps', 'FPS counter'], ['showMobCounter', 'Mob counter'], ['showCrosshair', 'Crosshair'], ['invertLook', 'Invert vertical look']] as const).map(([key, label]) => <label key={key} className="flex items-center justify-between gap-3">{label}<input type="checkbox" checked={value[key]} onChange={(e) => change({ ...value, [key]: e.target.checked })} /></label>)}
  </div>;
}