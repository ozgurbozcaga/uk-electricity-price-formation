// Re-pull the raw inputs for a 7-day window from public APIs (Node 18+, no dependencies).
// Usage: node scripts/fetch_data.mjs 2026-12-01 2026-12-07
// Writes data/raw/fetched_<start>_<end>.json. Shapes follow the API responses; see README for how
// scripts/build_data.py turns them into the hourly file the dashboard uses.
// Note: written from the exact queries used to build this repo's data; the repo's own data was pulled
// from a browser session, so run this once and compare before relying on it for a new week.
import { writeFile } from 'node:fs/promises';

const [start = '2026-12-01', end = '2026-12-07'] = process.argv.slice(2);
const B = 'https://data.elexon.co.uk/bmrs/api/v1';
const days = [];
for (let d = new Date(start + 'T00:00Z'); d <= new Date(end + 'T00:00Z'); d = new Date(d.getTime() + 864e5)) days.push(d.toISOString().slice(0, 10));
const next = (ds) => new Date(new Date(ds + 'T00:00Z').getTime() + 864e5).toISOString().slice(0, 10);
const prev = (ds, n) => new Date(new Date(ds + 'T00:00Z').getTime() - n * 864e5).toISOString().slice(0, 10);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(url, tries = 5) {
  for (let k = 0; k < tries; k++) {
    const r = await fetch(url);
    if (r.ok) return r.json();
    if (r.status === 429) { await sleep(8000); continue; }
    throw new Error(`${r.status} ${url}`);
  }
  throw new Error('rate limited: ' + url);
}
const out = { window: { start, end }, pulled: new Date().toISOString() };

// 1. Generation by fuel (half-hourly, transmission-metered), incl. interconnector flows
out.fuelhh = (await get(`${B}/datasets/FUELHH?settlementDateFrom=${start}&settlementDateTo=${end}&format=json`)).data;
// 2. Market Index Data (APX / N2EX providers)
out.mid = (await get(`${B}/datasets/MID?from=${start}T00:00Z&to=${next(end)}T00:00Z&format=json`)).data;
// 3. System prices, 4. ITSDO / INDO demand, 5. FOU2T14D availability (published D-2)
out.sysprices = []; out.itsdo = []; out.indo = []; out.fou2t14d = [];
for (const d of days) {
  out.sysprices.push(...(await get(`${B}/balancing/settlement/system-prices/${d}?format=json`)).data);
  out.itsdo.push(...(await get(`${B}/datasets/ITSDO?publishDateTimeFrom=${d}T00:00Z&publishDateTimeTo=${d}T23:59Z&format=json`)).data);
  out.indo.push(...(await get(`${B}/datasets/INDO?publishDateTimeFrom=${d}T00:00Z&publishDateTimeTo=${d}T23:59Z&format=json`)).data);
  const p = prev(d, 2);
  out.fou2t14d.push(...(await get(`${B}/datasets/FOU2T14D?publishDateTimeFrom=${p}T00:00Z&publishDateTimeTo=${p}T23:59Z&format=json`)).data.filter((x) => x.forecastDate === d));
}
// 6. BM unit reference (fuel type, capacity) and bid-offer data, first period of each hour
const ref = await get(`${B}/reference/bmunits/all`);
out.bmunits = ref.filter((u) => u.fuelType).map((u) => ({ id: u.elexonBmUnit, fuel: u.fuelType, cap: parseFloat(u.generationCapacity) || 0 }));
const fuelOf = Object.fromEntries(out.bmunits.map((u) => [u.id, u.fuel]));
out.bod_first_offer = {};
for (const d of days) for (let sp = 1; sp <= 47; sp += 2) {
  const r = await get(`${B}/balancing/bid-offer/all?settlementDate=${d}&settlementPeriod=${sp}&format=json`);
  const U = {};
  for (const x of r.data) {
    const f = fuelOf[x.bmUnit];
    if (!['CCGT', 'OCGT', 'PS', 'OTHER', 'BIOMASS'].includes(f) || x.pairId < 1) continue;
    if (!U[x.bmUnit] || x.pairId < U[x.bmUnit].pairId) U[x.bmUnit] = { pairId: x.pairId, offer: x.offer, f };
  }
  out.bod_first_offer[`${d}/${sp}`] = U;
}
// 7. NESO demand data update: embedded wind and solar
const neso = 'https://api.neso.energy/api/3/action/datastore_search_sql?sql=' + encodeURIComponent(
  `SELECT "SETTLEMENT_DATE","SETTLEMENT_PERIOD","EMBEDDED_WIND_GENERATION","EMBEDDED_SOLAR_GENERATION","ND","TSD","FORECAST_ACTUAL_INDICATOR" FROM "177f6fa4-ae49-4182-81ea-0c6b35f26ca6" WHERE "SETTLEMENT_DATE" >= '${start}' AND "SETTLEMENT_DATE" <= '${end}' ORDER BY "SETTLEMENT_DATE","SETTLEMENT_PERIOD"`);
out.neso_demand = (await get(neso)).result.records;
// 8. Neighbouring day-ahead prices (EUR/MWh, 15-min) and ECB EUR/GBP
out.neighbour_eur = {};
for (const z of ['FR', 'NL', 'BE', 'DK1', 'NO2', 'DE-LU']) {
  out.neighbour_eur[z] = await get(`https://api.energy-charts.info/price?bzn=${z}&start=${start}T00:00Z&end=${next(end)}T00:00Z`);
  await sleep(5000);
}
out.fx = await get(`https://api.frankfurter.dev/v1/${prev(start, 3)}..${end}?from=EUR&to=GBP`);

const file = `data/raw/fetched_${start}_${end}.json`;
await writeFile(file, JSON.stringify(out));
console.log('wrote', file);
// Gas (NBP day-ahead) and UK ETS settlements are not on a free API: enter them by hand in
// scripts/build_data.py (see README for the sources used).
