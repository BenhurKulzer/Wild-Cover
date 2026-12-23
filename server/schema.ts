import { schema, t, type SchemaType } from '@colyseus/schema';
export const ActorState = schema({
  id: t.string(), species: t.string(), color: t.uint8(), accessory: t.uint8(),
  x: t.float32(), z: t.float32(), angle: t.float32(), action: t.string(), alive: t.boolean(),
});
export type ActorState = SchemaType<typeof ActorState>;
export const AlertState = schema({ x: t.float32(), z: t.float32(), kind: t.string(), until: t.float32() });
export const ForestState = schema({
  actors: t.array(ActorState), alerts: t.array(AlertState), phase: t.string(), remaining: t.float32(),
  round: t.uint16(), humans: t.uint8(), alive: t.uint8(), winner: t.string(), reason: t.string(), time: t.float32(),
});
export type ForestState = SchemaType<typeof ForestState>;
