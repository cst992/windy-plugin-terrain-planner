export const SIZE = 256;
export const COLORS = [[217,52,56],[232,135,49],[230,203,67],[74,154,96]];
export function decode(r:number,g:number,b:number,a:number):number {
    return a !== 255 || r === 0 ? NaN : r*256+g+b/256-32768;
}
export type Bands = {orange:number; yellow:number};
export const DEFAULT_BANDS: Bands = {orange:500,yellow:1000};
export function validBands(orange:unknown,yellow:unknown):boolean {
    return typeof orange === 'number' && typeof yellow === 'number' &&
        Number.isInteger(orange) && Number.isInteger(yellow) &&
        orange >= 100 && orange < yellow && yellow <= 10000 &&
        orange % 100 === 0 && yellow % 100 === 0;
}
// Non-positive terrain without confirmed ocean remains unclassified.
export function band(elevationM:number, altitudeFt:number, thresholds:Bands=DEFAULT_BANDS):number {
    if (!Number.isFinite(elevationM) || elevationM <= 0 || elevationM > 9000) return -1;
    const delta = altitudeFt - elevationM/0.3048;
    return delta <= 0 ? 0 : delta <= thresholds.orange ? 1 : delta <= thresholds.yellow ? 2 : 3;
}
export function tileX(lon:number,z:number):number { return (lon+180)/360*2**z; }
export function tileY(lat:number,z:number):number {
    const rad=Math.max(-85.05112878,Math.min(85.05112878,lat))*Math.PI/180;
    return (1-Math.asinh(Math.tan(rad))/Math.PI)/2*2**z;
}
export function lonAt(x:number,z:number):number { return x/2**z*360-180; }
export function latAt(y:number,z:number):number { return Math.atan(Math.sinh(Math.PI*(1-2*y/2**z)))*180/Math.PI; }
