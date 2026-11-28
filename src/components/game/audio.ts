// Synthesized sound effects (no downloads). Created lazily after a user gesture.
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let volume = 0.35;
export function setAudioVolume(value: number) {
  volume = Math.max(0, Math.min(1, value));
  if (ctx && master) master.gain.setTargetAtTime(volume, ctx.currentTime, 0.03);
}
export function unlockAudio() {
  if (!ctx) { ctx = new AudioContext(); master = ctx.createGain(); master.gain.value = volume; const limiter = ctx.createDynamicsCompressor(); master.connect(limiter); limiter.connect(ctx.destination); }
  void ctx.resume();
}
function tone(freq: number, dur: number, type: OscillatorType, vol = 0.5, slide = 0) {
  if (!ctx || !master) return;
  const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq + slide), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(master); o.start(t); o.stop(t + dur);
}
function noise(dur: number, vol = 0.5, cutoff = 1200) {
  if (!ctx || !master) return;
  const len = Math.floor(ctx.sampleRate * dur), buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = buf; f.type = "lowpass"; f.frequency.value = cutoff; g.gain.value = vol;
  s.connect(f).connect(g).connect(master); s.start();
}
export function playEvent(e: string) {
  switch (e) {
    case "break": noise(0.15, 0.6, 900); tone(120, 0.1, "square", 0.15, -60); break;
    case "place": tone(220, 0.08, "triangle", 0.4, -80); noise(0.05, 0.3, 600); break;
    case "hit": noise(0.1, 0.7, 2500); tone(180, 0.12, "sawtooth", 0.2, -100); break;
    case "hurt": tone(160, 0.25, "sawtooth", 0.35, -90); break;
    case "crash": noise(0.35, 0.8, 500); break;
    case "groan": tone(90 + Math.random() * 30, 0.9, "sawtooth", 0.12, -30); break;
    case "turret": noise(0.08, 0.35, 1800); tone(150, 0.06, "square", 0.15, -90); break;
    case "siren": {
      // Procedural rising/falling alarm, matching the game's synthesized voxel audio.
      if (!ctx || !master) break;
      const oscillator = ctx.createOscillator(), gain = ctx.createGain(), t = ctx.currentTime;
      oscillator.type = "triangle";
      oscillator.frequency.setValueAtTime(300, t);
      for (let i = 0; i < 3; i++) { oscillator.frequency.linearRampToValueAtTime(650, t + i * 2 + 1); oscillator.frequency.linearRampToValueAtTime(300, t + i * 2 + 2); }
      gain.gain.setValueAtTime(0, t); gain.gain.linearRampToValueAtTime(0.3, t + 0.2); gain.gain.setValueAtTime(0.3, t + 5.5); gain.gain.linearRampToValueAtTime(0, t + 6);
      oscillator.connect(gain).connect(master); oscillator.start(t); oscillator.stop(t + 6); break;
    }
    case "night": tone(110, 1.6, "sine", 0.5, -40); tone(165, 1.6, "sine", 0.3, -60); break;
    case "dawn": tone(392, 0.4, "triangle", 0.3); setTimeout(() => tone(523, 0.6, "triangle", 0.3), 200); break;
  }
}
