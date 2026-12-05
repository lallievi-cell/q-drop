import { mkdir, writeFile, readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import sharp from 'sharp';

const THEMES={
    fracture:{accent:'#8dedff',metal:'#344e5b',dark:'#0a1725',fog:'#112c3d',nebula:'#397d99',rim:'#a0e9f4',hot:'#c5ffff',seed:2141},
    forge:{accent:'#ffc17d',metal:'#65503e',dark:'#17141c',fog:'#352722',nebula:'#a85c32',rim:'#e7b384',hot:'#ffe0a6',seed:5192},
    probability:{accent:'#c5b7ff',metal:'#434366',dark:'#111324',fog:'#272744',nebula:'#6f62aa',rim:'#b9b4f7',hot:'#e7d8ff',seed:8273},
    entropy:{accent:'#f18fac',metal:'#58404c',dark:'#180f1e',fog:'#351e31',nebula:'#a44763',rim:'#e1a1b6',hot:'#ffc8d3',seed:1949},
};
const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
const hex=a=>'#'+a.map(v=>Math.round(clamp(v,0,255)).toString(16).padStart(2,'0')).join('');
const mix=(a,b,t)=>a.map((v,i)=>v*(1-t)+b[i]*t);
const mult=(a,x)=>a.map(v=>v*x);
const add=(a,b)=>a.map((v,i)=>v+b[i]);
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const norm=a=>mult(a,1/(Math.hypot(...a)||1));
const avg=ps=>mult(ps.reduce(add,[0,0,0]),1/ps.length);
const lerp=(a,b,t)=>a+(b-a)*t;
const rand=seed=>()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
const n=v=>Number(v.toFixed(2));
const attr=(p)=>p.map(n).join(',');
const poly=(ps,fill,stroke='none',sw=0.5)=>'<polygon points="'+ps.map(attr).join(' ')+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+sw+'" stroke-linejoin="round"/>';
const line=(x1,y1,x2,y2,stroke,w=1,opacity=1)=>'<path d="M'+n(x1)+' '+n(y1)+'L'+n(x2)+' '+n(y2)+'" stroke="'+stroke+'" stroke-width="'+w+'" opacity="'+opacity+'" fill="none"/>';
const material=(color,emissive=0,rough=.65)=>({color,emissive,rough});

// Offline perspective modeler. Mesh faces use diffuse + rim + specular lighting
// and distance haze. The output is a painter's-order static plate, not a WebGL scene.
class Scene{
    constructor(w,h,theme,seed){
        this.w=w;this.h=h;this.theme=theme;this.random=rand(seed);
        this.f=h*.86;this.cx=w*.5;this.cy=h*.46;this.faces=[];
        this.light=norm([-0.54,0.82,-0.62]);
        this.rim=norm([.82,.22,-.3]);
    }
    point(u,v,z){return [(u*this.w-this.cx)*z/this.f,(this.cy-v*this.h)*z/this.f,z];}
    project(p){return [this.cx+p[0]*this.f/p[2],this.cy-p[1]*this.f/p[2]];}
    face(ps,mat,detail=0){
        if(ps.some(p=>p[2]<.8))return;
        const center=avg(ps),normal=norm(cross(sub(ps[1],ps[0]),sub(ps[2],ps[0])));
        const view=norm(mult(center,-1));
        if(dot(normal,view)<-.0001)return;
        const lambert=Math.max(0,dot(normal,this.light));
        const edge=Math.pow(1-Math.max(0,dot(normal,view)),2);
        const spec=Math.pow(Math.max(0,dot(normal,norm(add(this.light,view)))),lerp(12,65,1-mat.rough));
        const light=rgb(this.theme.accent),base=rgb(mat.color);
        let c=mult(base,.48+lambert*.92);
        c=add(c,mult(rgb('#d8e5ee'),spec*(.28+(.65-mat.rough)*.3)));
        c=add(c,mult(light,(Math.max(0,dot(normal,this.rim))*.12+edge*.11)));
        c=mix(c,base,mat.emissive);
        if(mat.emissive)c=add(c,mult(rgb(this.theme.hot),mat.emissive*.32));
        const fog=clamp((center[2]-4)/28,0,.62);
        c=mix(c,rgb(this.theme.fog),fog);
        const color=hex(c),edgeColor=hex(mix(mult(c,.79),rgb(this.theme.rim),detail?.13:.025));
        this.faces.push({z:center[2],svg:poly(ps.map(p=>this.project(p)),color,edgeColor,detail?.7:.35)});
    }
    box(center,sz,mat,bevel=.12,detail=0){
        const [x,y,z]=center,[a,b,c]=mult(sz,.5);
        // Chamfered front and back faces. Flat central planes and sloped strips
        // distinguish machined metal from the old flat polygons.
        const d=Math.min(a,b,c)*clamp(bevel,0,.45);
        const outline=[[-a+d,-b],[-a,-b+d],[-a,b-d],[-a+d,b],[a-d,b],[a,b-d],[a,-b+d],[a-d,-b]];
        const ring=(depth,scale)=>outline.map(([u,v])=>[x+u*scale,y+v*scale,z+depth]);
        const front=ring(-c,.88),midA=ring(-c+d,1),midB=ring(c-d,1),back=ring(c,.88);
        this.face(front,mat,detail);this.face([...back].reverse(),mat,detail);
        for(const [a0,b0] of [[front,midA],[midA,midB],[midB,back]])for(let i=0;i<8;i++){const j=(i+1)%8;this.face([a0[j],a0[i],b0[i],b0[j]],mat,detail);}
    }
    crystal(center,r,height,rot,mat){
        const [x,y,z]=center,k=6,low=y-height*.48,high=y+height*.31;
        const ring=(yy,scale,shift)=>Array.from({length:k},(_,i)=>{
            const a=i*Math.PI*2/k+rot+shift;
            return [x+Math.cos(a)*r*scale,yy,z+Math.sin(a)*r*scale];
        });
        const bottom=ring(low,.66,0),middle=ring(high,1,0),tip=[x+r*.17,y+height*.59,z-r*.18];
        for(let i=0;i<k;i++){const j=(i+1)%k;
            const faceMat=material(hex(mix(rgb(mat.color),rgb(this.theme.accent),i%3*.13)),mat.emissive,mat.rough);
            this.face([bottom[i],middle[i],middle[j],bottom[j]],faceMat,1);
            this.face([middle[i],tip,middle[j]],material(hex(mix(rgb(faceMat.color),rgb(this.theme.hot),.12)),.09,.22),1);
        }
    }
    torus(center,R,r,mat,{tilt=0,turn=0,start=0,end=Math.PI*2,segments=72,sides=8}={}){
        const [x,y,z]=center;
        const vertex=(a,b)=>{
            const p=[(R+r*Math.cos(b))*Math.cos(a),(R+r*Math.cos(b))*Math.sin(a),r*Math.sin(b)];
            const q=[p[0],p[1]*Math.cos(tilt)-p[2]*Math.sin(tilt),p[1]*Math.sin(tilt)+p[2]*Math.cos(tilt)];
            return [x+q[0]*Math.cos(turn)+q[2]*Math.sin(turn),y+q[1],z-q[0]*Math.sin(turn)+q[2]*Math.cos(turn)];
        };
        for(let i=0;i<segments;i++)for(let j=0;j<sides;j++){
            const a=lerp(start,end,i/segments),a1=lerp(start,end,(i+1)/segments),b=j*2*Math.PI/sides,b1=(j+1)*2*Math.PI/sides;
            this.face([vertex(a,b),vertex(a1,b),vertex(a1,b1),vertex(a,b1)],mat,0);
        }
    }
    strut(a,b,w,mat){
        const d=norm(sub(b,a)),u=mult(norm(cross(d,[0,0,1])),w/2),v=mult(norm(cross(d,u)),w/2);
        const ring=p=>[add(add(p,u),v),add(sub(p,u),v),sub(sub(p,u),v),add(sub(p,v),u)];
        const p=ring(a),q=ring(b);
        for(let i=0;i<4;i++){const j=(i+1)%4;this.face([p[i],q[i],q[j],p[j]],mat,1);}
    }
    render(){
        const {w,h,theme:t}=this;
        const r=this.random;
        const background='<defs><radialGradient id="space"><stop stop-color="'+t.fog+'"/><stop offset=".62" stop-color="'+t.dark+'"/><stop offset="1" stop-color="#060b14"/></radialGradient><radialGradient id="glow"><stop stop-color="'+t.nebula+'" stop-opacity=".38"/><stop offset="1" stop-color="'+t.nebula+'" stop-opacity="0"/></radialGradient><radialGradient id="vignette"><stop offset=".4" stop-color="#030811" stop-opacity="0"/><stop offset="1" stop-color="#030811" stop-opacity=".44"/></radialGradient><radialGradient id="quiet"><stop stop-color="#060c16" stop-opacity=".4"/><stop offset="1" stop-color="#060c16" stop-opacity="0"/></radialGradient></defs><rect width="'+w+'" height="'+h+'" fill="url(#space)"/>';
        const cloud=Array.from({length:45},()=>'<ellipse cx="'+n(w*(r()*.95+.025))+'" cy="'+n(h*r())+'" rx="'+n(w*(.08+r()*.21))+'" ry="'+n(h*(.035+r()*.12))+'" transform="rotate('+n(r()*120-60)+' '+w/2+' '+h/2+')" fill="url(#glow)" opacity="'+n(.12+r()*.19)+'"/>').join('');
        const stars=Array.from({length:260},()=>{
            const x=r()*w,y=r()*h,rr=.22+Math.pow(r(),4)*1.6;
            return '<circle cx="'+n(x)+'" cy="'+n(y)+'" r="'+n(rr)+'" fill="'+(r()<.18?t.rim:'#d4e5f2')+'" opacity="'+n(.15+r()*.57)+'"/>';
        }).join('');
        const geometry=this.faces.sort((a,b)=>b.z-a.z).map(x=>x.svg).join('');
        const atmosphere='<ellipse cx="'+w/2+'" cy="'+h*.45+'" rx="'+w*.52+'" ry="'+h*.48+'" fill="url(#quiet)"/><rect width="'+w+'" height="'+h+'" fill="url(#vignette)"/>';
        return '<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'" viewBox="0 0 '+w+' '+h+'">'+background+cloud+stars+(this.sky||'')+geometry+atmosphere+'</svg>';
    }
}
// Distinct celestial silhouettes, painted behind the physical chamber.
// Everything is baked into the static WebP: no runtime shader or filter.
function sectorSky(id,w,h,t){
    const R=Math.min(w,h),X=w*.5,Y=h*.23,r=rand(t.seed+991);
    let s='<defs><radialGradient id="sky-halo"><stop stop-color="'+t.hot+'" stop-opacity=".48"/><stop offset=".18" stop-color="'+t.accent+'" stop-opacity=".23"/><stop offset=".53" stop-color="'+t.nebula+'" stop-opacity=".15"/><stop offset="1" stop-color="'+t.nebula+'" stop-opacity="0"/></radialGradient><linearGradient id="sky-glass" x1="0" x2="1" y1="0" y2="1"><stop stop-color="'+t.hot+'" stop-opacity=".82"/><stop offset=".31" stop-color="'+t.accent+'" stop-opacity=".26"/><stop offset="1" stop-color="'+t.dark+'" stop-opacity=".04"/></linearGradient><radialGradient id="sky-sun"><stop stop-color="#fff5c3"/><stop offset=".56" stop-color="#ffd187"/><stop offset=".88" stop-color="#dd783f"/><stop offset="1" stop-color="#80402c"/></radialGradient></defs>';
    const ellipse=(x,y,rx,ry,fill,opacity=1,angle=0)=>'<ellipse cx="'+n(x)+'" cy="'+n(y)+'" rx="'+n(rx)+'" ry="'+n(ry)+'" fill="'+fill+'" opacity="'+opacity+'" transform="rotate('+angle+' '+n(x)+' '+n(y)+')"/>';
    const path=(d,stroke,width,opacity,fill='none')=>'<path d="'+d+'" stroke="'+stroke+'" stroke-width="'+n(width)+'" opacity="'+opacity+'" fill="'+fill+'" stroke-linecap="round" stroke-linejoin="round"/>';
    s+=ellipse(X,Y,R*.66,R*.42,'url(#sky-halo)',.8);
    if(id==='fracture'){
        // A fractured planetary ice shell, lit from the exposed core.
        for(let i=0;i<38;i++){
            const angle=r()*Math.PI*2,dist=R*(.1+r()*.4);
            const x=X+Math.cos(angle)*dist,y=Y+Math.sin(angle)*dist*.65;
            const size=R*(.02+r()*.07),height=size*(1.9+r()*2.2);
            const ps=[[x-size*.62,y+height*.4],[x-size*.9,y-height*.18],[x,y-height*.68],[x+size*.81,y-height*.2],[x+size*.46,y+height*.42]];
            s+=poly(ps,'url(#sky-glass)',t.rim,.7);
            s+=poly([ps[0],ps[2],ps[3],ps[4]],'#183746','#7bc6dc',.6);
            s+=path('M'+attr(ps[2])+'L'+attr([x-size*.04,y+height*.25]),t.hot,1.1,.55);
        }
        for(let i=0;i<14;i++){
            const a=i*Math.PI*2/14,x=X+Math.cos(a)*R*.15,y=Y+Math.sin(a)*R*.09;
            const x2=X+Math.cos(a+.13)*R*(.35+r()*.13),y2=Y+Math.sin(a+.13)*R*.25;
            s+=path('M'+attr([x,y])+'Q'+attr([lerp(x,x2,.47)+R*.02,lerp(y,y2,.47)-R*.03])+' '+attr([x2,y2]),t.accent,1.2,.35);
        }
        s+=ellipse(X,Y,R*.16,R*.105,'url(#sky-halo)',1);
    }else if(id==='forge'){
        // Molten star, concentric containment arcs, ribs and hot sparks.
        s+=ellipse(X,Y,R*.34,R*.34,'url(#sky-halo)',1);
        s+=ellipse(X,Y,R*.105,R*.105,'url(#sky-sun)',.82);
        for(let i=0;i<13;i++){
            const a=i*Math.PI*2/13,rr=R*(.15+(i%3)*.035);
            const q=[X+Math.cos(a)*rr,Y+Math.sin(a)*rr];
            const q2=[X+Math.cos(a+.48)*rr*1.6,Y+Math.sin(a+.48)*rr*1.6];
            s+=path('M'+attr(q)+'Q'+attr([X+Math.cos(a+.2)*rr*1.3,Y+Math.sin(a+.2)*rr*1.3])+' '+attr(q2),i%2?t.accent:t.hot,R*.003,.48);
        }
        for(let i=0;i<5;i++){
            const rx=R*(.21+i*.047),ry=rx*.27;
            s+='<ellipse cx="'+n(X)+'" cy="'+n(Y)+'" rx="'+n(rx)+'" ry="'+n(ry)+'" transform="rotate(-22 '+n(X)+' '+n(Y)+')" stroke="'+t.accent+'" stroke-width="'+n(1.3+i*.3)+'" fill="none" opacity="'+(.6-i*.075)+'"/>';
        }
        for(let i=0;i<125;i++){
            const a=r()*Math.PI*2,rr=R*(.11+r()*.45),x=X+Math.cos(a)*rr,y=Y+Math.sin(a)*rr*.63;
            s+=line(x,y,x+Math.cos(a)*(2+r()*9),y+Math.sin(a)*(2+r()*9),t.hot,.7+r(),.22+r()*.45);
        }
    }else if(id==='probability'){
        // Interference bands form a standing wave; not the same ring motif.
        for(let j=0;j<14;j++){
            let d='';
            for(let i=0;i<=100;i++){
                const u=i/100,x=w*u,y=Y+Math.sin(u*Math.PI*4+j*.34)*R*(.045+j*.006)+Math.sin(u*Math.PI*2-j*.11)*R*.07+(j-7)*R*.012;
                d+=(i?'L':'M')+attr([x,y]);
            }
            s+=path(d,j%4===0?t.hot:t.accent,j%4===0?2.1:1,.16+j*.016);
        }
        for(let j=0;j<7;j++){
            const x=X+(j-3)*R*.096,y=Y+Math.sin(j*.9)*R*.066;
            s+=ellipse(x,y,R*.07,R*.07,'url(#sky-halo)',.8);
            s+=poly([[x,y-R*.034],[x+R*.018,y],[x,y+R*.034],[x-R*.018,y]],t.rim,t.hot,.7);
        }
    }else{
        // Eclipsed singularity with a torn, asymmetric accretion disk.
        s+=ellipse(X,Y,R*.34,R*.24,'url(#sky-halo)',1,-18);
        for(let j=0;j<30;j++){
            const a=r()*Math.PI*2,rx=R*(.14+r()*.25),ry=rx*(.25+r()*.18),len=.35+r()*1.7;
            const x1=X+rx*Math.cos(a),y1=Y+ry*Math.sin(a),x2=X+rx*Math.cos(a+len),y2=Y+ry*Math.sin(a+len);
            s+='<g transform="rotate(-18 '+n(X)+' '+n(Y)+')">'+path('M'+attr([x1,y1])+'A'+n(rx)+' '+n(ry)+' 0 0 1 '+attr([x2,y2]),j%3?t.accent:t.hot,1+r()*3,.23+r()*.36)+'</g>';
        }
        s+=ellipse(X,Y,R*.105,R*.105,'#03050a',1);
        s+='<circle cx="'+n(X)+'" cy="'+n(Y)+'" r="'+n(R*.108)+'" fill="none" stroke="'+t.hot+'" stroke-opacity=".65" stroke-width="1.7"/>';
        for(let i=0;i<23;i++){
            const a=r()*Math.PI*2,rr=R*(.26+r()*.3),x=X+Math.cos(a)*rr,y=Y+Math.sin(a)*rr*.7,d=R*(.007+r()*.014);
            s+=poly([[x-d,y+d*.5],[x+d*.4,y-d],[x+d,y+d*.1]],'#4e2c40',t.rim,.5);
        }
    }
    return s;
}

function environment(id,w,h){
    const t=THEMES[id],s=new Scene(w,h,t,t.seed+(w<h?71:0)),r=s.random,portrait=w<h;
    s.sky=sectorSky(id,w,h,t);
    const metal=material(t.metal,0,.44),dark=material(hex(mix(rgb(t.metal),rgb('#0a101c'),.58)),0,.62);
    const alloy=material(hex(mix(rgb(t.metal),rgb('#bdc6c8'),.35)),0,.27);
    const emit=material(t.accent,.67,.22);
    // Outer instrument chamber: repeated ribs in perspective and structural
    // seams; screen-space anchors keep detail at the edges on both orientations.
    for(let depth=3;depth>=0;depth--){
        const z=5+depth*4.4,edge=portrait?.035:.055;
        for(const side of [-1,1]){
            const u=side<0?edge:1-edge;
            const p=s.point(u,.46,z);
            const sx=z*w/s.f*(portrait?.10:.115),sy=z*h/s.f*.88;
            s.box(p,[sx,sy,z*.09],dark,.28,1);
            s.box(add(p,[side*sx*.39,0,-z*.05]),[sx*.23,sy*.9,z*.06],alloy,.23,1);
            for(let k=0;k<8;k++){
                const y=lerp(.08,.84,k/7);
                const q=s.point(side<0?edge+.021:1-edge-.021,y,z-z*.11);
                s.box(q,[sx*.52,sy*.032,z*.048],metal,.34,1);
                if(k%2===0)s.box(add(q,[0,0,-z*.03]),[sx*.24,sy*.007,z*.012],emit,.1,1);
            }
            const a=s.point(side<0?0:1,.03,z+.8),b=s.point(side<0?.21:.79,.19,z+3.1);
            s.strut(a,b,z*.047,metal);
            s.strut(s.point(side<0?0:1,.94,z+.6),s.point(side<0?.22:.78,.78,z+3.4),z*.055,metal);
        }
    }
    // A broad recessed aperture is visible behind the actual puzzle board.
    const center=s.point(.5,.46,19),R=19*(portrait?.43:.47)*w/s.f;
    s.torus(center,R,Math.max(.09,R*.028),metal,{tilt:.07,segments:84});
    s.torus(center,R*1.065,Math.max(.04,R*.008),emit,{tilt:.07,segments:84,sides:5});
    if(id==='fracture'){
        for(const side of [-1,1])for(let i=0;i<18;i++){
            const z=5+r()*13;
            const u=side<0?-.03+r()*.19:1.03-r()*.19;
            const v=i%3===0?.12+r()*.20:.72+r()*.32;
            const p=s.point(u,v,z),scale=z*h/s.f;
            const size=scale*(.024+r()*.052);
            const height=scale*(.14+r()*.21);
            s.crystal(p,size,height,r()*Math.PI,material(hex(mix(rgb('#263f53'),rgb('#70d3e2'),.25+r()*.45)),.08,.17));
        }
    }else if(id==='forge'){
        for(const side of [-1,1]){
            for(let i=0;i<5;i++){
                const z=6+i*2.7,u=side<0?.10+i*.014:.90-i*.014;
                const p=s.point(u,.53,z),scale=z*h/s.f;
                const a=[scale*.085,scale*.33,scale*.11];
                s.box(p,a,metal,.3,1);
                s.box(add(p,[0,0,-a[2]*.55]),[a[0]*.63,a[1]*.83,a[2]*.15],dark,.2,1);
                for(let j=0;j<7;j++){
                    const q=add(p,[0,a[1]*(.38-j*.126),-a[2]*.67]);
                    s.box(q,[a[0]*.59,a[1]*.045,a[2]*.13],emit,.1,1);
                    s.box(add(q,[0,-a[1]*.036,-a[2]*.04]),[a[0]*.71,a[1]*.029,a[2]*.21],alloy,.2,1);
                }
            }
            for(let i=0;i<7;i++){
                const z=8+i*1.65,p=s.point(side<0?.14:.86,.11,z),rr=z*h/s.f*.065;
                s.torus(p,rr,rr*.13,metal,{tilt:1.08,turn:side*.31,segments:40});
            }
        }
        s.torus(s.point(.5,.13,14),14*w/s.f*.34,.13,alloy,{tilt:1.12,segments:84});
        s.torus(s.point(.5,.13,14),14*w/s.f*.31,.035,emit,{tilt:1.12,segments:84});
    }else if(id==='probability'){
        for(let i=0;i<7;i++){
            const z=14+i*.7,p=s.point(.5,.47,z),rr=z*w/s.f*(.35+i*.035);
            s.torus(p,rr,rr*.018,i%2?alloy:metal,{tilt:(i%2?1:-1)*(.35+i*.1),turn:(i%2?-1:1)*.52,segments:72});
            s.torus(p,rr*1.02,rr*.004,emit,{tilt:(i%2?1:-1)*(.35+i*.1),turn:(i%2?-1:1)*.52,segments:72,sides:5});
        }
        for(const side of [-1,1])for(let i=0;i<9;i++){
            const z=7+r()*8,p=s.point(side<0?.04+r()*.14:.96-r()*.14,r()<.5?.14+r()*.16:.76+r()*.18,z),scale=z*h/s.f;
            s.crystal(p,scale*(.023+r()*.025),scale*(.12+r()*.16),r()*Math.PI,material('#7774a9',.04,.18));
        }
    }else{
        // Broken singularity containment rings and asymmetric debris.
        for(let i=0;i<8;i++){
            const z=14+i*.75,p=s.point(.5,.47,z),rr=z*w/s.f*(.39+i*.018);
            for(let j=0;j<4;j++){
                const a=j*Math.PI/2+i*.18;
                s.torus(p,rr,rr*.022,j%2?metal:alloy,{tilt:.12+i*.045,turn:.05,start:a,end:a+1.1,segments:24,sides:7});
                s.torus(p,rr*1.02,rr*.004,emit,{tilt:.12+i*.045,turn:.05,start:a+.1,end:a+.95,segments:24,sides:5});
            }
        }
        for(const side of [-1,1])for(let i=0;i<22;i++){
            const z=5+r()*14,p=s.point(side<0?.03+r()*.17:.97-r()*.17,i%3===0?.15+r()*.18:.74+r()*.24,z);
            const scale=z*h/s.f,sz=scale*(.018+r()*.032);
            s.crystal(p,sz,sz*(1.3+r()*2),r()*Math.PI,material(i%3===0?'#ab637b':'#50404d',i%3===0?.14:0,.39));
        }
    }
    // Deck rails are depth cues, not a second board or gameplay surface.
    for(let i=0;i<7;i++){
        const z=4+i*2.4,p=s.point(.5,.92,z),scale=z*h/s.f;
        s.box(p,[z*w/s.f*1.1,scale*.045,scale*.12],dark,.18,1);
        s.box(add(p,[0,scale*.025,-scale*.02]),[z*w/s.f*.98,scale*.012,scale*.03],metal,.12,1);
    }
    return s.render();
}

// One machined chassis per sector. Transparent aperture, actual bevels,
// inlaid fasteners, asymmetrical etched details and dedicated materials.
function chassis(id){
    const t=THEMES[id],r=rand(t.seed+405),w=768;
    const outline='M28 0H740L768 28V740L740 768H28L0 740V28Z';
    const inner='M60 44H708L724 60V708L708 724H60L44 708V60Z';
    const frame=outline+' '+inner;
    const defs='<defs><linearGradient id="alloy" x2="1" y2="1"><stop stop-color="#d0dce1"/><stop offset=".1" stop-color="'+t.metal+'"/><stop offset=".35" stop-color="#192732"/><stop offset=".55" stop-color="'+t.metal+'"/><stop offset=".8" stop-color="#111923"/><stop offset="1" stop-color="'+t.rim+'"/></linearGradient><linearGradient id="facet" x2="0" y2="1"><stop stop-color="'+t.rim+'"/><stop offset=".36" stop-color="'+t.metal+'"/><stop offset=".58" stop-color="#151b25"/><stop offset="1" stop-color="#29333e"/></linearGradient><clipPath id="frame"><path d="'+frame+'" fill-rule="evenodd"/></clipPath></defs>';
    let body='<path d="'+frame+'" fill-rule="evenodd" fill="url(#alloy)"/><path d="'+outline+'" fill="none" stroke="#101822" stroke-width="5"/><path d="'+inner+'" fill="none" stroke="'+t.accent+'" stroke-width="2.8"/>';
    const edge='<path d="M38 5H730L759 35V732L733 759H35L8 731V35Z" fill="none" stroke="'+t.rim+'" stroke-width="1.6" opacity=".8"/><path d="M48 33H720L735 48V720L720 735H48L33 720V48Z" fill="none" stroke="#081017" stroke-width="5"/>';
    body+=edge;
    for(let side=0;side<4;side++){
        let e='';
        for(let i=0;i<8;i++){
            const x=75+i*79;
            e+='<path d="M'+x+' 7h58l10 10-10 14h-58l-9-11Z" fill="url(#facet)" stroke="#101821" stroke-width="1.5"/>';
            if(id==='fracture')e+='<path d="m'+(x+6)+' 11 14 5-7 11 30-7 8-8" fill="none" stroke="'+t.accent+'" stroke-width="1.8"/>';
            if(id==='forge')for(let j=0;j<5;j++)e+='<path d="M'+(x+5+j*10)+' 12l5 8-5 7" fill="none" stroke="'+t.accent+'" stroke-width="2.5"/>';
            if(id==='probability')e+='<path d="M'+(x+5)+' 19q13-14 25 0t25 0" fill="none" stroke="'+t.accent+'" stroke-width="1.8"/>';
            if(id==='entropy')e+='<path d="M'+(x+4)+' 12h16l5 15 13-9 12 9" fill="none" stroke="'+t.accent+'" stroke-width="1.8"/>';
        }
        for(const x of [26,742])e+='<circle cx="'+x+'" cy="24" r="9" fill="#121b25" stroke="'+t.rim+'" stroke-width="1.6"/><path d="M'+(x-4)+' 20l8 8m-8 0 8-8" stroke="#9baab0" stroke-width="1.4"/>';
        body+='<g transform="rotate('+side*90+' 384 384)">'+e+'</g>';
    }
    let wear='';
    for(let i=0;i<280;i++){
        const x=r()*w,y=r()*w;
        wear+=line(x,y,x+2+r()*13,y+(r()-.5)*5,r()<.5?'#e1ebeb':'#070d14',.5+r()*.7,.08+r()*.21);
    }
    return '<svg xmlns="http://www.w3.org/2000/svg" width="768" height="768" viewBox="0 0 768 768">'+defs+body+'<g clip-path="url(#frame)">'+wear+'</g></svg>';
}
// Route exhibits share the same camera, materials and light rig, but every
// silhouette is a distinct modeled mechanism. Transparent backgrounds allow
// the same portrait to work in the map and the large inspector.
const ROUTES={
    transit:['fracture','#64d8f1'],shelter:['fracture','#7ef2b7'],
    overload:['probability','#ce9dff'],drift:['probability','#8ebcff'],
    quarry:['forge','#ffc784'],boss:['entropy','#ef91bf']
};
function routeExhibit(id){
    const [theme,accent]=ROUTES[id],t={...THEMES[theme],accent},s=new Scene(768,768,t,THEMES[theme].seed);
    s.f=1040;s.cx=384;s.cy=381;
    const metal=material('#576c77',0,.26),dark=material('#26303a',0,.45),light=material('#95acb4',0,.19),emit=material(accent,.72,.24);
    const center=[0,0,6.8];
    // Isometric plinth: rotated camera-facing chassis with segmented conduit
    // and bottom shadow. Off-axis depth is projected by the real mesh faces.
    s.box([0,-1.62,6.8],[3.22,.45,2.1],dark,.28,1);
    s.box([0,-1.35,6.75],[3.02,.16,1.96],metal,.31,1);
    s.box([0,-1.26,6.75],[2.5,.10,1.7],dark,.16,1);
    for(let i=0;i<5;i++){
        const x=-1.05+i*.53;
        s.box([x,-1.56,5.72],[.28,.13,.06],i%2===0?emit:light,.16,1);
    }
    const mount=(x,z)=>{s.box([x,-.91,z],[.32,.8,.42],metal,.2,1);s.box([x,-.68,z-.18],[.16,.27,.12],emit,.18,1);};
    if(id==='transit'){
        mount(-.78,6.9);mount(.78,6.9);
        s.torus([0,.31,6.7],1.22,.19,metal,{turn:.29,tilt:.04,segments:80,sides:10});
        s.torus([0,.31,6.53],1.04,.066,emit,{turn:.29,tilt:.04,segments:80,sides:8});
        s.torus([0,.31,6.8],1.29,.12,dark,{turn:.29,tilt:.04,segments:80,sides:8});
        for(let i=0;i<8;i++){
            const a=i*Math.PI/4;
            s.box([1.27*Math.cos(a),.31+1.27*Math.sin(a),6.5],[.18,.19,.3],light,.28,1);
        }
        s.crystal([0,.3,6.83],.31,1.1,.4,emit);
    }else if(id==='shelter'){
        const glass=material('#487b70',.07,.2);
        s.box([0,.18,6.8],[1.69,2.58,1.33],metal,.36,1);
        s.box([0,.18,6.09],[1.37,2.17,.23],glass,.4,1);
        s.box([0,.24,5.94],[.93,1.57,.12],material('#20433d',0,.24),.4,1);
        s.crystal([0,.22,5.76],.28,1.15,.7,emit);
        for(const x of [-.89,.89]){
            s.box([x,.11,6.36],[.21,2.04,.44],dark,.22,1);
            s.box([x,.48,6.07],[.1,1.01,.07],emit,.17,1);
            mount(x,6.7);
        }
        s.torus([0,1.28,6.6],.79,.085,light,{tilt:1.04,segments:48});
    }else if(id==='overload'){
        s.crystal([0,.55,6.75],.91,2.28,.52,material('#8054bc',.12,.16));
        s.crystal([0,.68,5.88],.37,1.2,.7,emit);
        for(const side of [-1,1]){
            s.box([side*1.12,-.67,6.82],[.52,1.05,.72],metal,.3,1);
            s.strut([side*1.17,-.35,6.44],[side*.79,.39,6.44],.24,light);
            s.box([side*1.15,-.48,6.32],[.27,.28,.13],emit,.1,1);
        }
        s.torus([0,.04,6.73],1.13,.08,metal,{tilt:1.0,segments:55,start:.15,end:Math.PI*1.7});
    }else if(id==='drift'){
        mount(-.65,7.05);mount(.65,7.05);
        s.crystal([0,.25,6.78],.57,1.58,.22,material('#648acc',.14,.18));
        for(const [tilt,turn,R] of [[.62,.55,1.24],[-.65,-.48,1.13]]){
            s.torus([0,.25,6.75],R,.16,metal,{tilt,turn,segments:64,start:.15,end:Math.PI*1.82});
            s.torus([0,.25,6.75],R+.09,.045,emit,{tilt,turn,segments:64,start:.23,end:Math.PI*1.67});
        }
    }else if(id==='quarry'){
        const rock=material('#776758',0,.85);
        for(const [x,y,z,sz] of [[-.45,-.58,6.55,.61],[.37,-.49,6.8,.74],[.05,-.8,5.91,.54],[-.64,-.91,7.05,.49]])s.crystal([x,y,z],sz,sz*1.55,.4+x,rock);
        s.box([1.03,-.35,7.0],[.57,1.83,.65],metal,.3,1);
        s.box([1.03,.61,6.64],[.82,.38,.8],light,.28,1);
        s.strut([1.03,.65,6.45],[.22,1.15,6.15],.31,metal);
        s.strut([.22,1.15,6.15],[-.52,.38,6.04],.28,light);
        s.box([-.53,.18,6.04],[.52,.63,.52],dark,.35,1);
        s.crystal([-.53,-.2,6.03],.22,.69,.38,emit);
        for(let i=0;i<4;i++)s.box([1.03,-.8+i*.31,6.61],[.23,.10,.08],emit,.13,1);
    }else{
        mount(-.9,6.9);mount(.9,6.9);
        s.torus([0,.24,6.66],1.25,.23,dark,{tilt:.06,turn:-.17,segments:80,sides:10});
        for(let i=0;i<5;i++){
            const a=i*Math.PI*2/5;
            s.torus([0,.24,6.56],1.28,.17,metal,{tilt:.06,turn:-.17,segments:18,sides:8,start:a+.1,end:a+1.03});
            s.torus([0,.24,6.44],1.0,.068,emit,{tilt:.06,turn:-.17,segments:18,sides:8,start:a+.04,end:a+1.03});
        }
        s.crystal([0,.24,6.85],.35,.93,.22,material('#130c20',0,.18));
    }
    // Render shadow behind objects, no opaque background; mesh faces sorted
    // independently. Corner alpha remains exactly zero.
    const geometry=s.faces.sort((a,b)=>b.z-a.z).map(x=>x.svg).join('');
    return '<svg xmlns="http://www.w3.org/2000/svg" width="768" height="768" viewBox="0 0 768 768"><defs><radialGradient id="shadow"><stop stop-color="#000914" stop-opacity=".85"/><stop offset="1" stop-color="#000914" stop-opacity="0"/></radialGradient></defs><ellipse cx="384" cy="676" rx="302" ry="78" fill="url(#shadow)"/>'+geometry+'</svg>';
}

async function encode(svg,width,height,budget,seed,alpha=false){
    // Fine-grain texture is baked offline, not an animated expensive CSS filter.
    const raster=await sharp(Buffer.from(svg)).ensureAlpha().raw().toBuffer({resolveWithObject:true});
    const {data,info}=raster,r=rand(seed);
    for(let i=0;i<data.length;i+=4){
        if(!data[i+3])continue;
        const grain=(r()-.5)*(alpha?8:11);
        for(let k=0;k<3;k++)data[i+k]=clamp(Math.round(data[i+k]+grain),0,255);
    }
    let bytes;
    for(let quality=90;quality>=48;quality-=6){
        bytes=await sharp(data,{raw:{width:info.width,height:info.height,channels:4}}).resize(width,height).webp({quality,alphaQuality:96,effort:5}).toBuffer();
        if(bytes.length<=budget)return {bytes,quality};
    }
    throw Error('Art budget exceeded: '+bytes.length+' / '+budget);
}
async function renderAll(){
    const out='src/assets/art/expedition-rendered';
    await mkdir(out,{recursive:true});
    const assets=[];
    for(const [id,t] of Object.entries(THEMES)){
        for(const [orientation,w,h,budget] of [['landscape',1280,720,160*1024],['portrait',720,1280,120*1024]]){
            const name=id+'-'+orientation+'.webp',result=await encode(environment(id,w,h),w,h,budget,t.seed);
            await writeFile(path.join(out,name),result.bytes);
            assets.push({name,kind:'environment',width:w,height:h,bytes:result.bytes.length,quality:result.quality,sha256:createHash('sha256').update(result.bytes).digest('hex')});
        }
        const name=id+'-chassis.webp',result=await encode(chassis(id),768,768,65*1024,t.seed+42,true);
        await writeFile(path.join(out,name),result.bytes);
        assets.push({name,kind:'chassis',width:768,height:768,bytes:result.bytes.length,quality:result.quality,sha256:createHash('sha256').update(result.bytes).digest('hex')});
    }
    for(const [id,[theme]] of Object.entries(ROUTES)){
        const svg=routeExhibit(id);
        for(const [size,budget] of [[192,35*1024],[384,65*1024]]){
            const name='route-'+id+'-'+size+'.webp',result=await encode(svg,size,size,budget,THEMES[theme].seed+size,true);
            await writeFile(path.join(out,name),result.bytes);
            assets.push({name,kind:'route',width:size,height:size,bytes:result.bytes.length,quality:result.quality,sha256:createHash('sha256').update(result.bytes).digest('hex')});
        }
    }
    const manifest={version:3,source:'scripts/render-expedition-art.mjs',provenance:'Original deterministic painted celestial scenery, perspective mesh render and machined chassis; no external asset source',assets,totalBytes:assets.reduce((s,a)=>s+a.bytes,0)};
    if(manifest.totalBytes>1.5*1024*1024)throw Error('Total expedition art budget exceeded');
    const payload=JSON.stringify(manifest,null,2)+'\n';
    await writeFile(path.join(out,'manifest.json'),payload);
    console.info('Rendered Expedition environment/chassis assets: '+assets.length+', '+manifest.totalBytes+' bytes');
    // Keep source vector art as explicit first-direction reference; no mutation.
    await readFile('docs/ATLAS_ART_MANIFEST.json','utf8');
}
await renderAll();
