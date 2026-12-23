import type { Effect } from '../shared/protocol';
export class GameAudio {
  enabled = true;
  private context: AudioContext | null = null;
  start() { if (!this.context) this.context = new AudioContext(); if (this.context.state === 'suspended') void this.context.resume(); }
  toggle() { this.enabled = !this.enabled; if (this.enabled) this.start(); return this.enabled; }
  play(events: Effect[], position: { x: number; z: number }) {
    if (!this.enabled || !this.context) return;
    for (const event of events) {
      if (event.kind === 'impact') continue;
      const d = event.kind === 'hit' ? 0 : Math.hypot(position.x - event.x, position.z - event.z); if (d > 24) continue;
      const ctx = this.context, gain = ctx.createGain(), osc = ctx.createOscillator();
      const now = ctx.currentTime; osc.type = event.kind === 'shot' ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(event.kind === 'shot' ? 130 : event.kind === 'intel' ? 660 : event.eliminated ? 1040 : 720, now);
      osc.frequency.exponentialRampToValueAtTime(event.kind === 'shot' ? 35 : event.eliminated ? 1400 : 880, now + .12);
      gain.gain.setValueAtTime(.08 * (1 - d / 25), now); gain.gain.exponentialRampToValueAtTime(.001, now + .16);
      osc.connect(gain); gain.connect(ctx.destination); osc.start(now); osc.stop(now + .17);
    }
  }
}
