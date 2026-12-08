# UK electricity price formation

An hour-by-hour view of how the Great Britain wholesale electricity price formed over one week (1 to 7 December 2026). For each of the 168 hours the dashboard draws a merit-order supply curve, stacked by fuel, against a demand curve. The modelled clearing price is compared with the observed market price.

Open `docs/index.html` in a browser. It is a single self-contained file with the data inlined.

## Headline result

On fuel and carbon cost alone, gas plants (CCGT and OCGT) set the modelled GB price in 138 of 168 hours. Continental imports set it in 23 hours, and batteries or oil in the remaining 7. On low-wind evenings, especially 3 and 4 December, the APX index cleared up to £218/MWh above the cost of a mid-fleet CCGT. Those were the hours when batteries, pumped hydro and OCGTs were running hard.

| Version | Mean £/MWh | Mean abs. error vs APX index | Correlation |
|---|---:|---:|---:|
| Fuel + carbon cost, storage priced at its BM offers (default) | 206 | 29 | 0.75 |
| Fuel + carbon cost, storage at a fixed £300 | 201 | 27 | 0.81 |
| All flexible plant at its Balancing Mechanism offers | 321 | 106 | 0.85 |
| Observed APX Market Index | 215 | | |

## Method

**Supply (cost view).**
- Wind, hydro, nuclear and the Irish links enter at their metered output (Elexon FUELHH).
- Biomass, CCGT, OCGT, pumped storage and batteries enter at Elexon's published availability for the day (FOU2T14D, published D-2), or at metered output where that is higher.
- CCGT cost = (NBP gas + UK ETS + £18 CPS × 0.184 tCO2/MWh_th) / efficiency + VOM.
- Efficiency is on an HHV basis, because NBP is quoted on gross CV. The fleet ramps from 54.3% (DESNZ 2025: H-class 60.2% LHV) down to 44% for older units at part load.
- Imports on each continental link enter at that neighbour's hourly day-ahead price (Energy-Charts), converted at the ECB daily rate.
- Batteries and pumped hydro enter at the median first offer they submitted to the Balancing Mechanism that hour. A fixed-value option is also provided.

**Demand.**
- Domestic demand plus pumping is treated as price-inelastic.
- Exports on each continental link become bids at the neighbour's price, so the demand curve steps down to the right.

**Balancing-offer view.** Biomass, CCGT, OCGT and storage are priced at their actual submitted BM offers, using capacity-weighted quantiles across units. This is the closest public stand-in for a bid stack, but it includes a premium for short-notice delivery.

**Whole-system scope.** Adds NESO estimates of embedded wind and solar to both supply and demand. Because they are zero-cost, the price does not change.

## Data sources

| Input | Source | Notes |
|---|---|---|
| Generation by fuel, interconnector flows | Elexon Insights API `FUELHH` | Domestic fuels missing 3 Dec about 10:00 to 12:30. Rebuilt by interpolation, then scaled to `ITSDO`. |
| Observed price | Elexon `MID` (APXMIDP) | Volume-weighted, half-hours averaged to the hour. |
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

- The observed price is the APX Market Index, a short-term spot index, not the hourly day-ahead auction result. N2EX and EPEX GB auction results are not on a free API.
- Unit-level efficiencies are not public, so the CCGT ramp is a fleet approximation. Start-up costs, minimum stable generation and ramp limits are ignored, and these drive much of the evening price spikes.
- Irish (SEM) prices were not retrieved, so the Irish links are treated as price-takers.

## Repository layout

```
docs/index.html                         dashboard (self-contained)
model/model.js                          merit-order and clearing model
model/template.html                     dashboard template
data/raw/                               inputs as pulled (see table above)
data/processed/hourly_2026-12-01_07.json  hourly inputs used by the model
scripts/build_data.py                   raw -> processed
scripts/build_html.py                   processed + model + template -> docs/index.html
scripts/fit.js                          fit statistics for each version (node scripts/fit.js)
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
