import type { Effect } from '../shared/protocol';
export function publicEffects(effects: Effect[]): Effect[] { return effects.filter(e => e.kind !== 'hit'); }
export function hitFeedbackFor(effects: Effect[], actorId: string | null | undefined): Effect[] {
  return actorId ? effects.filter(e => e.kind === 'hit' && e.shooterId === actorId) : [];
}
