import json, sys
from datetime import datetime, timezone
D=json.load(open('data/raw/elexon_fuelhh_mid_ssp_hourly.json'))
D2=json.load(open('data/raw/links_embedded_bmoffers_hourly.json'))
X=json.load(open('data/raw/elexon_itsdo_indo_fou_fuelinst.json'))
NB=json.load(open('data/raw/neighbour_dayahead_prices_gbp.json'))
T0=datetime(2026,12,1,tzinfo=timezone.utc)
def hidx(t): return int((datetime.fromisoformat(t.replace('Z','+00:00'))-T0).total_seconds()//3600)
def hourly(rows):
    b={}
    for t,v in rows:
        h=hidx(t)
        if 0<=h<168: b.setdefault(h,{})[t]=v
    return [round(sum(b[h].values())/len(b[h])) if h in b else None for h in range(168)]
itsdo=hourly(X['itsdo']); indo=hourly(X['indo'])
cols=D['cols'].split(',')
dom=['wind','nuclear','hydro','biomass','ccgt','ocgt','oil','coal','ps_gen','other','ps_pump']
gen={k:[r[cols.index(k)] for r in D['r']] for k in dom}
L=D2['links']
# gap fix: hours 58-60 domestic interpolated already; scale CCGT so total output matches ITSDO * mean ratio
tot=lambda h: sum(gen[k][h] for k in dom if k!='ps_pump')+sum(max(L[l][h],0) for l in L)
ratios=[tot(h)/itsdo[h] for h in range(168) if h not in D['gap']]
mr=sum(ratios)/len(ratios)
for h in D['gap']:
    gen['ccgt'][h]+=round(itsdo[h]*mr-tot(h))
# availability: FOU2T14D latest published >=2 days ahead
fou={}
for pt,fd,k,v in X['fou_nov29']:
    if fd=='2026-12-01': fou.setdefault(k,{})[fd]=(pt,v)
days=['2026-12-0%d'%d for d in range(1,8)]
avail={}
fouall=json.load(open('data/raw/elexon_fou2t14d_daily.json'))
for k,dd in fouall.items():
    avail[k]=[dd.get(d) for d in days]
gas=[210.00,206.75,215.76,203.40,196.93,196.93,198.71]
uka=[61.42,60.78,62.65,63.44,63.44,63.44,63.44]
out=dict(start='2026-12-01T00:00Z',gap=D['gap'],gen=gen,links=L,mid=D['mid'],ssp=D['ssp'],itsdo=itsdo,indo=indo,
  emb_wind=D2['emb_wind'],emb_solar=D2['emb_solar'],emb_fc_from=D2['emb_forecast_from_hour'],
  nb={k:v for k,v in NB['gbp_per_mwh'].items()},bm=D2['bm'],avail=avail,gas=gas,uka=uka,fx=NB['fx_eur_gbp'],ratio_supply_itsdo=round(mr,4))
out['imrp']=json.load(open('data/raw/lccc_imrp_dayahead_hourly.json'))['imrp']
out['dm']=json.load(open('data/raw/elexon_lolpdrm_derated_margin_hourly.json'))['dm']
json.dump(out,open('data/processed/hourly_2026-12-01_07.json','w'),separators=(',',':'))
print('ok',round(mr,4),[gen['ccgt'][h] for h in D['gap']],[itsdo[h] for h in D['gap']])
