// Reads arcdps logs and replay files. Runs in the page and in Node, so it must not touch the DOM.
// index.html holds a copy: after a change here run `node tools/inline-core.mjs`.
(()=>{
const PROF={1:'Guardian',2:'Warrior',3:'Engineer',4:'Ranger',5:'Thief',6:'Elementalist',7:'Mesmer',8:'Necromancer',9:'Revenant'};
const ELITE={5:'Druid',7:'Daredevil',18:'Berserker',27:'Dragonhunter',34:'Reaper',40:'Chronomancer',43:'Scrapper',48:'Tempest',52:'Herald',55:'Soulbeast',56:'Weaver',57:'Holosmith',58:'Deadeye',59:'Mirage',60:'Scourge',61:'Spellbreaker',62:'Firebrand',63:'Renegade',64:'Harbinger',65:'Willbender',66:'Virtuoso',67:'Catalyst',68:'Bladesworn',69:'Vindicator',70:'Mechanist',71:'Specter',72:'Untamed',73:'Troubadour',74:'Paragon',75:'Amalgam',76:'Ritualist',77:'Antiquary',78:'Galeshot',79:'Conduit',80:'Evoker',81:'Luminary'};
const BOONS=new Set([1122,743,26980,1187,30328,717,740,725,873,5974,718,719,726]);
const CONDI=new Set([736,737,861,723,19426,720,722,721,791,727,26766,27705,742,738]);
const BN={1122:['Stability','#f0b43c'],743:['Aegis','#9fd3ff'],26980:['Resistance','#c58bff'],1187:['Quickness','#ffe066'],30328:['Alacrity','#ff7ad9'],717:['Protection','#6fa8ff'],740:['Might','#ff8c42'],725:['Fury','#ff5f5a'],873:['Resolution','#7be07b'],5974:['Superspeed','#9be9ff']};
const CN={736:['Bleeding','#e0473c'],737:['Burning','#ff8a1f'],861:['Confusion','#d46cff'],723:['Poison','#6fcf3a'],19426:['Torment','#9b6bff'],720:['Blind','#c9c9c9'],722:['Chilled','#7fd3ff'],721:['Crippled','#c79a6b'],791:['Fear','#a95cff'],727:['Immobile','#b07a4a'],26766:['Slow','#d9b3ff'],27705:['Taunt','#ff5f8f'],742:['Weakness','#d9c36b'],738:['Vulnerability','#ff7a7a']};
const TRACK=new Set([...Object.keys(BN),...Object.keys(CN)].map(Number));
const MISS=new Set([3,4,6,7]);

/* ---------- reading the log ---------- */
async function unzip(buf){
  const dv=new DataView(buf);
  if(dv.getUint32(0,true)!==0x04034b50)return new Uint8Array(buf);
  let e=buf.byteLength-22;while(e>=0&&dv.getUint32(e,true)!==0x06054b50)e--;
  if(e<0)throw new Error('Broken zip file');
  const cd=dv.getUint32(e+16,true),method=dv.getUint16(cd+10,true),csize=dv.getUint32(cd+20,true),lho=dv.getUint32(cd+42,true);
  const start=lho+30+dv.getUint16(lho+26,true)+dv.getUint16(lho+28,true);
  const data=buf.slice(start,start+csize);
  if(method===0)return new Uint8Array(data);
  if(typeof DecompressionStream==='undefined')throw new Error('This browser cannot unzip; use a current Chrome, Edge or Firefox.');
  const s=new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(s).arrayBuffer());
}
function parse(u8){
  const dv=new DataView(u8.buffer,u8.byteOffset,u8.byteLength),td=new TextDecoder();
  if(td.decode(u8.subarray(0,4))!=='EVTC')throw new Error('Not an arcdps log');
  if(u8[12]!==1)throw new Error('Unsupported log revision '+u8[12]+' (needs a current arcdps)');
  let o=16;const na=dv.getUint32(o,true);o+=4;
  const ag=new Map();
  for(let i=0;i<na;i++,o+=96){
    const addr=dv.getBigUint64(o,true),prof=dv.getUint32(o+8,true),elite=dv.getUint32(o+12,true);
    const parts=td.decode(u8.subarray(o+28,o+92)).split('\0');
    ag.set(addr,{addr,prof,elite,gad:elite===0xffffffff&&(prof>>>16)===0xffff,name:parts,tr:[],ev:[],sp:[],hp:[],br:[],fc:[],ws:[],team:0});
  }
  const ns=dv.getUint32(o,true);o+=4;const skills={};
  for(let i=0;i<ns;i++,o+=68){const id=dv.getInt32(o,true);skills[id]=td.decode(u8.subarray(o+4,o+68)).split('\0')[0]}
  const n=Math.floor((u8.length-o)/64);
  let t0=null,t1=0,pov=null,mapid=0,serverTs=0,wvw=null;const sbaRaw=[],sbaLast=new Map(),objStat=[],gmk=[],bufE=[],remE=[],gfx=[],openFx=new Map(),mark=[],cdm=[],mis=[],openM=new Map(),inst=new Map(),rawHits=[],casts=[],aims=[],dmg=new Map(),masterOf=new Map();
  for(let i=0;i<n;i++){
    const e=o+i*64,sc=u8[e+56],t=Number(dv.getBigUint64(e,true)),src=dv.getBigUint64(e+8,true);
    // last time any event mentions an agent (as source, or as target of a combat/buff event): used to end summons that never log a death or despawn
    {const A=ag.get(src);if(A&&sc!==9&&sc!==10&&sc!==13&&sc!==25)A.ls=t;if(!sc){const B=ag.get(dv.getBigUint64(e+16,true));if(B)B.ls=t}}
    if(sc){
      const a=ag.get(src);
      if(sc===9){t0=t;serverTs=dv.getUint32(e+24,true)}else if(sc===10)t1=t;else if(sc===13)pov=src;else if(sc===25)mapid=Number(src&0xffffffffn);
      else if(sc>=57&&sc<=59&&!a){}
      else if(sc===74){wvw={red:dv.getUint32(e+20,true),blue:dv.getUint32(e+24,true),green:dv.getUint32(e+28,true)}}
      else if(sc===75){objStat.push({t,id:dv.getUint32(e+36,true),team:dv.getUint32(e+28,true),type:u8[e+49],map:dv.getUint32(e+24,true)})}
      else if(sc===53){const x=dv.getFloat32(e+8,true),y=dv.getFloat32(e+12,true),z=dv.getFloat32(e+16,true);gmk.push({t,i:dv.getUint32(e+36,true),x,y,h:-z,rm:!(isFinite(x)&&isFinite(y)&&isFinite(z))||(x===0&&y===0&&z===0)})}
      else if(sc===18||sc===69){const id=dv.getUint32(e+36,true),dur=dv.getInt32(e+24,true);if(TRACK.has(id)&&dur>0)bufE.push({t,k:0,ag:dv.getBigUint64(e+16,true),by:src,id,dur,tid:dv.getUint32(e+60,true)});else if(!BOONS.has(id)&&!CONDI.has(id)){const key=src+'|'+id,l=sbaLast.get(key);if(l===undefined||t-l>1000){sbaLast.set(key,t);sbaRaw.push({t,src,id})}}}
      else if(sc===70){const id=dv.getUint32(e+36,true);if(TRACK.has(id))bufE.push({t,k:1,ag:dv.getBigUint64(e+16,true),id,dur:dv.getUint32(e+32,true),tid:dv.getUint32(e+60,true)})}
      else if(sc===71||sc===72){const id=dv.getUint32(e+36,true),v=dv.getInt32(e+24,true),br=u8[e+52],by=dv.getBigUint64(e+16,true);
        if(TRACK.has(id))bufE.push({t,k:sc===71?2:3,ag:src,id,tid:sc===71?dv.getUint32(e+60,true):0});
        if(br!==3&&v>100&&by&&by!==src&&(BOONS.has(id)||CONDI.has(id)))remE.push({t,vict:src,by,id,boon:BOONS.has(id)})}
      else if(sc===60){const f={t,src,x:dv.getInt16(e+16,true)*10,y:dv.getInt16(e+18,true)*10,h:-dv.getInt16(e+20,true)*10,dur:dv.getUint32(e+48,true),sc:dv.getInt16(e+58,true)/1000||1,id:dv.getUint32(e+36,true),t1:null};gfx.push(f);openFx.set(dv.getUint32(e+60,true),f)}
      else if(sc===61){const f=openFx.get(dv.getUint32(e+60,true));if(f&&f.t1===null)f.t1=t}
      else if(!a)continue;
      else if(sc===19){const x=dv.getFloat32(e+16,true),y=dv.getFloat32(e+20,true),z=dv.getFloat32(e+24,true);if(isFinite(z)&&(x||y))a.tr.push([t,x,y,-z])}
      else if(sc===22){const nt=dv.getUint32(e+16,true),ot=dv.getUint32(e+24,true);if(nt||ot)a.team=nt||ot}
      else if(sc>=57&&sc<=59){const tid=dv.getUint32(e+60,true),sk=dv.getUint32(e+36,true);
        if(sc===57){const m={t0:t,src,sk,segs:[],t1:null,end:null,hit:0,cpos:[dv.getInt16(e+24,true)*10,dv.getInt16(e+26,true)*10,-dv.getInt16(e+28,true)*10]};mis.push(m);openM.set(tid,m)}
        else{let m=openM.get(tid);if(!m||m.t1!==null){m={t0:t,src,sk,segs:[],t1:null,end:null,hit:0};mis.push(m);openM.set(tid,m)}
          if(sc===58){const dA=dv.getBigUint64(e+16,true);if(dA)aims.push({t,src,dst:dA,sk,k:'m'})}
          if(sc===58)m.segs.push({t,tx:dv.getInt16(e+24,true)*10,ty:dv.getInt16(e+26,true)*10,th:-dv.getInt16(e+28,true)*10,cx:dv.getInt16(e+30,true)*10,cy:dv.getInt16(e+32,true)*10,ch:-dv.getInt16(e+34,true)*10,spd:dv.getInt16(e+58,true)});
          else{m.t1=t;m.end=[dv.getInt16(e+28,true)*10,dv.getInt16(e+30,true)*10,-dv.getInt16(e+32,true)*10];m.hit=u8[e+57]}}}
      else if(sc===67){const sk=dv.getUint32(e+36,true),dA=dv.getBigUint64(e+16,true);casts.push({t,src,sk,dur:0,anim:1});if(dA)aims.push({t,src,dst:dA,sk,k:'a'})}
      else if(sc===21)a.fc.push([t,[dv.getFloat32(e+16,true),dv.getFloat32(e+20,true)]]);else if(sc===11)a.ws.push([t,dv.getUint32(e+16,true)]);
      else if(sc===8)a.hp.push([t,dv.getUint32(e+16,true)/100]);else if(sc===38)a.br.push([t,dv.getUint32(e+16,true)/100]);
      else if(sc===37)mark.push({t,src,cmd:u8[e+49]===1&&dv.getInt32(e+24,true)!==0,off:dv.getInt32(e+24,true)===0});
      else if(sc===4)a.ev.push([t,'dead']);else if(sc===5)a.ev.push([t,'down']);else if(sc===3)a.ev.push([t,'up']);
      else if(sc===6)a.sp.push([t,1]);else if(sc===7)a.sp.push([t,0]);
      continue;
    }
    const act=u8[e+51],brem=u8[e+52],sk=dv.getUint32(e+36,true),si=dv.getUint16(e+40,true),sm=dv.getUint16(e+44,true);
    if(si)inst.set(si,src);if(sm)masterOf.set(src,sm);
    if(act===1||act===2){casts.push({t,src,sk,dur:dv.getInt32(e+24,true)});continue}
    if(act||brem)continue;
    const buff=u8[e+49],val=dv.getInt32(e+24,true);
    if(buff===0){const res=u8[e+50];rawHits.push({t,src,dst:dv.getBigUint64(e+16,true),sk,v:val,r:res});if(val>0)dmg.set(src,(dmg.get(src)||0)+val)}
    else{const bd=dv.getInt32(e+28,true);if(bd>0){dmg.set(src,(dmg.get(src)||0)+bd);cdm.push({t,src,v:bd})}}
  }
  if(t0===null)t0=0;
  const ownerOf=addr=>{const m=masterOf.get(addr);return m&&inst.has(m)?inst.get(m):addr};
  const dmg2=new Map();for(const [a,v] of dmg){const w=ownerOf(a);dmg2.set(w,(dmg2.get(w)||0)+v)}
  const rec=new Map(),out=[];
  for(const a of ag.values()){
    if(!a.tr.length)continue;const isp=a.elite!==0xffffffff,nm=a.name[0]||'';
    if(!isp&&(!nm||/^gd\d/.test(nm)))continue;
    a.tr.sort((x,y)=>x[0]-y[0]);
    const r={id:out.length,n:nm,p:isp,t:a.team,tr:a.tr.map(s=>[s[0]-t0,s[1],s[2],s[3]]),ev:a.ev.sort((x,y)=>x[0]-y[0]).map(s=>[s[0]-t0,s[1]]),sp_:a.sp.sort((x,y)=>x[0]-y[0]).map(s=>[s[0]-t0,s[1]])};
    r.ls=a.ls!=null?a.ls-t0:null;r.fc=a.fc.map(([t,v])=>[t-t0,v]);r.ws=a.ws.map(([t,v])=>[t-t0,v]);r.gad=a.gad;r.hp=a.hp.map(([t,v])=>[t-t0,v]);r.br=a.br.map(([t,v])=>[t-t0,v]);
    if(isp){r.eid=a.elite;r.pr=PROF[a.prof]||'?';r.sp=ELITE[a.elite]||r.pr;r.ac=(a.name[1]||'').replace(/^:/,'');r.g=a.name[2]||'';r.sq=!!r.ac;r.dmg=dmg2.get(a.addr)||0}
    rec.set(a.addr,r);out.push(r);
  }
  const resolve=addr=>rec.get(addr)||rec.get(ownerOf(addr));
  for(const [addr,r] of rec){if(r.p)continue;const o=rec.get(ownerOf(addr));if(o&&o!==r&&o.p)r.own=o}
  const hits=[];for(const h of rawHits){const s=resolve(h.src),d=rec.get(h.dst);if(!s||!d||s===d)continue;if(h.v<=0&&!MISS.has(h.r))continue;hits.push({t:h.t-t0,s,d,sk:h.sk,v:h.v,r:h.r,own:rec.get(ownerOf(h.src))||s})}
  hits.sort((a,b)=>a.t-b.t);
  const cs=[];for(const c of casts){const s=rec.get(c.src);if(s)cs.push({t:c.t-t0,s,sk:c.sk,dur:Math.max(300,c.dur)})}
  cs.sort((a,b)=>a.t-b.t);
  const am=[];for(const x of aims){const s=resolve(x.src),d=rec.get(x.dst);if(!s||!d||s===d)continue;am.push({t:x.t-t0,s,d,sk:x.sk,k:x.k,own:rec.get(ownerOf(x.src))||s})}am.sort((a,b)=>a.t-b.t);
  // projectiles move through their logged points: creation, every launch (incl. turning points), removal
  const ms=[];for(const m of mis){const s=resolve(m.src);if(!s||!m.segs.length)continue;
    const mm={t0:m.t0-t0,s,own:rec.get(ownerOf(m.src))||s,sk:m.sk,hit:m.hit,start:m.cpos&&m.t0<m.segs[0].t?m.cpos:null,segs:m.segs.map(g=>({...g,t:g.t-t0}))};
    ms.push(missilePath(mm,m.t1!==null&&m.end?m.t1-t0:null,m.end))}
  ms.sort((a,b)=>a.t0-b.t0);
  let sqT=ag.get(pov)?.team;
  const pl=out.filter(r=>r.p),sqTeams={};for(const r of pl)if(r.sq&&r.t)sqTeams[r.t]=(sqTeams[r.t]||0)+1;
  if(!sqT){sqT=+Object.keys(sqTeams).sort((a,b)=>sqTeams[b]-sqTeams[a])[0]||0}
  if(new Set(pl.map(r=>r.t)).size<2)for(const r of pl)if(!r.sq)r.t=-1;  // no team data: treat non-squad players as enemies
  // boon stacks per agent
  const stk=new Map(),bf=new Map();
  for(const b of bufE){const key=b.ag+'|'+b.id;let S=stk.get(key);if(!S){S=new Map();stk.set(key,S)}let L=bf.get(b.ag);if(!L){L={};bf.set(b.ag,L)}const I=(L[b.id]??=[]);
    if(b.k===0){const ex=b.tid&&S.get(b.tid);if(ex)ex[1]=b.t+b.dur;else{const st=[b.t,b.t+b.dur];I.push(st);if(b.tid)S.set(b.tid,st);else S.set('n'+I.length,st)}}
    else if(b.k===1){const ex=S.get(b.tid);if(ex)ex[1]=b.t+b.dur}
    else if(b.k===2){let ex=b.tid&&S.get(b.tid);if(!ex){for(const [k2,v] of S){ex=v;S.delete(k2);break}}else S.delete(b.tid);if(ex)ex[1]=Math.min(ex[1],b.t)}
    else{for(const v of S.values())v[1]=Math.min(v[1],b.t);S.clear()}}
  for(const [addr,L] of bf){const r=rec.get(addr);if(!r)continue;r.bf={};for(const id in L)r.bf[id]=L[id].map(([a,b])=>[a-t0,b-t0])}
  for(const r of out){r.strips=0;r.cleanses=0}
  const rem=[];for(const x of remE){const v=rec.get(x.vict),b=resolve(x.by);if(!v||!b||!b.p)continue;const own=rec.get(ownerOf(x.by))||b;
    if(x.boon&&v.t!==own.t){own.strips++;rem.push({t:x.t-t0,v,by:own,id:x.id,k:'strip'})}
    else if(!x.boon&&v.t===own.t&&v!==own){own.cleanses++;rem.push({t:x.t-t0,v,by:own,id:x.id,k:'cleanse'})}}
  const fx=[];for(const f of gfx){const s=resolve(f.src);if(!s)continue;const own=rec.get(ownerOf(f.src))||s;if(!own.p)continue;
    if(f.dur<500||f.dur>10000)continue;const end=Math.min(f.t+f.dur,f.t1??Infinity);if(end-f.t<300)continue;fx.push({t:f.t-t0,t1:end-t0,x:f.x,y:f.y,h:f.h,r:Math.min(360,Math.max(90,180*f.sc)),own})}
  fx.sort((a,b)=>a.t-b.t);
  const cmd=[];for(const m of mark){const r=rec.get(m.src);if(!r)continue;if(m.cmd)cmd.push([m.t-t0,r,1]);else if(m.off)cmd.push([m.t-t0,r,0])}
  const cdmg=[];for(const c of cdm){const s=resolve(c.src);if(s)cdmg.push({t:c.t-t0,own:rec.get(ownerOf(c.src))||s,v:c.v})}
  const gm=gmk.map(g=>({...g,t:g.t-t0}));
  const sba=[];for(const b of sbaRaw){const r=rec.get(b.src);if(!r||!r.p)continue;sba.push({t:b.t-t0,own:r,id:b.id})}
  return {sba,wvw,objStat:objStat.filter(e=>!e.map||e.map===mapid).map(e=>({...e,t:Math.max(0,e.t-t0)})),serverTs,rem,fx,cmd,cdmg,gm,missiles:ms,agents:out,hits,casts:cs,aims:am,skills,mapid,dur:(t1||t0)-t0||Math.max(...out.flatMap(a=>a.tr.map(s=>s[0]))),pov:ag.get(pov)?.name[0]||'?',squadTeam:sqT};
}
// end point for projectiles whose removal was not logged: stop at the aimed point, never past the skill's range
function projEnd(m,range){const g=m.segs[m.segs.length-1],dx=g.tx-g.cx,dy=g.ty-g.cy,dh=g.th-g.ch,dist=Math.hypot(dx,dy);
  const go=dist>60?Math.min(dist,range):0,k=dist>0?go/dist:0,spd=g.spd>0?g.spd:1000,dur=go>0?go/spd*1000:600;
  while(m.kf.length&&(m.kf[m.kf.length-1][4]==='x'||m.kf[m.kf.length-1][4]==='r'))m.kf.pop();m.retDone=false;
  m.t1=g.t+dur;m.end=[g.cx+dx*k,g.cy+dy*k,g.ch+dh*k];m.kf.push([m.t1,...m.end,'x'])}
// the points a projectile moves through; end is null when its removal was not logged
function missilePath(m,t1,end){
  const kf=m.kf=[];if(m.start)kf.push([m.t0,...m.start]);
  for(const g of m.segs)if(!kf.length||g.t>kf[kf.length-1][0]||Math.hypot(g.cx-kf[kf.length-1][1],g.cy-kf[kf.length-1][2])>5)kf.push([g.t,g.cx,g.cy,g.ch]);
  m.noRem=t1===null;
  if(m.noRem)projEnd(m,1200);else{m.t1=t1;m.end=end;kf.push([t1,...end])}
  return m}

/* ---------- replay file: the parsed fight as gzipped JSON, see core/FORMAT.md ---------- */
const FORMAT='gw2-wvw-replay';
// Raise V when an older viewer could not read the file.
const V=2;
// Change PARSER when parse() gives a different result for the same log.
const PARSER='2026-12-13';

// A list of records is stored as one array per field.
const num=(scale=1)=>({enc:c=>c.map(v=>Math.round(v*scale)),dec:c=>scale===1?c:c.map(v=>v/scale)});
const delta=(scale=1)=>({
  enc:c=>{let p=0;return c.map(v=>{const q=Math.round(v*scale),d=q-p;p=q;return d})},
  dec:c=>{let p=0;return c.map(d=>(p+=d)/scale)}});
const int=num(),time=delta(),pos=delta(),raw={enc:c=>c,dec:c=>c};
const agent={enc:(c,ix)=>c.map(a=>{if(!ix.has(a))throw new Error('Replay refers to an unknown agent');return ix.get(a)}),dec:(c,agents)=>c.map(i=>agents[i])};

const record=fields=>({keys:Object.keys(fields),fields,make:()=>({})});
const tuple=(...types)=>({keys:types.map((_,i)=>i),fields:types,make:()=>[]});
function encList(list,S,ix){
  for(const o of list)for(const k of Object.keys(o))if(!(k in S.fields))throw new Error(`Replay format has no field "${k}"`);
  return S.keys.map(k=>S.fields[k].enc(list.map(o=>o[k]),ix));
}
function decList(cols,S,agents){
  const C=S.keys.map((k,i)=>S.fields[k].dec(cols[i],agents)),out=new Array(C[0].length);
  for(let i=0;i<out.length;i++){const o=S.make();for(let j=0;j<C.length;j++)o[S.keys[j]]=C[j][i];out[i]=o}
  return out;
}

const LISTS={
  hits:record({t:time,s:agent,d:agent,sk:int,v:int,r:int,own:agent}),
  casts:record({t:time,s:agent,sk:int,dur:int}),
  aims:record({t:time,s:agent,d:agent,sk:int,k:raw,own:agent}),
  rem:record({t:time,v:agent,by:agent,id:int,k:raw}),
  fx:record({t:time,t1:time,x:int,y:int,h:int,r:int,own:agent}),
  cdmg:record({t:time,own:agent,v:int}),
  sba:record({t:time,own:agent,id:int}),
  cmd:tuple(time,agent,int),
  gm:record({t:time,i:int,x:int,y:int,h:int,rm:raw}),
  objStat:record({t:time,id:int,team:int,type:int,map:int})
};
const TRACKS={tr:tuple(time,pos,pos,pos),ev:tuple(time,raw),sp_:tuple(time,int),ws:tuple(time,int),hp:tuple(time,delta(100)),br:tuple(time,delta(100)),fc:tuple(time,num(100),num(100))};
const BUFF=tuple(time,time);
const SEG=record({t:time,tx:pos,ty:pos,th:pos,cx:pos,cy:pos,ch:pos,spd:int});
const MISSILE=record({t0:time,s:agent,own:agent,sk:int,hit:int});
const AGENT_PLAIN=['n','p','t','ls','gad','eid','pr','sp','ac','g','sq','dmg','strips','cleanses'];
const TOP_PLAIN=['wvw','serverTs','skills','mapid','dur','pov','squadTeam'];

const known=(o,keys,what)=>{for(const k of Object.keys(o))if(!keys.has(k))throw new Error(`Replay format has no ${what} field "${k}"`)};
const AGENT_KEYS=new Set([...AGENT_PLAIN,...Object.keys(TRACKS),'id','own','bf']);
const TOP_KEYS=new Set([...TOP_PLAIN,...Object.keys(LISTS),'agents','missiles']);
const MISSILE_KEYS=new Set([...MISSILE.keys,'start','segs','kf','noRem','t1','end','retDone']);

// D must come straight from parse(): the viewer changes the object once it opens it.
function encodeReplay(D,file){
  known(D,TOP_KEYS,'replay');
  const ix=new Map(D.agents.map((a,i)=>[a,i])),out={format:FORMAT,v:V,parser:PARSER,file:file||D.file||null};
  for(const k of TOP_PLAIN)out[k]=D[k];
  out.agents=D.agents.map(a=>{
    known(a,AGENT_KEYS,'agent');const r={};
    for(const k of AGENT_PLAIN)if(a[k]!==undefined)r[k]=a[k];
    if(a.own)r.own=ix.get(a.own);
    for(const k in TRACKS){const L=k==='fc'?a.fc.map(([t,v])=>[t,v[0],v[1]]):a[k];if(L.length)r[k]=encList(L,TRACKS[k])}
    if(a.bf){r.bf={};for(const id in a.bf)r.bf[id]=encList(a.bf[id],BUFF)}
    return r});
  // a removed marker is logged at infinity, which JSON cannot hold
  const gm=D.gm.map(g=>g.rm?{...g,x:0,y:0,h:0}:g);
  for(const k in LISTS)out[k]=encList(k==='gm'?gm:D[k],LISTS[k],ix);
  const M=D.missiles;for(const m of M)known(m,MISSILE_KEYS,'projectile');
  const pick=m=>Object.fromEntries(MISSILE.keys.map(k=>[k,m[k]]));
  out.missiles={
    list:encList(M.map(pick),MISSILE,ix),
    // rounded like the segment times
    start:M.map(m=>m.start&&m.start.map(Math.round)),
    end:M.map(m=>m.noRem?null:[Math.round(m.t1-m.t0),...m.end.map(Math.round)]),
    count:M.map(m=>m.segs.length),
    segs:encList(M.flatMap(m=>m.segs),SEG)};
  return out;
}
function decodeReplay(F){
  if(!F||F.format!==FORMAT)throw new Error('Not a parsed GW2 replay file');
  if(F.v>V)throw new Error('This replay file needs a newer viewer (file version '+F.v+')');
  const D=F.v===1?decodeV1(F):decodeV2(F);if(F.file)D.file=F.file;return D;
}
// version 1 is the parsed object itself, with agent links as {"@":index} and non-finite numbers as {"#":"NaN"}
function decodeV1(F){
  const D=F.D,A=D.agents,only=(x,k)=>k in x&&Object.keys(x).length===1;
  const fix=v=>{for(const k in v){const x=v[k];if(!x||typeof x!=='object')continue;
    if(only(x,'@'))v[k]=A[x['@']];else if(only(x,'#'))v[k]=Number(x['#']);else fix(x)}};
  for(const k in D)if(k!=='agents')fix(D[k]);
  for(const a of A)fix(a);
  return D;
}
function decodeV2(F){
  const D={};for(const k of TOP_PLAIN)D[k]=F[k];
  D.agents=F.agents.map((r,id)=>{
    const a={id};for(const k of AGENT_PLAIN)if(r[k]!==undefined)a[k]=r[k];
    for(const k in TRACKS)a[k]=r[k]?decList(r[k],TRACKS[k]):[];
    a.fc=a.fc.map(([t,x,y])=>[t,[x,y]]);
    if(r.bf){a.bf={};for(const b in r.bf)a.bf[b]=decList(r.bf[b],BUFF)}
    return a});
  F.agents.forEach((r,i)=>{if(r.own!==undefined)D.agents[i].own=D.agents[r.own]});
  for(const k in LISTS)D[k]=decList(F[k],LISTS[k],D.agents);
  const segs=decList(F.missiles.segs,SEG);let at=0;
  D.missiles=decList(F.missiles.list,MISSILE,D.agents).map((m,i)=>{
    const e=F.missiles.end[i];m.start=F.missiles.start[i];m.segs=segs.slice(at,at+=F.missiles.count[i]);
    return missilePath(m,e&&m.t0+e[0],e&&e.slice(1))});
  return D;
}

/* ---------- any supported file (.zevtc, .evtc, .zip, replay file) to a parsed fight ---------- */
const isReplay=u8=>u8[0]===0x1f&&u8[1]===0x8b||u8[0]===0x7b;
async function readReplay(buf){
  const u8=new Uint8Array(buf);
  if(!isReplay(u8))return parse(await unzip(buf));
  // a server may already have unpacked it (Content-Encoding: gzip)
  if(u8[0]===0x7b)return decodeReplay(JSON.parse(new TextDecoder().decode(u8)));
  if(typeof DecompressionStream==='undefined')throw new Error('This browser cannot unzip; use a current Chrome, Edge or Firefox.');
  return decodeReplay(await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).json());
}

globalThis.ReplayCore={PROF,ELITE,BOONS,CONDI,BN,CN,TRACK,MISS,V,PARSER,unzip,parse,projEnd,encodeReplay,decodeReplay,readReplay};
})();
