/* Grid search over model options (coupling, storage price, scarcity mark-up, day-ahead forecasts) with leave-one-day-out validation. Run: node scripts/calibrate.js (about 2 minutes) */
const M=require('../model/model.js');const D=require('../data/processed/hourly_2026-12-01_07.json');
Object.assign(D,require('../data/raw/elexon_dayahead_wind_demand_forecasts.json'));const im=D.imrp;
const stats=(p,t,idx)=>{idx=idx.filter(i=>t[i]!=null&&p[i]!=null);const n=idx.length;let ae=0,se=0,mp=0,mt=0;idx.forEach(i=>{ae+=Math.abs(p[i]-t[i]);se+=(p[i]-t[i])**2;mp+=p[i];mt+=t[i]});mp/=n;mt/=n;let c=0,vx=0,vy=0;idx.forEach(i=>{c+=(p[i]-mp)*(t[i]-mt);vx+=(p[i]-mp)**2;vy+=(t[i]-mt)**2});return {mae:ae/n,rmse:Math.sqrt(se/n),corr:c/Math.sqrt(vx*vy),bias:mp-mt}};
const ALL=[...Array(168).keys()];
const V=[];
for(const da of [false,true])for(const couple of [false,true])for(const k of couple?[0.25,0.5,0.75,1]:[1])for(const fee of couple?[0,5,10,20,40]:[0])for(const s of ['bm',150,200,250,300])for(const a of [0,100,200,300])for(const b of a?[4000,6000,8000]:[6000]){
 const P={da,couple,coupleK:k,coupleFee:fee,scarA:a,scarB:b};if(s!=='bm')Object.assign(P,{storeFrom:'fixed',ps:s,other:s});
 const A=Object.assign({},M.DEF,P);const r=ALL.map(i=>M.hour(D,i,A));V.push({P:{da,couple,k,fee,s,a,b},p:r.map(x=>x.price),marg:r.map(x=>x.marg)})}
console.error('evals',V.length);
function fit(t,idx,f){let best=null;for(const v of V){if(f&&!f(v.P))continue;const m=stats(v.p,t,idx).mae;if(!best||m<best.m)best={v,m}}return best}
function loo(t,f){const pred=Array(168).fill(null),picks=[];for(let d=0;d<7;d++){const tr=ALL.filter(i=>Math.floor(i/24)!=d&&t[i]!=null),te=ALL.filter(i=>Math.floor(i/24)==d);if(!te.some(i=>t[i]!=null))continue;const b=fit(t,tr,f);picks.push(b.v.P);te.forEach(i=>pred[i]=b.v.p[i])}return {cv:stats(pred,t,ALL),picks}}
const fams={base:P=>!P.da&&!P.couple&&P.s==='bm'&&!P.a,da_only:P=>P.da&&!P.couple&&P.s==='bm'&&!P.a,rt_couple_all:P=>!P.da&&P.couple,da_couple:P=>P.da&&P.couple&&P.s==='bm'&&!P.a,da_couple_all:P=>P.da&&P.couple,da_all:P=>P.da,any:null};
const fmt=P=>`${P.da?'DA':'RT'}${P.couple?'C':'-'}k${P.k}f${P.fee}s${P.s}a${P.a}b${P.b}`;
for(const [tn,t] of [['MID',D.mid],['IMRP',im]]){console.log('=== ',tn);
 for(const f in fams){const full=fit(t,ALL,fams[f]);const ins=stats(full.v.p,t,ALL);const c=loo(t,fams[f]);const mg={};full.v.marg.forEach(m=>mg[m]=(mg[m]||0)+1);
  console.log(f.padEnd(13),fmt(full.v.P),'in',ins.mae.toFixed(1),ins.corr.toFixed(3),'| LOO',c.cv.mae.toFixed(1),c.cv.rmse.toFixed(1),c.cv.corr.toFixed(3),'bias',c.cv.bias.toFixed(1),'|',c.picks.map(fmt).join(' '),JSON.stringify(mg))}}

