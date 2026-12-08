/* Merit-order model v2. All quantities GW, prices GBP/MWh. */
const FUELS=[
 {k:'wind',n:'Wind (transmission)',s:'Wind',c:'#4fb3e8'},
 {k:'embwind',n:'Embedded wind',s:'Emb. wind',c:'#9ad3f2'},
 {k:'solar',n:'Solar (embedded)',s:'Solar',c:'#f4e27a'},
 {k:'hydro',n:'Hydro',s:'Hydro',c:'#2f6fd0'},
 {k:'nuclear',n:'Nuclear',s:'Nuclear',c:'#a07be0'},
 {k:'irl',n:'Irish links',s:'Irish links',c:'#c3ccd8'},
 {k:'biomass',n:'Biomass',s:'Biomass',c:'#78b856'},
 {k:'imports',n:'Continental imports',s:'Imports',c:'#9aa7b8'},
 {k:'ccgt',n:'Gas CCGT',s:'CCGT',c:'#f08a3c'},
 {k:'ps',n:'Pumped storage',s:'Pumped',c:'#3cc6b4'},
 {k:'other',n:'Batteries & other',s:'Batteries',c:'#e2b93b'},
 {k:'ocgt',n:'Gas OCGT',s:'OCGT',c:'#e0524a'},
 {k:'oil',n:'Oil',s:'Oil',c:'#9c6b4a'},
 {k:'exports',n:'Export bids',s:'Export bid',c:'#d9e1ec'}];
const LINKZONE={INTFR:'FR',INTIFA2:'FR',INTELEC:'FR',INTNED:'NL',INTNEM:'BE',INTNSL:'NO2',INTVKL:'DK1',INTIRL:null,INTEW:null,INTGRNL:null};
const LINKNAME={INTFR:'IFA (France)',INTIFA2:'IFA2 (France)',INTELEC:'ElecLink (France)',INTNED:'BritNed (NL)',INTNEM:'Nemo (Belgium)',INTNSL:'North Sea Link (Norway)',INTVKL:'Viking (Denmark)',INTIRL:'Moyle (N. Ireland)',INTEW:'East-West (Ireland)',INTGRNL:'Greenlink (Ireland)'};
const DEF={hhvBest:54.3,hhvWorst:44.0,vom:4.7,ocgtHhv:35.1,ocgtVom:4.8,cps:18,co2:0.184,nuclear:10,hydro:5,wind:0,biomass:45,oil:300,
 storeFrom:'bm',ps:300,other:300,system:false,view:'cost',gasAdj:0,ukaAdj:0,ccgtAvailAdj:0,
 da:false,couple:false,coupleK:1,coupleFee:0,scarA:0,scarB:6000};
/* calibrated presets (grid search, checked leave-one-day-out; see scripts/fit.js) */
const PRESETS={
 v2:{couple:false,storeFrom:'bm',ps:300,other:300,scarA:0,scarB:6000,coupleK:1,coupleFee:0},
 da:{couple:true,coupleK:1,coupleFee:20,storeFrom:'bm',ps:300,other:300,scarA:200,scarB:6000},
 mid:{couple:true,coupleK:0.75,coupleFee:20,storeFrom:'fixed',ps:250,other:250,scarA:200,scarB:6000}};
const CAP={INTFR:2.0,INTIFA2:1.0,INTELEC:1.0,INTNED:1.0,INTNEM:1.0,INTNSL:1.4,INTVKL:1.4};
const f3=x=>x/1000;
function ccgtCost(D,A,day,eff){const g=(D.gas[day]+A.gasAdj)*0.34121;const c=(D.uka[day]+A.ukaAdj+A.cps)*A.co2;return (g+c)/(eff/100)+A.vom}
function hour(D,i,A){
 const day=Math.floor(i/24),G=D.gen,h={};
 for(const k in G)h[k]=f3(G[k][i]);
 const sys=A.system;
 const lk=Object.keys(D.links).map(l=>({l,z:LINKZONE[l],q:f3(D.links[l][i]),p:LINKZONE[l]?D.nb[LINKZONE[l]][i]:null}));
 const av=k=>D.avail[k]?f3(D.avail[k][day]||0):0;
 const B=[];const add=(k,cap,c0,c1,extra)=>{if(cap>0.0005)B.push(Object.assign({k,cap,c0,c1:c1==null?c0:c1},extra||{}))};
 const windQ=A.da&&D.wind_da?f3(D.wind_da[i]):h.wind;
 add('wind',windQ,A.wind);
 if(sys){add('embwind',f3(D.emb_wind[i]),A.wind);add('solar',f3(D.emb_solar[i]),0)}
 add('hydro',h.hydro,A.hydro);add('nuclear',h.nuclear,A.nuclear);
 const irl=lk.filter(x=>!x.z&&x.q>0).reduce((s,x)=>s+x.q,0);add('irl',irl,0);
 const bm=D.bm,offer=A.view==='bm';
 add('biomass',Math.max(av('BIOMASS'),h.biomass),offer?bm.bio[i]:A.biomass);
 if(A.couple)lk.filter(x=>x.z).forEach(x=>add('imports',CAP[x.l]*A.coupleK,x.p+A.coupleFee,null,{link:x.l}));
 else lk.filter(x=>x.z&&x.q>0).forEach(x=>add('imports',x.q,x.p,null,{link:x.l}));
 const ccap=Math.max(av('CCGT')+A.ccgtAvailAdj,h.ccgt);
 if(offer){
  const pts=[[0,bm.c05[i]],[.25,bm.c25[i]],[.55,bm.c55[i]],[.75,bm.c75[i]],[1,bm.c75[i]+1.25*(bm.c75[i]-bm.c55[i])]];
  for(let j=0;j<4;j++)add('ccgt',ccap*(pts[j+1][0]-pts[j][0]),pts[j][1],pts[j+1][1],{seg:j});
 }else{
  const N=4;for(let j=0;j<N;j++){const e0=A.hhvBest-(A.hhvBest-A.hhvWorst)*j/N,e1=A.hhvBest-(A.hhvBest-A.hhvWorst)*(j+1)/N;add('ccgt',ccap/N,ccgtCost(D,A,day,e0),ccgtCost(D,A,day,e1),{seg:j})}
 }
 const useBm=offer||A.storeFrom==='bm';
 add('ps',Math.max(av('PS'),h.ps_gen),useBm?bm.ps[i]:A.ps);
 add('other',Math.max(av('OTHER'),h.other),useBm?bm.oth[i]:A.other);
 add('ocgt',Math.max(av('OCGT'),h.ocgt),offer?bm.ocgt[i]:ccgtCost(D,A,day,A.ocgtHhv)-A.vom+A.ocgtVom);
 add('oil',Math.max(0.1,h.oil),A.oil);
 if(A.scarA&&D.dm){const ad=A.scarA*Math.exp(-D.dm[i]/A.scarB);B.forEach(b=>{if(['ccgt','ocgt','ps','other','oil'].includes(b.k)){b.c0+=ad;b.c1+=ad;b.scar=ad}})}
 B.sort((a,b)=>a.c0-b.c0||a.c1-b.c1);
 let x=0;B.forEach(b=>{b.x0=x;x+=b.cap;b.x1=x});
 /* demand: domestic inelastic (incl. pumping and Irish exports), then continental export bids */
 const exportsC=(A.couple?lk.filter(x=>x.z).map(x=>({l:x.l,q:CAP[x.l]*A.coupleK,p:x.p-A.coupleFee})):lk.filter(x=>x.z&&x.q<0).map(x=>({l:x.l,q:-x.q,p:x.p}))).sort((a,b)=>b.p-a.p);
 const exportsI=lk.filter(x=>!x.z&&x.q<0).reduce((s,x)=>s-x.q,0);
 const supplyAct=h.wind+h.hydro+h.nuclear+h.biomass+h.ccgt+h.ocgt+h.oil+h.coal+h.ps_gen+h.other+lk.filter(x=>x.q>0).reduce((s,x)=>s+x.q,0);
 const expC=exportsC.reduce((s,e)=>s+e.q,0);
 const contImp=lk.filter(x=>x.z&&x.q>0).reduce((s,x)=>s+x.q,0),contExp=lk.filter(x=>x.z&&x.q<0).reduce((s,x)=>s-x.q,0);
 let Qd=supplyAct-contExp;
 let daDem=0;if(A.da&&D.tsd_da){const ex=lk.filter(x=>x.q<0).reduce((s,x)=>s-x.q,0);daDem=f3(D.tsd_da[i]-D.itsdo[i])+ex;Qd+=daDem} if(sys)Qd+=f3(D.emb_wind[i])+f3(D.emb_solar[i]);
 const Dm=[{k:'domestic',q:Qd,p:Infinity}].concat(exportsC.map(e=>({k:'export',l:e.l,q:e.q,p:e.p})));
 let y=0;Dm.forEach(d=>{d.x0=y;y+=d.q;d.x1=y});
 const S=q=>{for(const b of B)if(q<=b.x1+1e-9)return b.c0+(b.c1-b.c0)*Math.max(0,q-b.x0)/b.cap;return 3000};
 const Dp=q=>{for(const d of Dm)if(q<d.x1-1e-9)return d.p;return -Infinity};
 /* find intersection by scanning */
 const tot=Math.min(B.at(-1).x1,y);let q=0,step=0.01;
 while(q<tot&&S(q+step)<Dp(q+step))q+=step;
 let price,Q=q+step>tot?tot:q;
 const sp=S(Math.min(Q+step,B.at(-1).x1)),dp=Dp(Q+step);
 price=Q>=B.at(-1).x1-1e-6?3000:(isFinite(dp)?Math.min(sp,Math.max(dp,S(Q))):sp);
 if(Q>=y-1e-6){price=S(y);Q=y}
 let marg=null;for(const b of B)if(Q<=b.x1+1e-9){marg=b.k;break}
 if(isFinite(dp)&&Math.abs(price-dp)<1e-9&&dp<sp-1e-9&&Q<y-1e-6)marg='exports';
 let setLink=null;if(marg==='exports'){const d=Dm.find(d=>d.l&&Q>=d.x0-1e-9&&Q<d.x1+1e-9);setLink=d?d.l:null}else if(marg==='imports'){const b=B.find(b=>b.link&&Q>=b.x0-1e-9&&Q<=b.x1+1e-9);setLink=b?b.link:null}
 const expCleared=Math.max(0,Q-Qd);
 const mflow={};B.filter(b=>b.link).forEach(b=>mflow[b.link]=(mflow[b.link]||0)+Math.max(0,Math.min(b.cap,Q-b.x0)));
 Dm.filter(d=>d.l).forEach(d=>mflow[d.l]=(mflow[d.l]||0)-Math.max(0,Math.min(d.q,Q-d.x0)));
 return {B,Dm,Q,Qd,price,marg,h,lk,day,expC,expCleared,exportsI,supplyAct,contImp,contExp,windQ,daDem,mflow,setLink};
}
if(typeof module!=='undefined')module.exports={FUELS,DEF,PRESETS,CAP,hour,LINKZONE,LINKNAME,ccgtCost};
