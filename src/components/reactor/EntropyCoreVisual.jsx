import {useId} from 'react';

// Original vector game asset: machined containment rings, three removable
// armor sectors, a fractured singularity. Drawn in SVG for crisp mobile HUD
// and Atlas use; no external image, text, canvas timer or gameplay state.
export default function EntropyCoreVisual({broken=0,className=''}){
    const uid=useId(),stage=Math.min(3,broken);
    const color=['#f0aa68','#c1a0fa','#fb7f91','#9ce1ce'][stage];
    const g=name=>'url(#'+uid+name+')';
    return <svg viewBox="0 0 128 128" className={'rx-core-art '+className} data-rx-core-form={stage+1} aria-hidden="true" focusable="false" style={{'--core-color':color}}>
        <defs>
            <radialGradient id={uid+'halo'}><stop stopColor={color} stopOpacity=".44"/><stop offset="1" stopColor={color} stopOpacity="0"/></radialGradient>
            <radialGradient id={uid+'void'} cx=".38" cy=".35"><stop stopColor="#090c17"/><stop offset=".76" stopColor="#131222"/><stop offset=".93" stopColor={color}/><stop offset="1" stopColor="#090910"/></radialGradient>
            <linearGradient id={uid+'steel'} x1="0" x2="1" y1="0" y2="1"><stop stopColor="#d0d5df"/><stop offset=".18" stopColor="#657079"/><stop offset=".45" stopColor="#242937"/><stop offset=".7" stopColor="#10151d"/><stop offset="1" stopColor="#9094a4"/></linearGradient>
            <linearGradient id={uid+'rim'} x1="0" x2="1" y1="0" y2="1"><stop stopColor={color}/><stop offset=".5" stopColor="#292333"/><stop offset="1" stopColor={color}/></linearGradient>
        </defs>
        <circle cx="64" cy="64" r="63" fill={g('halo')}/>
        <circle cx="64" cy="64" r="52" fill="none" stroke="#1b202b" strokeWidth="9"/>
        <circle cx="64" cy="64" r="56" fill="none" stroke={g('rim')} strokeWidth="1.5" strokeDasharray="22 5 3 5"/>
        <circle cx="64" cy="64" r="47" fill="none" stroke="#8c94a3" strokeWidth=".8" opacity=".8"/>
        {Array.from({length:12},(_,i)=><g key={i} transform={'rotate('+(i*30)+' 64 64)'}><path d="M61 10h6l-1 5h-4z" fill={i%3===0?color:'#687482'}/><path d="M64 17v4" stroke="#86929f" strokeWidth=".9"/></g>)}
        {[0,1,2].map(i=><g key={i} transform={'rotate('+(i*120-60)+' 64 64)'} opacity={stage>i?.27:1}>
            {stage<=i?<><path d="M24 37 37 22 58 16 70 16 88 22 104 37 95 43 84 32 69 27 59 27 44 32 33 43Z" fill={g('steel')} stroke="#77848e" strokeWidth="1.2"/><path d="M37 32 58 23 70 23 91 32" fill="none" stroke={color} strokeWidth="1.8"/><path d="M44 25 48 32m32-7-4 7" stroke="#0a1019" strokeWidth="3"/><circle cx="30" cy="37" r="1.8" fill="#ecedf4"/><circle cx="98" cy="37" r="1.8" fill="#ecedf4"/></>:<><path d="M24 37 37 22 54 17 58 25 44 32 33 43Z M73 17 88 22 104 37 95 43 84 32 69 27Z" fill={g('steel')} stroke={color} strokeWidth="1"/><path d="m55 19 5 4-4 7m17-10-6 4 4 6" fill="none" stroke={color} strokeWidth="1.6"/></>}
        </g>)}
        <g transform="rotate(-27 64 64)" fill="none"><ellipse cx="64" cy="64" rx="43" ry="15" stroke="#140e1b" strokeWidth="6"/><ellipse cx="64" cy="64" rx="43" ry="15" stroke={color} strokeWidth="1.6" strokeDasharray={stage===3?'9 8':'33 6'} opacity=".86"/><ellipse cx="64" cy="64" rx="47" ry="18" stroke={color} strokeWidth=".6" opacity=".52"/></g>
        <circle cx="64" cy="64" r="27" fill={g('void')} stroke={color} strokeWidth="1.3"/>
        <circle cx="64" cy="64" r="20" fill="#090912" stroke={color} strokeWidth=".5" strokeDasharray="4 4"/>
        {stage===0?<path d="M64 45 80 64 64 83 48 64Z" fill={color} fillOpacity=".42" stroke={color} strokeWidth="1.5"/>:stage===1?<g stroke={color} fill="none" strokeWidth="1.4"><path d="M64 44 84 64 64 84 44 64Z M64 44 58 62 68 67 64 84 M44 64 58 62 M68 67 84 64"/><path d="m56 48 8 16-6 13" opacity=".5"/></g>:stage===2?<g fill="none" stroke={color}><ellipse cx="64" cy="64" rx="19" ry="8" transform="rotate(45 64 64)"/><ellipse cx="64" cy="64" rx="19" ry="8" transform="rotate(-45 64 64)"/><circle cx="64" cy="64" r="8" fill="#07070e" strokeWidth="2"/></g>:<g fill="none" stroke={color} strokeWidth="1.4"><path d="M43 52 54 61 47 74M83 47 73 59 83 68M60 81l5-12 9 10"/><path d="m56 64 8-8 8 8-8 8Z" fill={color} fillOpacity=".42"/></g>}
        <path d="M18 64h7m78 0h7M64 18v7m0 78v7" stroke={color} strokeWidth="1.3" opacity=".65"/>
    </svg>;
}
