import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowDownRight,
  ArrowRight,

  Check,
  ChevronDown,
  CloudSun,
  Download,
  ExternalLink,
  Gauge,
  Leaf,
  LoaderCircle,
  MapPin,
  Menu,
  Sun,
  TrendingUp,
  X,
  Zap,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,

  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

const monthNames = ['Yan', 'Fev', 'Mar', 'Apr', 'May', 'İyn', 'İyl', 'Avq', 'Sen', 'Okt', 'Noy', 'Dek'];
const colors = ['#e5a647', '#2c8871', '#6275d8', '#cf7650', '#6e9c45'];
const number = (value, digits = 1) => (value !== null && value !== undefined && value !== '' && Number.isFinite(Number(value))
  ? new Intl.NumberFormat('az-AZ', { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(Number(value))
  : '—');

const retrievedDate = (value) => (value ? new Intl.DateTimeFormat('az-AZ', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(value)) : '');

function calculateAnnualTrend(region) {
  const rows = region.annual.filter((row) => Number.isFinite(row.ALLSKY_SFC_SW_DWN));
  const n = rows.length;
  if (!n) return null;
  const mean = rows.reduce((sum, row) => sum + row.ALLSKY_SFC_SW_DWN, 0) / n;
  const standardDeviation = n > 1
    ? Math.sqrt(rows.reduce((sum, row) => sum + (row.ALLSKY_SFC_SW_DWN - mean) ** 2, 0) / (n - 1))
    : null;
  const coefficientOfVariation = standardDeviation === null || mean === 0 ? null : standardDeviation / mean * 100;
  if (n < 3) return { n, mean, standardDeviation, coefficientOfVariation, slope: null, tStatistic: null };
  const yearMean = rows.reduce((sum, row) => sum + row.year, 0) / n;
  const sumYearSquares = rows.reduce((sum, row) => sum + (row.year - yearMean) ** 2, 0);
  const slope = rows.reduce((sum, row) => sum + (row.year - yearMean) * (row.ALLSKY_SFC_SW_DWN - mean), 0) / sumYearSquares;
  const intercept = mean - slope * yearMean;
  const residualSquares = rows.reduce((sum, row) => sum + (row.ALLSKY_SFC_SW_DWN - (intercept + slope * row.year)) ** 2, 0);
  const slopeError = Math.sqrt(residualSquares / (n - 2) / sumYearSquares);
  return { n, mean, standardDeviation, coefficientOfVariation, slope, tStatistic: slopeError ? slope / slopeError : null };
}

function SourceNote({ source, date, label, linkLabel = 'API mənbəsi' }) {
  if (!source) return null;
  return (
    <p className="source-note">
      <span>Mənbə: {label} · çəkilmə tarixi: {retrievedDate(date)}</span>
      <a href={source} target="_blank" rel="noreferrer" aria-label={`${label} mənbəsini yeni pəncərədə aç`}>
        {linkLabel} <ExternalLink size={12} />
      </a>
    </p>
  );
}

function SectionHeading({ number: sectionNumber, eyebrow, title, description }) {
  return (
    <div className="section-heading">
      <div className="section-index">{sectionNumber}</div>
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h2>{title}</h2>
        {description && <p className="section-description">{description}</p>}
      </div>
    </div>
  );
}

function App() {
  const [bundle, setBundle] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [loading, setLoading] = useState(true);
  const [selectedRegions, setSelectedRegions] = useState([]);
  const [seasonRegion, setSeasonRegion] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [panelSize, setPanelSize] = useState('1');
  const [tariff, setTariff] = useState('');
  const [calculatorRegion, setCalculatorRegion] = useState('');
  const [liveRegionId, setLiveRegionId] = useState('nakhchivan');
  const [latitude, setLatitude] = useState('39.2089');
  const [longitude, setLongitude] = useState('45.4122');
  const [liveLoading, setLiveLoading] = useState(false);
  const [liveError, setLiveError] = useState('');
  const [liveResult, setLiveResult] = useState(null);

  useEffect(() => {
    const base = import.meta.env.BASE_URL;
    Promise.all([
      fetch(`${base}data/solar-data.json`).then((response) => {
        if (!response.ok) throw new Error('NASA POWER məlumat faylı yüklənmədi.');
        return response.json();
      }),
      fetch(`${base}data/pvgis-validation.json`).then((response) => {
        if (!response.ok) throw new Error('PVGIS məlumat faylı yüklənmədi.');
        return response.json();
      }),
      fetch(`${base}data/metadata.json`).then((response) => {
        if (!response.ok) throw new Error('Mənbə metadatası yüklənmədi.');
        return response.json();
      }),
    ])
      .then(([solar, pvgis, metadata]) => {
        if (!solar.regions?.length || !pvgis.regions?.length) throw new Error('Məlumat faylları gözlənilən struktura uyğun deyil.');
        setBundle({ solar, pvgis, metadata });
        setSelectedRegions(solar.regions.map((region) => region.id));
        setSeasonRegion(solar.regions[0].id);
        setCalculatorRegion(solar.regions[0].id);
      })
      .catch((error) => setLoadError(error.message || 'Məlumatları yükləmək mümkün olmadı.'))
      .finally(() => setLoading(false));
  }, []);

  const regions = bundle?.solar.regions ?? [];
  const pvgisRegions = bundle?.pvgis.regions ?? [];
  const nasaSource = bundle?.metadata.sources.nasaPower;

  const pvgisById = useMemo(() => new Map(pvgisRegions.map((entry) => [entry.region.id, entry])), [pvgisRegions]);
  const pvgisYears = pvgisRegions.map((entry) => entry.raw?.inputs?.meteo_data).filter((entry) => entry?.year_min && entry?.year_max);
  const pvgisPeriodLabel = pvgisYears.length
    ? `${Math.min(...pvgisYears.map((entry) => entry.year_min))}–${Math.max(...pvgisYears.map((entry) => entry.year_max))}`
    : 'API cavabında göstərilən dövr';
  const regionById = useMemo(() => new Map(regions.map((entry) => [entry.id, entry])), [regions]);
  const nasaUrlFor = (id) => nasaSource?.urls?.find((entry) => entry.region === regionById.get(id)?.name)?.url ?? nasaSource?.baseUrl;
  const selectedCalculatorRegion = pvgisById.get(calculatorRegion);
  const calculatorMonthly = selectedCalculatorRegion?.summary.monthly ?? [];
  const power = Number(panelSize);
  const annualProduction = (selectedCalculatorRegion?.summary.annualProductionKwh ?? 0) * (Number.isFinite(power) ? power : 0);
  const annualValue = tariff !== '' && Number.isFinite(Number(tariff)) ? annualProduction * Number(tariff) : null;

  const ranking = useMemo(() => {
    const nasa = [...regions].sort((a, b) => b.summary.meanDailyRadiationKwhM2 - a.summary.meanDailyRadiationKwhM2);
    const pvgis = [...regions].sort((a, b) => (pvgisById.get(b.id)?.summary.annualProductionKwh ?? 0) - (pvgisById.get(a.id)?.summary.annualProductionKwh ?? 0));
    return { nasa, pvgis };
  }, [regions, pvgisById]);

  const annualChartData = useMemo(() => {
    if (!regions.length) return [];
    const years = regions[0].annual.map((row) => row.year);
    return years.map((year) => {
      const point = { year };
      for (const region of regions) {
        point[region.id] = region.annual.find((row) => row.year === year)?.ALLSKY_SFC_SW_DWN ?? null;
      }
      return point;
    });
  }, [regions]);

  const monthlyChartData = useMemo(() => {
    const selected = regionById.get(seasonRegion);
    if (!selected) return [];
    const nasaMonthly = monthNames.map((name, index) => {
      const rows = selected.monthly.filter((row) => row.month === index + 1 && row.ALLSKY_SFC_SW_DWN !== null);
      return {
        month: name,
        nasa: rows.length ? rows.reduce((sum, row) => sum + row.ALLSKY_SFC_SW_DWN, 0) / rows.length : null,
        pvgis: calculatorRegion === seasonRegion ? calculatorMonthly.find((row) => row.month === index + 1)?.energyKwh ?? null : pvgisById.get(seasonRegion)?.summary.monthly.find((row) => row.month === index + 1)?.energyKwh ?? null,
      };
    });
    return nasaMonthly;
  }, [calculatorMonthly, calculatorRegion, pvgisById, regionById, seasonRegion]);

  const planeComparison = useMemo(() => regions.map((region) => {
    const totals = pvgisById.get(region.id)?.raw?.outputs?.totals?.fixed;
    const nasaAnnualHorizontal = region.summary.meanDailyRadiationKwhM2 * 365;
    const pvgisPlaneIrradiation = Number(totals?.['H(i)_y']);
    const pvgisProduction = Number(totals?.E_y);
    return {
      ...region,
      nasaAnnualHorizontal,
      pvgisPlaneIrradiation: Number.isFinite(pvgisPlaneIrradiation) ? pvgisPlaneIrradiation : null,
      pvgisProduction: Number.isFinite(pvgisProduction) ? pvgisProduction : null,
      irradiationDifferencePercent: Number.isFinite(pvgisPlaneIrradiation) && nasaAnnualHorizontal
        ? (pvgisPlaneIrradiation / nasaAnnualHorizontal - 1) * 100
        : null,
      productionPerPlaneIrradiation: Number.isFinite(pvgisProduction) && Number.isFinite(pvgisPlaneIrradiation) && pvgisPlaneIrradiation
        ? pvgisProduction / pvgisPlaneIrradiation
        : null,
    };
  }), [pvgisById, regions]);

  const trendAnalysis = useMemo(() => {
    const summaries = new Map(regions.map((region) => [region.id, calculateAnnualTrend(region)]));
    const standardDeviations = [...summaries.values()].map((entry) => entry?.standardDeviation).filter(Number.isFinite);
    const variationCoefficients = [...summaries.values()].map((entry) => entry?.coefficientOfVariation).filter(Number.isFinite);
    const lowYears = new Map();
    const highYears = new Map();
    for (const region of regions) {
      const lowYear = region.summary.lowestRadiationYear?.year;
      const highYear = region.summary.highestRadiationYear?.year;
      if (lowYear !== undefined) lowYears.set(lowYear, (lowYears.get(lowYear) ?? 0) + 1);
      if (highYear !== undefined) highYears.set(highYear, (highYears.get(highYear) ?? 0) + 1);
    }
    const mostCommon = (counts) => [...counts.entries()].sort((a, b) => b[1] - a[1])[0] ?? null;
    const commonHighYear = mostCommon(highYears);
    const otherHighYears = regions
      .filter((region) => region.summary.highestRadiationYear?.year !== commonHighYear?.[0])
      .map((region) => ({ name: region.name, year: region.summary.highestRadiationYear?.year }));
    return {
      summaries,
      minimumStandardDeviation: standardDeviations.length ? Math.min(...standardDeviations) : null,
      maximumStandardDeviation: standardDeviations.length ? Math.max(...standardDeviations) : null,
      minimumVariation: variationCoefficients.length ? Math.min(...variationCoefficients) : null,
      maximumVariation: variationCoefficients.length ? Math.max(...variationCoefficients) : null,
      commonLowYear: mostCommon(lowYears),
      commonHighYear,
      otherHighYears,
    };
  }, [regions]);

  const findings = useMemo(() => {
    if (!regions.length || !planeComparison.length) return [];
    const lenkaran = planeComparison.find((region) => region.id === 'lenkaran');
    const otherDifferences = planeComparison.filter((region) => region.id !== 'lenkaran').map((region) => region.irradiationDifferencePercent).filter(Number.isFinite);
    const conversionRatios = planeComparison.map((region) => region.productionPerPlaneIrradiation).filter(Number.isFinite);
    const minimumDifference = otherDifferences.length ? Math.min(...otherDifferences) : null;
    const maximumDifference = otherDifferences.length ? Math.max(...otherDifferences) : null;
    const minimumConversion = conversionRatios.length ? Math.min(...conversionRatios) : null;
    const maximumConversion = conversionRatios.length ? Math.max(...conversionRatios) : null;
    const bakuTrend = trendAnalysis.summaries.get('absheron-baku');
    const trendSummaries = [...trendAnalysis.summaries.values()].filter(Boolean);
    const minimumN = trendSummaries.length ? Math.min(...trendSummaries.map((entry) => entry.n)) : null;
    const highestDifference = trendAnalysis.commonHighYear;
    const lowestDifference = trendAnalysis.commonLowYear;
    const otherHighYears = trendAnalysis.otherHighYears.map((entry) => `${entry.name} ${entry.year}`).join(', ') || 'yoxdur';
    return [
      {
        icon: Sun,
        sourceUrl: `${import.meta.env.BASE_URL}data/pvgis-validation.json`,
        sourceLabel: 'NASA POWER və EU JRC PVGIS · ALLSKY_SFC_SW_DWN, H(i)_y, E_y',
        sourceLinkLabel: 'API cavabları',
        title: 'Lənkəranda radiasiya mənbələri demək olar ki, üst-üstə düşür',
        value: lenkaran ? `NASA ${number(lenkaran.nasaAnnualHorizontal, 0)} · PVGIS ${number(lenkaran.pvgisPlaneIrradiation, 0)} kWh/m²/il` : 'Məlumat yoxdur',
        text: lenkaran ? `NASA-nın orta gündəlik radiasiyası 365-ə vurularaq illikləşdirilib; PVGIS göstəricisi optimal meylli müstəvidəki H(i)_y-dir. Lənkəran fərqi ${number(lenkaran.irradiationDifferencePercent, 2)}%-dir. Digər dörd məntəqədə PVGIS müstəvi radiasiyası ${number(minimumDifference, 1)}–${number(maximumDifference, 1)}% yüksəkdir. E_y/H(i)_y nisbəti beşində ${number(minimumConversion, 3)}–${number(maximumConversion, 3)} aralığındadır. Bu, fərqin radiasiya mənbəyi/müstəvisi ilə bağlı ola biləcəyini göstərir; temperaturun təsirini ayrıca sübut etmir. NASA şəbəkə ölçüsü və Lənkəranın bulud-rütubət rejimi yalnız yoxlanmamış hipotezlərdir.` : 'Müqayisə üçün etibarlı PVGIS müstəvi radiasiyası yoxdur.',
      },
      {
        icon: TrendingUp,
        sourceUrl: `${import.meta.env.BASE_URL}data/metadata.json`,
        sourceLabel: 'NASA POWER · ALLSKY_SFC_SW_DWN · illik sıra',
        sourceLinkLabel: 'NASA sorğu URL-ləri',
        title: '20 illik dəyişmə əsasən illərarası dalğalanma səviyyəsindədir',
        value: `σ ${number(trendAnalysis.minimumStandardDeviation, 2)}–${number(trendAnalysis.maximumStandardDeviation, 2)} · Bakı t=${number(bakuTrend?.tStatistic, 2)}`,
        text: `Hər bölgədə n=${number(minimumN, 0)} illik müşahidə var; illik standart sapma ${number(trendAnalysis.minimumStandardDeviation, 2)}–${number(trendAnalysis.maximumStandardDeviation, 2)} kWh/m²/gün, dəyişmə əmsalı isə ${number(trendAnalysis.minimumVariation, 1)}–${number(trendAnalysis.maximumVariation, 1)}%-dir. Bakının sadə OLS meyli ${number(bakuTrend?.slope, 5)} kWh/m²/gün/il, t=${number(bakuTrend?.tStatistic, 2)}-dir. Reqressiya avtokorrelyasiyanı nəzərə almır; nəticə səbəb-nəticə və qəti trend sübutu deyil. Ən aşağı ortaq il ${lowestDifference?.[0]}-ci il (${lowestDifference?.[1]}/${regions.length}), ən çox təkrarlanan yüksək il ${highestDifference?.[0]}-ci ildir (${highestDifference?.[1]}/${regions.length}); istisna maksimum illər: ${otherHighYears}.`,
      },
    ];
  }, [planeComparison, regions.length, trendAnalysis]);

  function toggleRegion(id) {
    setSelectedRegions((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
  }

  function handleLiveRegionChange(value) {
    setLiveRegionId(value);
    const region = regionById.get(value);
    if (region) {
      setLatitude(String(region.latitude));
      setLongitude(String(region.longitude));
    }
    setLiveResult(null);
    setLiveError('');
  }

  async function checkLiveData(event) {
    event.preventDefault();
    setLiveResult(null);
    setLiveError('');
    const lat = Number(latitude);
    const lon = Number(longitude);
    if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lon) || lon < -180 || lon > 180) {
      setLiveError('Enlik −90…90, uzunluq isə −180…180 aralığında olmalıdır.');
      return;
    }
    const period = bundle.metadata.period;
    const url = new URL('https://power.larc.nasa.gov/api/temporal/monthly/point');
    url.search = new URLSearchParams({
      parameters: 'ALLSKY_SFC_SW_DWN,T2M,CLOUD_AMT',
      community: 'RE',
      longitude: String(lon),
      latitude: String(lat),
      start: String(period.start),
      end: String(period.end),
      format: 'JSON',
    }).toString();
    setLiveLoading(true);
    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error(`NASA POWER cavabı: HTTP ${response.status}.`);
      const payload = await response.json();
      const parameters = payload?.properties?.parameter;
      if (!parameters?.ALLSKY_SFC_SW_DWN) throw new Error('NASA POWER cavabında gözlənilən radiasiya məlumatı yoxdur.');
      const radiationRows = [];
      const temperatureRows = [];
      const cloudRows = [];
      for (let year = period.start; year <= period.end; year += 1) {
        for (let month = 1; month <= 12; month += 1) {
          const key = `${year}${String(month).padStart(2, '0')}`;
          const days = new Date(Date.UTC(year, month, 0)).getUTCDate();
          const radiation = Number(parameters.ALLSKY_SFC_SW_DWN[key]);
          const temperature = Number(parameters.T2M?.[key]);
          const cloud = Number(parameters.CLOUD_AMT?.[key]);
          if (Number.isFinite(radiation) && radiation !== -999) radiationRows.push({ year, days, value: radiation });
          if (Number.isFinite(temperature) && temperature !== -999) temperatureRows.push({ days, value: temperature });
          if (Number.isFinite(cloud) && cloud !== -999) cloudRows.push({ days, value: cloud });
        }
      }
      const weighted = (rows) => {
        const totalDays = rows.reduce((sum, row) => sum + row.days, 0);
        return totalDays ? rows.reduce((sum, row) => sum + row.value * row.days, 0) / totalDays : null;
      };
      if (!radiationRows.length) throw new Error('Sorğuda etibarlı radiasiya qeydi tapılmadı.');
      const annual = new Map();
      for (const row of radiationRows) {
        if (!annual.has(row.year)) annual.set(row.year, []);
        annual.get(row.year).push(row);
      }
      const annualRows = [...annual.entries()].map(([year, rows]) => ({
        year,
        value: rows.reduce((sum, row) => sum + row.value * row.days, 0) / rows.reduce((sum, row) => sum + row.days, 0),
      }));
      const high = annualRows.reduce((best, row) => row.value > best.value ? row : best, annualRows[0]);
      const low = annualRows.reduce((best, row) => row.value < best.value ? row : best, annualRows[0]);
      setLiveResult({
        url: url.toString(),
        radiation: weighted(radiationRows),
        temperature: weighted(temperatureRows),
        cloud: weighted(cloudRows),
        validMonths: radiationRows.length,
        high,
        low,
      });
    } catch (error) {
      const message = error instanceof TypeError
        ? 'Brauzer NASA POWER serverinə qoşula bilmədi. Şəbəkəni yoxlayın; API CORS sorğusunu qəbul etmirsə, bu brauzerdən canlı yoxlama mümkün olmaya bilər.'
        : error.message || 'Canlı sorğu uğursuz oldu.';
      setLiveError(message);
    } finally {
      setLiveLoading(false);
    }
  }

  if (loading) {
    return <div className="loading-screen"><LoaderCircle className="spin" size={28} /><span>Açıq məlumatlar yüklənir…</span></div>;
  }

  if (loadError || !bundle) {
    return (
      <main className="load-error">
        <div className="error-mark"><Sun size={25} /></div>
        <h1>Məlumatları yükləmək mümkün olmadı</h1>
        <p>{loadError || 'Məlumat faylları tapılmadı.'}</p>
        <p>Statik hostinqdə <code>public/data</code> fayllarının yerləşdiyini yoxlayın.</p>
      </main>
    );
  }

  const firstRegion = ranking.nasa[0];
  const latestYear = bundle.metadata.period.end;
  const latestMean = firstRegion.annual.find((row) => row.year === latestYear)?.ALLSKY_SFC_SW_DWN ?? null;
  const csvHref = `${import.meta.env.BASE_URL}data/solar-dataset.csv`;

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand" href="#top" aria-label="Əsas səhifə">
          <span className="brand-mark"><Sun size={19} strokeWidth={2.3} /></span>
          <span>GÜNƏŞ<span className="brand-dot">.</span>AZ</span>
        </a>
        <button className="menu-toggle" type="button" onClick={() => setMobileMenuOpen(!mobileMenuOpen)} aria-label="Naviqasiyanı aç">
          {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
        <nav className={mobileMenuOpen ? 'main-nav is-open' : 'main-nav'} aria-label="Əsas naviqasiya">
          {[
            ['#müqayisə', 'Müqayisə'],
            ['#kalkulyator', 'Kalkulyator'],
            ['#tapıntılar', 'Tapıntılar'],
            ['#metodologiya', 'Metodologiya'],
          ].map(([href, label]) => <a href={href} key={href} onClick={() => setMobileMenuOpen(false)}>{label}</a>)}
        </nav>
        <a className="topbar-cta" href="#canli-yoxlama"><span>Canlı yoxlama</span><ArrowRight size={15} /></a>
      </header>

      <main id="top">
        <section className="hero">
          <div className="hero-grid" />
          <div className="hero-copy">
            <div className="hero-kicker"><span className="pulse-dot" /> AÇIQ DATA ARAŞDIRMASI <span className="kicker-line" /> {bundle.metadata.period.start}—{bundle.metadata.period.end}</div>
            <h1>Günəş enerjisi<br /><span>potensialı</span> bölgələr üzrə</h1>
            <p className="hero-question">1 kVt-lıq günəş paneli Azərbaycanın fərqli bölgələrində nə qədər enerji istehsal edə bilər?</p>
            <p className="hero-description">NASA POWER-in peyk/reanaliz məlumatlarını və Avropa Komissiyasının PVGIS fotovoltaik modelini beş məntəqə üzrə tutuşdurun.</p>
            <div className="hero-actions">
              <a className="button button-bright" href="#müqayisə">Məlumatı araşdır <ArrowRight size={16} /></a>
              <a className="button button-quiet" href={csvHref} download>CSV faylını yüklə <Download size={15} /></a>
            </div>
            <div className="hero-meta"><span><MapPin size={14} /> 5 ölçmə məntəqəsi</span><span><Activity size={14} /> {regions.length * (bundle.metadata.period.end - bundle.metadata.period.start + 1) * 12} aylıq müşahidə</span></div>
          </div>
          <div className="hero-visual" aria-hidden="true">
            <div className="sun-orbit orbit-one" /><div className="sun-orbit orbit-two" />
            <div className="sun-core"><Sun size={58} strokeWidth={1.15} /></div>
            <div className="orbit-point point-one" /><div className="orbit-point point-two" /><div className="orbit-point point-three" />
            <div className="visual-label label-top"><span className="tiny-dot amber" /> GÜNƏŞ RADİASİYASI <b>{number(firstRegion.summary.meanDailyRadiationKwhM2, 2)} <small>kWh/m²/gün</small></b></div>
            <div className="visual-label label-bottom"><span className="tiny-dot mint" /> SON İL ORTALAMASI <b>{number(latestMean, 2)} <small>kWh/m²/gün · {latestYear}</small></b></div>
            <div className="visual-coordinate">AZƏRBAYCAN · 5 MƏNTƏQƏ</div>
          </div>
          <div className="hero-footnote"><span>Dəyər: {firstRegion.name} · NASA POWER · {retrievedDate(bundle.metadata.retrievedAt)}</span><a href={nasaUrlFor(firstRegion.id)} target="_blank" rel="noreferrer">Dəqiq API sorğusu <ExternalLink size={11} /></a></div>
        </section>

        <section className="overview section-wrap" id="müqayisə">
          <SectionHeading number="01" eyebrow="ÖLÇÜLƏN POTENSİAL" title="Beş bölgə, fərqli günəş xəritəsi" description="20 illik radiasiya və temperatur ortalamaları ilə PVGIS-in 1 kWp sistem üçün hesabladığı illik elektrik istehsalı." />
          <div className="kpi-grid">
            {regions.map((region, index) => {
              const pvgis = pvgisById.get(region.id);
              return (
                <article className={`region-card region-card-${index + 1}`} key={region.id}>
                  <div className="region-card-head"><span className="region-mark" style={{ '--region-color': colors[index] }}>{String(index + 1).padStart(2, '0')}</span><span className="region-coords">{number(region.latitude, 4)}° N<br />{number(region.longitude, 4)}° E</span></div>
                  <h3>{region.name}</h3>
                  <div className="region-yield"><strong>{number(pvgis?.summary.annualProductionKwh, 2)}</strong><span>kWh / kWp · il</span></div>
                  <div className="region-stats"><span>Radiasiya</span><b>{number(region.summary.meanDailyRadiationKwhM2, 2)} <small>kWh/m²/gün</small></b></div>
                  <div className="region-stats"><span>Orta temperatur</span><b>{number(region.summary.meanTemperatureC, 1)} °C</b></div>
                  <div className="region-card-foot"><span><span className="status-dot" /> {region.summary.validRadiationMonths} ay etibarlı</span><span>Meyl {number(pvgis?.summary.optimalSlopeDegrees, 0)}°</span></div>
                  <div className="region-source-links"><span>{retrievedDate(bundle.metadata.retrievedAt)}</span><a href={nasaUrlFor(region.id)} target="_blank" rel="noreferrer" title="NASA POWER · ALLSKY_SFC_SW_DWN, T2M">NASA · POWER <ExternalLink size={10} /></a><a href={pvgis?.endpoint} target="_blank" rel="noreferrer" title="EU JRC PVGIS · E_y, optimalangles=1, peakpower=1, loss=14">PVGIS · E_y <ExternalLink size={10} /></a></div>
                </article>
              );
            })}
          </div>
          <div className="chart-grid chart-grid-comparison">
            <article className="panel chart-panel">
              <div className="panel-heading"><div><span className="chart-number">A</span><h3>Üfüqi və optimal müstəvidə radiasiya</h3><p>NASA orta gündəlik × 365 · PVGIS H(i)_y</p></div><span className="unit-pill">kWh/m²/il</span></div>
              <div className="chart-box chart-box-short">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={planeComparison.map((region) => ({ name: region.name, nasa: region.nasaAnnualHorizontal, pvgis: region.pvgisPlaneIrradiation }))} margin={{ top: 8, right: 6, left: -14, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 5" vertical={false} stroke="#e8ece7" />
                    <XAxis dataKey="name" tick={{ fill: '#69766d', fontSize: 10 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fill: '#89948c', fontSize: 10 }} axisLine={false} tickLine={false} domain={[0, 'dataMax + 250']} />
                    <Tooltip formatter={(value, name) => [`${number(value, 2)} kWh/m²/il`, name]} cursor={{ fill: '#f2f5ef' }} />
                    <Legend verticalAlign="top" height={25} />
                    <Bar dataKey="nasa" name="NASA · üfüqi səth" fill="#dda247" radius={[4, 4, 0, 0]} maxBarSize={28} />
                    <Bar dataKey="pvgis" name="PVGIS · optimal meyl" fill="#2d8871" radius={[4, 4, 0, 0]} maxBarSize={28} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="source-pair">
                <SourceNote source={`${import.meta.env.BASE_URL}data/metadata.json`} date={bundle.metadata.retrievedAt} label="NASA POWER · ALLSKY_SFC_SW_DWN · orta gündəlik × 365" linkLabel="NASA sorğu URL-ləri" />
                <SourceNote source={`${import.meta.env.BASE_URL}data/pvgis-validation.json`} date={bundle.metadata.retrievedAt} label="EU JRC PVGIS · H(i)_y · optimalangles=1" linkLabel="PVGIS sorğu URL-ləri" />
              </div>
            </article>
            <article className="panel chart-panel">
              <div className="panel-heading"><div><span className="chart-number chart-number-green">B</span><h3>1 kWp panelin istehsalı</h3><p>PVGIS modeli · illik elektrik enerjisi</p></div><span className="unit-pill unit-pill-green">kWh / kWp · il</span></div>
              <div className="chart-box chart-box-short">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={regions.map((region) => ({ name: region.name, value: pvgisById.get(region.id)?.summary.annualProductionKwh ?? null }))} margin={{ top: 10, right: 10, left: -14, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 5" vertical={false} stroke="#e8ece7" />
                    <XAxis dataKey="name" tick={{ fill: '#69766d', fontSize: 11 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fill: '#89948c', fontSize: 11 }} axisLine={false} tickLine={false} domain={[0, 'dataMax + 200']} />
                    <Tooltip formatter={(value) => [`${number(value, 2)} kWh/kWp·il`, 'İllik istehsal']} cursor={{ fill: '#f2f5ef' }} />
                    <Bar dataKey="value" name="İllik istehsal" fill="#2d8871" radius={[6, 6, 0, 0]} maxBarSize={44} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <SourceNote source={`${import.meta.env.BASE_URL}data/pvgis-validation.json`} date={bundle.metadata.retrievedAt} label="EU JRC PVGIS · E_y, peakpower=1, loss=14 · 5 dəqiq URL faylda" linkLabel="Sorğu URL-ləri" />
            </article>
          </div>

          <article className="panel trend-panel">
            <div className="trend-heading">
              <div className="panel-heading-copy"><span className="chart-number chart-number-blue">C</span><div><h3>Günəş radiasiyasının illər üzrə dəyişməsi</h3><p>Aylıq gündəlik ortalamaların il üzrə, ay günlərinə çəkili ortası</p></div></div>
              <div className="region-toggles" aria-label="Qrafikdə bölgələri göstər və ya gizlət">
                {regions.map((region, index) => <button className={selectedRegions.includes(region.id) ? 'region-toggle active' : 'region-toggle'} key={region.id} type="button" onClick={() => toggleRegion(region.id)}><span style={{ '--region-color': colors[index] }} />{region.name}</button>)}
              </div>
            </div>
            <div className="chart-box chart-box-trend">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={annualChartData} margin={{ top: 8, right: 18, left: -10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 5" vertical={false} stroke="#e8ece7" />
                  <XAxis dataKey="year" tick={{ fill: '#89948c', fontSize: 11 }} axisLine={false} tickLine={false} interval={2} />
                  <YAxis domain={['dataMin - 0.35', 'dataMax + 0.25']} tick={{ fill: '#89948c', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip labelFormatter={(value) => `${value}-ci il`} formatter={(value, name) => [`${number(value, 2)} kWh/m²/gün`, name]} />
                  {regions.filter((region) => selectedRegions.includes(region.id)).map((region, index) => <Line key={region.id} type="monotone" dataKey={region.id} name={region.name} stroke={colors[regions.indexOf(region)] ?? colors[index]} strokeWidth={2.2} dot={false} activeDot={{ r: 4, strokeWidth: 0 }} connectNulls />)}
                </LineChart>
              </ResponsiveContainer>
            </div>
            {selectedRegions.length === 0 && <p className="empty-chart">Zaman sırasını görmək üçün yuxarıdan ən azı bir bölgə seçin.</p>}
            <div className="trend-stats">
              <div className="trend-stat"><span>İllik standart sapma · σ</span><strong>{number(trendAnalysis.minimumStandardDeviation, 2)}–{number(trendAnalysis.maximumStandardDeviation, 2)} <small>kWh/m²/gün</small></strong></div>
              <div className="trend-stat"><span>Bakı · sadə OLS trendi</span><strong>t = {number(trendAnalysis.summaries.get('absheron-baku')?.tStatistic, 2)} <small>n = {number(trendAnalysis.summaries.get('absheron-baku')?.n, 0)}</small></strong></div>
              <div className="trend-stat"><span>Ən aşağı ortaq il</span><strong>{trendAnalysis.commonLowYear?.[0]} <small>{trendAnalysis.commonLowYear?.[1]}/{regions.length} bölgə</small></strong></div>
            </div>
            <SourceNote source={`${import.meta.env.BASE_URL}data/metadata.json`} date={bundle.metadata.retrievedAt} label="NASA POWER · ALLSKY_SFC_SW_DWN · 5 dəqiq API URL-i metadatada" linkLabel="Sorğu URL-ləri" />
          </article>

          <article className="panel season-panel">
            <div className="season-heading">
              <div className="panel-heading-copy"><span className="chart-number chart-number-amber">D</span><div><h3>Mövsümi paylanma</h3><p>NASA-nın aylıq radiasiyası və PVGIS-in aylıq panel istehsalı</p></div></div>
              <label className="select-wrap"><span className="sr-only">Mövsümi qrafik üçün bölgə seçin</span><select value={seasonRegion} onChange={(event) => setSeasonRegion(event.target.value)}>{regions.map((region) => <option value={region.id} key={region.id}>{region.name}</option>)}</select><ChevronDown size={15} /></label>
            </div>
            <div className="season-legend"><span><i className="legend-square" /> NASA · kWh/m²/gün</span><span><i className="legend-line" /> PVGIS · kWh/ay (1 kWp)</span></div>
            <div className="chart-box chart-box-season">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={monthlyChartData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 5" vertical={false} stroke="#e8ece7" />
                  <XAxis dataKey="month" tick={{ fill: '#89948c', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis yAxisId="radiation" tick={{ fill: '#89948c', fontSize: 10 }} axisLine={false} tickLine={false} />
                  <YAxis yAxisId="production" orientation="right" tick={{ fill: '#89948c', fontSize: 10 }} axisLine={false} tickLine={false} />
                  <Tooltip formatter={(value, name) => [`${number(value, 2)} ${name === 'NASA radiasiyası' ? 'kWh/m²/gün' : 'kWh/ay'}`, name]} />

                  <Line yAxisId="radiation" type="monotone" dataKey="nasa" name="NASA radiasiyası" stroke="#d99d3e" strokeWidth={2.5} dot={{ r: 3, fill: '#d99d3e' }} connectNulls />
                  <Line yAxisId="production" type="monotone" dataKey="pvgis" name="PVGIS istehsalı" stroke="#2d8871" strokeWidth={2.5} dot={{ r: 3, fill: '#2d8871' }} connectNulls />
                </LineChart>
              </ResponsiveContainer>
            </div>
            <div className="season-callout"><Sun size={17} /><span>Qrafikdə iki fərqli ölçü vahidi var: radiasiya üçün sol şkala, panel istehsalı üçün sağ şkala. Göstəricilər bir-birinə bərabər hesab edilmir.</span></div>
            <div className="source-pair">
              <SourceNote source={nasaUrlFor(seasonRegion)} date={bundle.metadata.retrievedAt} label={`NASA POWER · ${regionById.get(seasonRegion)?.name ?? ''} · ALLSKY_SFC_SW_DWN`} />
              <SourceNote source={pvgisById.get(seasonRegion)?.endpoint} date={bundle.metadata.retrievedAt} label={`EU JRC PVGIS · ${regionById.get(seasonRegion)?.name ?? ''} · aylıq E_m`} />
            </div>
          </article>
        </section>

        <section className="calculator-section" id="kalkulyator">
          <div className="section-wrap calculator-wrap">
            <SectionHeading number="02" eyebrow="ÖZ SİSTEMİNİ HESABLA" title="Günəş paneli kalkulyatoru" description="Panel gücünü və bölgəni seçin. İstehsal PVGIS-in həmin bölgə üçün hesabladığı aylıq profil əsasında miqyaslanır." />
            <div className="calculator-layout">
              <form className="calculator-form" onSubmit={(event) => event.preventDefault()}>
                <div className="form-topline"><Zap size={17} /><span>SİSTEM PARAMETRLƏRİ</span></div>
                <label className="field-label" htmlFor="calculator-region">Bölgə</label>
                <div className="input-select"><select id="calculator-region" value={calculatorRegion} onChange={(event) => setCalculatorRegion(event.target.value)}>{regions.map((region) => <option value={region.id} key={region.id}>{region.name}</option>)}</select><ChevronDown size={16} /></div>
                <label className="field-label" htmlFor="panel-size">Quraşdırılmış güc</label>
                <div className="number-input"><input id="panel-size" type="number" min="0.1" step="0.1" value={panelSize} onChange={(event) => setPanelSize(event.target.value)} /><span>kVt</span></div>
                <label className="field-label" htmlFor="tariff">Elektrik tarifi <span>(istəyə bağlı)</span></label>
                <div className="number-input"><input id="tariff" type="number" min="0" step="any" inputMode="decimal" placeholder="Öz tarifinizi daxil edin" value={tariff} onChange={(event) => setTariff(event.target.value)} /><span>AZN/kVt·saat</span></div>
                <p className="form-hint">Tarif əvvəlcədən təyin edilməyib. İstehsal hesabı PVGIS-in 14% sistem itkisi parametrini saxlayır.</p>
              </form>
              <div className="calculator-output">
                <div className="output-head"><div><span className="output-overline">HESABLANAN İLLİK İSTEHSAL</span><div className="output-number">{number(annualProduction, 2)} <small>kVt·saat / il</small></div></div><span className="output-icon"><Gauge size={25} /></span></div>
                <div className="output-meta"><span><MapPin size={14} /> {regionById.get(calculatorRegion)?.name}</span><span><Sun size={14} /> Meyl bucağı {number(selectedCalculatorRegion?.summary.optimalSlopeDegrees, 0)}°</span></div>
                {annualValue !== null && <div className="tariff-result"><span>Tarifə əsaslanan illik dəyər</span><strong>{number(annualValue, 2)} AZN</strong><small>İstehsalın tam şəbəkəyə verildiyi fərziyyəsi ilə; faktiki gəlir və qənaət deyil.</small></div>}
                <div className="monthly-table-wrap">
                  <div className="monthly-table-heading"><span>Aylıq istehsal</span><span>1 kVt sistemə görə</span></div>
                  <div className="monthly-grid">{calculatorMonthly.map((month) => <div className="month-cell" key={month.month}><span>{monthNames[month.month - 1]}</span><b>{number(month.energyKwh * (Number.isFinite(power) ? power : 0), 2)}</b></div>)}</div>
                </div>
                <SourceNote source={selectedCalculatorRegion?.endpoint} date={bundle.metadata.retrievedAt} label="EU JRC PVGIS · E_y, E_m · peakpower=1, loss=14" />
              </div>
            </div>
          </div>
        </section>

        <section className="live-section section-wrap" id="canli-yoxlama">
          <div className="live-card">
            <div className="live-copy">
              <div className="live-badge"><span className="live-indicator" /> CANLI API YOXLAMASI</div>
              <h2>Koordinatı NASA POWER-də yoxla</h2>
              <p>Seçilmiş bölgəni və ya öz enlik–uzunluq koordinatınızı birbaşa brauzerdən NASA POWER-ə göndərin. Sorğu {bundle.metadata.period.start}–{bundle.metadata.period.end} aylıq tarixçəsini yenidən alır.</p>
              <div className="live-params"><span>Parametrlər</span><code>ALLSKY_SFC_SW_DWN</code><code>T2M</code><code>CLOUD_AMT</code><span>Community: RE</span></div>
            </div>
            <form className="live-form" onSubmit={checkLiveData}>
              <label className="field-label" htmlFor="live-region">Hazır bölgə seçin</label>
              <div className="input-select live-select"><select id="live-region" value={liveRegionId} onChange={(event) => handleLiveRegionChange(event.target.value)}><option value="custom">Fərdi koordinat</option>{regions.map((region) => <option value={region.id} key={region.id}>{region.name}</option>)}</select><ChevronDown size={16} /></div>
              <div className="coordinate-fields">
                <label><span>Enlik</span><input type="number" min="-90" max="90" step="any" value={latitude} onChange={(event) => { setLatitude(event.target.value); setLiveRegionId('custom'); setLiveResult(null); setLiveError(''); }} required /></label>
                <label><span>Uzunluq</span><input type="number" min="-180" max="180" step="any" value={longitude} onChange={(event) => { setLongitude(event.target.value); setLiveRegionId('custom'); setLiveResult(null); setLiveError(''); }} required /></label>
              </div>
              <button className="button button-dark live-submit" type="submit" disabled={liveLoading}>{liveLoading ? <><LoaderCircle className="spin" size={16} /> Sorğu göndərilir…</> : <>NASA POWER-də yoxla <ArrowRight size={16} /></>}</button>
              {liveError && <p className="live-error" role="alert">{liveError}</p>}
              {liveResult && (
                <div className="live-result" aria-live="polite">
                  <div className="result-heading"><Check size={16} /><strong>Sorğu uğurla cavablandı</strong><span>{liveResult.validMonths} etibarlı ay</span></div>
                  <div className="result-metrics"><div><span>Orta radiasiya</span><b>{number(liveResult.radiation, 2)} <small>kWh/m²/gün</small></b></div><div><span>Orta temperatur</span><b>{number(liveResult.temperature, 1)} °C</b></div><div><span>Orta buludluluq</span><b>{number(liveResult.cloud, 1)}%</b></div><div><span>Ən yüksək / aşağı il</span><b>{liveResult.high.year} / {liveResult.low.year}</b></div></div>
                  <SourceNote source={liveResult.url} date={new Date().toISOString()} label="Canlı NASA POWER cavabı" />
                </div>
              )}
            </form>
          </div>
          <div className="download-strip"><div><span className="download-icon"><Download size={18} /></span><div><strong>Açıq məlumat dəsti</strong><span>NASA POWER aylıq qeydləri və PVGIS aylıq istehsalı · CSV</span></div></div><a href={csvHref} download>CSV yüklə <ArrowDownRight size={16} /></a></div>
        </section>

        <section className="findings-section section-wrap" id="tapıntılar">
          <SectionHeading number="03" eyebrow="MƏLUMATIN DEDİKLƏRİ" title="Əsas tapıntılar" description="Aşağıdakı nəticələr yalnız yüklənmiş NASA POWER və PVGIS fayllarından dinamik hesablanır." />
          <div className={`findings-grid findings-grid-${findings.length}`}>
            {findings.map((finding, index) => {
              const Icon = finding.icon;
              return <article className="finding-card" key={finding.title}><span className={`finding-icon finding-icon-${index + 1}`}><Icon size={20} /></span><p className="finding-label">TAPINTI 0{index + 1}</p><h3>{finding.title}</h3><strong className="finding-value">{finding.value}</strong><p className="finding-text">{finding.text}</p><SourceNote source={finding.sourceUrl} date={bundle.metadata.retrievedAt} label={finding.sourceLabel} linkLabel={finding.sourceLinkLabel} /></article>;
            })}
          </div>
        </section>

        <section className="limits-section">
          <div className="section-wrap limits-wrap">
            <SectionHeading number="04" eyebrow="ŞƏRHİN SƏRHƏDLƏRİ" title="Data nəyi göstərmir?" description="Peyk və model məlumatı sahədəki bütün texniki və iqtisadi şərtləri əvəz etmir." />
            <div className="limits-grid">
              <div className="limits-list">
                {[
                  ['Damın real şəraiti', 'Tozlanma, qar, mikro-kölgələnmə, panelin faktiki istiqaməti və dam bucağı bu koordinat səviyyəli hesablamada ayrıca ölçülmür.'],
                  ['Şəbəkəyə qoşulma', 'Lokal paylayıcı şəbəkənin gücü, qoşulma şərtləri, məhdudiyyətlər, avadanlıq və quraşdırma xərcləri nəzərə alınmır.'],
                  ['İstehlak vaxtı', 'Saatlıq yük əyrisi və gündüz istehsalının istehlakla üst-üstə düşüb-düşməməsi hesablanmır; kalkulyatordakı tarif göstəricisi yalnız sadə enerji dəyəridir.'],
                  ['Məkan fərqi', 'Hər bölgə bir koordinatla təmsil olunur; yerli hündürlük, vadilər, sahil dumanı və şəhər kölgələri fərqli ola bilər.'],
                  ['Potensial və faktiki pay', 'Bu model ölkənin elektrik istehsalında günəşin faktiki payını ölçmür. Əvvəlki dashboardla birləşdirmək üçün eyni dövr, məxrəc və rəsmi istehsal mənbəyi lazımdır; NASA/PVGIS potensialı həmin payı təsdiqləmir.'],
                ].map(([title, text]) => <div className="limit-item" key={title}><span className="limit-dash" /><div><h3>{title}</h3><p>{text}</p></div></div>)}
              </div>
              <aside className="data-request-card"><span className="request-icon"><CloudSun size={22} /></span><p className="eyebrow">NÖVBƏTİ TƏDQİQAT ADDIMI</p><h3>Yerli ölçmə və şəbəkə məlumatı ilə tamamlayın</h3><p>Azərişıq, Energetika Nazirliyi və Milli Hidrometeorologiya Xidməti daha detallı şəbəkə, istehlak və yerüstü meteoroloji məlumatlar üçün mümkün müraciət ünvanlarıdır.</p><div className="request-note"><Leaf size={15} /><span>Bu alət ilkin məkan müqayisəsidir; investisiya və qoşulma qərarını əvəz etmir.</span></div></aside>
            </div>
          </div>
        </section>

        <section className="method-section section-wrap" id="metodologiya">
          <SectionHeading number="05" eyebrow="MƏNBƏLƏR VƏ METODOLOGİYA" title="Rəqəmlər necə əldə edilib?" description="Hər mənbə öz ölçü vahidi və metodoloji məhdudiyyəti ilə göstərilir." />
          <div className="method-grid">
            <article className="method-card">
              <div className="method-card-top"><span className="method-icon nasa-icon"><Sun size={19} /></span><span className="method-tag">ƏSAS MƏNBƏ</span></div>
              <h3>NASA POWER</h3>
              <p className="method-fullname">Prediction Of Worldwide Energy Resources · NASA Langley Research Center</p>
              <dl><div><dt>Endpoint</dt><dd><code>/api/temporal/monthly/point</code></dd></div><div><dt>Parametrlər</dt><dd><code>ALLSKY_SFC_SW_DWN</code>, <code>T2M</code>, <code>CLOUD_AMT</code></dd></div><div><dt>İcma və dövr</dt><dd><code>RE</code> · {bundle.metadata.period.start}–{bundle.metadata.period.end}</dd></div><div><dt>Koordinatlar</dt><dd>Hər bölgə üzrə metadatada dəqiq göstərilib</dd></div><div><dt>Hesablama</dt><dd>Aylıq dəyərlər; illik orta ayın gün sayına görə çəkiləndir</dd></div></dl>
              <p className="parameter-explain"><b>ALLSKY_SFC_SW_DWN</b> — səthə düşən qısa dalğalı günəş radiasiyasının gündəlik ortası (kWh/m²/gün). <b>T2M</b> — 2 m temperaturu (°C). <b>CLOUD_AMT</b> — buludluluq göstəricisi (%).</p>
              <SourceNote source={`${import.meta.env.BASE_URL}data/metadata.json`} date={bundle.metadata.retrievedAt} label="NASA POWER · 5 koordinat üzrə dəqiq API URL-ləri metadatada" linkLabel="Sorğu URL-ləri" />
            </article>
            <article className="method-card">
              <div className="method-card-top"><span className="method-icon pvgis-icon"><Zap size={19} /></span><span className="method-tag method-tag-green">ÇARPAZ YOXLAMA</span></div>
              <h3>EU JRC PVGIS</h3>
              <p className="method-fullname">Avropa Komissiyası · Joint Research Centre · Photovoltaic Geographical Information System</p>
              <dl><div><dt>Endpoint</dt><dd><code>/api/v5_3/PVcalc</code></dd></div><div><dt>Sistem</dt><dd><code>peakpower=1</code> kWp · <code>loss=14</code>%</dd></div><div><dt>Quraşdırma</dt><dd><code>optimalangles=1</code></dd></div><div><dt>Radiasiya</dt><dd><code>H(i)_y</code> · optimal müstəvidə kWh/m²/il</dd></div><div><dt>İstehsal</dt><dd><code>E_y</code> illik · <code>E_m</code> aylıq kWh</dd></div><div><dt>Meteo dövrü</dt><dd>{pvgisPeriodLabel}</dd></div></dl>
              <p className="parameter-explain">NASA POWER göstəricisi üfüqi səth radiasiyasının orta günlük dəyəridir; burada illikləşdirmə üçün 365-ə vurulur. PVGIS <b>H(i)_y</b> optimal bucaqlı modul müstəvisinə düşən illik radiasiyadır, <b>E_y</b> isə 1 kWp sistemin elektrik istehsalıdır. NASA və PVGIS radiasiyasının müstəvisi və meteoroloji dövr fərqli ola bilər.</p>
              <SourceNote source={`${import.meta.env.BASE_URL}data/pvgis-validation.json`} date={bundle.metadata.retrievedAt} label="EU JRC PVGIS · 5 koordinat üzrə dəqiq API URL-ləri faylda" linkLabel="Sorğu URL-ləri" />
            </article>
          </div>
          <div className="sample-rationale"><span className="request-icon"><MapPin size={20} /></span><div><p className="eyebrow">NÖQTƏLƏRİN SEÇİMİ</p><h3>Məqsədli müqayisə nümunəsi</h3><p>Bu beş koordinat ölkənin bütün ərazisini statistik baxımdan təmsil etmir. Cəbrayılın daxil edilməsi günəş potensialını enerji siyasəti və regional inkişaf sualları ilə əlaqələndirmək üçün tədqiqat dizaynı seçimidir; bu peyk/model datası konkret layihə və ya siyasətin nəticəsini qiymətləndirmir.</p></div></div>
          <div className="crosscheck-table-wrap">
            <div className="crosscheck-intro"><div><p className="eyebrow">MƏNBƏLƏRİN TUTUŞDURULMASI</p><h3>Radiasiyanı radiasiya ilə müqayisə et</h3></div><p>NASA: ALLSKY_SFC_SW_DWN · orta gündəlik × 365 (üfüqi səth)<br />PVGIS: H(i)_y (optimal meylli müstəvi) · {pvgisPeriodLabel}</p></div>
            <div className="crosscheck-table-scroll"><table><thead><tr><th>Bölgə</th><th>NASA · üfüqi</th><th>PVGIS · optimal müstəvi</th><th>Fərq</th><th>PVGIS · E_y</th><th>E_y / H(i)_y</th></tr></thead><tbody>{planeComparison.map((region) => <tr key={region.id}><td><span className="table-region-dot" style={{ '--region-color': colors[regions.findIndex((item) => item.id === region.id)] }} />{region.name}</td><td>{number(region.nasaAnnualHorizontal, 0)} <small>kWh/m²/il</small></td><td>{number(region.pvgisPlaneIrradiation, 2)} <small>kWh/m²/il</small></td><td>{number(region.irradiationDifferencePercent, 2)}%</td><td>{number(region.pvgisProduction, 2)} <small>kWh/kWp·il</small></td><td>{number(region.productionPerPlaneIrradiation, 3)}</td></tr>)}</tbody></table></div>
            <div className="crosscheck-foot"><span><Check size={14} /> NASA POWER etibarlı qeydlər: {regions.reduce((sum, region) => sum + region.summary.validRadiationMonths, 0)} / {regions.length * (bundle.metadata.period.end - bundle.metadata.period.start + 1) * 12} ay</span><a href={csvHref} download>Emal edilmiş cədvəli endir <Download size={14} /></a></div>
            <div className="crosscheck-sources"><a href={`${import.meta.env.BASE_URL}data/metadata.json`} target="_blank" rel="noreferrer">5 bölgənin dəqiq NASA POWER API sorğuları <ExternalLink size={11} /></a><a href={`${import.meta.env.BASE_URL}data/pvgis-validation.json`} target="_blank" rel="noreferrer">5 bölgənin dəqiq PVGIS API sorğuları <ExternalLink size={11} /></a><span>Çəkilmə tarixi: {retrievedDate(bundle.metadata.retrievedAt)}</span></div>
          </div>
        </section>
      </main>

      <footer className="footer">
        <div className="footer-brand"><span className="brand-mark"><Sun size={17} /></span><span>GÜNƏŞ<span className="brand-dot">.</span>AZ</span></div>
        <p>“Rəqəmsal transformasiya və dayanıqlı inkişaf” · Kollokvium layihəsi</p>
        <div className="footer-right"><span>NASA POWER + EU JRC PVGIS</span><span>Data çəkilmə tarixi: {retrievedDate(bundle.metadata.retrievedAt)}</span></div>
      </footer>
    </div>
  );
}

export default App;
