import { useState } from "react";
import { Button } from "@/components/ui/button";
import { BunkerMap } from "./BunkerMap";
import { itemName, type Game, type MobKind } from "@/game/sim";

/** Only rendered after the secondary local code has been entered. */
export function SandboxTools({ game }: { game: Game }) {
  const [kind, setKind] = useState<MobKind>(game.mobLoadout.kind);
  const [count, setCount] = useState(game.mobLoadout.count);
  const [error, setError] = useState("");
  if (!game.extendedSandbox) return null;
  const target = game.target;
  return <div className="space-y-4 border-t border-hud-track pt-3">
    {([
      ["flight", "Flight"], ["invisible", "Invisible to mobs"], ["alwaysDay", "Always daylight"],
      ["radar", "Bunker and mob radar"], ["mini", "Mini character"], ["mirror", "Reverse movement"],
    ] as const).map(([key, label]) => <label key={key} className="flex items-center justify-between gap-3"><span>{label}</span><input type="checkbox" checked={game[key]} onChange={(e) => game.setExtendedCheat(key, e.target.checked)} /></label>)}
    <fieldset className="space-y-2">
      <legend className="font-display">Mob charge</legend>
      <div className="grid grid-cols-2 gap-2">
        <label>Mob<select aria-label="Mob type" value={kind} onChange={(e) => setKind(e.target.value as MobKind)} className="mt-1 h-10 w-full bg-hud-track px-2">{(["walker", "runner", "brute", "deer", "boar"] as const).map((mob) => <option key={mob} value={mob}>{mob}</option>)}</select></label>
        <label>Count<input aria-label="Mob count" type="number" min={1} max={25} value={count} onChange={(e) => setCount(Number(e.target.value))} className="mt-1 h-10 w-full bg-hud-track px-2" /></label>
      </div>
      <Button size="sm" onClick={() => setError(game.giveMobCharge(kind, count) ? "" : "Choose a whole number from 1 to 25")}>Equip charge</Button>
      {error && <p role="alert" className="text-destructive">{error}</p>}
    </fieldset>
    <div className="flex flex-wrap gap-2">
      <Button size="sm" onClick={() => game.addDecoy()}>Walking decoy</Button>
      <Button size="sm" onClick={() => game.safeTeleport()}>Safe short teleport</Button>
      <Button size="sm" onClick={() => game.toast("Prank: Survivor was overrun (no health lost)")}>Local death notice</Button>
    </div>
    {target && <div className="border-t border-hud-track pt-2">{itemName(game.world.get(target.x, target.y, target.z))} · X {target.x} · Y {target.y} · Z {target.z}</div>}
    {game.radar && <BunkerMap game={game} />}
  </div>;
}