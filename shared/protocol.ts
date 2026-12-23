export const RULES = { agents: 8, animals: 60, prepare: 30, round: 360, results: 10, speed: 4, sprint: 6.4, hp: 100, damage: 40, fireInterval: .4, magazine: 6, reserve: 12, reload: 2, extract: 20, reconnect: 15 } as const;
export type Species = 'rabbit' | 'fox' | 'raccoon';
export type Phase = 'preparing' | 'active' | 'results';
export type Action = 'idle' | 'walk' | 'eat' | 'flee' | 'shoot' | 'sniff' | 'reload' | 'hack' | 'search' | 'supply';
export interface Appearance { species: Species; color: number; accessory: number }
export interface PublicActor extends Appearance { id: string; x: number; z: number; angle: number; action: Action; alive: boolean }
export interface InputCommand { x: number; z: number; angle: number; seq: number; sprint?: boolean; interact?: boolean; shoot?: boolean; reload?: boolean }
export type MissionKind = 'delivery' | 'transmitter' | 'cache';
export interface Mission { kind: MissionKind; title: string; x: number; z: number; done: boolean; duration: number }
export interface PersonalState {
  actorId: string; position: { x: number; z: number } | null; name: string; spectating: boolean; hp: number; ammo: number; reserve: number; reload: number;
  intel: number; missions: Mission[]; target: Appearance | null; extracting: number; interaction: number;
  interactionLabel: string; hint: string; ack: number; stamina: number;
}
export interface Alert { x: number; z: number; kind: 'shot' | 'extraction'; until: number }
export interface PublicSnapshot { actors: PublicActor[]; phase: Phase; remaining: number; round: number; humans: number; alive: number; winner: string; reason: string; alerts: Alert[]; time: number }
export interface Effect { kind: 'shot' | 'intel' | 'hit' | 'impact'; x: number; z: number; endX?: number; endZ?: number; angle?: number; actorId?: string; shooterId?: string; damage?: number; eliminated?: boolean }
export const SPECIES_NAMES: Record<Species, string> = { rabbit: 'Coelho', fox: 'Raposa', raccoon: 'Guaxinim' };
export const COLOR_NAMES = ['areia', 'cinza', 'caramelo'];
export const ACCESSORY_NAMES = ['lenço verde', 'lenço vermelho', 'lenço amarelo'];
