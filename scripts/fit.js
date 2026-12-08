const M=require('../model/model.js');const D=require('../data/processed/hourly_2026-12-01_07.json');
function run(over){const A=Object.assign({},M.DEF,over);const r=[];for(let i=0;i<168;i++)r.push(M.hour(D,i,A));
 const p=r.map(x=>x.price),m=D.mid;const mean=a=>a.reduce((s,v)=>s+v,0)/a.length;const mp=mean(p),mm=mean(m);
 let c=0,vx=0,vy=0,ae=0;for(let i=0;i<168;i++){c+=(p[i]-mp)*(m[i]-mm);vx+=(p[i]-mp)**2;vy+=(m[i]-mm)**2;ae+=Math.abs(p[i]-m[i])}
 const mg={};r.forEach(x=>mg[x.marg]=(mg[x.marg]||0)+1);
 return {mean:mp.toFixed(1),mid:mm.toFixed(1),mae:(ae/168).toFixed(1),corr:(c/Math.sqrt(vx*vy)).toFixed(3),marg:mg,min:Math.min(...p).toFixed(0),max:Math.max(...p).toFixed(0),r}}
for(const [n,o] of [['cost',{}],['cost-sys',{system:true}],['cost-fixedstore',{storeFrom:'fixed'}],['bm',{view:'bm'}],['bm-sys',{view:'bm',system:true}]]){const x=run(o);delete x.r;console.log(n,JSON.stringify(x))}
const x=run({});for(const i of [3,18,40,63,66,88,140])console.log(i,x.r[i].Q.toFixed(1),x.r[i].Qd.toFixed(1),x.r[i].price.toFixed(0),D.mid[i],x.r[i].marg,x.r[i].expC.toFixed(1),x.r[i].expCleared.toFixed(1))
