import express from 'express';
import { createServer } from 'node:http';
import { resolve } from 'node:path';
import { existsSync } from 'node:fs';
import { Server } from '@colyseus/core';
import { WebSocketTransport } from '@colyseus/ws-transport';
import { AnimalRoom } from './room.js';
export function createHost() {
  const app = express();
  app.get('/health', (_req, res) => res.json({ status: 'ok', game: 'Wild Cover' }));
  const root = resolve('dist/client');
  if (existsSync(root)) {
    app.use(express.static(root));
    app.get('/', (_req, res) => res.sendFile(resolve(root, 'index.html')));
  }
  const host = new Server({ greet: false, transport: new WebSocketTransport({ server: createServer(app), maxPayload: 2048 }) });
  host.define('forest', AnimalRoom);
  return host;
}
