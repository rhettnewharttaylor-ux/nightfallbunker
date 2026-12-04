import { useState } from 'react';
import { Button } from '@/components/ui/button';
import type { Game } from '@/game/sim';
import { BATTERY, GENERATOR, KEYPAD_DOOR, SOLAR_PANEL } from '@/game/world';
import { BATTERY_CAPACITY, FUEL_SECONDS } from '@/game/energy';
import { itemName } from '@/game/sim';
import { KeyRound, Flame, X } from 'lucide-react';

type Device = { x: number; y: number; z: number; block: number; key: string };
export function DeviceControls({ game, active }: { game: Game; active: boolean }) {
  const [device, setDevice] = useState<Device | null>(null);
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const target = game.target;
  const block = target ? game.world.get(target.x,target.y,target.z) : 0;
  const door = game.keypadTarget();
  const aim = target ? { ...target, block, key: `${target.x},${target.y},${target.z}` } : null;
  const close = () => { setDevice(null); setPin(''); setError(''); game.clearInput(); game.paused = false; };
  const open = () => {
    if (!aim || game.paused) return;
    setDevice(door ? { ...door, block: KEYPAD_DOOR } : aim); setPin(''); setError('');
    game.clearInput(); game.paused = true; document.exitPointerLock();
  };
  const energy = device ? game.energy.devices[device.key] : aim ? game.energy.devices[aim.key] : undefined;
  return <>
    {active && !game.paused && aim && [GENERATOR,KEYPAD_DOOR].includes(block) && <Button className="absolute right-4 top-40 z-30 bg-hud text-hud-ink" onMouseDown={(e) => e.stopPropagation()} onClick={open}>{block === GENERATOR ? <Flame /> : <KeyRound />}{block === GENERATOR ? `Generator · ${Math.ceil(energy?.fuel ?? 0)}s` : 'Keypad'}</Button>}
    {active && !game.paused && aim && [BATTERY,SOLAR_PANEL].includes(block) && <div className="hud-panel pointer-events-none absolute right-4 top-40 z-30 text-xs">{block === BATTERY ? `Battery · ${Math.round(energy?.charge ?? 0)} / ${BATTERY_CAPACITY}` : `Solar panel · ${game.isNight ? 'Night' : game.powered.has(aim.key) ? 'Generating' : 'Sky blocked'}`}</div>}
    {device && <div className="absolute inset-0 z-50 flex items-center justify-center bg-overlay/70 p-4" onMouseDown={(e) => e.stopPropagation()} onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Escape') close(); }}>
      <section role="dialog" aria-modal="true" aria-label={device.block === KEYPAD_DOOR ? 'Keypad' : 'Generator fuel'} className="hud-panel w-full max-w-sm space-y-4">
        <header className="flex items-center justify-between gap-2"><h2 className="font-display text-lg">{device.block === KEYPAD_DOOR ? 'Keypad' : 'Generator fuel'}</h2><Button variant="ghost" size="icon" aria-label="Close device" title="Close" onClick={close}><X /></Button></header>
        {device.block === KEYPAD_DOOR ? <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); if (game.useKeypad(device.x,device.y,device.z,pin)) close(); else { setError('Incorrect PIN, or doorway is occupied'); setPin(''); } }}>
          <label className="block text-sm">PIN<input autoFocus aria-label="Keypad PIN" type="password" inputMode="numeric" pattern="[0-9]{4}" minLength={4} maxLength={4} required value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g,''))} className="mt-2 h-12 w-full bg-hud-track px-3 text-hud-ink" /></label>
          <Button type="submit" className="w-full">{game.world.keypadDoors.get(device.key)?.open ? 'Lock door' : 'Unlock door'}</Button>
        </form> : <div className="space-y-3">
          <p role="status" className="text-sm">Fuel: {Math.ceil(energy?.fuel ?? 0)} / 600 seconds</p>
          {Object.entries(FUEL_SECONDS).map(([id, seconds]) => <Button key={id} className="w-full justify-between" disabled={game.count(Number(id)) < 1 || (energy?.fuel ?? 0) + seconds > 600} onClick={() => { if (!game.fuelGenerator(device.x,device.y,device.z,Number(id))) setError('Cannot add fuel here'); }}><Flame />{itemName(Number(id))} · +{seconds}s <span>×{game.count(Number(id))}</span></Button>)}
        </div>}
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      </section>
    </div>}
  </>;
}