import { Client } from '@colyseus/sdk';
import { matchMaker } from '@colyseus/core';
import { monitorEventLoopDelay } from 'node:perf_hooks';
import { createHost } from '../server/host.js';
import type { AnimalRoom } from '../server/room.js';
// Isolated harness accelerates preparation, never a public deployment.
process.env.E2E = '1';
const host = createHost();
await host.listen(2570, '127.0.0.1');
const reports = [];
try {
  for (const humanCount of [1, 8]) {
    const client = new Client('ws://127.0.0.1:2570');
    const first = await client.create('forest', { name: 'Carga 1' });
    const clients = [first];
    for (let i = 1; i < humanCount; i++) clients.push(await client.joinById(first.roomId, { name: `Carga ${i + 1}` }));
    let bytes = 0;
    for (const room of clients) {
      room.onMessage('personal', () => {}); room.onMessage('effects', () => {});
      const events = room.connection.events, original = events.onmessage;
      events.onmessage = event => { const data = event.data ?? event; bytes += data.byteLength ?? data.length ?? 0; return original?.(event); };
    }
    const local = matchMaker.getLocalRoomById(first.roomId) as AnimalRoom;
    const timings: number[] = [], tick = local.game.tick.bind(local.game);
    local.game.tick = delta => { const start = performance.now(); tick(delta); timings.push(performance.now() - start); };
    const delay = monitorEventLoopDelay({ resolution: 10 }); delay.enable();
    let seq = 0;
    const interval = setInterval(() => {
      seq++;
      clients.forEach((room, i) => room.send('input', { x: Math.sin(seq / 90 + i), z: Math.cos(seq / 90 + i), angle: seq / 30, seq }));
    }, 1000 / 30);
    const startCPU = process.cpuUsage(), started = performance.now();
    await new Promise(resolve => setTimeout(resolve, 12000));
    clearInterval(interval); delay.disable();
    const elapsed = (performance.now() - started) / 1000, cpu = process.cpuUsage(startCPU);
    timings.sort((a, b) => a - b);
    reports.push({ humans: humanCount, agentBots: 8 - humanCount, animals: 60, totalEntities: first.state.actors.length,
      durationSeconds: Number(elapsed.toFixed(2)), ticks: timings.length,
      tickMeanMs: Number((timings.reduce((a, b) => a + b, 0) / timings.length).toFixed(3)),
      tickP95Ms: Number(timings[Math.floor(timings.length * .95)].toFixed(3)),
      eventLoopP95Ms: Number((delay.percentile(95) / 1e6).toFixed(2)),
      processCPUPercentOfOneCore: Number(((cpu.user + cpu.system) / 1e6 / elapsed * 100).toFixed(1)),
      rssMB: Number((process.memoryUsage().rss / 1024 ** 2).toFixed(1)),
      receivedWebSocketPayloadKBPerSecond: Number((bytes / elapsed / 1024).toFixed(1)),
    });
    await Promise.all(clients.map(room => room.leave()));
    await new Promise(resolve => setTimeout(resolve, 200));
  }
  console.log(JSON.stringify({ runtime: process.version, platform: `${process.platform}/${process.arch}`, note: 'Local Node process includes server and synthetic clients. WebSocket payload excludes frame/TCP/TLS overhead. Accelerated preparation only.', reports }, null, 2));
} finally { await host.gracefullyShutdown(false); }
