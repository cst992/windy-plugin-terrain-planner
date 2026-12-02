// A diagnostic comparison only, not an accuracy or safety test.
export function referenceDifference(meters:number, referenceFt:unknown):number|null {
    if (!Number.isFinite(meters) || typeof referenceFt !== 'number' || !Number.isFinite(referenceFt)) return null;
    return Math.round(meters/0.3048-referenceFt);
}
