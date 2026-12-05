import { useSyncExternalStore } from 'react';
import { createUpdateMonitor } from '../engine/updateMonitor';

const supported=import.meta.env.PROD&&typeof navigator!=='undefined'&&'serviceWorker' in navigator;
const monitor=createUpdateMonitor({serviceWorker:supported?navigator.serviceWorker:null,
    scriptURL:import.meta.env.BASE_URL+'sw.js',scope:import.meta.env.BASE_URL});
export function registerGameWorker(){
    if(!supported)return;
    void monitor.start();
    // In addition to the browser's own update checks, check when returning to
    // the game. A failed check is informational and never interrupts a run.
    window.addEventListener('focus',()=>void monitor.check());
}
export const checkGameUpdate=()=>monitor.check({force:true});
export function useGameUpdate(){
    return useSyncExternalStore(monitor.subscribe,monitor.getSnapshot,()=> 'unsupported');
}
