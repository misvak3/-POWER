# Azərbaycanın günəş enerjisi potensialı

Açıq məlumatlarla işləyən interaktiv tədqiqat aləti. Azərbaycanın beş məntəqəsində NASA POWER səth radiasiyası və temperatur göstəricilərini, EU JRC PVGIS-in fotovoltaik istehsal modelini müqayisə edir.

## Tədqiqat sualı

1 kWp-lıq günəş paneli Naxçıvan, Cəbrayıl, Abşeron/Bakı, Quba və Lənkəranda nə qədər elektrik enerjisi istehsal edə bilər və NASA POWER radiasiya göstəriciləri 2005–2024 dövründə necə dəyişib?

## Funksiyalar

- Beş bölgə üzrə NASA POWER və PVGIS müqayisələri, KPI-lar və interaktiv qrafiklər.
- NASA POWER-in 2005–2024 aylıq/illik tarixçəsi üzrə bölgə filtrləri və mövsümi görünüş.
- PVGIS-in bölgə üzrə aylıq profilindən istifadə edən, panel gücünü və istifadəçinin daxil etdiyi tarifi nəzərə alan kalkulyator.
- İstənilən enlik və uzunluq üçün brauzerdən NASA POWER-ə canlı sorğu.
- CSV yükləməsi, mənbə URL-ləri, çəkilmə tarixi və metodologiya qeydləri.

## Məlumat mənbələri

### NASA POWER

- Endpoint: `https://power.larc.nasa.gov/api/temporal/monthly/point`
- Parametrlər: `ALLSKY_SFC_SW_DWN`, `T2M`, `CLOUD_AMT`
- İcma: `RE`; dövr: 2005–2024.
- `ALLSKY_SFC_SW_DWN` gündəlik orta səth radiasiyasıdır (kWh/m²/gün). İllik orta ayların gün sayına görə çəkiləndir.

### Avropa Komissiyasının EU JRC PVGIS

- Endpoint: `https://re.jrc.ec.europa.eu/api/v5_3/PVcalc` (skript `v5_3` uğursuz olarsa `v5_2`-ni yoxlayır).
- Parametrlər: `peakpower=1`, `loss=14`, `optimalangles=1`, `outputformat=json`.
- İllik `E_y` və aylıq `E_m` nəticələri 1 kWp sistem üçündür. API cavablarında meteoroloji dövr 2005–2023 göstərilir; bu, NASA-nın 2005–2024 sırası ilə eyni dövr deyil.

Dəqiq koordinatlı sorğu URL-ləri, API cavabları və çəkilmə vaxtı `public/data/metadata.json` və `public/data/pvgis-validation.json` fayllarında saxlanılır. Mövcud emal edilmiş məlumat `public/data/solar-data.json` və `public/data/solar-dataset.csv` fayllarındadır. Radiasiya ilə PVGIS elektrik istehsalı fərqli ölçülərdir; qrafiklərdə vahidlər ayrıca göstərilir.

## Lokal işə salma

Tələb olunur: Node.js 20 və ya daha yeni versiya.

```bash
npm ci
npm run dev
```

Vite lokal ünvanı terminalda göstərir. Production build-i yaratmaq və yoxlamaq üçün:

```bash
npm run build
npm run preview
```

Açıq API-lərdən məlumatları yenidən çəkmək üçün:

```bash
npm run fetch-data
```

Bu əmr internet bağlantısı tələb edir və `public/data/` fayllarını yeniləyir. Skript əvvəl Node.js `fetch`-dən istifadə edir, mühitin proxy quruluşu bunu bloklayarsa `curl` ilə ehtiyat sorğu göndərir. Brauzerdəki canlı NASA yoxlaması ayrıca birbaşa NASA POWER API-sinə sorğu edir.

## Pulsuz statik hostinq

Bütün hostinqlərdə build əmri `npm run build`, yayımlanacaq qovluq isə `dist`-dir. Server tərəfli runtime və API açarı tələb olunmur.

### Vercel

1. GitHub repozitoriyasını Vercel-də import edin.
2. Framework preset kimi **Vite** seçin.
3. Build command `npm run build`, output directory `dist` olduğunu yoxlayın.
4. Deploy edin. Layihədə `vite.config.js` üçün `base: './'` təyin olunub.

### Netlify

1. GitHub repozitoriyasını Netlify-də yeni sayt kimi qoşun.
2. Build command `npm run build`, publish directory `dist` seçin.
3. Deploy edin. Əlavə serverless funksiyası tələb olunmur.

### Cloudflare Pages

1. Workers & Pages bölməsində Git repozitoriyasını Pages layihəsi kimi qoşun.
2. Framework preset **Vite**, build command `npm run build`, build output directory `dist` seçin.
3. Deploy edin.

### GitHub Pages

`.github/workflows/deploy.yml` `main` budağına push ediləndə build edib GitHub Pages-ə yayımlayır. Repozitoriyanın **Settings → Pages → Build and deployment** hissəsində source olaraq **GitHub Actions** seçin. Sonrakı `main` push-ları avtomatik deploy başladır. Nisbi `base: './'` GitHub Pages alt-qovluğu üçün aktivdir.

## Qovluq quruluşu

```text
public/data/     # NASA POWER və PVGIS məlumatları, metadata, CSV
scripts/         # Məlumatçəkmə skripti
src/             # React tətbiqi və üslublar
.github/         # GitHub Pages deploy workflow-u
```

## Məhdudiyyətlər

Peyk/reanaliz və fotovoltaik model nəticələri tozlanma, mikro-kölgələnmə, faktiki dam geometriyası, lokal şəbəkə qoşulması, avadanlıq/quraşdırma xərcləri və saatlıq istehlak profilini ölçmür. Kalkulyatordakı tarif hesabı istifadəçinin daxil etdiyi qiymətlə istehsalın tam dəyərini göstərir; faktiki gəlir və ya qənaət proqnozu deyil.
