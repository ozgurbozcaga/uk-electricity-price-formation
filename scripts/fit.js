/* Fit statistics for each model version against both observed prices. Run: node scripts/fit.js */
const M=require('../model/model.js');const D=require('../data/processed/hourly_2026-12-01_07.json');
const N=168,ALL=[...Array(N).keys()];
function stats(p,t){const ix=ALL.filter(i=>t[i]!=null);const n=ix.length;let mp=0,mt=0,ae=0;ix.forEach(i=>{mp+=p[i];mt+=t[i];ae+=Math.abs(p[i]-t[i])});mp/=n;mt/=n;
 let c=0,vx=0,vy=0;ix.forEach(i=>{c+=(p[i]-mp)*(t[i]-mt);vx+=(p[i]-mp)**2;vy+=(t[i]-mt)**2});return `MAE ${(ae/n).toFixed(1)} r ${(c/Math.sqrt(vx*vy)).toFixed(3)} mean ${mp.toFixed(1)} vs ${mt.toFixed(1)}`}
const V=[['v2 (actual flows, storage at BM offers)',M.PRESETS.v2],['v2, balancing-offer view',Object.assign({},M.PRESETS.v2,{view:'bm'})],['v3 calibrated for day-ahead auction',M.PRESETS.da],['v3 calibrated for spot index',M.PRESETS.mid]];
for(const [n,o] of V){const A=Object.assign({},M.DEF,o);const r=ALL.map(i=>M.hour(D,i,A));const p=r.map(x=>x.price);const mg={};r.forEach(x=>mg[x.marg]=(mg[x.marg]||0)+1);
 console.log(n+'\n  day-ahead (IMRP, 144 h): '+stats(p,D.imrp)+'\n  spot (APX MID, 168 h):   '+stats(p,D.mid)+'\n  price setters: '+JSON.stringify(mg))}
