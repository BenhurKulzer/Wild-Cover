import type { InputCommand } from '../shared/protocol';
import { MOVEMENT_STEP, simulateMovement, type MovementState } from '../shared/movement';
import type { Point } from '../shared/world';

export type Controls = Omit<InputCommand, 'seq'>;
export class PlayerMotion {
  private current: MovementState = { x: 0, z: 0, stamina: 100 };
  private previous: Point = { x: 0, z: 0 };
  private correction: Point = { x: 0, z: 0 };
  private accumulator = 0;
  private sequence = 0;
  private acknowledged = 0;
  private pending: InputCommand[] = [];

  reset(position: Point, ack = 0, stamina = 100) {
    this.current = { ...position, stamina }; this.previous = { ...position };
    this.correction = { x: 0, z: 0 }; this.accumulator = 0; this.pending = [];
    this.sequence = Math.max(this.sequence, ack); this.acknowledged = ack;
  }
  reconcile(position: Point, ack: number, stamina: number) {
    if (ack < this.acknowledged) return;
    this.acknowledged = ack; this.sequence = Math.max(this.sequence, ack);
    this.pending = this.pending.filter(input => input.seq > ack);
    let corrected: MovementState = { ...position, stamina };
    for (const input of this.pending) corrected = simulateMovement(corrected, input);
    const dx = corrected.x - this.current.x, dz = corrected.z - this.current.z;
    this.current = corrected; this.previous.x += dx; this.previous.z += dz;
    // Preserve the displayed position; dissipate corrections over render frames.
    // A genuine teleport/round transition must not slide through the entire map.
    if (Math.hypot(dx, dz) > 3) { this.previous = { ...corrected }; this.correction = { x: 0, z: 0 }; }
    else { this.correction.x -= dx; this.correction.z -= dz; }
  }
  update(dt: number, controls: Controls): { position: Point; commands: InputCommand[] } {
    const elapsed = Math.max(0, Math.min(dt, .1));
    this.accumulator += elapsed;
    const commands: InputCommand[] = [];
    while (this.accumulator + 1e-9 >= MOVEMENT_STEP) {
      const input: InputCommand = { ...controls, seq: ++this.sequence };
      this.previous = { x: this.current.x, z: this.current.z };
      this.current = simulateMovement(this.current, input);
      this.pending.push(input); commands.push(input);
      if (this.pending.length > 90) this.pending.shift();
      this.accumulator = Math.max(0, this.accumulator - MOVEMENT_STEP);
    }
    const alpha = this.accumulator / MOVEMENT_STEP;
    const decay = Math.exp(-12 * elapsed);
    this.correction.x *= decay; this.correction.z *= decay;
    return { commands, position: {
      x: this.previous.x + (this.current.x - this.previous.x) * alpha + this.correction.x,
      z: this.previous.z + (this.current.z - this.previous.z) * alpha + this.correction.z,
    } };
  }
}
