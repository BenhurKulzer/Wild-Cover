export interface Point { x: number; z: number }
export interface Obstacle extends Point { r: number; kind: 'tree' | 'rock' | 'water'; size: number }
export const WORLD_SIZE = 29;
export const EXTRACTIONS = [{ x: -22, z: 18, name: 'Clareira oeste' }, { x: 22, z: -18, name: 'Trilha leste' }];
export const TRANSMITTERS = [{ x: -16, z: -8 }, { x: 17, z: 15 }];
export const CACHES = [{ x: -9, z: 18 }, { x: 12, z: -15 }, { x: 20, z: 2 }];
export const SUPPLIES = [{ x: -20, z: 2 }, { x: 4, z: -22 }];
export const DELIVERY_PATH = [{ x: -8, z: -4 }, { x: 0, z: -11 }, { x: 8, z: -5 }, { x: 2, z: 1 }];
export function randomSource(seed: number): () => number {
  let t = seed >>> 0;
  return () => { t += 0x6D2B79F5; let v = Math.imul(t ^ t >>> 15, t | 1); v ^= v + Math.imul(v ^ v >>> 7, v | 61); return ((v ^ v >>> 14) >>> 0) / 4294967296; };
}
const random = randomSource(817);
const reserved = [...EXTRACTIONS, ...TRANSMITTERS, ...CACHES, ...SUPPLIES, ...DELIVERY_PATH, { x: 0, z: 5 }];
export const OBSTACLES: Obstacle[] = [{ x: 10, z: 7, r: 5.2, size: 5.2, kind: 'water' }];
for (let i = 0; i < 125; i++) {
  const x = (random() - .5) * 56, z = (random() - .5) * 56;
  if (reserved.some(p => Math.hypot(x - p.x, z - p.z) < 3.5) || Math.hypot(x - 10, z - 7) < 8) continue;
  const size = .8 + random() * .9;
  OBSTACLES.push({ x, z, r: i % 7 === 0 ? size * .8 : .48, kind: i % 7 === 0 ? 'rock' : 'tree', size });
}
export function walkable(x: number, z: number, radius = .42): boolean {
  return Math.abs(x) < WORLD_SIZE - radius && Math.abs(z) < WORLD_SIZE - radius && !OBSTACLES.some(o => Math.hypot(x - o.x, z - o.z) < o.r + radius);
}
export function move(p: Point, dx: number, dz: number): Point {
  let x = p.x, z = p.z;
  if (walkable(x + dx, z)) x += dx;
  if (walkable(x, z + dz)) z += dz;
  return { x, z };
}
export function clearLine(a: Point, b: Point): boolean {
  const dx = b.x - a.x, dz = b.z - a.z, length2 = dx * dx + dz * dz;
  return !OBSTACLES.some(o => {
    if (o.kind === 'water') return false;
    const t = Math.max(0, Math.min(1, ((o.x - a.x) * dx + (o.z - a.z) * dz) / (length2 || 1)));
    return Math.hypot(a.x + dx * t - o.x, a.z + dz * t - o.z) < o.r;
  });
}
// Navigation graph uses coarse waypoints; smoothing skips unobstructed nodes.
export function pathTo(start: Point, goal: Point): Point[] {
  const visible = (a: Point, b: Point) => {
    const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) * 2);
    for (let i = 1; i <= n; i++) if (!walkable(a.x + (b.x - a.x) * i / n, a.z + (b.z - a.z) * i / n)) return false;
    return true;
  };
  if (visible(start, goal)) return [goal];
  const step = 2, half = 14, width = 29;
  const key = (x: number, z: number) => (z + half) * width + x + half;
  const point = (k: number) => ({ x: (k % width - half) * step, z: (Math.floor(k / width) - half) * step });
  const from = key(Math.max(-half, Math.min(half, Math.round(start.x / step))), Math.max(-half, Math.min(half, Math.round(start.z / step))));
  const to = key(Math.max(-half, Math.min(half, Math.round(goal.x / step))), Math.max(-half, Math.min(half, Math.round(goal.z / step))));
  const open = [from], costs = new Map([[from, 0]]), parents = new Map<number, number>();
  let iterations = 0;
  while (open.length && iterations++ < 850) {
    open.sort((a, b) => costs.get(b)! + Math.hypot(point(b).x - goal.x, point(b).z - goal.z) - costs.get(a)! - Math.hypot(point(a).x - goal.x, point(a).z - goal.z));
    const current = open.pop()!;
    if (current === to) {
      const route = [goal]; let k = current;
      while (k !== from) { route.unshift(point(k)); k = parents.get(k)!; }
      while (route.length > 1 && visible(start, route[1])) route.shift();
      return route;
    }
    const p = point(current);
    for (const [dx, dz] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) {
      const q = { x: p.x + dx, z: p.z + dz };
      if (!walkable(q.x, q.z) || !visible(p, q)) continue;
      const next = key(q.x / step, q.z / step), cost = costs.get(current)! + step;
      if (cost >= (costs.get(next) ?? Infinity)) continue;
      costs.set(next, cost); parents.set(next, current); open.push(next);
    }
  }
  return [goal];
}
