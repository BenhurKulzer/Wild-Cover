import { Client, type Room } from '@colyseus/sdk';
import type { Effect, InputCommand, PersonalState, PublicSnapshot, Species } from '../shared/protocol';
export interface NetworkHooks {
  snapshot: (snapshot: PublicSnapshot) => void;
  personal: (state: PersonalState) => void;
  effects: (events: Effect[]) => void;
  status: (status: string) => void;
  left: () => void;
}
export class Network {
  room: Room | null = null;
  private client: Client;
  constructor(private hooks: NetworkHooks) {
    const endpoint = import.meta.env.VITE_SERVER_URL || `${location.protocol === 'https:' ? 'wss:' : 'ws:'}//${location.host}${import.meta.env.DEV ? '/api' : ''}`;
    this.client = new Client(endpoint);
  }
  async connect(name: string, roomId?: string, species?: Species) {
    this.hooks.status('Conectando à floresta…');
    const room = roomId ? await this.client.joinById(roomId, { name, species }) : await this.client.joinOrCreate('forest', { name, species });
    this.room = room;
    room.onStateChange(state => this.hooks.snapshot(state.toJSON() as PublicSnapshot));
    room.onMessage('personal', (state: PersonalState) => this.hooks.personal(state));
    room.onMessage('effects', (events: Effect[]) => this.hooks.effects(events));
    room.onDrop(() => this.hooks.status('Reconectando à operação…'));
    room.onReconnect(() => this.hooks.status('Conexão restabelecida.'));
    room.onError((_code, message) => this.hooks.status(message || 'Conexão interrompida. Tente novamente.'));
    room.onLeave(() => { this.room = null; this.hooks.left(); });
    this.hooks.status('');
    return room.roomId;
  }
  send(input: InputCommand) { if (this.room?.connection.isOpen) this.room.send('input', input); }
  async leave() { await this.room?.leave(); this.room = null; }
}
