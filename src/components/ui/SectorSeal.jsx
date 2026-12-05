import {useId} from 'react';

// Original, engraved sector seals. All geometry is static; no gradient
// dependencies, animation, extra asset loads or generic icon replacement.
const marks={
    fracture:<><path d="M32 13 43 29 34 49 23 32Z" fill="inherit" stroke="currentColor"/><path d="m32 13-1 21 3 15M23 32l8 2 12-5M18 20l-5 12 7 11 4-9M48 20l5 12-7 11-4-9" fill="none" stroke="currentColor" strokeWidth="1.7"/></>,
    forge:<><circle cx="32" cy="31" r="10" fill="inherit" stroke="currentColor" strokeWidth="1.5"/><path d="M32 13v6m0 24v7M14 31h6m24 0h6M19 18l5 5m16 16 5 5M19 44l5-5m16-16 5-5" stroke="currentColor" strokeWidth="2.8"/><path d="M12 27a22 22 0 0 1 36-13M52 35A22 22 0 0 1 16 48" stroke="currentColor" fill="none" strokeWidth="2"/></>,
    probability:<><path d="M12 32c11-24 29 24 40 0M12 32c11 24 29-24 40 0" fill="none" stroke="currentColor" strokeWidth="2"/><path d="M32 14 42 32 32 50 22 32Z" fill="inherit" stroke="currentColor"/><circle cx="32" cy="32" r="4" fill="currentColor"/></>,
    entropy:<><ellipse cx="32" cy="32" rx="22" ry="11" transform="rotate(-32 32 32)" fill="none" stroke="currentColor" strokeWidth="2.5" strokeDasharray="25 6 8 6"/><circle cx="32" cy="32" r="10" fill="#080d15" stroke="currentColor" strokeWidth="1.5"/><path d="m18 13 4 9-9-3M47 48l-4-8 9 2" fill="currentColor"/><path d="M32 21v-5m0 32v-5" stroke="currentColor" strokeWidth="1.7"/></>,
};
export default function SectorSeal({theme,sector}){
    const id=useId().replace(/:/g,'');
    // React uses per-instance ids, avoiding cross-SVG gradient collisions.
    const mark=marks[theme]||marks.fracture;
    return <span className="atlas-sector-seal" aria-hidden="true">
        <svg viewBox="0 0 64 64" focusable="false">
            <defs><linearGradient id={id} x1="0" x2="1" y1="0" y2="1"><stop stopColor="currentColor" stopOpacity=".62"/><stop offset="1" stopColor="currentColor" stopOpacity=".08"/></linearGradient></defs>
            <path d="M20 3h24l17 17v24L44 61H20L3 44V20Z" fill="#0b1620" stroke="currentColor" strokeWidth=".8" opacity=".96"/>
            <path d="M22 7h20l15 15v20L42 57H22L7 42V22Z" fill="none" stroke="currentColor" strokeOpacity=".38"/>
            <circle cx="32" cy="32" r="23" fill="none" stroke="currentColor" strokeOpacity=".25" strokeDasharray="1 3"/>
            <g fill={'url(#'+id+')'}>{mark}</g>
            <path d="M31 3h2v5h-2zM31 56h2v5h-2zM3 31h5v2H3zM56 31h5v2h-5z" fill="currentColor"/>
        </svg><span>{String(sector).padStart(2,'0')}</span>
    </span>;
}
