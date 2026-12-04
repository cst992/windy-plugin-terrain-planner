<script lang="ts">
    import config from './pluginConfig';
    import BrandLogo from './BrandLogo.svelte';
    import { isMobileOrTablet, isDesktop, target } from '@windy/rootScope';
    import { allowSupportLink } from './support';
    import { tap } from './tap';
    import { onMount, tick } from 'svelte';
    import { referenceDifference } from './validation';
    import { DEFAULT_DETAIL, validDetail, type Detail } from './detail';
    import { createTerrain, type PointSample } from './terrainLayer';
    import { DEFAULT_SHADE, validShade } from './hillshade';
    import { DEFAULT_BANDS, validBands, type Bands } from './terrainMath';
    let controller: ReturnType<typeof createTerrain> | null = null;
    let status = 'Starting terrain…';
    let enabled = false;
    let accepted = false;
    let safetyDialog:HTMLDialogElement;
    let aboutDialog: HTMLDialogElement;
    let showSupport = false;
    function checkSupport() {
        try {
            return allowSupportLink(target, isDesktop, isMobileOrTablet,
                window.location.protocol, window.location.hostname,
                navigator.userAgent, navigator.maxTouchPoints);
        } catch { return false; }
    }
    function openAbout() {
        showSupport = checkSupport();
        if (aboutDialog && !aboutDialog.open) {
            try { aboutDialog.showModal(); } catch { status = 'About unavailable on this browser'; }
        }
    }
    function aboutToSafety() { aboutDialog.close(); openSafety(); }
    let referenceFt:number|undefined = undefined;
    $: comparison = point?.kind === 'terrain' && point.meters !== null ? referenceDifference(point.meters, referenceFt) : null;
    function openSafety(){ if(safetyDialog && !safetyDialog.open) {try{safetyDialog.showModal();}catch{status='Open usage notice to enable terrain';}} }
    function acceptSafety(){ accepted=true;enabled=true;safetyDialog.close(); }
    function declineSafety(){ accepted=false;enabled=false;safetyDialog.close(); }
    function toggleTerrain(){if(!accepted){openSafety();return;}enabled=!enabled;}

    let opacity = 65;
    const MIN = 0;
    const MAX = 25000;
    const STEP = 500;
    let altitude = 1500;
    const STORAGE_KEY = 'windy-terrain-planner:bands:v1';
    let bands: Bands = {...DEFAULT_BANDS};
    let hillshade = DEFAULT_SHADE;
    let detail:Detail=DEFAULT_DETAIL;
    let draftDetail:Detail=detail;
    let pointArmed=false;
    let point:PointSample|null=null;
    let pointDialog:HTMLDialogElement;
    function togglePoint(){pointArmed=!pointArmed;controller?.armPoint(pointArmed);}
    function receivePoint(value:PointSample){pointArmed=false;referenceFt=undefined;point=value;if(pointDialog&&!pointDialog.open)pointDialog.showModal();}
    $: if(!enabled && pointArmed){pointArmed=false;controller?.armPoint(false);}
    let draftShade = hillshade;
    let draftOrange: number | undefined = bands.orange;
    let draftYellow: number | undefined = bands.yellow;
    let settingsDialog: HTMLDialogElement;
    let settingsError = '';
    $: draftValid = validBands(draftOrange, draftYellow);
    function openSettings() {
        draftDetail = detail;
        draftShade = hillshade;
        draftOrange = bands.orange;
        draftYellow = bands.yellow;
        settingsError = '';
        if (settingsDialog && !settingsDialog.open) {
            try { settingsDialog.showModal(); }
            catch { settingsError = 'Settings unavailable on this browser'; }
        }
    }
    function resetDraft() {
        draftDetail = DEFAULT_DETAIL;
        draftShade = DEFAULT_SHADE;
        draftOrange = DEFAULT_BANDS.orange;
        draftYellow = DEFAULT_BANDS.yellow;
    }
    function applySettings() {
        if (!validBands(draftOrange, draftYellow)) return;
        bands = {orange: Number(draftOrange), yellow: Number(draftYellow)};
        detail = validDetail(draftDetail)?draftDetail:DEFAULT_DETAIL;
        hillshade = validShade(draftShade) ? draftShade : DEFAULT_SHADE;
        try { localStorage.setItem(STORAGE_KEY, JSON.stringify({...bands,hillshade,detail})); } catch { /* optional persistence */ }
        settingsDialog.close();
    }
    function changeAltitude(delta: number) {
        altitude = Math.min(MAX, Math.max(MIN, altitude + delta));
    }
    onMount(() => {
        try {
            const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
            if (saved && validBands(saved.orange, saved.yellow)) bands = {orange:saved.orange, yellow:saved.yellow};
            if (saved && validDetail(saved.detail)) detail = saved.detail;
            if (saved && validShade(saved.hillshade)) hillshade = saved.hillshade;
        } catch { /* invalid or blocked storage: keep defaults */ }
        controller = createTerrain(message => status = message,receivePoint);
        controller.update(altitude, opacity / 100, false, bands, hillshade, detail);
        void tick().then(()=>{if(!accepted && safetyDialog?.isConnected)openSafety();});
        return () => { controller?.destroy(); controller = null; };
    });
    $: if (controller) controller.update(altitude, opacity / 100, enabled && accepted, bands, hillshade, detail);
    export const onopen = (_params: unknown) => {};
</script>

<div class="tp-panel" class:tp-touch={isMobileOrTablet} aria-label={config.title}>
    <div class="tp-header">
        <button type="button" class="tp-brand" aria-label="About Elevation Ruler" title="About Elevation Ruler" use:tap={openAbout}><span class="tp-brand-icon"><BrandLogo instance="header" /></span><strong>{config.title}</strong></button>
        <div class="tp-header-actions"><small>v{config.version}</small><button type="button" class="tp-gear tp-inspect" class:tp-armed={pointArmed} disabled={!enabled} aria-label="Inspect terrain point" title="Inspect terrain point" aria-pressed={pointArmed} use:tap={togglePoint}>⌖</button><button type="button" class="tp-gear" aria-label="Terrain settings" title="Terrain settings" use:tap={openSettings}>⚙</button></div>
    </div>
    <div class="tp-alt-row">
        <button type="button" aria-label="Decrease altitude by 500 feet" disabled={altitude <= MIN} use:tap={() => changeAltitude(-STEP)}>−</button>
        <div class="tp-alt" aria-live="polite">
            <strong>{altitude.toLocaleString('en-US')} ft</strong>
            <small>MSL · {Math.round(altitude * 0.3048).toLocaleString('en-US')} m</small>
        </div>
        <button type="button" aria-label="Increase altitude by 500 feet" disabled={altitude >= MAX} use:tap={() => changeAltitude(STEP)}>+</button>
    </div>
    <input class="tp-range" aria-label="Reference elevation in feet MSL" type="range" min={MIN} max={MAX} step={STEP} bind:value={altitude} />
    <div class="tp-bands" aria-label="Relative elevation bands in feet">
        <div><span class="tp-red"></span><span>≥ ALT</span></div>
        <div title="Orange: positive elevation difference up to the orange limit"><span class="tp-orange"></span><span>≤{bands.orange}′</span></div>
        <div title="Yellow: above orange limit, up to yellow limit"><span class="tp-yellow"></span><span>≤{bands.yellow}′</span></div>
        <div><span class="tp-green"></span><span>&gt;{bands.yellow}′</span></div>
    </div>
    <div class="tp-controls">
        <button type="button" class="tp-toggle" role="switch" aria-checked={enabled} aria-label="Terrain overlay" use:tap={toggleTerrain}><span class="tp-track" class:tp-on={enabled}><span class="tp-knob"></span></span><span>Terrain</span></button>
        <label class="tp-opacity">{opacity}% <input type="range" min="0" max="100" step="5" bind:value={opacity} aria-label="Terrain opacity" /></label>
    </div>
    <div class="tp-note" aria-live="polite">
        <div class="tp-status" title={status}>{pointArmed ? "Tap map to sample DEM · ⌖ cancel" : status}</div>
        <div class="tp-warning"><button type="button" class="tp-notice-link" use:tap={openSafety}>NOT FOR NAVIGATION · NO OBSTACLES ⓘ</button></div>
        <div class="tp-credits"><a href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md" target="_blank" rel="noopener noreferrer">Mapzen/AWS</a> · <a href="https://openfreemap.org/" target="_blank" rel="noopener noreferrer">OFM</a> · <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OSM</a></div>
        {#if settingsError}<div>{settingsError}</div>{/if}
    </div>
</div>

<dialog class="tp-settings" bind:this={settingsDialog} aria-labelledby="tp-settings-title">
    <div class="tp-settings-header"><strong id="tp-settings-title">Terrain settings</strong><button type="button" class="tp-close" aria-label="Close settings" on:click={() => settingsDialog.close()}>×</button></div>
    <p class="tp-settings-intro">Vertical difference: selected MSL altitude minus terrain elevation (ft).</p>
    <div class="tp-setting-row"><span class="tp-dot tp-red"></span><div><strong>Red</strong><small>Terrain at or above selected altitude (fixed)</small></div></div>
    <label class="tp-setting-row"><span class="tp-dot tp-orange"></span><div><strong>Orange limit (ft)</strong><small>Positive difference up to this limit</small></div><input type="number" min="100" max="9900" step="100" bind:value={draftOrange} /></label>
    <label class="tp-setting-row"><span class="tp-dot tp-yellow"></span><div><strong>Yellow limit (ft)</strong><small>Above orange, up to this limit</small></div><input type="number" min="200" max="10000" step="100" bind:value={draftYellow} /></label>
    <div class="tp-setting-row"><span class="tp-dot tp-green"></span><div><strong>Green</strong><small>Difference greater than yellow limit</small></div></div>
    {#if !draftValid}<p class="tp-error" role="alert">Use 100 ft steps: 100 ≤ orange &lt; yellow ≤ 10,000.</p>{/if}
    <div class="tp-shade">
        <div class="tp-shade-head"><strong>Hillshade</strong><button type="button" class="tp-shade-toggle" role="switch" aria-checked={draftShade > 0} on:click={() => draftShade = draftShade > 0 ? 0 : DEFAULT_SHADE}>{draftShade > 0 ? 'ON' : 'OFF'}</button></div>
        <label class="tp-shade-range"><span>Relief intensity · {draftShade}%</span><input type="range" min="0" max="100" step="5" bind:value={draftShade} /></label>
        <small>Visual relief only. Elevation bands remain unchanged.</small>
    </div>
    <label class="tp-setting-row tp-detail-row"><div><strong>Terrain detail</strong><small>More detail uses more tiles. Limited by view size and device.</small></div><select bind:value={draftDetail}><option value="standard">Standard</option><option value="auto">Auto</option><option value="high">High</option></select></label>
    <p class="tp-settings-intro">Grid spacing is not source accuracy. Gray hatch: unknown/unclassified. Confirmed ocean: transparent. Experimental visualization — not for navigation. No obstacle data.</p>
    <p class="tp-settings-intro">DEM: Mapzen/AWS · mixed sources; vertical datum not verified per tile. <button type="button" on:click={()=>{settingsDialog.close();openSafety();}}>Usage notice / TR</button> <button type="button" use:tap={()=>{settingsDialog.close();openAbout();}}>About</button></p>
    <div class="tp-settings-actions"><button type="button" on:click={resetDraft}>Defaults</button><button type="button" on:click={() => settingsDialog.close()}>Cancel</button><button type="button" class="tp-apply" disabled={!draftValid} on:click={applySettings}>Apply</button></div>
</dialog>

<dialog class="tp-settings tp-about" bind:this={aboutDialog} aria-labelledby="er-about-title">
    <div class="tp-settings-header"><strong id="er-about-title">About</strong><button type="button" class="tp-close" aria-label="Close about" use:tap={()=>aboutDialog.close()}>×</button></div>
    <div class="tp-about-brand"><div class="tp-about-logo"><BrandLogo instance="about" /></div><strong>{config.title}</strong><div class="tp-about-tagline">Your Altitude. Your Perspective.</div><small>Version {config.version} · Private beta · Free to use</small></div>
    <p>Elevation Ruler is an independent, experimental Windy plugin for exploring terrain relative to a reference elevation. Change the reference to reveal elevation bands, ridges and valleys in a new perspective.</p>
    <p>Features: adjustable color thresholds, shaded relief, terrain opacity, selectable detail and approximate point elevation estimates. Terrain data is not surveyed obstacle data; grid spacing does not establish accuracy.</p>
    <p class="tp-about-warning"><strong>NOT FOR NAVIGATION · NO OBSTACLE DATA</strong><br/>Not a navigation aid, flight planning or terrain avoidance system. Green does not indicate safe conditions. Data may be inaccurate, incomplete or unavailable.</p>
    <p><strong>Data &amp; attribution</strong><br/><a href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md" target="_blank" rel="noopener noreferrer">Mapzen/AWS terrain and source credits</a> · <a href="https://openfreemap.org/" target="_blank" rel="noopener noreferrer">OpenFreeMap</a> · <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap contributors</a>.</p>
    <p>Known issue: touch controls may respond slowly in the mobile weather radar view. The cause has not been confirmed.</p>
    <p>Independent project; not an official Windy product. No payment is required.</p>
    {#if showSupport}
        <div class="er-support">
            <p>If you enjoy Elevation Ruler, you can optionally support the project. All features remain free.</p>
            <a class="er-support-link" href="https://buymeacoffee.com/thinkernots" target="_blank" rel="noopener noreferrer" on:click={(event) => { if (!checkSupport()) { event.preventDefault(); showSupport = false; } }}>☕ Buy me a coffee</a>
        </div>
    {/if}
    <div class="tp-settings-actions"><button type="button" use:tap={aboutToSafety}>Usage &amp; liability / TR</button><button type="button" class="tp-apply" use:tap={()=>aboutDialog.close()}>Close</button></div>
</dialog>

<dialog class="tp-settings" bind:this={pointDialog} aria-label="Terrain point sample">
    <div class="tp-settings-header"><strong>Terrain point</strong><button type="button" class="tp-close" aria-label="Close point" on:click={()=>pointDialog.close()}>×</button></div>
    {#if point}
        <p class="tp-settings-intro">{point.lat.toFixed(6)}, {point.lon.toFixed(6)}</p>
        {#if point.kind==='terrain'&&point.meters!==null}
            <div class="tp-point-value">~{(Math.round(point.meters/0.3048/10)*10).toLocaleString('en-US')} ft</div>
            <p class="tp-settings-intro">~{Math.round(point.meters)} m · DEM estimate · vertical datum not verified</p>
            <div class="tp-compare"><strong>Reference comparison (optional)</strong>
            <p class="tp-settings-intro">For data quality checks only. Enter an independent surveyed elevation for the same location and vertical datum.</p>
            <label class="tp-setting-row"><div>Reference elevation (ft)</div><input type="number" step="any" bind:value={referenceFt} placeholder="ft" /></label>
            {#if comparison!==null}<p class="tp-settings-intro">DEM − reference: {comparison>0?'+':''}{comparison} ft (approx.)</p>{/if}
            <small>Diagnostic only: compare the same coordinates and compatible vertical datums. A single cell is not a surveyed point.</small></div>
        {:else if point.kind==='ocean'}<p>Ocean · no land elevation</p>
        {:else}<p>Unknown / no classified terrain data</p>{/if}
        {#if point.z!==null}<p class="tp-settings-intro">Displayed raster: z{point.z} · ~{point.cell} m grid. May be previous zoom while loading.</p>{/if}
    {/if}
    <p class="tp-settings-intro">Single raster cell, not maximum terrain or obstacle height. Not for navigation.</p>
    <div class="tp-settings-actions"><button type="button" on:click={()=>pointDialog.close()}>Close</button></div>
</dialog>

<dialog class="tp-settings tp-safety" bind:this={safetyDialog} aria-label="Safety and liability notice" on:cancel|preventDefault={declineSafety}>
    <div class="tp-settings-header"><strong>Usage notice / Kullanım uyarısı</strong></div>
    <h3>NOT FOR NAVIGATION</h3>
    <p>This experimental, uncertified tool is for general geographic visualization only. It is not a navigation aid, flight planning or terrain/obstacle avoidance system. Do not use it for flight decisions, minimum altitudes, route selection or obstacle clearance.</p>
    <p>Data may be inaccurate, incomplete, outdated or unavailable. Obstacles, wires and structures are not included as verified obstacle data. Green does not mean safe; transparent or missing areas do not mean clear terrain. Use official current aeronautical information and approved equipment.</p>
    <p>Provided AS IS, without warranties of accuracy, availability or fitness for any purpose. To the extent permitted by applicable law, the developers and contributors disclaim liability for losses, injury or damage arising from use or reliance. Nothing excludes liability that cannot lawfully be excluded.</p>
    <h3>SEYRÜSEFER AMAÇLI KULLANILMAZ</h3>
    <p>Bu deneysel, sertifikasız araç yalnızca genel coğrafi görselleştirme içindir. Seyrüsefer yardımcısı, uçuş planlama veya arazi/engel ikaz sistemi değildir. Uçuş kararları, asgari irtifa, rota seçimi veya engel açıklığı için kullanmayın.</p>
    <p>Veriler hatalı, eksik, eski veya erişilemez olabilir. Doğrulanmış yapay engel verisi yoktur. Yeşil güvenli anlamına gelmez; şeffaf veya eksik alanlar engelsiz kabul edilmemelidir. Güncel resmî havacılık bilgilerini ve onaylı sistemleri kullanın.</p>
    <p>Yazılım olduğu gibi, doğruluk, erişilebilirlik veya amaca uygunluk garantisi olmaksızın sunulur. Uygulanabilir hukukun izin verdiği ölçüde geliştiriciler ve katkıda bulunanlar kullanım veya güvenmeden doğan kayıp, zarar ve yaralanmalardan sorumluluk kabul etmez. Kanunen kaldırılamayan sorumluluklar saklıdır.</p>
    <div class="tp-settings-actions"><button type="button" on:click={declineSafety}>Decline / Reddet</button><button type="button" class="tp-apply" on:click={acceptSafety}>I understand / Anladım</button></div>
</dialog>

<style>
    .tp-panel { box-sizing: border-box; display: block; position: relative; width: 238px; max-height: min(174px, calc(100dvh - 100px)); overflow: auto; max-width: calc(100vw - 24px); padding: 6px 8px; background: #1a1f24; color: #fff; border: 1px solid #67717b; border-radius: 9px; font-family: system-ui, sans-serif; font-size: 12px; line-height: 1.2; box-shadow: 0 3px 14px #0005; }
    .tp-header, .tp-alt-row { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
    .tp-header { margin-bottom: 2px; }
    .tp-header small, .tp-alt small { color: #c5ced6; font-size: 11px; }
    .tp-alt { flex: 1; text-align: center; }
    .tp-alt strong { display: block; font-size: 21px; font-variant-numeric: tabular-nums; }
    .tp-alt small { display: block; }
    .tp-panel button { box-sizing: border-box; display: block; background: #3b4651; border: 1px solid #778592; border-radius: 7px; color: #fff; min-width: 32px; height: 32px; padding: 0; font-size: 24px; line-height: 1; cursor: pointer; }
    .tp-panel button:disabled { opacity: .35; cursor: default; }
    .tp-panel .tp-range { display: block; width: 100%; margin: 2px 0; height: 15px; accent-color: #e7e9ec; cursor: pointer; }
    .tp-bands { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 4px; text-align: center; font-size: 10px; color: #fff; background: transparent; }
    .tp-bands > div { display: block; background: transparent; min-width: 0; }
    .tp-bands span { display: block; color: #fff; white-space: nowrap; }
    .tp-bands .tp-red, .tp-bands .tp-orange, .tp-bands .tp-yellow, .tp-bands .tp-green { height: 5px; border-radius: 2px; margin-bottom: 2px; }
    .tp-red { background: #d93438; } .tp-orange { background: #e88731; } .tp-yellow { background: #e6cb43; } .tp-green { background: #4a9a60; }
    .tp-note { display:block; box-sizing:border-box; width:100%; max-width:100%; margin-top:2px; padding:0; text-align:center; color:#e7cba1; font-size:9px; line-height:1.15; white-space:normal; overflow-wrap:anywhere; }
    .tp-note div { display:block; width:100%; max-width:100%; white-space:normal; overflow-wrap:anywhere; line-height:1.15; }
    .tp-status { color:#fff; font-weight:600; }
    .tp-controls { display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:4px; margin-top:2px; font-size:11px; }
    .tp-panel .tp-toggle { display:inline-flex; align-items:center; gap:5px; background:transparent; border:0; padding:0; width:auto; min-width:0; height:20px; color:#fff; font-size:11px; }
    .tp-track { display:block; position:relative; width:34px; height:18px; border-radius:12px; background:#606971; flex:none; }
    .tp-track.tp-on { background:#2b9460; }
    .tp-knob { position:absolute; display:block; width:14px; height:14px; top:2px; left:2px; border-radius:50%; background:white; transition:transform .15s ease; }
    .tp-on .tp-knob { transform:translateX(16px); }
    .tp-opacity { display:flex; gap:4px; align-items:center; color:white; white-space:nowrap; }
    .tp-opacity input[type=range] { width:62px; margin:0; }
    .tp-note a { display:inline; white-space:normal; color:#e7cba1; text-decoration:underline; overflow-wrap:anywhere; }
    .tp-header-actions { display:flex; align-items:center; gap:5px; }
    .tp-panel .tp-gear { min-width:24px; width:24px; height:23px; font-size:16px; border:0; background:transparent; }
    .tp-note .tp-status { white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
    .tp-warning { font-weight:600; }
    .tp-settings { position:fixed; inset:0; margin:auto; box-sizing:border-box; width:min(340px,calc(100vw - 32px)); max-height:calc(100dvh - 32px); overflow:auto; padding:16px; border:1px solid #778592; border-radius:12px; background:#1a1f24; color:#fff; font:13px/1.4 system-ui,sans-serif; box-shadow:0 10px 40px #0009; text-align:left; }
    .tp-settings:not([open]) { display:none; }
    .tp-settings[open] { display:block; }
    .tp-settings::backdrop { background:rgba(0,0,0,.45); }
    .tp-settings-header { display:flex; align-items:center; justify-content:space-between; font-size:16px; }
    .tp-settings .tp-close { font-size:22px; padding:0 8px; min-width:28px; }
    .tp-settings-intro { display:block; white-space:normal; margin:9px 0; color:#c5ced6; font-size:11px; }
    .tp-setting-row { display:flex; gap:8px; align-items:center; padding:8px 0; border-bottom:1px solid #38424d; color:#fff; white-space:normal; }
    .tp-setting-row div { flex:1; min-width:0; }
    .tp-setting-row strong,.tp-setting-row small { display:block; white-space:normal; }
    .tp-setting-row small { font-size:10px; color:#c5ced6; }
    .tp-dot { width:11px; height:11px; flex:none; border-radius:3px; }
    .tp-setting-row input { box-sizing:border-box; flex:none; width:82px; height:34px; padding:3px 6px; color:#fff; background:#2f3943; border:1px solid #778592; border-radius:6px; font:14px system-ui,sans-serif; }
    .tp-settings-actions { display:flex; justify-content:space-between; gap:6px; }
    .tp-settings button { box-sizing:border-box; color:#fff; background:#3b4651; border:1px solid #778592; border-radius:6px; padding:7px 10px; cursor:pointer; font:inherit; }
    .tp-settings .tp-apply { background:#347e55; border-color:#5ba57b; }
    .tp-settings button:disabled { opacity:.4; cursor:default; }
    .tp-shade { display:block; padding:8px 0; border-bottom:1px solid #38424d; }
    .tp-shade-head,.tp-shade-range { display:flex; justify-content:space-between; align-items:center; gap:8px; white-space:normal; }
    .tp-settings .tp-shade-toggle[aria-checked="true"] { background:#347e55; }
    .tp-shade-range { margin:6px 0; font-size:11px; }
    .tp-shade-range input { width:105px; min-width:0; accent-color:#e7e9ec; }
    .tp-shade small { display:block; font-size:10px; color:#c5ced6; white-space:normal; }
    .tp-panel .tp-inspect.tp-armed {background:#347e55;}
    .tp-detail-row select {box-sizing:border-box;max-width:100px;color:#fff;background:#2f3943;border:1px solid #778592;border-radius:6px;padding:6px;font:12px system-ui,sans-serif;}
    .tp-point-value {font-size:25px;font-weight:700;}
    .tp-error { font-size:11px; color:#ffc18b; white-space:normal; }
    .tp-panel .tp-notice-link {display:inline;min-width:0;width:auto;height:auto;border:0;background:transparent;padding:0;font:inherit;color:inherit;text-decoration:underline;white-space:normal;line-height:1.15;}
    .tp-safety {width:min(480px,calc(100vw - 32px));}
    .tp-safety p,.tp-safety h3 {display:block;white-space:normal;overflow-wrap:anywhere;margin:9px 0;}
    .tp-safety h3 {color:#ffc18b;font-size:14px;}
    .tp-compare {border-top:1px solid #38424d;padding:8px 0;}
    .tp-compare small {display:block;color:#c5ced6;white-space:normal;}
    /* Windy small mobile layout: use its available width without increasing the host height. */
    .tp-panel.tp-touch {width:100%;max-width:100%;min-width:0; padding:6px 10px; margin:0;}
    .tp-panel.tp-touch .tp-alt-row {gap:12px;}
    .tp-panel.tp-touch .tp-alt-row button {min-width:38px;height:34px;}
    .tp-panel.tp-touch .tp-gear {min-width:32px;width:32px;height:28px;}
    .tp-panel.tp-touch .tp-header-actions {gap:3px;}
    .tp-panel.tp-touch .tp-range {appearance:none;-webkit-appearance:none; box-sizing:border-box; height:28px; margin:0; padding:0; background:transparent; border:0; border-radius:0; touch-action:pan-y;}
    .tp-panel.tp-touch .tp-range::-webkit-slider-runnable-track {height:9px;background:#c5ced6;border-radius:8px;}
    .tp-panel.tp-touch .tp-range::-webkit-slider-thumb {-webkit-appearance:none;appearance:none;width:24px;height:24px;margin-top:-7.5px;background:#e6ad2e;border:2px solid #f3d17b;border-radius:50%;box-shadow:0 1px 3px #0008;}
    .tp-panel.tp-touch .tp-range::-moz-range-track {height:9px;background:#c5ced6;border-radius:8px;}
    .tp-panel.tp-touch .tp-range::-moz-range-thumb {width:20px;height:20px;background:#e6ad2e;border:2px solid #f3d17b;border-radius:50%;}
    .tp-panel button {touch-action:manipulation; -webkit-tap-highlight-color:transparent;}
    .tp-panel.tp-touch .tp-opacity input[type=range] {width:90px;}
    .tp-panel.tp-touch .tp-toggle {height:24px;}
    .tp-panel.tp-touch .tp-note {margin-top:1px;}
    @media(max-height:500px) { .tp-settings { max-height:calc(100vh - 20px); } }
    /* Preserve the compact host layout; brand title opens About. */
    .tp-panel .tp-brand {display:flex;align-items:center;gap:4px;min-width:0;flex:1;width:auto;height:24px;padding:0;background:transparent;border:0;font:600 11px/1.1 system-ui,sans-serif;text-align:left;color:#fff;}
    .tp-brand strong {display:block;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
    .tp-brand-icon {display:block;flex:none;width:24px;}
    .tp-panel .tp-brand:focus-visible {outline:2px solid #e6cb43;outline-offset:1px;}
    .tp-panel.tp-touch .tp-brand {height:28px;font-size:12px;}
    .tp-about {width:min(400px,calc(100vw - 32px));}
    .tp-about-brand {display:flex;flex-direction:column;align-items:center;gap:5px;text-align:center;margin:12px 0;}
    .tp-about-logo {display:block;width:100%;max-width:280px;}
    .tp-about-brand strong {font-size:21px;letter-spacing:.2px;}
    .tp-about-tagline {font-size:13px;color:#c5ced6;}
    .tp-about-brand small {color:#c5ced6;font-size:11px;}
    .tp-about p {display:block;white-space:normal;overflow-wrap:anywhere;margin:10px 0;}
    .tp-about a {color:#e7cba1;text-decoration:underline;white-space:normal;}
    .tp-about-warning {color:#ffc18b;border-top:1px solid #38424d;border-bottom:1px solid #38424d;padding:8px 0;}
    .er-support {border-top:1px solid #38424d;margin:10px 0;padding:6px 0 4px;text-align:center;}
    .er-support p {color:#c5ced6;font-size:12px;margin:4px 0 9px;}
    .tp-about .er-support-link {display:flex;box-sizing:border-box;justify-content:center;align-items:center;min-height:40px;width:100%;padding:9px 12px;border-radius:7px;background:#ffdd00;color:#181818;text-decoration:none;font:700 14px/1.2 system-ui,sans-serif;cursor:pointer;}
    .tp-about .er-support-link:hover {background:#ffe653;}
    .tp-about .er-support-link:focus-visible {outline:2px solid #fff;outline-offset:3px;}
</style>
