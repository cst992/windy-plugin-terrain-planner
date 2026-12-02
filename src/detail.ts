import { SIZE, tileX, tileY } from './terrainMath';
export type Detail = 'standard'|'auto'|'high';
export const DEFAULT_DETAIL:Detail='auto';
export const validDetail=(v:unknown):v is Detail=>v==='standard'||v==='auto'||v==='high';
export const cellMeters=(lat:number,z:number)=>40075016.686*Math.cos(lat*Math.PI/180)/(SIZE*2**z);
export function chooseGrid(zoom:number,west:number,east:number,north:number,south:number,detail:Detail,budget:number){
    const target=Math.min(detail==='standard'?13:14,Math.max(8,Math.floor(zoom)+(detail==='high'?2:detail==='auto'?1:0)));
    for(let z=target;z>=8;z--){
        const n=2**z,x0=Math.max(0,Math.floor(tileX(west,z))),x1=Math.min(n-1,Math.floor(tileX(east,z))),y0=Math.max(0,Math.floor(tileY(north,z))),y1=Math.min(n-1,Math.floor(tileY(south,z)));
        const count=(x1-x0+1)*(y1-y0+1);
        if(count>0&&count<=budget)return {z,x0,x1,y0,y1,count,target};
    }
    return null;
}
export function pixelAt(lat:number,lon:number,z:number){
    if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>85||lon< -180||lon>=180)return null;
    const fx=tileX(lon,z),fy=tileY(lat,z),x=Math.floor(fx),y=Math.floor(fy);
    return {x,y,index:Math.min(SIZE-1,Math.floor((fy-y)*SIZE))*SIZE+Math.min(SIZE-1,Math.floor((fx-x)*SIZE))};
}
