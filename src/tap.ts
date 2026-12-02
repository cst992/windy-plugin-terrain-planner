// Touch/pen activation on the button itself; native click remains for mouse/keyboard.
// Never intercept range inputs, map gestures, or events outside this button.
export function tap(node: HTMLButtonElement, action: () => void) {
    let start: {id:number;x:number;y:number}|null = null;
    let lastTouch = -Infinity;
    const down = (e:PointerEvent) => {
        if (e.pointerType === 'mouse' || !e.isPrimary || node.disabled) return;
        start = {id:e.pointerId,x:e.clientX,y:e.clientY};
        e.stopPropagation();
    };
    const cancel = () => { start=null; };
    const up = (e:PointerEvent) => {
        if (!start || start.id !== e.pointerId) return;
        const p=start;start=null;
        const r=node.getBoundingClientRect();
        if (node.disabled || Math.hypot(e.clientX-p.x,e.clientY-p.y)>12 || e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom) return;
        lastTouch=performance.now();
        e.stopPropagation();
        action();
    };
    const click = (e:MouseEvent) => {
        if(node.disabled)return;
        e.stopPropagation();
        // A synthesized click may follow a successful touch pointerup.
        // Keyboard and assistive technology clicks (detail=0) remain available.
        if(e.detail!==0 && performance.now()-lastTouch<850){e.preventDefault();return;}
        action();
    };
    node.addEventListener('pointerdown',down,true);
    node.addEventListener('pointerup',up,true);
    node.addEventListener('pointercancel',cancel,true);
    node.addEventListener('lostpointercapture',cancel,true);
    node.addEventListener('click',click,true);
    return {update(next:()=>void){action=next;},destroy(){
        node.removeEventListener('pointerdown',down,true);
        node.removeEventListener('pointerup',up,true);
        node.removeEventListener('pointercancel',cancel,true);
        node.removeEventListener('lostpointercapture',cancel,true);
        node.removeEventListener('click',click,true);
    }};
}
