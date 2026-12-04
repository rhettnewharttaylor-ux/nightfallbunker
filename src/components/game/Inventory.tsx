import { Game, HOTBAR, MOB_BOMB, WATER_VACUUM, itemName } from "@/game/sim";
import { Droplets } from "lucide-react";
import { BLOCKS, BARRIER, KEYPAD_DOOR } from "@/game/world";
import { Button } from "@/components/ui/button";

export function Inventory({ game, close }: { game: Game; close: () => void }) {
  return <div className="absolute inset-0 z-40 flex items-center justify-center bg-overlay/70 p-3" onMouseDown={(e) => e.stopPropagation()}>
    <section role="dialog" aria-label="Inventory" className="hud-panel max-h-[90dvh] w-[min(620px,96vw)] overflow-y-auto">
      <header className="flex items-center justify-between gap-3"><h2 className="font-display text-xl">Inventory</h2><Button variant="ghost" className="text-hud-ink" onClick={close}>Close (F)</Button></header>
      <div className="my-3 flex gap-1 overflow-x-auto" aria-label="Choose hotbar slot">
        {game.hotbar.map((b, i) => <Button key={i} variant="ghost" aria-label={`Slot ${i + 1}: ${itemName(b)}`} aria-pressed={game.selected === i} onClick={() => { game.selected = i; }} className={`h-12 w-12 shrink-0 border-2 ${game.selected === i ? "border-primary" : "border-hud-track"}`}>{i === 9 ? "0" : i + 1}</Button>)}
      </div>
      <h3 className="mb-2 font-display text-sm">Equip in slot {game.selected + 1}</h3>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
        {HOTBAR.filter((b) => (b !== MOB_BOMB || game.extendedSandbox) && (![BARRIER, KEYPAD_DOOR].includes(b) || game.sandbox)).map((b) => <Button key={b} variant="ghost" aria-label={`Equip ${itemName(b)}`} aria-pressed={game.hotbar[game.selected] === b} onClick={() => game.equip(b)} className="h-24 min-w-0 flex-col whitespace-normal border border-hud-track p-2 text-hud-ink">
          {b === WATER_VACUUM ? <Droplets className="h-6 w-6 shrink-0 text-primary" /> : <span className="h-6 w-6 shrink-0" style={{ background: `rgb(${(BLOCKS[b]?.color ?? [0.7, 0.3, 0.2]).map((v) => Math.round(v * 255)).join(",")})` }} />}
          <span className="text-center text-xs leading-tight">{itemName(b)}</span><span className="text-xs">{game.infinite ? "∞" : game.count(b)}</span>
        </Button>)}
      </div>
      <h3 className="mb-2 mt-4 font-display text-sm">Supplies & tools</h3>
      <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm">{Object.entries(game.inv).filter(([id, n]) => n > 0 && !HOTBAR.includes(Number(id))).map(([id, n]) => <span key={id}>{itemName(Number(id))} ×{n}</span>)}<span>Pickaxe: {game.tools.pick ? "Owned" : "Not crafted"}</span><span>Sword: {game.tools.sword ? "Owned" : "Not crafted"}</span></div>
    </section>
  </div>;
}