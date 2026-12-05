import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { Scene } from "./Scene";
import { TouchControls } from "./TouchControls";
import { BunkerMap } from "./BunkerMap";
import { Inventory } from "./Inventory";
import { AccountWorlds } from "./AccountWorlds";
import { GameChat } from "./GameChat";
import { SandboxTools } from "./SandboxTools";
import { CodeBlocks } from "./CodeBlocks";
import { DeviceControls } from "./DeviceControls";
import { nextCameraView } from "@/game/camera";
import { Multiplayer } from "./Multiplayer";
import { useWorldManager } from "./useWorldManager";
import { Preferences } from "./GamePreferences";
import { defaultPreferences, preferencesSchema, type GamePreferences } from "@/game/preferences";
import { useAccount } from "@/components/auth/AccountProvider";
import { setAudioVolume, unlockAudio } from "./audio";
import { Game, HOTBAR_SLOTS, RECIPES, itemName, BANDAGE, BOMB, WATER_VACUUM, type WorldSettings } from "@/game/sim";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight, Wind, Shield, Blocks, Bomb, Droplets } from "lucide-react";
import { BLOCKS, LEAVES, ORE, VENT, BLAST_DOOR, CONCRETE } from "@/game/world";

const swatch = (i: number) => {
  const c = BLOCKS[i]?.color ?? [0.5, 0.5, 0.5];
  return `rgb(${c.map((v) => Math.round(v * 255)).join(",")})`;
};
const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

export default function GameApp() {
  const game = useMemo(() => new Game(), []);
  const manager = useWorldManager(game);
  const { user } = useAccount();
  const [roster, setRoster] = useState<string[]>([]);
  const [account, setAccount] = useState(false);
  const [inventory, setInventory] = useState(false);
  const typingRef = useRef(false);
  const onChatTyping = useCallback((typing: boolean) => {
    typingRef.current = typing; game.clearInput();
    if (typing) { game.paused = true; document.exitPointerLock(); }
    else game.paused = overlayRef.current.account || overlayRef.current.inventory;
  }, [game]);
  const overlayRef = useRef({ account, inventory });
  overlayRef.current = { account, inventory };
  const wrap = useRef<HTMLDivElement>(null);
  const [, setTick] = useState(0);
  const [locked, setLocked] = useState(false);
  const [crafting, setCrafting] = useState(false);
  const [best, setBest] = useState(0);
  const [fps, setFps] = useState(0);
  const [touch, setTouch] = useState(false);
  const [menu, setMenu] = useState(false);
  const [code, setCode] = useState("");
  const [codeError, setCodeError] = useState("");
  const [sleepError, setSleepError] = useState("");
  const [menuView, setMenuView] = useState<"main" | "help" | "settings" | "map">("main");
  const [showLabel, setShowLabel] = useState(true);
  const [label, setLabel] = useState<{ sel: number; at: number }>({ sel: -1, at: 0 });
  const [settings, setSettings] = useState<WorldSettings>({ seed: "", size: "small", dayLen: 140, creative: false });
  const [prefs, setPrefs] = useState<GamePreferences>(defaultPreferences);
  const prefsRef = useRef(prefs); prefsRef.current = prefs;
  useEffect(() => { try { setPrefs(preferencesSchema.parse(JSON.parse(localStorage.getItem("nightfall-prefs") || "{}"))); } catch { /* keep defaults */ } }, []);
  useEffect(() => setAudioVolume(prefs.volume), [prefs.volume]);
  const changePrefs = (v: GamePreferences) => { setPrefs(v); localStorage.setItem("nightfall-prefs", JSON.stringify(v)); };

  useEffect(() => {
    setTouch(window.matchMedia("(pointer: coarse)").matches);
    setBest(Number(localStorage.getItem("hollowdeep-best") || 0));
    setShowLabel(localStorage.getItem("nightfall-item-label") !== "off");
    const id = setInterval(() => setTick((t) => t + 1), 120);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (game.status === "dead" && game.nightsSurvived > best) {
      setBest(game.nightsSurvived);
      localStorage.setItem("hollowdeep-best", String(game.nightsSurvived));
    }
  });

  useEffect(() => {
    if (!import.meta.env.DEV) return;
    const debug = { game, sim: (seconds: number) => { for (let t = 0; t < Math.min(seconds, 600); t += 1 / 60) game.step(1 / 60); } };
    Object.assign(window, { __game: debug });
    return () => { Reflect.deleteProperty(window, "__game"); };
  }, [game]);

  const lock = useCallback(() => {
    const c = wrap.current?.querySelector("canvas");
    c?.requestPointerLock?.();
  }, []);

  useEffect(() => {
    const onLock = () => {
      const l = !!document.pointerLockElement;
      setLocked(l);
      if (!l) {
        game.clearInput();
        // Browsers swallow the Esc that releases mouse capture: open the menu on that same press.
        if (game.status === "playing" && !game.paused) { game.paused = true; setMenuView("main"); setMenu(true); setCrafting(false); }
      }
    };
    const kd = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && (e.target.closest("input, select, textarea, form") || e.target.isContentEditable)) return;
      if (overlayRef.current.account || typingRef.current) return;
      if (e.code === "KeyF" && !e.repeat && game.status === "playing") {
        e.preventDefault(); game.clearInput();
        setInventory((open) => { game.paused = !open; if (!open) document.exitPointerLock(); else if (!touch) lock(); return !open; });
        return;
      }
      if (overlayRef.current.inventory) {
        if (e.code === "Escape") { setInventory(false); game.paused = false; }
        return;
      }
      if (game.status !== "playing") {
        if (e.code === "Enter") { e.preventDefault(); startRef.current(); }
        return;
      }
      if (e.code === "Escape" || e.code === "KeyP") {
        e.preventDefault();
        setMenuView("main");
        setMenu((m) => { game.paused = !m; if (!m) { game.clearInput(); setCrafting(false); document.exitPointerLock(); } return !m; });
        return;
      }
      if (e.code === "F5" && !e.repeat) { e.preventDefault(); const value = { ...prefsRef.current, cameraView: nextCameraView(prefsRef.current.cameraView) }; setPrefs(value); localStorage.setItem("nightfall-prefs", JSON.stringify(value)); return; }
      if (game.paused && e.code !== "KeyC" && e.code !== "Tab") return;
      if (e.code.startsWith("Arrow")) e.preventDefault();
      if (e.code === "KeyG" && !e.repeat) { game.mouseL = true; game.attackClick(); }
      if (e.code === "KeyR" && !e.repeat) game.beginPlacement();
      if (e.code === "KeyC" || e.code === "Tab") {
        e.preventDefault();
        setCrafting((c) => { game.paused = !c; if (c) lock(); else document.exitPointerLock(); return !c; });
        return;
      }
      if (e.code === "KeyV" && !e.repeat) game.sleep();
      if (e.code === "KeyH") game.useBandage();
      if (e.code === "KeyX" && !e.repeat) game.digMode = game.digMode === "single" ? "tunnel" : game.digMode === "tunnel" ? "room" : "single";
      if (e.code === "KeyB") game.buildMode = game.buildMode === "single" ? "wall" : game.buildMode === "wall" ? "floor" : "single";
      const n = Number(e.key);
      if (n >= 1 && n <= HOTBAR_SLOTS) game.selected = n - 1;
      if (e.code === "Digit0") game.selected = 9;
      if (e.code === "BracketLeft") game.selected = (game.selected + HOTBAR_SLOTS - 1) % HOTBAR_SLOTS;
      if (e.code === "BracketRight") game.selected = (game.selected + 1) % HOTBAR_SLOTS;
      game.keys.add(e.code);
      if (e.code === "Space") e.preventDefault();
    };
    const ku = (e: KeyboardEvent) => { game.keys.delete(e.code); if (e.code === "KeyG") game.mouseL = false; if (e.code === "KeyR") game.placeHeld = false; };
    const mm = (e: MouseEvent) => {
      // Without mouse capture (e.g. inside the editor preview), drag with any button to look.
      if (!document.pointerLockElement && !(e.buttons && game.status === "playing" && !game.paused)) return;
      const k = 0.0022 * prefsRef.current.sensitivity, inv = prefsRef.current.invertLook ? -1 : 1;
      game.p.yaw -= e.movementX * k;
      game.p.pitch = Math.max(-1.5, Math.min(1.5, game.p.pitch - e.movementY * k * inv));
    };
    const wheel = (e: WheelEvent) => {
      if (!document.pointerLockElement) return;
      game.selected = (game.selected + (e.deltaY > 0 ? 1 : -1) + HOTBAR_SLOTS) % HOTBAR_SLOTS;
    };
    const up = (e: MouseEvent) => { if (e.button === 0) game.mouseL = false; if (e.button === 2) game.placeHeld = false; };
    document.addEventListener("pointerlockchange", onLock);
    window.addEventListener("keydown", kd); window.addEventListener("keyup", ku);
    window.addEventListener("mousemove", mm); window.addEventListener("wheel", wheel);
    window.addEventListener("mouseup", up);
    return () => {
      document.removeEventListener("pointerlockchange", onLock);
      window.removeEventListener("keydown", kd); window.removeEventListener("keyup", ku);
      window.removeEventListener("mousemove", mm); window.removeEventListener("wheel", wheel);
      window.removeEventListener("mouseup", up);
    };
  }, [game, lock, touch]);

  const onMouseDown = (e: React.MouseEvent) => {
    unlockAudio();
    if (game.status !== "playing" || touch) return;
    if (crafting || menu || inventory || account || typingRef.current) return;
    if (!document.pointerLockElement) lock();
    if (e.button === 0) { game.mouseL = true; game.attackClick(); }
    if (e.button === 2) game.beginPlacement();
  };

  const startGame = () => {
    manager.newWorld(); setInventory(false); setAccount(false);
    unlockAudio(); game.start(settingsRef.current.seed || undefined, settingsRef.current); setCrafting(false); setMenu(false);
    game.paused = false; setCode(""); setCodeError(""); if (!touch) lock();
  };
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const resume = () => { setMenu(false); game.paused = false; if (!touch) lock(); };
  const quit = async () => {
    if (user && !(await manager.save())) { setAccount(true); return; }
    if (!user && !window.confirm("Quit without saving? Sign in from Your worlds to keep this world.")) return;
    setMenu(false); game.clearInput(); game.paused = false; game.status = "title";
  };
  const openAccount = () => { game.clearInput(); game.paused = true; document.exitPointerLock(); setAccount(true); };
  const closeAccount = () => { setAccount(false); game.paused = menu || inventory || crafting; };
  const openInventory = () => { game.clearInput(); game.paused = true; document.exitPointerLock(); setMenu(false); setCrafting(false); setInventory(true); };
  const closeInventory = () => { setInventory(false); game.clearInput(); game.paused = false; if (!touch) lock(); };
  const startRef = useRef(startGame);
  startRef.current = startGame;
  const toggleCraftTouch = () => setCrafting((c) => { game.paused = !c; return !c; });

  if (label.sel !== game.selected) setLabel({ sel: game.selected, at: Date.now() });
  const labelVisible = showLabel && label.sel >= 0 && Date.now() - label.at < 1000;
  const toggleLabel = (on: boolean) => { setShowLabel(on); localStorage.setItem("nightfall-item-label", on ? "on" : "off"); };
  const p = game.p;
  const night = game.isNight;
  const playing = game.status === "playing";
  const miningPct = game.mining.key ? Math.min(1, game.mining.t / game.mining.need) : 0;

  return (
    <div ref={wrap} className="relative h-screen w-screen select-none overflow-hidden bg-background font-body text-foreground"
      onMouseDown={onMouseDown} onContextMenu={(e) => e.preventDefault()}>
      <Canvas camera={{ fov: prefs.fov, near: 0.05, far: 120 }} dpr={prefs.quality === "eco" ? 0.75 : prefs.quality === "high" ? [1, 1.5] : [1, 1.25]}>
        <Scene onFps={setFps} prefs={prefs} game={game} onReady={() => wrap.current?.setAttribute("data-scene-ready", "true")} />
        {user && manager.online && game.status !== "title" && <Multiplayer game={game} worldId={manager.online.id} ownerId={manager.online.ownerId} playerId={user.id} name={(user.user_metadata?.["full_name"] as string | undefined) ?? user.email?.split("@")[0] ?? "Survivor"} onRoster={setRoster} />}
      </Canvas>
      <DeviceControls game={game} active={playing && !menu && !inventory && !account && !crafting} />
      {manager.online && game.status !== "title" && roster.length > 0 && <div className="hud-panel pointer-events-none absolute left-1/2 top-3 z-20 -translate-x-1/2 !px-3 !py-1 text-xs">Online: {roster.join(", ")}</div>}

      {user && manager.online && playing && !menu && !inventory && !account && !crafting && <GameChat key={manager.online.id} worldId={manager.online.id} playerId={user.id} onTyping={onChatTyping} />}

      {game.blastFlash > 0 && <div className="pointer-events-none absolute inset-0 bg-primary/30" />}
      {game.hurtFlash > 0 && <div className="pointer-events-none absolute inset-0 bg-destructive/30" />}

      {playing && (
        <>
          {/* crosshair */}
          {prefs.showCrosshair && prefs.cameraView !== "third-front" && <div className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
            <div className="h-5 w-0.5 bg-hud-ink/80 mx-auto" style={{ marginBottom: -12 }} />
            <div className="h-0.5 w-5 bg-hud-ink/80" />
            {miningPct > 0 && (
              <div className="absolute left-1/2 top-6 h-1.5 w-16 -translate-x-1/2 bg-hud/80">
                <div className="h-full bg-primary" style={{ width: `${miningPct * 100}%` }} />
              </div>
            )}
          </div>}

          {/* top bar */}
          <div className="pointer-events-none absolute left-4 right-4 top-4 flex items-start justify-between gap-4">
            <div className="hud-panel w-56 max-w-full">
              <div className="flex items-center justify-between font-display text-xs">
                <span>{night ? `NIGHT ${game.day}` : `DAY ${game.day}`}</span>
                <span className={night ? "text-destructive" : "text-primary"}>{night ? "Dawn in" : "Dusk in"} {fmt(game.phaseLeft)}</span>
              </div>
              <div className="mt-2 h-2 w-full bg-hud-track">
                <div className="h-full bg-health transition-all" style={{ width: `${p.health}%` }} />
              </div>
              {game.air < 10 && (
                <div className="mt-1 flex items-center gap-1 text-xs text-hud-ink" aria-label="Breath">
                  {Array.from({ length: 10 }, (_, i) => <span key={i} className={`h-2.5 w-2.5 rounded-full border border-hud-ink/60 ${i < Math.ceil(game.air) ? "bg-primary" : "bg-transparent"}`} />)}
                </div>
              )}
              <div className="mt-1 flex justify-between text-xs text-hud-ink/70">
                <span>Health {Math.ceil(p.health)} / 100</span>
                <span>{night ? `${game.zombies.length} hunting` : `Nights survived ${game.nightsSurvived}`}</span>
              </div>
            </div>
            <div className="flex max-w-sm min-w-0 flex-col items-end gap-1">
              {(prefs.showCoords || prefs.showFps) && <div className="hud-panel text-xs">{prefs.showCoords && `X ${Math.floor(p.x)} · Y ${Math.floor(p.y)} · Z ${Math.floor(p.z)}`}{prefs.showCoords && prefs.showFps && " · "}{prefs.showFps && `${fps} FPS`}</div>}
              {game.toasts.map((t, i) => (
                <div key={i} className="hud-panel text-sm" style={{ opacity: Math.min(1, t.t) }}>{t.text}</div>
              ))}
              {prefs.showMobCounter && <div className="hud-panel text-xs" role="status" aria-label="Mob counter">Mobs {game.mobCounts().total} · Nearby {game.mobCounts(true).total}</div>}
            </div>
          </div>

          {/* hotbar */}
          <div className="absolute bottom-4 left-1/2 z-30 flex w-[min(760px,96vw)] -translate-x-1/2 flex-col items-center gap-2" onMouseDown={(e) => e.stopPropagation()} onPointerDown={(e) => e.stopPropagation()}>
            <div aria-live="polite" className={`font-display text-lg text-hud-ink drop-shadow-[0_2px_2px_rgba(0,0,0,0.9)] transition-opacity duration-300 ${labelVisible ? "opacity-100" : "opacity-0"}`}>
              {itemName(game.hotbar[game.selected] ?? 0)}
            </div>
            <div className="max-w-full text-center text-xs text-hud-ink/80 drop-shadow">
              Fiber {game.count(LEAVES)} · Ore {game.count(ORE)} · Bandages {game.count(BANDAGE)}
               · {game.digMode === "single" ? "1-block dig" : game.digMode === "room" ? "Room dig" : "Tunnel dig"} · {game.buildMode}
              {game.tools.pick && " · ⛏"}{game.tools.sword && " · 🗡"}
            </div>
            <div className="flex max-w-full items-center gap-1 hud-panel !bg-hud/40 !p-1.5 backdrop-blur-[2px]">
              <Button variant="ghost" size="icon" title="Previous block ([)" aria-label="Previous block" className="shrink-0 text-hud-ink" onClick={() => { game.selected = (game.selected + HOTBAR_SLOTS - 1) % HOTBAR_SLOTS; }}><ChevronLeft /></Button>
              <div className="flex min-w-0 snap-x gap-1 overflow-x-auto overscroll-contain [touch-action:pan-x]">
              {game.hotbar.map((b, i) => (
                <Button key={b} variant="ghost" title={itemName(b)} aria-label={itemName(b)} aria-pressed={i === game.selected} onClick={() => { game.selected = i; }} className={`relative h-10 w-10 shrink-0 rounded-none border-2 p-0 sm:h-12 sm:w-12 ${i === game.selected ? "border-primary" : "border-hud-track"}`}>
                  {b !== WATER_VACUUM && <div className="absolute inset-1.5" style={{ background: swatch(b) }} />}
                  <span className="absolute left-1 top-0 font-display text-[10px] text-hud-ink/70">{i < 9 ? i + 1 : i === 9 ? "0" : ""}</span>
                  {b === WATER_VACUUM ? <Droplets className="relative text-primary" /> : b === BOMB ? <Bomb className="relative text-hud" /> : b === VENT ? <Wind className="relative text-hud" /> : b === BLAST_DOOR ? <Shield className="relative text-hud" /> : b === CONCRETE ? <Blocks className="relative text-hud" /> : null}
                  <span className="absolute bottom-0 right-1 font-display text-xs text-hud-ink drop-shadow">{game.infinite ? "∞" : game.count(b)}</span>
                </Button>
              ))}
              </div>
              <Button variant="ghost" size="icon" title="Next block (])" aria-label="Next block" className="shrink-0 text-hud-ink" onClick={() => { game.selected = (game.selected + 1) % HOTBAR_SLOTS; }}><ChevronRight /></Button>
            </div>
          </div>
        </>
      )}

      {playing && touch && !crafting && !menu && !inventory && !account && <TouchControls game={game} onCraft={toggleCraftTouch} />}

      {playing && !touch && !locked && !crafting && !menu && !inventory && !account && (
        <div className="pointer-events-none absolute left-1/2 top-20 -translate-x-1/2 hud-panel !py-1.5 text-xs">
          Arrows look · G dig · F inventory · R place · [ ] block · C craft
        </div>
      )}

      {playing && menu && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-overlay/70" onMouseDown={(e) => e.stopPropagation()}>
          <div className="hud-panel w-[min(480px,92vw)] max-h-[90dvh] overflow-y-auto !p-6 text-center">
            <h2 className="font-display text-2xl">{menuView === "main" ? "Paused" : menuView === "help" ? "How to play" : menuView === "map" ? "Map" : "Settings"}</h2>
            <div className="mt-2 text-xs text-hud-ink/70">Seed {game.seed} · {game.world.w}×{game.world.d}</div>
            {menuView === "main" && <div className="mt-5 grid gap-2">
              <Button className="btn-primary w-full !py-2.5" onClick={resume}>Resume (Esc)</Button>
              <Button className="btn-ghost w-full" onClick={() => setMenuView("help")}>How to play</Button>
              <Button className="btn-ghost w-full" onClick={() => setMenuView("settings")}>Settings</Button>
              <Button className="btn-ghost w-full" onClick={() => setMenuView("map")}>Map</Button>
              <Button className="btn-ghost w-full" onClick={openInventory}>Inventory (F)</Button>
              <Button className="btn-ghost w-full" onClick={() => { if (game.sleep()) { setSleepError(""); resume(); } else setSleepError(game.toasts.at(-1)?.text ?? "Cannot sleep yet"); }}>Sleep until dawn</Button>
              {sleepError && <p role="status" className="text-sm text-primary">{sleepError}</p>}
              <Button className="btn-ghost w-full" onClick={openAccount}>Your worlds</Button>
              <Button className="btn-ghost w-full" disabled={manager.pending} onClick={() => void quit()}>{user ? "Save & quit to title" : "Quit to title"}</Button>
            </div>}
            {menuView === "help" && <ol className="mt-4 list-decimal space-y-2 pl-5 text-left text-sm text-hud-ink/90">
              <li><b>Day:</b> dig with {touch ? "Mine" : "G or left-click"}, chop trees, collect stone and ore.</li>
              <li><b>Craft</b> ({touch ? "Craft button" : "C"}): planks, ladders, doors, vents, blast doors, concrete.</li>
              <li><b>Build a bunker</b> underground. Place blocks with {touch ? "Place" : "R or right-click"} — hold to keep placing.</li>
              <li><b>Night:</b> zombies come. Seal yourself in with strong blocks and blast doors.</li>
              <li>Watch your health and breath underwater. Long falls hurt. Bandages heal ({touch ? "Heal" : "H"}).</li>
              <li>Hidden bunkers are buried around the map — look for vents poking out of the ground.</li>
            </ol>}
            {menuView === "map" && <BunkerMap game={game} />}
            {menuView === "settings" && <div className="mt-4 max-h-[60vh] space-y-3 overflow-y-auto text-left text-xs text-hud-ink/80">
              <Preferences value={prefs} change={changePrefs} />
              <label className="flex items-center justify-between gap-3"><span>Show item name when switching</span><input type="checkbox" checked={showLabel} onChange={(e) => toggleLabel(e.target.checked)} /></label>
              <div className="space-y-3 border-t border-hud-track pt-4">
              <fieldset><legend className="mb-2 font-display">Excavation</legend><div className="flex flex-wrap gap-2">{(["single", "tunnel", "room"] as const).map((mode) => <Button key={mode} variant="ghost" aria-pressed={game.digMode === mode} className={game.digMode === mode ? "bg-primary text-primary-foreground" : "bg-hud-track text-hud-ink"} onClick={() => { game.digMode = mode; }}>{mode === "single" ? "1 block" : mode === "room" ? "3×3 room" : "Walkable tunnel"}</Button>)}</div></fieldset>
              <fieldset><legend className="mb-2 font-display">Construction</legend><div className="flex flex-wrap gap-2">{(["single", "wall", "floor"] as const).map((mode) => <Button key={mode} variant="ghost" aria-pressed={game.buildMode === mode} className={game.buildMode === mode ? "bg-primary text-primary-foreground" : "bg-hud-track text-hud-ink"} onClick={() => { game.buildMode = mode; }}>{mode === "single" ? "1 block" : mode === "wall" ? "3×3 wall" : "3×3 floor"}</Button>)}</div></fieldset>
              <h3 className="font-display">Codes</h3>
              <form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); if (!game.unlockSandbox(code)) setCodeError("Incorrect code"); else { setCodeError(""); setCode(""); } }}>
                <input aria-label="Code" type="password" className="min-w-0 flex-1 bg-hud-track px-2 py-2 text-hud-ink" value={code} onChange={(e) => setCode(e.target.value)} onKeyDown={(e) => e.stopPropagation()} />
                <Button type="submit">Unlock</Button>{codeError && <p className="w-full text-destructive" role="alert">{codeError}</p>}
              </form>
              {game.sandbox && <div className="space-y-3">
                {(["infinite", "invincible", "instantDig"] as const).map((cheat) => <label key={cheat} className="flex items-center justify-between gap-3"><span>{cheat === "infinite" ? "Infinite supplies + tools" : cheat === "invincible" ? "Invincible" : "Instant excavation"}</span><input type="checkbox" checked={game[cheat]} onChange={(e) => game.setCheat(cheat, e.target.checked)} /></label>)}
                <div className="flex flex-wrap gap-2"><Button size="sm" onClick={() => game.setSun(false)}>Daylight</Button><Button size="sm" disabled={game.alwaysDay} onClick={() => game.setSun(true)}>Nightfall</Button><Button size="sm" onClick={() => game.clearAllMobs()}>Clear All Mobs</Button></div>
                <p role="status" aria-label="Nearby mobs">Nearby (32 blocks): {game.mobCounts(true).hostiles} hostiles · {game.mobCounts(true).animals} animals · {game.mobCounts(true).fish} fish</p>
                <SandboxTools game={game} />
                <CodeBlocks game={game} />
                {manager.online && <label className="flex items-center justify-between gap-3"><span>Share code tools with this group</span><input type="checkbox" checked={game.netSharedTools} onChange={(e) => { game.netSharedTools = e.target.checked; }} /></label>}
              </div>}
              </div>
            </div>}
            {menuView !== "main" && <Button className="btn-ghost mt-5 w-full" onClick={() => setMenuView("main")}>Back</Button>}
          </div>
        </div>
      )}

      {playing && touch && !menu && !account && !inventory && (
        <div className="absolute right-4 top-28 z-30 flex gap-2" onMouseDown={(e) => e.stopPropagation()}>
          <Button className="touch-btn !h-9 !w-auto !rounded-md !px-3 text-[10px]" onClick={() => { game.clearInput(); setCrafting(false); setMenuView("main"); setMenu(true); game.paused = true; }}>Menu</Button>
          <Button className="touch-btn !h-9 !w-auto !rounded-md !px-3 text-[10px]" onClick={openInventory}>Inventory</Button>
          {game.extendedSandbox && game.flight && <Button className="touch-btn !h-9 !w-auto !rounded-md !px-3 text-[10px]" onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); game.flightLift = -1; }} onPointerUp={() => { game.flightLift = 0; }} onPointerCancel={() => { game.flightLift = 0; }} onLostPointerCapture={() => { game.flightLift = 0; }}>Descend</Button>}
        </div>
      )}

      {playing && crafting && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-overlay/60" onMouseDown={(e) => e.stopPropagation()}>
          <div className="hud-panel w-[min(560px,92vw)] max-h-[88dvh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl">Workbench</h2>
              <Button className="btn-ghost" onClick={() => { setCrafting(false); game.paused = false; if (!touch) lock(); }}>{touch ? "Close" : "Close (C)"}</Button>
            </div>
            <div className="mt-4 grid gap-2">
              {RECIPES.map((r) => {
                const ok = game.canCraft(r);
                const owned = r.tool && (r.id === "pick" ? game.tools.pick : game.tools.sword);
                return (
                  <div key={r.id} className="flex items-center justify-between gap-3 border border-hud-track p-2.5">
                    <div>
                      <div className="font-display text-sm">{r.label}</div>
                      <div className="text-xs text-hud-ink/60">
                        {r.cost.map(([i, n]) => `${n} ${itemName(i)} (${game.count(i)})`).join(" + ")} — {r.hint}
                      </div>
                    </div>
                    <Button className="btn-primary shrink-0" disabled={!ok} onClick={() => game.craft(r)}>
                      {owned ? "Owned" : "Craft"}
                    </Button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {game.status !== "playing" && (
        <div className="absolute inset-0 flex items-center justify-center bg-overlay/70 p-4" onMouseDown={(e) => e.stopPropagation()}>
          <div className="hud-panel w-[min(520px,94vw)] max-h-[94dvh] overflow-y-auto !p-5 sm:!p-8 text-center">
            {game.status === "title" ? (
              <>
                <p className="font-display text-xs tracking-widest text-primary">VOXEL BUNKER SURVIVAL</p>
                <h1 className="mt-2 font-display text-5xl">Nightfall</h1>
                <p className="font-display text-xl">Bunker Survival</p>
                <p className="mt-4 text-sm text-hud-ink/80">
                  Days are for digging, chopping and crafting. Nights belong to the horde. Wall yourself in with brick and steel before the sun goes down — zombies break through weak blocks.
                </p>
              </>
            ) : (
              <>
                <h1 className="font-display text-4xl text-destructive">Overrun</h1>
                <p className="mt-3 text-sm">Nights survived: <b>{game.nightsSurvived}</b> · Zombies felled: <b>{game.kills}</b></p>
              </>
            )}
            <div className="mt-5 grid grid-cols-2 gap-x-6 gap-y-1 text-left text-xs text-hud-ink/70">
              <span>WASD · move</span><span>Arrow keys · look around</span>
              <span>Hold G · dig / hit</span><span>R · place block</span>
              <span>1–9, 0 / [ ] · pick block</span><span>C · workbench, F · inventory</span>
              <span>Q E · turn too</span><span>Mouse optional</span>
              <span>Space · jump, Shift · run</span><span>H · bandage</span>
              <span>Esc / P · pause menu</span><span>X · dig mode, B · build mode</span>
            </div>
            <Button className="btn-primary mt-6 w-full !py-3 text-base" onClick={startGame}>
              {game.status === "title" ? "Start digging (Enter)" : "Try again (Enter)"}
            </Button>
            <Button className="btn-ghost mt-2 w-full" onClick={openAccount}>{user ? "Your worlds" : "Sign in & saved worlds"}</Button>
            <div className="mt-4 grid grid-cols-3 gap-2 text-left text-xs text-hud-ink/80">
              <label className="col-span-3 sm:col-span-1">Seed
                <input className="mt-1 w-full bg-hud-track px-2 py-1.5 text-hud-ink" placeholder="random" value={settings.seed}
                  onChange={(e) => setSettings((s) => ({ ...s, seed: e.target.value }))} onKeyDown={(e) => e.stopPropagation()} />
              </label>
              <label>Map size
                <select className="mt-1 w-full bg-hud-track px-2 py-1.5" value={settings.size} onChange={(e) => setSettings((s) => ({ ...s, size: e.target.value as WorldSettings["size"] }))}>
                  <option value="small">Small 64</option><option value="medium">Medium 96</option><option value="large">Large 128</option><option value="huge">Huge 192</option><option value="colossal">Colossal 256</option>
                </select>
              </label>
              <label>Day length
                <select className="mt-1 w-full bg-hud-track px-2 py-1.5" value={settings.dayLen} onChange={(e) => setSettings((s) => ({ ...s, dayLen: Number(e.target.value) }))}>
                  <option value={70}>Short</option><option value={140}>Normal</option><option value={280}>Long</option>
                </select>
              </label>
              <label className="col-span-3 flex items-center gap-2"><input type="checkbox" checked={!!settings.creative} onChange={(e) => setSettings((s) => ({ ...s, creative: e.target.checked }))} />Creative mode (unlimited blocks, no damage, instant digging)</label>
            </div>
            {best > 0 && <p className="mt-3 text-xs text-hud-ink/60">Best: {best} nights</p>}
            <p className="mt-2 text-[11px] text-hud-ink/50">{touch ? "Drag to look, stick to move, buttons to mine and build." : "Keyboard only works fine — the mouse is optional."}</p>
          </div>
        </div>
      )}
      {inventory && <Inventory game={game} close={closeInventory} />}
      {account && <AccountWorlds game={game} manager={manager} close={closeAccount} onOpened={() => { setAccount(false); setInventory(false); setMenu(false); setCrafting(false); game.paused = false; if (!touch) lock(); }} />}
    </div>
  );
}
