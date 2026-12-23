import { RULES, type InputCommand } from './protocol';
import { move, type Point } from './world';

export const MOVEMENT_STEP = 1 / 30;
export interface MovementState extends Point { stamina: number }
export function simulateMovement(state: MovementState, input: InputCommand, dt = MOVEMENT_STEP): MovementState {
  const length = Math.max(1, Math.hypot(input.x, input.z));
  const moving = Math.hypot(input.x, input.z) > .1;
  const sprinting = input.sprint === true && moving && state.stamina > 1;
  const speed = sprinting ? RULES.sprint : RULES.speed;
  const position = move(state, input.x / length * speed * dt, input.z / length * speed * dt);
  return { ...position, stamina: Math.max(0, Math.min(100, state.stamina + (sprinting ? -24 : 16) * dt)) };
}
