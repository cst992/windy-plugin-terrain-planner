import { chooseGrid, cellMeters, pixelAt, DEFAULT_DETAIL, validDetail, type Detail } from './detail';
import { computeShade, shadeChannel, DEFAULT_SHADE, validShade } from './hillshade';
import { map, layerOrder, isGlobeActive } from '@windy/map';
import { loadOceanMask } from './waterMask';
import { SIZE, COLORS, decode, band, lonAt, latAt, DEFAULT_BANDS, validBands, type Bands } from './terrainMath';

type Tile = {x:number;y:number;z:number;key:string};
type Pixels = Float32Array;
type Data = {pixels:Pixels; ocean:Uint8Array|null; maskFailed:boolean; loadedAt:number};
const SOURCE='https://s3.amazonaws.com/elevation-tiles-prod/terrarium';
const cache = new Map<string, Data>();
const pending = new Map<string, Promise<Data>>();
function load(tile:Tile):Promise<Data> {
    const hit=cache.get(tile.key); if(hit&&(!hit.maskFailed||Date.now()-hit.loadedAt<30000)){cache.delete(tile.key);cache.set(tile.key,hit);return Promise.resolve(hit);}
    const previous=pending.get(tile.key); if(previous) return previous;
    const request=new Promise<Pixels>((resolve,reject)=>{
        const image=new Image();
        image.crossOrigin='anonymous';
        const timer=setTimeout(()=>{image.onload=null;image.onerror=null;image.src='';reject(new Error('Tile timeout'));},12000);
        image.onerror=()=>{clearTimeout(timer);reject(new Error('Tile unavailable / CORS'));};
        image.onload=()=>{
            clearTimeout(timer);
            try {
                if(image.naturalWidth!==SIZE||image.naturalHeight!==SIZE) throw new Error('Unexpected tile size');
                const c=document.createElement('canvas');c.width=c.height=SIZE;
                const ctx=c.getContext('2d');if(!ctx)throw new Error('No canvas');
                ctx.drawImage(image,0,0);
                const rgba=ctx.getImageData(0,0,SIZE,SIZE).data;
                const out=new Float32Array(SIZE*SIZE);
                for(let i=0;i<out.length;i++)out[i]=decode(rgba[4*i],rgba[4*i+1],rgba[4*i+2],rgba[4*i+3]);
                resolve(out);
            }catch(err){reject(err);}
        };
        image.src=`${SOURCE}/${tile.z}/${tile.x}/${tile.y}.png`;
    }).then(async pixels=>{
        let ocean:Uint8Array|null=null,maskFailed=false;
        if(pixels.some(v=>Number.isFinite(v)&&v<=0)){try{ocean=await loadOceanMask(tile.z,tile.x,tile.y);}catch(e){maskFailed=true;console.warn('Ocean mask',tile.key,e);}}
        const data={pixels,ocean,maskFailed,loadedAt:Date.now()};cache.set(tile.key,data);
        if(cache.size>160){const key=cache.keys().next().value;if(key!==undefined)cache.delete(key);}
        return data;
    }).finally(()=>pending.delete(tile.key));
    pending.set(tile.key,request); return request;
}
const shadeCache = new WeakMap<Data, Float32Array>();
function render(data:Data|null,alt:number, thresholds:Bands,tile:Tile,strength:number):string {
    let shades = data && strength > 0 ? shadeCache.get(data) : undefined;
    if(data && strength > 0 && !shades){shades=computeShade(data.pixels,tile.y,tile.z);shadeCache.set(data,shades);}
    const c=document.createElement('canvas');c.width=c.height=SIZE;
    const ctx=c.getContext('2d');if(!ctx)throw new Error('No canvas');
    const img=ctx.createImageData(SIZE,SIZE);
    for(let i=0;i<SIZE*SIZE;i++){
        const offset=i*4;
        const elevation=data?.pixels[i]??NaN;
        if(data?.ocean?.[i]===1 && Number.isFinite(elevation) && elevation<=0)continue;
        const b=band(elevation,alt,thresholds);
        if(b<0){const shade=((i%SIZE+Math.floor(i/SIZE))%12<3)?55:165;img.data[offset]=img.data[offset+1]=img.data[offset+2]=shade;}
        else {const color=COLORS[b];const light=shades?.[i]??0;img.data[offset]=shadeChannel(color[0],light,strength);img.data[offset+1]=shadeChannel(color[1],light,strength);img.data[offset+2]=shadeChannel(color[2],light,strength);}
        img.data[offset+3]=255;
    }
    ctx.putImageData(img,0,0);return c.toDataURL('image/png');
}
export type PointSample={lat:number;lon:number;z:number|null;meters:number|null;kind:'terrain'|'ocean'|'unknown';cell:number|null};
export function createTerrain(onStatus:(message:string)=>void,onPoint?:(point:PointSample)=>void){
    let active=true, enabled=true, altitude=1500, opacity=.65, generation=0;
    let thresholds:Bands={...DEFAULT_BANDS};
    let strength=DEFAULT_SHADE;
    let detail:Detail=DEFAULT_DETAIL;
    let armed=false;
    let timer:ReturnType<typeof setTimeout>|undefined;
    type Entry={layer:any;data:Data|null;alt:number;tile:Tile};
    const overlays=new Map<string,Entry>();
    function remove(key:string){const e=overlays.get(key);if(e){try{e.layer.remove();}catch(err){console.warn('Terrain remove',err);}overlays.delete(key);}}
    function clear(){for(const key of [...overlays.keys()])remove(key);}
    function invalidate(){generation++;clearTimeout(timer);}
    function startMove(){invalidate();if(active&&enabled)onStatus('Moving · coverage may be partial');}
    function schedule(){
        invalidate();
        if(!active||!enabled){clear();onStatus('Terrain OFF');return;}
        onStatus(overlays.size?'Updating · previous view':'Loading terrain…');
        const id=generation;timer=setTimeout(()=>{void update(id);},80);
    }
    function add(tile:Tile,data:Data|null){
        const sw:[number,number]=[latAt(tile.y+1,tile.z),lonAt(tile.x,tile.z)];
        const ne:[number,number]=[latAt(tile.y,tile.z),lonAt(tile.x+1,tile.z)];
        const layer=new L.ImageOverlay(render(data,altitude,thresholds,tile,strength),L.latLngBounds(sw,ne),{opacity,interactive:false,...(typeof layerOrder?.TOPO_MAP === 'number'
    ? { zIndex: layerOrder.TOPO_MAP + 1 }
    : {})});
        layer.addTo(map);overlays.set(tile.key,{layer,data,alt:altitude,tile});
    }
    async function update(id:number){
        const valid=()=>active&&enabled&&id===generation;
        if(!valid())return;
        try{
            if(isGlobeActive()){clear();onStatus('Use 2D map');return;}
            const zoom=map.getZoom();if(zoom<8){clear();onStatus('Zoom in to level 8 or closer');return;}
            const bounds=map.getBounds();
            const west=bounds.getWest(),east=bounds.getEast(),north=bounds.getNorth(),south=bounds.getSouth();
            if(![west,east,north,south].every(Number.isFinite)||west < -180||east>180||east<west||north>85||south< -85){clear();onStatus('View outside test coverage');return;}
            // Bound the number of decoded/rendered tiles, especially on small screens.
            const small=typeof matchMedia==='function'&&matchMedia('(max-width: 800px), (pointer: coarse)').matches;
            const grid=chooseGrid(zoom,west,east,north,south,detail,small?32:64);
            if(!grid){clear();onStatus('Zoom in · view too wide');return;}
            const {z,x0,x1,y0,y1,target}=grid;
            const cell=Math.round(cellMeters((north+south)/2,z));
            const tiles:Tile[]=[];
            for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)tiles.push({x,y,z,key:`${z}/${x}/${y}`});
            // Center-first loading. Retain existing overlays at the same altitude.
            const cx=(x0+x1)/2,cy=(y0+y1)/2;
            tiles.sort((a,b)=>(a.x-cx)**2+(a.y-cy)**2-(b.x-cx)**2-(b.y-cy)**2);
            const wanted=new Set(tiles.map(t=>t.key));
            const changingZoom=[...overlays.values()].some(e=>e.tile.z!==z);
            if(!changingZoom)for(const k of [...overlays.keys()])if(!wanted.has(k))remove(k);
            const staged=new Map<string,{tile:Tile;data:Data|null}>();
            let done=0,failed=0,maskFailed=0,next=0;
            const report=()=>onStatus(`${done}/${tiles.length} tiles · z${z}${changingZoom?' · previous zoom':''}${failed?' · DEM missing':''}${maskFailed?' · coast missing':''}`);
            const worker=async()=>{
                while(valid()&&next<tiles.length){
                    const tile=tiles[next++];const existing=overlays.get(tile.key);let data:Data|null=null;
                    if(existing?.data&&!existing.data.maskFailed)data=existing.data;
                    else try{data=await load(tile);}catch(e){console.warn('Terrain tile',tile.key,e);}
                    if(!valid())return;
                    if(!data)failed++;if(data?.maskFailed)maskFailed++;
                    if(changingZoom)staged.set(tile.key,{tile,data});
                    else if(!existing||existing.data!==data||existing.alt!==altitude){remove(tile.key);add(tile,data);}
                    done++;report();
                }
            };
            await Promise.all(Array.from({length:Math.min(6,tiles.length)},()=>worker()));
            if(!valid())return;
            if(changingZoom){clear();for(const {tile,data} of staged.values())add(tile,data);}
            onStatus(failed||maskFailed?`PARTIAL · DEM ${failed} / coast ${maskFailed} missing`:`DEM z${z} · ~${cell} m grid${z<target?" · capped":""}`);
        }catch(e){if(valid()){clear();onStatus('Terrain error · see console (F12)');console.error('Terrain Planner',e);}}
    }
    function sampleClick(e:{latlng?:{lat:number;lng:number}}){
        if(!armed||!active||!enabled||!e.latlng)return;
        armed=false;
        const {lat,lng:lon}=e.latlng;
        const result:PointSample={lat,lon,z:null,meters:null,kind:'unknown',cell:null};
        // Sample the actual displayed raster, not an unrelated or interpolated API value.
        const levels=[...new Set([...overlays.values()].map(v=>v.tile.z))].sort((a,b)=>b-a);
        if(!isGlobeActive())for(const z of levels){
            const p=pixelAt(lat,lon,z);if(!p)continue;
            const entry=overlays.get(`${z}/${p.x}/${p.y}`);if(!entry)continue;
            result.z=z;result.cell=Math.round(cellMeters(lat,z));
            const value=entry.data?.pixels[p.index]??NaN;
            if(entry.data?.ocean?.[p.index]===1&&Number.isFinite(value)&&value<=0)result.kind='ocean';
            else if(Number.isFinite(value)&&value>0&&value<=9000){result.kind='terrain';result.meters=value;}
            break;
        }
        onPoint?.(result);
    }
    map.on('click',sampleClick);
    map.on('movestart',startMove);map.on('zoomstart',startMove);
    map.on('moveend',schedule);map.on('zoomend',schedule);
    return {
        update(a:number,o:number,en:boolean,bands:Bands=DEFAULT_BANDS,shade:number=DEFAULT_SHADE,quality:Detail=DEFAULT_DETAIL){
            const nextBands=validBands(bands.orange,bands.yellow)?bands:DEFAULT_BANDS;
            const nextShade=validShade(shade)?shade:DEFAULT_SHADE;
            const nextDetail=validDetail(quality)?quality:DEFAULT_DETAIL;
            const detailChanged=nextDetail!==detail;detail=nextDetail;
            const changed=nextShade!==strength || a!==altitude || nextBands.orange!==thresholds.orange || nextBands.yellow!==thresholds.yellow, toggled=en!==enabled;
            thresholds={...nextBands};strength=nextShade;
            altitude=a;opacity=o;enabled=en;
            if(!en){armed=false;invalidate();clear();onStatus('Terrain OFF');return;}
            if(changed){
                // Recolour from RAM, without displaying previous-altitude colours as current.
                const old=[...overlays.values()];clear();
                for(const e of old)add(e.tile,e.data);
            }else for(const e of overlays.values())e.layer.setOpacity(opacity);
            if(changed||detailChanged||toggled||!overlays.size)schedule();
        },
        armPoint(value:boolean){armed=active&&enabled&&value;},
        refresh:schedule,
        destroy(){active=false;invalidate();clear();map.off('click',sampleClick);map.off('movestart',startMove);map.off('zoomstart',startMove);map.off('moveend',schedule);map.off('zoomend',schedule);}
    };
}
