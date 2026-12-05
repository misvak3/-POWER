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

  const findings = useMemo(() => {
    if (!regions.length) return [];
    const strongest = ranking.nasa[0];
    const weakest = ranking.nasa.at(-1);
    const highYear = strongest.summary.highestRadiationYear;
    const lowYear = strongest.summary.lowestRadiationYear;
    const spread = strongest.summary.meanDailyRadiationKwhM2 - weakest.summary.meanDailyRadiationKwhM2;
    const nasaRank = new Map(ranking.nasa.map((region, index) => [region.id, index + 1]));
    const pvgisRank = new Map(ranking.pvgis.map((region, index) => [region.id, index + 1]));
    const mismatch = regions.find((region) => nasaRank.get(region.id) !== pvgisRank.get(region.id));
    const mismatchRegion = mismatch ? regionById.get(mismatch.id) : null;
    const counterpart = mismatch ? regions.find((region) => nasaRank.get(region.id) < nasaRank.get(mismatch.id) && pvgisRank.get(region.id) > pvgisRank.get(mismatch.id)) : null;
    return [
      {
        icon: Sun,
        sourceUrl: nasaUrlFor(strongest.id),
        sourceLabel: `NASA POWER · ${strongest.name} · ALLSKY_SFC_SW_DWN`,
        title: `${strongest.name} ən yüksək orta radiasiyaya malikdir`,
        value: `${number(strongest.summary.meanDailyRadiationKwhM2, 2)} kWh/m²/gün`,
        text: `${weakest.name} ilə fərq ${number(spread, 2)} kWh/m²/gündür. Bu fərq enlik, relyef və buludluluğun bölgələr üzrə dəyişməsi ilə əlaqəli ola bilər; NASA POWER məlumatı təkbaşına səbəbi müəyyən etmir.`,
      },
      {
        icon: TrendingUp,
        sourceUrl: nasaUrlFor(strongest.id),
        sourceLabel: `NASA POWER · ${strongest.name} · ALLSKY_SFC_SW_DWN`,
        title: `${strongest.name} üzrə illərarası dəyişmə`,
        value: `${highYear.year} → ${lowYear.year}`,
        text: `Radiasiyanın yüksək və aşağı illik göstəriciləri müvafiq olaraq ${number(highYear.value, 2)} və ${number(lowYear.value, 2)} kWh/m²/gün olub. Bulud örtüyü və atmosfer şəraiti mümkün izahlardır; bunlar səbəb-nəticə kimi təsdiqlənməyib.`,
      },
      {
        icon: Activity,
        sourceUrl: `${import.meta.env.BASE_URL}data/pvgis-validation.json`,
        sourceLabel: 'NASA POWER və EU JRC PVGIS · dəqiq regional URL-lər faylda',
        title: mismatch ? 'İki mənbənin sıralaması hər yerdə eyni deyil' : 'İki mənbənin sıralaması üst-üstə düşür',
        value: mismatch ? `${mismatchRegion.name}${counterpart ? ` / ${counterpart.name}` : ''}` : 'Sıralama uyğun gəlir',
        text: mismatch ? `NASA POWER radiasiya ortalaması ilə PVGIS-in ${number(pvgisById.get(mismatch.id)?.summary.annualProductionKwh, 2)} kWh/kWp·il istehsal göstəricisi bu bölgələrin nisbi yerini fərqli göstərir. PVGIS modelləşdirilmiş panel çıxışını hesablayır; iqlim verilənlər bazası və sistem parametrləri fərqə təsir edə bilər.` : 'Bu müqayisədə iki mənbənin bölgə sıralaması eynidir.',
      },
    ];
  }, [pvgisById, ranking, regionById, regions]);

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
              <div className="panel-heading"><div><span className="chart-number">A</span><h3>Gündəlik günəş radiasiyası</h3><p>20 ilin orta gündəlik səth radiasiyası</p></div><span className="unit-pill">kWh/m²/gün</span></div>
              <div className="chart-box chart-box-short">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={regions.map((region) => ({ name: region.name, value: region.summary.meanDailyRadiationKwhM2 }))} margin={{ top: 10, right: 10, left: -14, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 5" vertical={false} stroke="#e8ece7" />
                    <XAxis dataKey="name" tick={{ fill: '#69766d', fontSize: 11 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fill: '#89948c', fontSize: 11 }} axisLine={false} tickLine={false} domain={[0, 'dataMax + 1']} />
                    <Tooltip formatter={(value) => [`${number(value, 2)} kWh/m²/gün`, 'Orta radiasiya']} cursor={{ fill: '#f2f5ef' }} />
                    <Bar dataKey="value" name="Orta radiasiya" fill="#dda247" radius={[6, 6, 0, 0]} maxBarSize={44} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <SourceNote source={`${import.meta.env.BASE_URL}data/metadata.json`} date={bundle.metadata.retrievedAt} label="NASA POWER · ALLSKY_SFC_SW_DWN · 5 dəqiq API URL-i metadatada" linkLabel="Sorğu URL-ləri" />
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
          <div className="findings-grid">
            {findings.map((finding, index) => {
              const Icon = finding.icon;
              return <article className="finding-card" key={finding.title}><span className={`finding-icon finding-icon-${index + 1}`}><Icon size={20} /></span><p className="finding-label">TAPINTI 0{index + 1}</p><h3>{finding.title}</h3><strong className="finding-value">{finding.value}</strong><p className="finding-text">{finding.text}</p><SourceNote source={finding.sourceUrl} date={bundle.metadata.retrievedAt} label={finding.sourceLabel} linkLabel={index === 2 ? 'Yoxlama faylı' : 'API sorğusu'} /></article>;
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
              <dl><div><dt>Endpoint</dt><dd><code>/api/v5_3/PVcalc</code></dd></div><div><dt>Sistem</dt><dd><code>peakpower=1</code> kWp · <code>loss=14</code>%</dd></div><div><dt>Quraşdırma</dt><dd><code>optimalangles=1</code></dd></div><div><dt>Nəticələr</dt><dd><code>E_y</code> illik · <code>E_m</code> aylıq istehsal</dd></div><div><dt>Meteo dövrü</dt><dd>{pvgisPeriodLabel}</dd></div></dl>
              <p className="parameter-explain">PVGIS istehsalı fotovoltaik modelin nəticəsidir. NASA-dakı radiasiya ilə eyni fiziki ölçü deyil; 1 kWp, 14% sistem itkisi və optimal meyl parametrləri ilə hesablanıb.</p>
              <SourceNote source={`${import.meta.env.BASE_URL}data/pvgis-validation.json`} date={bundle.metadata.retrievedAt} label="EU JRC PVGIS · 5 koordinat üzrə dəqiq API URL-ləri faylda" linkLabel="Sorğu URL-ləri" />
            </article>
          </div>
          <div className="crosscheck-table-wrap">
            <div className="crosscheck-intro"><div><p className="eyebrow">MƏNBƏLƏRİN TUTUŞDURULMASI</p><h3>Bölgələr üzrə sıralama</h3></div><p>NASA: 20 ilin radiasiya ortalaması<br />PVGIS: API-nin meteoroloji dövründə 1 kWp üçün illik istehsal</p></div>
            <div className="crosscheck-table-scroll"><table><thead><tr><th>Bölgə</th><th>NASA radiasiya</th><th>NASA sırası</th><th>PVGIS istehsalı</th><th>PVGIS sırası</th><th>Meyl</th></tr></thead><tbody>{regions.map((region) => <tr key={region.id}><td><span className="table-region-dot" style={{ '--region-color': colors[regions.indexOf(region)] }} />{region.name}</td><td>{number(region.summary.meanDailyRadiationKwhM2, 2)} <small>kWh/m²/gün</small></td><td>#{ranking.nasa.findIndex((item) => item.id === region.id) + 1}</td><td>{number(pvgisById.get(region.id)?.summary.annualProductionKwh, 2)} <small>kWh/kWp·il</small></td><td>#{ranking.pvgis.findIndex((item) => item.id === region.id) + 1}</td><td>{number(pvgisById.get(region.id)?.summary.optimalSlopeDegrees, 0)}°</td></tr>)}</tbody></table></div>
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
