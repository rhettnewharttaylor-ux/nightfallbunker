import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { BARRIER, KEYPAD_DOOR } from '@/game/world';
import type { Game } from '@/game/sim';
import { Ban, KeyRound, Droplets } from 'lucide-react';

export function CodeBlocks({ game }: { game: Game }) {
  const [pin, setPin] = useState(game.keypadPin);
  const [error, setError] = useState('');
  const [confirmDrain, setConfirmDrain] = useState(false);
  return <div className="space-y-3 border-t border-hud-track pt-3">
    <div className="flex flex-wrap gap-2">
      <Button size="sm" onClick={() => game.giveCodeBlock(BARRIER)}><Ban />Equip barrier</Button>
      <Button size="sm" disabled={game.world.get(game.target?.x ?? -1,game.target?.y ?? -1,game.target?.z ?? -1) !== BARRIER} onClick={() => game.removeTargetBarrier()}>Remove aimed barrier</Button>
    </div>
    <form className="flex flex-wrap items-end gap-2" onSubmit={(e) => { e.preventDefault(); setError(game.giveCodeBlock(KEYPAD_DOOR,pin) ? '' : 'Enter exactly four digits'); }}>
      <label className="min-w-0 flex-1">Door PIN<input aria-label="Door PIN" type="password" inputMode="numeric" pattern="[0-9]{4}" minLength={4} maxLength={4} required value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g,''))} className="mt-1 h-10 w-full bg-hud-track px-2 text-hud-ink" /></label>
      <Button size="sm" type="submit"><KeyRound />Equip keypad door</Button>
      {error && <p role="alert" className="w-full text-destructive">{error}</p>}
    </form>
    <label className="flex items-center justify-between gap-3"><span>Unlimited generator energy</span><input type="checkbox" checked={game.unlimitedEnergy} onChange={(e) => game.setUnlimitedEnergy(e.target.checked)} /></label>
    {!confirmDrain ? <Button size="sm" onClick={() => setConfirmDrain(true)}><Droplets />Drain Flood</Button> : <div className="space-y-2 border-l-2 border-primary pl-3">
      <p>Remove flowing water everywhere and water at river level or higher? Natural river sources below that level stay.</p>
      <div className="flex flex-wrap gap-2"><Button size="sm" onClick={() => { game.drainFlood(); setConfirmDrain(false); }}>Confirm drain</Button><Button variant="ghost" size="sm" onClick={() => setConfirmDrain(false)}>Cancel</Button></div>
    </div>}
  </div>;
}