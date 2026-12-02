import type { Game } from "@/game/sim";

/** Top-down map: normal bunkers always; hidden/rare ones only once code 3141 is unlocked. */
export function BunkerMap({ game }: { game: Game }) {
  const { w, d, bunkers } = game.world;
  const shown = bunkers.filter((b) => !b.hidden || game.sandbox);
  const hiddenLeft = bunkers.length - shown.length;
  return (
    <div className="mt-4 space-y-2 text-left text-xs text-hud-ink/80">
      <svg viewBox={`0 0 ${w} ${d}`} className="aspect-square w-full border border-hud-track bg-hud-track/40">
        {shown.map((b, i) => (
          <g key={i} className={b.hidden ? "text-destructive" : "text-primary"}>
            <rect x={b.x} y={b.z} width={8} height={8} fill="currentColor" opacity={0.8} />
            <text x={b.x + 4} y={b.z - 2} fontSize={Math.max(4, w / 30)} textAnchor="middle" fill="currentColor">{b.variant === "deep" ? "Deep" : b.variant === "store" ? "Store" : "Bunker"}</text>
          </g>
        ))}
        <circle cx={game.p.x} cy={game.p.z} r={Math.max(1.5, w / 60)} className="fill-hud-ink" />
        {game.extendedSandbox && game.radar && game.zombies.map((mob) => <circle key={mob.id} cx={mob.x} cy={mob.z} r={Math.max(1, w / 100)} className="fill-destructive" />)}
        {game.extendedSandbox && game.radar && game.animals.map((mob) => <circle key={mob.id} cx={mob.x} cy={mob.z} r={Math.max(1, w / 100)} className="fill-health" />)}
        <line x1={game.p.x} y1={game.p.z} x2={game.p.x - Math.sin(game.p.yaw) * w / 20} y2={game.p.z - Math.cos(game.p.yaw) * w / 20} className="stroke-hud-ink" strokeWidth={Math.max(0.6, w / 150)} />
      </svg>
      <p>Dot = you. <span className="text-primary">Bunkers</span>{game.sandbox && <> · <span className="text-destructive">rare hidden bunkers</span></>}</p>
      {hiddenLeft > 0 && <p>{hiddenLeft} hidden bunker{hiddenLeft > 1 ? "s" : ""} not shown — enter code 3141 in Settings → Codes to reveal them.</p>}
    </div>
  );
}
