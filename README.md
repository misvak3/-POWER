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

## Müqayisə metodologiyası

NASA-nın `ALLSKY_SFC_SW_DWN` göstəricisi üfüqi səth üzrə gündəlik orta radiasiyadır (kWh/m²/gün). İllik müqayisədə həmin 20 ilin orta gündəlik göstəricisi 365-ə vurularaq illikləşdirilir. PVGIS-in `H(i)_y` göstəricisi isə optimal meylli modul müstəvisinə düşən illik radiasiyadır (kWh/m²/il). Beləliklə qrafik və cədvəl radiasiyanı radiasiya ilə tutuşdurur; PVGIS-in `E_y` göstəricisi ayrıca elektrik istehsalıdır və radiasiya müqayisəsinin əvəzi deyil.

Cədvəldəki faiz fərqi `(PVGIS H(i)_y / (NASA orta gündəlik radiasiyası × 365) − 1) × 100` düsturu ilə hesablanır. Bu tutuşdurma tam eyni şərtlərdə aparılmır: səth müstəvisi və meteoroloji dövr fərqlidir. NASA üçün 2005–2024, PVGIS cavablarında isə 2005–2023 göstərilir. Buna görə fərq mənbələr arasındakı uyğunsuzluğu təsvir edir, səbəbini təkbaşına müəyyən etmir. `E_y/H(i)_y` nisbəti yalnız PVGIS modelinin istehsalını öz müstəvi radiasiyası ilə yanaşı oxumaq üçündür; temperaturun ayrıca təsirini sübut etmir.

İllik NASA ortalamaları aylıq gündəlik dəyərlərin ay günlərinin sayına görə çəkili ortasıdır. İllərarası dəyişmədə standart sapma seçmə düsturu ilə hesablanır; sadə xətti trend və meylin t-statistikası avtokorrelyasiyanı nəzərə almır. Bu səbəbdən t-statistika qəti trend və ya səbəbiyyət nəticəsi kimi təqdim edilmir.

## Məntəqələrin seçilməsi

Təhlil Naxçıvan, Cəbrayıl, Abşeron/Bakı, Quba və Lənkəranın dəqiq koordinatlarında qurulmuş məqsədli müqayisə nümunəsidir. Cəbrayılın seçilməsi günəş potensialını enerji siyasəti və regional inkişaf sualları ilə əlaqələndirmək üçündür; mövcud NASA POWER və PVGIS məlumatları konkret siyasətin təsirini ölçmür. Beş nöqtə Azərbaycanın bütün ərazisini statistik baxımdan təmsil edən təsadüfi nümunə deyil.

Dəqiq koordinatlı sorğu URL-ləri, API cavabları və çəkilmə vaxtı `public/data/metadata.json` və `public/data/pvgis-validation.json` fayllarında saxlanılır. Mövcud emal edilmiş məlumat `public/data/solar-data.json` və `public/data/solar-dataset.csv` fayllarındadır. Qrafiklərdə radiasiya və elektrik istehsalının vahidləri ayrıca göstərilir.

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

1. Workers & Pages bölməsində Git repozitoriyasını **Pages** layihəsi kimi qoşun.
2. Framework preset **Vite**, build command `npm run build`, build output directory `dist` seçin.
3. Pages üçün ayrıca deploy command tələb olunmur; deploy-u Pages inteqrasiyası özü həyata keçirir.

### Cloudflare Workers Static Assets

Əgər idarəetmə panelində ayrıca **Deploy command** sahəsi varsa və `npx wrangler deploy` istifadə edirsinizsə, bu Pages deyil, statik faylları Worker vasitəsilə yayımlayan Workers Static Assets konfiqurasiyasıdır. Layihədəki `wrangler.jsonc` `dist` qovluğunu asset kimi yayımlayır.

- Build command: `npm run build`
- Deploy command: `npx wrangler deploy`
- Root directory: `/`
- Build variables: əlavə dəyişən tələb olunmur; token paneldə qorunan build token kimi saxlanmalıdır, repozitoriyaya yazılmamalıdır.

Worker adı `wrangler.jsonc`-də `azerbaijan-solar-potential` olaraq təyin edilib. Başqa ad istifadə ediləcəksə, həmin fayldakı `name` dəyərini dəyişin.

### GitHub Pages

`.github/workflows/deploy.yml` `main` budağına push ediləndə build edib GitHub Pages-ə yayımlayır. Repozitoriyanın **Settings → Pages → Build and deployment** hissəsində source olaraq **GitHub Actions** seçin. Sonrakı `main` push-ları avtomatik deploy başladır. Nisbi `base: './'` GitHub Pages alt-qovluğu üçün aktivdir.

## Qovluq quruluşu

```text
public/data/     # NASA POWER və PVGIS məlumatları, metadata, CSV
scripts/         # Məlumatçəkmə skripti
src/             # React tətbiqi və üslublar
.github/         # GitHub Pages deploy workflow-u
wrangler.jsonc   # Cloudflare Workers Static Assets konfiqurasiyası
```

## Məhdudiyyətlər

Bu layihə seçilmiş koordinatlardakı modelləşdirilmiş potensialı göstərir, faktiki elektrik istehsalını və ya ölkənin elektrik istehsalında günəşin payını yox. Peyk/reanaliz və fotovoltaik model nəticələri tozlanma, qar, mikro-kölgələnmə, faktiki dam geometriyası, lokal şəbəkənin qoşulma gücü, avadanlıq/quraşdırma xərcləri və saatlıq istehlak profilini ölçmür. Daha dəqiq qiymətləndirmə üçün Azərişıq, Energetika Nazirliyi və Milli Hidrometeorologiya Xidmətində ola biləcək yerli şəbəkə, istehsal, istehlak və yerüstü meteoroloji məlumatlar ayrıca araşdırılmalıdır. Kalkulyatordakı tarif hesabı istifadəçinin daxil etdiyi qiymətlə istehsalın nəzəri dəyərini göstərir; faktiki gəlir və ya qənaət proqnozu deyil.
