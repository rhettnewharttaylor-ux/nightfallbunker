import { useRef, useState } from "react";
import { WATER_VACUUM, type Game } from "@/game/sim";
import { Button } from "@/components/ui/button";

/** On-screen controls for phones/tablets: drag to look, stick to move, buttons for actions. */
export function TouchControls({ game, onCraft }: { game: Game; onCraft: () => void }) {
  const [, rerender] = useState(0);
  const look = useRef<{ id: number; x: number; y: number } | null>(null);
  const stick = useRef<{ id: number; cx: number; cy: number } | null>(null);
  const knob = useRef<HTMLDivElement>(null);
  const R = 48;

  const hold = (on: () => void, off: () => void) => ({
    onPointerDown: (e: React.PointerEvent) => { e.stopPropagation(); (e.target as HTMLElement).setPointerCapture(e.pointerId); on(); },
    onPointerUp: (e: React.PointerEvent) => { e.stopPropagation(); off(); },
    onPointerCancel: () => off(),
  });

  return (
    <div className="absolute inset-0 touch-none" onMouseDown={(e) => e.stopPropagation()}
      onPointerDown={(e) => { look.current = { id: e.pointerId, x: e.clientX, y: e.clientY }; }}
      onPointerMove={(e) => {
        const l = look.current;
        if (!l || l.id !== e.pointerId) return;
        game.p.yaw -= (e.clientX - l.x) * 0.006;
        game.p.pitch = Math.max(-1.5, Math.min(1.5, game.p.pitch - (e.clientY - l.y) * 0.006));
        l.x = e.clientX; l.y = e.clientY;
      }}
      onPointerUp={() => { look.current = null; }}>
      {/* move stick */}
      <div className="absolute bottom-24 left-6 h-28 w-28 rounded-full border-2 border-hud-track bg-hud/50"
        onPointerDown={(e) => {
          e.stopPropagation(); (e.target as HTMLElement).setPointerCapture(e.pointerId);
          const r = e.currentTarget.getBoundingClientRect();
          stick.current = { id: e.pointerId, cx: r.left + r.width / 2, cy: r.top + r.height / 2 };
        }}
        onPointerMove={(e) => {
          const s = stick.current; if (!s || s.id !== e.pointerId) return;
          let dx = e.clientX - s.cx, dy = e.clientY - s.cy;
          const m = Math.hypot(dx, dy); if (m > R) { dx = (dx / m) * R; dy = (dy / m) * R; }
          game.stick = { x: dx / R, y: -dy / R };
          if (knob.current) knob.current.style.transform = `translate(${dx}px, ${dy}px)`;
        }}
        onPointerUp={() => { stick.current = null; game.stick = { x: 0, y: 0 }; if (knob.current) knob.current.style.transform = ""; }}>
        <div ref={knob} className="pointer-events-none absolute left-1/2 top-1/2 -ml-6 -mt-6 h-12 w-12 rounded-full bg-hud-ink/70" />
      </div>
      {/* action buttons */}
      <div className="absolute bottom-24 right-4 grid grid-cols-2 gap-2">
        <Button className="touch-btn" onPointerDown={(e) => { e.stopPropagation(); onCraft(); }}>Craft</Button>
        <Button className="touch-btn" onPointerDown={(e) => { e.stopPropagation(); game.useBandage(); }}>Heal</Button>
        <Button className="touch-btn" {...hold(() => { game.mouseL = true; game.attackClick(); }, () => { game.mouseL = false; })}>Mine</Button>
        <Button className="touch-btn" {...hold(() => game.beginPlacement(), () => { game.placeHeld = false; })}>{game.hotbar[game.selected] === WATER_VACUUM ? "Suck" : "Place"}</Button>
        <Button className="touch-btn" {...hold(() => { game.jumpHeld = true; }, () => { game.jumpHeld = false; })}>Jump</Button>
        <Button className="touch-btn" onPointerDown={(e) => { e.stopPropagation(); game.selected = (game.selected + 1) % game.hotbar.length; }}>Next</Button>
      </div>
      <div className="absolute left-4 top-32 flex flex-col gap-2">
        <Button className="touch-btn !h-9 !w-auto !rounded-md !px-3 text-[10px]" onPointerDown={(e) => { e.stopPropagation(); game.digMode = game.digMode === "single" ? "tunnel" : game.digMode === "tunnel" ? "room" : "single"; rerender((n) => n + 1); }}>Dig: {game.digMode === "single" ? "1 block" : game.digMode === "room" ? "3×3 room" : "tunnel"}</Button>
        <Button className="touch-btn !h-9 !w-auto !rounded-md !px-3 text-[10px]" onPointerDown={(e) => { e.stopPropagation(); game.buildMode = game.buildMode === "single" ? "wall" : game.buildMode === "wall" ? "floor" : "single"; rerender((n) => n + 1); }}>Build: {game.buildMode}</Button>
      </div>
    </div>
  );
}
