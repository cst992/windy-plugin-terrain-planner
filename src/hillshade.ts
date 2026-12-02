import { SIZE, latAt } from './terrainMath';
export const DEFAULT_SHADE = 65;
export function validShade(value: unknown): value is number {
    return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 100;
}
// Terrain normals, using physical pixel spacing at each latitude in Web Mercator.
// NW light, 45 degrees above horizon; no cast shadows. Invalid neighbours are not used.
export function computeShade(pixels: Float32Array, tileY: number, z: number): Float32Array {
    const out = new Float32Array(SIZE * SIZE);
    const valid = (v: number) => Number.isFinite(v) && v > 0 && v <= 9000;
    const base = Math.SQRT1_2;
    for (let y = 0; y < SIZE; y++) {
        const meters = 40075016.686 / (2 ** z * SIZE) * Math.cos(latAt(tileY + (y + .5) / SIZE, z) * Math.PI / 180);
        for (let x = 0; x < SIZE; x++) {
            const i = y * SIZE + x, c = pixels[i];
            if (!valid(c)) continue;
            const l = x > 0 ? pixels[i-1] : NaN, r = x < SIZE-1 ? pixels[i+1] : NaN;
            const n = y > 0 ? pixels[i-SIZE] : NaN, s = y < SIZE-1 ? pixels[i+SIZE] : NaN;
            // One-sided derivatives at tile edges; neutral if a direction has no valid neighbours.
            const dx = valid(l) && valid(r) ? (r-l)/(2*meters) : valid(r) ? (r-c)/meters : valid(l) ? (c-l)/meters : 0;
            const dy = valid(n) && valid(s) ? (s-n)/(2*meters) : valid(s) ? (s-c)/meters : valid(n) ? (c-n)/meters : 0;
            const illumination = Math.max(0, Math.min(1, (.5*dx + .5*dy + base) / Math.hypot(dx,dy,1)));
            // Bounded contrast; no effect on classification or the missing-data hatch.
            out[i] = Math.max(-.46, Math.min(.20, (illumination-base)*.75));
        }
    }
    return out;
}
export function shadeChannel(channel:number, shade:number, strength:number):number {
    return Math.max(0,Math.min(255,Math.round(channel*(1+shade*strength/100))));
}
