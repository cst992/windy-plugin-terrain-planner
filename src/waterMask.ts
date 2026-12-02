// Minimal MVT reader, limited to the OpenMapTiles water/ocean polygon layer.
// OSM-derived coastline via OpenFreeMap; no inference from negative elevation.
const TILEJSON='https://tiles.openfreemap.org/planet/latest';
let templatePromise:Promise<string>|null=null;
const decoder=new TextDecoder();
type Field={id:number;wire:number;value:number|Uint8Array};
function varint(b:Uint8Array,p:{i:number}):number {
    let v=0,m=1;
    for(let n=0;n<10;n++){if(p.i>=b.length)throw Error('Truncated MVT');const a=b[p.i++];v+=(a&127)*m;if(a<128)return v;m*=128;}
    throw Error('Invalid MVT varint');
}
function fields(b:Uint8Array):Field[]{
    const p={i:0},out:Field[]=[];
    while(p.i<b.length){const tag=varint(b,p),id=Math.floor(tag/8),wire=tag%8;if(!id)throw Error('Invalid MVT tag');
        if(wire===0)out.push({id,wire,value:varint(b,p)});
        else if(wire===2){const len=varint(b,p),end=p.i+len;if(end>b.length)throw Error('Truncated MVT field');out.push({id,wire,value:b.subarray(p.i,end)});p.i=end;}
        else if(wire===1||wire===5){p.i+=wire===1?8:4;if(p.i>b.length)throw Error('Truncated MVT fixed field');}
        else throw Error('Unsupported MVT wire');
    }return out;
}
const bytes=(f:Field)=>{if(!(f.value instanceof Uint8Array))throw Error('Expected MVT bytes');return f.value;};
function packed(f:Field):number[]{if(f.wire===0)return [f.value as number];const b=bytes(f),p={i:0},a:number[]=[];while(p.i<b.length)a.push(varint(b,p));return a;}
const zig=(n:number)=>n%2?-(n+1)/2:n/2;
export function oceanMask(data:Uint8Array,size=256):Uint8Array {
    const canvas=document.createElement('canvas');canvas.width=canvas.height=size;
    const ctx=canvas.getContext('2d');if(!ctx)throw Error('Canvas unavailable');
    ctx.fillStyle='#fff';
    for(const layer of fields(data).filter(f=>f.id===3)){
        const fs=fields(bytes(layer));const name=fs.find(f=>f.id===1);
        if(!name||decoder.decode(bytes(name))!=='water')continue;
        const extent=Number(fs.find(f=>f.id===5)?.value??4096);if(!Number.isFinite(extent)||extent<=0)throw Error('Invalid MVT extent');
        const keys=fs.filter(f=>f.id===3).map(f=>decoder.decode(bytes(f)));
        const values=fs.filter(f=>f.id===4).map(f=>{const s=fields(bytes(f)).find(v=>v.id===1);return s?decoder.decode(bytes(s)):'';});
        for(const feature of fs.filter(f=>f.id===2)){
            const ff=fields(bytes(feature));if(ff.find(f=>f.id===3)?.value!==3)continue;
            const tags=ff.filter(f=>f.id===2).flatMap(packed);let ocean=false;
            for(let i=0;i+1<tags.length;i+=2)if(keys[tags[i]]==='class'&&values[tags[i+1]]==='ocean')ocean=true;
            if(!ocean)continue;
            const geom=ff.filter(f=>f.id===4).flatMap(packed);let x=0,y=0,i=0;ctx.beginPath();
            while(i<geom.length){const cmd=geom[i++],op=cmd%8,count=Math.floor(cmd/8);if(!count)throw Error('Invalid MVT geometry');
                if(op===1||op===2){if(i+2*count>geom.length)throw Error('Truncated MVT geometry');for(let j=0;j<count;j++){x+=zig(geom[i++]);y+=zig(geom[i++]);if(op===1)ctx.moveTo(x*size/extent,y*size/extent);else ctx.lineTo(x*size/extent,y*size/extent);}}
                else if(op===7){for(let j=0;j<count;j++)ctx.closePath();}else throw Error('Unsupported MVT geometry');
            }ctx.fill('evenodd');
        }
    }
    const rgba=ctx.getImageData(0,0,size,size).data;const result=new Uint8Array(size*size);
    // Only fully covered ocean pixels: preserve uncertain coastal cells.
    for(let i=0;i<result.length;i++)result[i]=rgba[i*4+3]===255?1:0;
    return result;
}
async function get(url:string){const ctrl=new AbortController();const t=setTimeout(()=>ctrl.abort(),5000);try{const r=await fetch(url,{signal:ctrl.signal});if(!r.ok)throw Error(`Ocean HTTP ${r.status}`);return await r.arrayBuffer();}finally{clearTimeout(t);}}
function template():Promise<string>{if(!templatePromise){templatePromise=get(TILEJSON).then(b=>{const j=JSON.parse(decoder.decode(b));const u=j.tiles?.[0];if(typeof u!=='string'||!u.startsWith('https://')||!['{z}','{x}','{y}'].every(s=>u.includes(s)))throw Error('Invalid ocean TileJSON');return u;}).catch(e=>{templatePromise=null;throw e;});}return templatePromise;}
export async function loadOceanMask(z:number,x:number,y:number):Promise<Uint8Array>{const u=(await template()).replace('{z}',String(z)).replace('{x}',String(x)).replace('{y}',String(y));const b=new Uint8Array(await get(u));return oceanMask(b);}
