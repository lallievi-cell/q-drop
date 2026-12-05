// Observe native Service Worker lifecycle without ever requesting skipWaiting,
// claiming clients or reloading a page. An update activates only when the old
// worker has no clients, including other tabs and installed app windows.
export function createUpdateMonitor({serviceWorker,scriptURL,scope,clock=()=>Date.now()}={}){
    let state=serviceWorker?'idle':'unsupported',registration=null,startPromise=null,lastCheck=-Infinity;
    const subscribers=new Set(),observed=new Set();
    function publish(next){
        if(state===next)return;
        state=next;
        for(const fn of subscribers)fn();
    }
    function refresh(){
        if(!registration)return;
        if(registration.waiting&&registration.active){publish('waiting');return;}
        if(registration.installing&&registration.active){publish('downloading');return;}
        if(registration.active){publish('ready');return;}
        publish('installing');
    }
    function observe(worker){
        if(!worker||observed.has(worker))return;
        observed.add(worker);
        worker.addEventListener('statechange',()=>{
            if(worker.state==='redundant'&&!registration.active)publish('error');
            else refresh();
        });
    }
    const start=()=>{
        if(!serviceWorker)return Promise.resolve(false);
        if(startPromise)return startPromise;
        startPromise=(async()=>{
            try{
                registration=await serviceWorker.register(scriptURL,{scope,updateViaCache:'none'});
                observe(registration.installing);observe(registration.waiting);
                registration.addEventListener('updatefound',()=>{observe(registration.installing);refresh();});
                serviceWorker.addEventListener('controllerchange',refresh);
                refresh();return true;
            }catch{publish('error');startPromise=null;return false;}
        })();
        return startPromise;
    };
    async function check({force=false}={}){
        if(!await start())return false;
        if(registration.waiting){refresh();return true;}
        if(!force&&clock()-lastCheck<300000)return true;
        lastCheck=clock();publish('checking');
        try{await registration.update();refresh();return true;}
        catch{publish(registration.active?'offline':'error');return false;}
    }
    return {start,check,subscribe(fn){subscribers.add(fn);return ()=>subscribers.delete(fn);},getSnapshot:()=>state};
}
