import { describe,it,expect,vi } from 'vitest';
import { createUpdateMonitor } from '../updateMonitor';

function fake(){
    const listeners=new Map();
    const events=()=>({addEventListener:(type,fn)=>{const a=listeners.get(type)||[];a.push(fn);listeners.set(type,a);}});
    const worker={...events(),state:'installing',postMessage:vi.fn()};
    const registration={...events(),active:{state:'activated'},waiting:null,installing:null,update:vi.fn(async()=>{})};
    const serviceWorker={...events(),register:vi.fn(async()=>registration)};
    const emit=type=>{for(const fn of listeners.get(type)||[])fn();};
    return {worker,registration,serviceWorker,emit};
}
describe('Safe PWA lifecycle',()=>{
    it('never sends skipWaiting or reloads when a new worker is waiting',async()=>{
        const f=fake(),monitor=createUpdateMonitor({serviceWorker:f.serviceWorker,scriptURL:'/q-drop/sw.js',scope:'/q-drop/'});
        await monitor.start();expect(monitor.getSnapshot()).toBe('ready');
        f.registration.installing=f.worker;f.emit('updatefound');expect(monitor.getSnapshot()).toBe('downloading');
        f.registration.installing=null;f.registration.waiting=f.worker;f.worker.state='installed';f.emit('statechange');
        expect(monitor.getSnapshot()).toBe('waiting');
        await monitor.check({force:true});
        expect(f.worker.postMessage).not.toHaveBeenCalled();expect(f.registration.update).not.toHaveBeenCalled();
        f.registration.waiting=null;f.emit('controllerchange');expect(monitor.getSnapshot()).toBe('ready');
    });
    it('first install is not misrepresented as an update',async()=>{
        const f=fake();f.registration.active=null;f.registration.installing=f.worker;
        const m=createUpdateMonitor({serviceWorker:f.serviceWorker});await m.start();
        expect(m.getSnapshot()).toBe('installing');
        f.registration.installing=null;f.registration.active=f.worker;f.worker.state='activated';f.emit('statechange');
        expect(m.getSnapshot()).toBe('ready');
    });
    it('registers once, throttles focus checks and fails softly offline',async()=>{
        const f=fake();let now=0;
        const m=createUpdateMonitor({serviceWorker:f.serviceWorker,clock:()=>now});
        await Promise.all([m.start(),m.start()]);expect(f.serviceWorker.register).toHaveBeenCalledTimes(1);
        await m.check();await m.check();expect(f.registration.update).toHaveBeenCalledTimes(1);
        now+=300001;f.registration.update.mockRejectedValueOnce(Error('offline'));
        expect(await m.check()).toBe(false);expect(m.getSnapshot()).toBe('offline');
        expect(await m.check({force:true})).toBe(true);expect(m.getSnapshot()).toBe('ready');
    });
    it('does not require a service worker to play',async()=>{
        const m=createUpdateMonitor();expect(await m.start()).toBe(false);expect(m.getSnapshot()).toBe('unsupported');
    });
});
