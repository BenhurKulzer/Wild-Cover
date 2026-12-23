import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { Client } from '@colyseus/sdk';
import { matchMaker } from '@colyseus/core';
import type { AnimalRoom } from '../server/room';
import { createHost } from '../server/host';
import type { ForestState } from '../server/schema';
import type { PersonalState } from '../shared/protocol';

const host = createHost();
const rooms: { leave(): Promise<number> }[] = [];
beforeAll(async () => { await host.listen(2568, '127.0.0.1'); });
afterAll(async () => { await Promise.all(rooms.map(r => r.leave())); await host.gracefullyShutdown(false); });
describe('Colyseus real', () => {
  it('preserva reserva enquanto navegador prepara conexão', async () => {
    const response = await fetch('http://127.0.0.1:2568/matchmake/joinOrCreate/forest', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: 'Reserva' }) });
    const reservation = await response.json();
    await new Promise(resolve => setTimeout(resolve, 250));
    const room = await new Client('ws://127.0.0.1:2568').consumeSeatReservation<ForestState>(reservation); rooms.push(room); room.onMessage('personal', () => {}); room.onMessage('effects', () => {});
    await vi.waitFor(() => expect(room.state.actors?.length).toBe(68), { timeout: 5000 });
  });
  it('sincroniza 68 animais entre clientes sem revelar missões', async () => {
    const client = new Client('ws://127.0.0.1:2568');
    const a = await client.joinOrCreate('forest', { name: 'Alice' }); rooms.push(a);
    const b = await client.joinById(a.roomId, { name: 'Bob' }); rooms.push(b);
    const ownA = await new Promise<PersonalState>(resolve => a.onMessage('personal', resolve));
    const ownB = await new Promise<PersonalState>(resolve => b.onMessage('personal', resolve));
    await vi.waitFor(() => { expect(a.state.actors?.length).toBe(68); expect(b.state.actors?.length).toBe(68); }, { timeout: 5000 });
    expect(ownA.actorId).not.toBe(ownB.actorId);
    expect(ownA.target).not.toHaveProperty('id');
    expect(a.state.toJSON()).not.toHaveProperty('missions');
    expect(a.state.actors[0]).not.toHaveProperty('bot');
    // Use a clear fixture lane: random spawn positions may face solid trees.
    const local = matchMaker.getLocalRoomById(a.roomId) as AnimalRoom;
    const actor = local.game.actors.find(p => p.id === ownA.actorId)!; actor.x = 0; actor.z = -4;
    await vi.waitFor(() => { const seen = a.state.actors.find((p: { id: string }) => p.id === ownA.actorId); expect(seen.x).toBeCloseTo(0); expect(seen.z).toBeCloseTo(-4); }, { timeout: 5000 });
    const x = 0;
    for (let seq = 1; seq <= 6; seq++) { a.send('input', { x: 1, z: 0, angle: 0, seq }); await new Promise(resolve => setTimeout(resolve, 40)); }
    await vi.waitFor(() => expect(a.state.actors.find((p: { id: string }) => p.id === ownA.actorId).x).toBeGreaterThan(x + .4), { timeout: 5000 });
    const seenA = a.state.actors.find((p: { id: string }) => p.id === ownA.actorId);
    const seenB = b.state.actors.find((p: { id: string }) => p.id === ownA.actorId);
    expect(seenA.x).toBeGreaterThan(x + .4);
    expect(seenB.x).toBeCloseTo(seenA.x, 1);
    a.reconnection.minUptime = 0;
    a.onMessage('effects', () => {}); b.onMessage('effects', () => {});
    const humans = b.state.humans;
    const reconnected = new Promise<void>(resolve => a.onReconnect.once(resolve));
    a.connection.close();
    await reconnected;
    await vi.waitFor(() => { expect(b.state.humans).toBe(humans); expect(a.state.humans).toBe(humans); }, { timeout: 5000 });
  });
});
