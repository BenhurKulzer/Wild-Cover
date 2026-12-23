import { Room, type Client } from '@colyseus/core';
import { Game } from './game.js';
import { publicEffects, hitFeedbackFor } from './effects.js';
import { ActorState, AlertState, ForestState } from './schema.js';
export class AnimalRoom extends Room<{ state: ForestState }> {
  maxClients = 8;
  maxMessagesPerSecond = 65;
  state = new ForestState();
  game!: Game;
  private accumulator = 0;
  private started = false;
  onCreate() {
    // Short rounds only in explicitly isolated E2E processes.
    const config = process.env.E2E === '1' ? { prepare: 2, round: 360, results: 3, extract: 2 } : {};
    this.game = new Game(Date.now(), config);
    this.patchRate = 50;
    this.onMessage('input', (client, input: unknown) => this.game.input(client.sessionId, input));
    this.sync();
    this.setSimulationInterval(delta => {
      this.accumulator += Math.min(delta / 1000, .2);
      let steps = 0;
      while (this.accumulator >= 1 / 30 && steps++ < 6) { this.game.tick(1 / 30); this.accumulator -= 1 / 30; }
      this.sync();
      for (const client of this.clients) { const personal = this.game.privateSnapshot(client.sessionId); if (personal) client.send('personal', personal); }
      if (this.game.events.length) {
        const visible = publicEffects(this.game.events); if (visible.length) this.broadcast('effects', visible);
        for (const client of this.clients) {
          const feedback = hitFeedbackFor(this.game.events, this.game.seats.get(client.sessionId)?.actorId);
          if (feedback.length) client.send('effects', feedback);
        }
        this.game.events = [];
      }
      if (this.started && !this.game.seats.size && !this.clients.length) void this.disconnect();
    }, 1000 / 30);
  }
  onJoin(client: Client, options: { name?: string; species?: string } = {}) {
    this.started = true;
    this.game.join(client.sessionId, typeof options.name === 'string' ? options.name : 'Agente', options.species); this.sync();
  }
  async onDrop(client: Client) {
    this.game.disconnect(client.sessionId);
    try { await this.allowReconnection(client, 15); } catch { this.game.remove(client.sessionId); }
  }
  onReconnect(client: Client) { this.game.reconnect(client.sessionId); }
  onLeave(client: Client) { this.game.remove(client.sessionId); }
  private sync() {
    const snapshot = this.game.publicSnapshot();
    const { actors, alerts, ...rest } = snapshot; Object.assign(this.state, rest);
    for (let i = 0; i < actors.length; i++) {
      if (!this.state.actors[i]) this.state.actors.push(new ActorState());
      Object.assign(this.state.actors[i], actors[i]);
    }
    // Alert count is small; retain records to avoid replacing unchanged arrays.
    while (this.state.alerts.length > alerts.length) this.state.alerts.pop();
    for (let i = 0; i < alerts.length; i++) {
      if (!this.state.alerts[i]) this.state.alerts.push(new AlertState());
      Object.assign(this.state.alerts[i], alerts[i]);
    }
  }
}
