# UK electricity price formation

An hour-by-hour view of how the Great Britain wholesale electricity price formed over one week (1 to 7 December 2026). For each of the 168 hours the dashboard draws a merit-order supply curve, stacked by fuel, against a demand curve. The modelled clearing price is compared with the observed market price.

Open `docs/index.html` in a browser. It is a single self-contained file with the data inlined. The layout follows the design language of the FusionCharts smart energy monitoring dashboard: indigo sidebar, navy-to-teal gradient, translucent cards and pill toggles.

## Headline result (v3)

GB's day-ahead price tracked the continent closely. When each continental interconnector is allowed to trade on price (import at the neighbour's price plus a £20 spread, export at it less £20, up to link capacity), the merit-order model explains the hourly GB day-ahead auction price within £18/MWh on average (correlation 0.95). That is down from £38 when links were fixed at their actual flows. Gas set the modelled price in 82 hours; a continental price, through an import offer or an export bid, set it in 80.

Two observed prices are used:

- **Day-ahead auction**: the LCCC hourly reference price (IMRP), built from the N2EX and EPEX GB auctions. Published for 1 to 6 December at the time of writing.
- **APX Market Index (MID)**: a volume-weighted index of mostly short-term trades.

The two differed by £36/MWh on average. On the afternoon of 3 December the auction cleared at up to £590 while the spot index sat near £355.

| Version | MAE vs day-ahead | r | MAE vs spot | r |
|---|---:|---:|---:|---:|
| v2: links at actual flows, storage at BM offers | 38.3 | 0.85 | 28.6 | 0.75 |
| v2, balancing-offer view | 81.5 | 0.94 | 105.9 | 0.85 |
| **v3 calibrated for the day-ahead auction** | **17.7** | 0.95 | 27.7 | 0.88 |
| **v3 calibrated for the spot index** | 33.5 | 0.91 | **19.6** | 0.88 |

The table shows in-sample figures from `node scripts/fit.js`. Leave-one-day-out errors are from `node scripts/calibrate.js`: parameters are fitted on six days and scored on the seventh, for every day. They come to £19 against the day-ahead auction (v2: £38) and £23 against the spot index (v2: £29).

### What was tried, and what helped

| Change | Effect |
|---|---|
| Interconnectors trade on price up to capacity (vs fixed at actual flows) | Largest gain: day-ahead MAE £38 to £18. The spot index prefers 75% of capacity being price-responsive. |
| Storage at a flat £250 instead of its BM offers | Helps against the spot index (BM offers carry a short-notice premium). It does not help against the day-ahead auction. |
| Scarcity mark-up `A·exp(−margin/B)` on gas, storage and oil, from Elexon de-rated margin | Under £1 in sample, nothing out of sample. Kept small (A = £200, B = 6 GW). |
| Loss-of-load probability | Effectively zero all week (max 3.5e-7), so it carries no signal. |
| Day-ahead wind and demand forecasts instead of outturns | Worse by £1 to £9. Not used. |
| Statistical blend with the capacity-weighted neighbour price | Day-ahead MAE £18 to £15. Not used: it is not a merit-order mechanism. The neighbour average alone scores £18 against the day-ahead auction. |

## Method

**Supply (cost view).**
- Wind, hydro, nuclear and the Irish links enter at their metered output (Elexon FUELHH).
- Biomass, CCGT, OCGT, pumped storage and batteries enter at Elexon's published availability for the day (FOU2T14D, published D-2), or at metered output where that is higher.
- CCGT cost = (NBP gas + UK ETS + £18 CPS × 0.184 tCO2/MWh_th) / efficiency + VOM.
- Efficiency is on an HHV basis, because NBP is quoted on gross CV. The fleet ramps from 54.3% (DESNZ 2025: H-class 60.2% LHV) down to 44% for older units at part load.
- Continental links (v3): each link offers imports at the neighbour's hourly day-ahead price (Energy-Charts, converted at the ECB daily rate) plus a trading spread, up to a share of its rated capacity. IFA is 2 GW; IFA2, ElecLink, BritNed and Nemo are 1 GW each; NSL and Viking are 1.4 GW each. In v2 the imports were fixed at their actual flows.
- Scarcity mark-up (v3): `A·exp(−de-rated margin/B)` is added to gas, storage and oil offers. It uses Elexon LOLPDRM at the 12-hour horizon.
- Batteries and pumped hydro enter at the median first offer they submitted to the Balancing Mechanism that hour. A fixed-value option is also provided.

**Demand.**
- Domestic demand plus pumping is treated as price-inelastic.
- Exports on each continental link become bids at the neighbour's price less the spread, so the demand curve steps down to the right. In v3 each bid can take up to the link's capacity share. When the clearing point falls on a demand step, an export bid sets the price.

**Balancing-offer view.** Biomass, CCGT, OCGT and storage are priced at their actual submitted BM offers, using capacity-weighted quantiles across units. This is the closest public stand-in for a bid stack, but it includes a premium for short-notice delivery.

**Whole-system scope.** Adds NESO estimates of embedded wind and solar to both supply and demand. Because they are zero-cost, the price does not change.

## Data sources

| Input | Source | Notes |
|---|---|---|
| Generation by fuel, interconnector flows | Elexon Insights API `FUELHH` | Domestic fuels missing 3 Dec about 10:00 to 12:30. Rebuilt by interpolation, then scaled to `ITSDO`. |
| Observed price, spot | Elexon `MID` (APXMIDP) | Volume-weighted. Half-hours are averaged to the hour. |
| Observed price, day-ahead | [LCCC IMRP actuals](https://dp.lowcarboncontracts.uk/dataset/imrp-actuals), CKAN datastore resource `d0e58993-…` | Hourly GB day-ahead reference price. 7 Dec was not yet published. |
| De-rated margin, LOLP | Elexon `/forecast/system/loss-of-load` | The 12-hour forecast horizon, half-hours averaged. |
| Day-ahead wind and demand forecasts | Elexon `WINDFOR`, `TSDF` (boundary N) | The latest publication at or before 09:20 UTC on D-1. Used only in testing. |
| System prices | Elexon settlement system prices | |
| Demand outturn | Elexon `ITSDO`, `INDO` | |
| Availability by fuel | Elexon `FOU2T14D` | Latest publication at D-2. |
| Balancing offers | Elexon bid-offer data plus BM unit reference | First positive offer pair per unit, first half-hour of each hour. |
| Embedded wind and solar | NESO Data Portal, Demand Data Update | Solar matches Sheffield Solar PV_Live. Embedded wind on 7 Dec from 07:00 is a forecast. |
| Neighbouring day-ahead prices | Energy-Charts API (Fraunhofer ISE), CC BY 4.0 | FR, NL, BE, DK1, NO2, DE-LU. |
| EUR/GBP | ECB reference rates via Frankfurter | |
| NBP day-ahead gas | Daily market reports (Prestige Business Energy, Catalyst Commercial) | 1 to 4 Dec are settlements. 5 to 7 Dec use Trading Economics closing levels (approximate). |
| UK ETS (UKA Dec-26) | Same daily reports | 5 to 7 Dec carry forward the 4 Dec settlement. |
| Plant efficiency, VOM | DESNZ, *Unabated gas electricity generation costs 2025* | |

## Limits

- The calibrations are fitted on a single week. The two observed prices also want different interconnector settings: 100% price-responsive against the day-ahead auction and 75% against the spot index. Treat the parameters as indicative.
- The largest remaining miss is the day-ahead auction on the afternoon of 3 December, which cleared up to £160 above the model. The auction priced in a scarcity that did not materialise. Outturn-based inputs cannot see that, and the day-ahead forecasts tried here did not capture it either.
- Unit-level efficiencies are not public, so the CCGT ramp is a fleet approximation. Start-up costs and ramp limits enter only through the scarcity mark-up.
- Irish (SEM) prices were not retrieved, so the Irish links stay at their actual flows.

## Repository layout

```
docs/index.html                         dashboard (self-contained)
model/model.js                          merit-order and clearing model
model/template.html                     dashboard template
data/raw/                               inputs as pulled (see table above)
data/processed/hourly_2026-12-01_07.json  hourly inputs used by the model
scripts/build_data.py                   raw -> processed
scripts/build_html.py                   processed + model + template -> docs/index.html
scripts/fit.js                          fit statistics for each version against both prices
scripts/calibrate.js                    grid search + leave-one-day-out validation of model options
scripts/fetch_data.mjs                  re-pull raw inputs from the public APIs for another week
```

To rebuild, run these from the repo root:

```
python3 scripts/build_data.py
python3 scripts/build_html.py
node scripts/fit.js
```

`fetch_data.mjs` uses the same queries that produced the data here. The data in this repo was pulled from a browser session, and the script itself has not been run end to end yet, so check its output once before using it for a new week.

## Data licences

- Elexon data is used under the BSC open data licence.
- NESO data is used under the NESO Open Data Licence.
- Energy-Charts prices are CC BY 4.0 (Bundesnetzagentur / SMARD.de via Fraunhofer ISE).
