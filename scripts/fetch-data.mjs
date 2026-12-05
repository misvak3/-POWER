import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATA_DIR = path.join(ROOT, 'public', 'data');
const PERIOD = { start: 2005, end: 2024 };
const REGIONS = [
  { id: 'nakhchivan', name: 'Naxçıvan', latitude: 39.2089, longitude: 45.4122 },
  { id: 'jabrayil', name: 'Cəbrayıl', latitude: 39.4, longitude: 47.0261 },
  { id: 'absheron-baku', name: 'Abşeron / Bakı', latitude: 40.4093, longitude: 49.8671 },
  { id: 'quba', name: 'Quba', latitude: 41.3611, longitude: 48.5134 },
  { id: 'lenkaran', name: 'Lənkəran', latitude: 38.7543, longitude: 48.8506 },
];
const NASA_BASE = 'https://power.larc.nasa.gov/api/temporal/monthly/point';
const PVGIS_ENDPOINTS = [
  'https://re.jrc.ec.europa.eu/api/v5_3/PVcalc',
  'https://re.jrc.ec.europa.eu/api/v5_2/PVcalc',
];
const PARAMETERS = ['ALLSKY_SFC_SW_DWN', 'T2M', 'CLOUD_AMT'];
const dateRetrieved = new Date().toISOString();
const failures = [];

function urlWithParams(base, params) {
  const url = new URL(base);
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, String(value));
  return url.toString();
}

async function getJson(url, label) {
  try {
    const response = await fetch(url, { headers: { Accept: 'application/json' } });
    if (!response.ok) throw new Error(`${label}: HTTP ${response.status} ${response.statusText}`);
    return response.json();
  } catch (fetchError) {
    try {
      const curl = process.platform === 'win32' ? 'curl.exe' : 'curl';
      const platformArgs = process.platform === 'win32' ? ['--ssl-no-revoke'] : [];
      const body = execFileSync(curl, [...platformArgs, '--fail', '--location', '--silent', '--show-error', url], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
      return JSON.parse(body);
    } catch (curlError) {
      throw new Error(`${label}: fetch və curl sorğuları uğursuz oldu (${fetchError.message}; ${curlError.message})`);
    }
  }
}

function numericOrNull(value) {
  if (value === undefined || value === null || value === '' || value === '-999' || value === -999) return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function getMonthlyRows(payload, region) {
  const params = payload?.properties?.parameter;
  if (!params) throw new Error('NASA POWER cavabında properties.parameter yoxdur');
  const data = [];
  for (let year = PERIOD.start; year <= PERIOD.end; year += 1) {
    for (let month = 1; month <= 12; month += 1) {
      const key = `${year}${String(month).padStart(2, '0')}`;
      const row = { region: region.name, regionId: region.id, year, month };
      for (const parameter of PARAMETERS) row[parameter] = numericOrNull(params[parameter]?.[key]);
      data.push(row);
    }
  }
  return data;
}

function aggregateAnnual(monthlyRows) {
  const grouped = new Map();
  for (const row of monthlyRows) {
    if (!grouped.has(row.year)) grouped.set(row.year, []);
    grouped.get(row.year).push(row);
  }
  return [...grouped.entries()].map(([year, rows]) => {
    const weightedAverage = (key) => {
      const valid = rows.filter((row) => row[key] !== null);
      const days = valid.reduce((sum, row) => sum + new Date(Date.UTC(year, row.month, 0)).getUTCDate(), 0);
      return days ? valid.reduce((sum, row) => sum + row[key] * new Date(Date.UTC(year, row.month, 0)).getUTCDate(), 0) / days : null;
    };
    return {
      year,
      ALLSKY_SFC_SW_DWN: weightedAverage('ALLSKY_SFC_SW_DWN'),
      T2M: weightedAverage('T2M'),
      CLOUD_AMT: weightedAverage('CLOUD_AMT'),
      validMonths: rows.filter((row) => row.ALLSKY_SFC_SW_DWN !== null).length,
    };
  });
}

async function fetchPvgis(region) {
  let lastError;
  for (const endpoint of PVGIS_ENDPOINTS) {
    const url = urlWithParams(endpoint, {
      lat: region.latitude,
      lon: region.longitude,
      peakpower: 1,
      loss: 14,
      optimalangles: 1,
      outputformat: 'json',
    });
    try {
      const payload = await getJson(url, `PVGIS ${region.name}`);
      return { endpoint: url, payload };
    } catch (error) {
      lastError = error;
      if (endpoint === PVGIS_ENDPOINTS.at(-1)) break;
    }
  }
  throw lastError;
}

function pickPvgisSummary(payload) {
  const outputs = payload?.outputs;
  const totals = outputs?.totals?.fixed ?? outputs?.totals?.optimal ?? null;
  const monthly = outputs?.monthly?.fixed ?? outputs?.monthly?.optimal ?? [];
  const inputs = payload?.inputs ?? {};
  const mounting = inputs?.mounting_system?.fixed ?? inputs?.mounting_system?.optimal ?? {};
  const slope = numericOrNull(mounting.slope?.value ?? mounting.slope ?? inputs?.optimalangles?.slope ?? outputs?.slope);
  return {
    annualProductionKwh: numericOrNull(totals?.E_y),
    specificProductionKwhPerKwp: numericOrNull(totals?.E_y),
    optimalSlopeDegrees: slope,
    monthly: Array.isArray(monthly) ? monthly.map((entry) => ({
      month: numericOrNull(entry.month),
      energyKwh: numericOrNull(entry.E_m),
      irradiationKwhM2: numericOrNull(entry['H(i)_m']),
    })) : [],
    raw: payload,
  };
}

function average(values) {
  const valid = values.filter((value) => value !== null && Number.isFinite(value));
  return valid.length ? valid.reduce((sum, value) => sum + value, 0) / valid.length : null;
}

function calculateSummary(region, monthlyRows, annualRows, pvgis) {
  const radiation = annualRows.map((row) => ({ year: row.year, value: row.ALLSKY_SFC_SW_DWN })).filter((item) => item.value !== null);
  const temperature = annualRows.map((row) => row.T2M).filter((value) => value !== null);
  const high = radiation.reduce((a, b) => !a || b.value > a.value ? b : a, null);
  const low = radiation.reduce((a, b) => !a || b.value < a.value ? b : a, null);
  return {
    region,
    meanDailyRadiationKwhM2: average(radiation.map((item) => item.value)),
    meanTemperatureC: average(temperature),
    highestRadiationYear: high,
    lowestRadiationYear: low,
    validRadiationMonths: monthlyRows.filter((row) => row.ALLSKY_SFC_SW_DWN !== null).length,
    validTemperatureMonths: monthlyRows.filter((row) => row.T2M !== null).length,
    pvgisAnnualProductionKwh: pvgis.annualProductionKwh,
    pvgisOptimalSlopeDegrees: pvgis.optimalSlopeDegrees,
  };
}

function csvEscape(value) {
  const text = value === null || value === undefined ? '' : String(value);
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

await mkdir(DATA_DIR, { recursive: true });
const regionsData = [];
const validationData = [];
const dataset = [];
const nasaUrls = [];
const pvgisUrls = [];

for (const region of REGIONS) {
  const nasaUrl = urlWithParams(NASA_BASE, {
    parameters: PARAMETERS.join(','),
    community: 'RE',
    longitude: region.longitude,
    latitude: region.latitude,
    start: PERIOD.start,
    end: PERIOD.end,
    format: 'JSON',
  });
  nasaUrls.push({ region: region.name, url: nasaUrl });
  console.log(`NASA POWER: ${region.name}`);
  let nasaPayload;
  try {
    nasaPayload = await getJson(nasaUrl, `NASA POWER ${region.name}`);
  } catch (error) {
    failures.push({ source: 'NASA POWER', region: region.name, message: error.message });
    console.error(`  Xəta: ${error.message}`);
    continue;
  }

  const monthly = getMonthlyRows(nasaPayload, region);
  const annual = aggregateAnnual(monthly);
  const missing = monthly.flatMap((row) => PARAMETERS.filter((parameter) => row[parameter] === null).map((parameter) => ({ year: row.year, month: row.month, parameter })));
  for (const row of monthly) dataset.push({ ...row, source: 'NASA POWER', retrievedAt: dateRetrieved });

  let pvgisData = { endpoint: null, payload: null };
  let pvgisSummary = { annualProductionKwh: null, specificProductionKwhPerKwp: null, optimalSlopeDegrees: null, monthly: [], raw: null };
  try {
    console.log(`PVGIS: ${region.name}`);
    pvgisData = await fetchPvgis(region);
    pvgisUrls.push({ region: region.name, url: pvgisData.endpoint });
    pvgisSummary = pickPvgisSummary(pvgisData.payload);
    for (const entry of pvgisSummary.monthly) dataset.push({
      region: region.name,
      regionId: region.id,
      year: null,
      month: entry.month,
      ALLSKY_SFC_SW_DWN: null,
      T2M: null,
      CLOUD_AMT: null,
      source: 'EU JRC PVGIS',
      productionKwh: entry.energyKwh,
      retrievedAt: dateRetrieved,
    });
  } catch (error) {
    failures.push({ source: 'EU JRC PVGIS', region: region.name, message: error.message });
    console.error(`  Xəta: ${error.message}`);
  }

  const summary = calculateSummary(region, monthly, annual, pvgisSummary);
  regionsData.push({
    ...region,
    source: { name: 'NASA POWER', url: nasaUrl, parameters: PARAMETERS, community: 'RE' },
    monthly,
    annual,
    summary,
    missingValues: missing,
  });
  validationData.push({
    region,
    source: 'EU JRC PVGIS',
    endpoint: pvgisData.endpoint,
    parameters: { peakpower: 1, loss: 14, optimalangles: 1, outputformat: 'json' },
    summary: {
      annualProductionKwh: pvgisSummary.annualProductionKwh,
      optimalSlopeDegrees: pvgisSummary.optimalSlopeDegrees,
      monthly: pvgisSummary.monthly.map(({ raw, ...entry }) => entry),
    },
    raw: pvgisSummary.raw,
  });
}

const metadata = {
  retrievedAt: dateRetrieved,
  period: PERIOD,
  regions: REGIONS,
  sources: {
    nasaPower: {
      name: 'NASA POWER',
      baseUrl: NASA_BASE,
      urls: nasaUrls,
      parameters: PARAMETERS,
      community: 'RE',
      temporalResolution: 'monthly',
      notes: 'ALLSKY_SFC_SW_DWN NASA POWER tərəfindən kWh/m²/gün vahidində aylıq gündəlik orta göstərici kimi qaytarılır. İllik göstərici ayların gün sayına görə çəkili ortasıdır.',
    },
    pvgis: {
      name: 'Avropa Komissiyası, Birgə Tədqiqat Mərkəzi (EU JRC) PVGIS',
      urls: pvgisUrls,
      attemptedEndpoints: PVGIS_ENDPOINTS,
      parameters: { peakpower: 1, loss: 14, optimalangles: 1, outputformat: 'json' },
      notes: 'PVGIS PVcalc nəticəsi 1 kWp sabit güclü sistem və 14% ümumi itki üçün girişdə göstərilən meteoroloji dövrə əsaslanan illik istehsal qiymətləndirməsidir; bu sorğularda dövr 2005–2023-dür və NASA-nın 2005–2024 sırası ilə eyni deyil.',
    },
  },
  missingOrInvalidValues: regionsData.flatMap((region) => region.missingValues.map((item) => ({ region: region.name, ...item }))),
  failures,
};

const solarData = {
  metadata: { retrievedAt: dateRetrieved, period: PERIOD, sources: metadata.sources },
  regions: regionsData,
};
const pvgisValidation = { metadata: { retrievedAt: dateRetrieved, source: metadata.sources.pvgis }, regions: validationData };

await writeFile(path.join(DATA_DIR, 'solar-data.json'), `${JSON.stringify(solarData, null, 2)}\n`);
await writeFile(path.join(DATA_DIR, 'pvgis-validation.json'), `${JSON.stringify(pvgisValidation, null, 2)}\n`);
await writeFile(path.join(DATA_DIR, 'metadata.json'), `${JSON.stringify(metadata, null, 2)}\n`);
const headers = ['region', 'regionId', 'year', 'month', 'ALLSKY_SFC_SW_DWN', 'T2M', 'CLOUD_AMT', 'productionKwh', 'source', 'retrievedAt'];
const csv = [headers.join(','), ...dataset.map((row) => headers.map((key) => csvEscape(row[key])).join(','))].join('\n');
await writeFile(path.join(DATA_DIR, 'solar-dataset.csv'), `${csv}\n`);

const pvgisByRegion = new Map(validationData.map((entry) => [entry.region.id, entry.summary.annualProductionKwh]));
const rankedNasa = [...regionsData].sort((a, b) => (b.summary.meanDailyRadiationKwhM2 ?? -Infinity) - (a.summary.meanDailyRadiationKwhM2 ?? -Infinity)).map((r, i) => ({ id: r.id, rank: i + 1 }));
const rankedPvgis = [...regionsData].sort((a, b) => (pvgisByRegion.get(b.id) ?? -Infinity) - (pvgisByRegion.get(a.id) ?? -Infinity)).map((r, i) => ({ id: r.id, rank: i + 1 }));
const pvgisRanks = new Map(rankedPvgis.map((item) => [item.id, item.rank]));
const rankingAgreement = rankedNasa.length === rankedPvgis.length && rankedNasa.every((item) => pvgisRanks.get(item.id) === item.rank);

console.log('\nMÜQAYİSƏ CƏDVƏLİ — NASA POWER və PVGIS canlı cavabları');
console.log('Bölgə | Radiasiya ort. (kWh/m²/gün) | Temperatur ort. (°C) | Ən yüksək il | Ən aşağı il | PVGIS istehsalı (kWh/il) | Meyl (°)');
for (const item of regionsData) {
  const s = item.summary;
  const fmt = (value, digits = 2) => value === null ? 'məlumat yoxdur' : value.toFixed(digits);
  console.log(`${item.name} | ${fmt(s.meanDailyRadiationKwhM2)} | ${fmt(s.meanTemperatureC)} | ${s.highestRadiationYear ? `${s.highestRadiationYear.year} (${fmt(s.highestRadiationYear.value)})` : 'məlumat yoxdur'} | ${s.lowestRadiationYear ? `${s.lowestRadiationYear.year} (${fmt(s.lowestRadiationYear.value)})` : 'məlumat yoxdur'} | ${fmt(s.pvgisAnnualProductionKwh, 0)} | ${fmt(s.pvgisOptimalSlopeDegrees, 1)}`);
}
console.log(`NASA POWER və PVGIS bölgə sıralaması: ${rankingAgreement ? 'tam uyğun' : 'fərqlənir'}`);
console.log(`NASA sıralaması: ${rankedNasa.map(({ id }) => regionsData.find((r) => r.id === id)?.name ?? id).join(' > ')}`);
console.log(`PVGIS sıralaması: ${rankedPvgis.map(({ id }) => regionsData.find((r) => r.id === id)?.name ?? id).join(' > ')}`);
console.log(`Etibarlı NASA ayları: ${regionsData.reduce((sum, r) => sum + r.summary.validRadiationMonths, 0)} / ${regionsData.length * 240}`);
console.log(`Buraxılmış/etibarsız ölçmələr: ${metadata.missingOrInvalidValues.length}`);
if (failures.length) console.log(`API xətaları: ${failures.length}; detallar public/data/metadata.json faylındadır.`);
console.log(`Fayllar yazıldı: ${DATA_DIR}`);
