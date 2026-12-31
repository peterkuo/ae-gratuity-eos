# ae-gratuity-eos 接手紀錄

## 基本資料與發布狀態

- **Slug / 資料夾**：`ae-gratuity-eos`
- **顯示名稱**：UAE End of Service Gratuity（中文：阿聯酋離職酬金 EOS Gratuity）
- **地區與分類**：**(A) 類硬法規／硬格式地區限定 App**，`data-region="AE"`（United Arab Emirates）
- **當前版本**：`v001 · Beta`（`version.js` 為 `v001`，頁首純文字 `v001 · Beta by TaiOne`）
- **發布狀態**：**已完成本機 commit（`main` 分支），已登記 Local 清單，待 GH 發布員統一建倉、推送、啟用 Pages 與投遞 `directory-queue`**。

## 施工查核與品質驗證

- **評審團 2.1 分數**：**`93 / 100`**（第 2 輪獨立唯讀審查，無 P0 / P1；R105 / R110 / R099 / R053 / R127 / R130 全數 PASS；審查後已再完成 3 項 P2 微調並重跑全套硬防線）。
- **硬防線結果**：
  - `node tools/prepare-preview.mjs`：已建置 `v001` 與 `offline.html`
  - `node --test tools/verify.mjs`：20 / 20 PASS（含 `LAW_META`、`reviewDue` 黃條邏輯、整數 fils 零尾差守恆、2 年上限、無薪假扣減、雙語 `ar`+`en` 回退、18 語 `directory-names.json`、離線白名單與 SW 隔離）
  - `node ../webapp-kit/tools/stability-lint.mjs . --strict`：0 error(s), 0 warn(s)
  - `node ../webapp-kit/tools/stability-smoke.mjs .`：8 / 8 gates PASS
- **雙端與 RTL 實測**：
  - 桌機 `1280×800`（en）：`shRatio = 1.02`、頂列高 `44px`、零溢位、雙欄一屏收盡
  - 手機 `390×844`（en Calculator / Breakdown）：`shRatio = 1.22 / 1.20`、頂列高 `49px`、`scrollWidth === 390`
  - 手機 `390×844`（ar RTL Calculator / Breakdown）：`dir="rtl"`、`shRatio = 1.24 / 1.14`、頂列高 `49px`、`scrollWidth === 390`、Bidi 數字孤立正確
- **正式站／實機待辦**：待 GH 發布員建立遠端倉與啟用 Pages 後，依標準流程補實機（iOS Safari / Android Chrome）及 GoatCounter 線上確認；摘除 `Beta` 轉正式版前須補齊全 18 語 UI 並過 `PERSONA-QA.md`。

## 公開清單 18 語系一句話自然簡介草稿（R040）

- `en`: Calculate UAE end-of-service gratuity (21/30 days/year, 2-year cap) under Decree-Law 33/2021 in English and Arabic RTL offline.
- `zh-TW`: 依阿聯酋《聯邦第 33/2021 號法令》離線試算離職酬金（前 5 年 21 天／後 30 天、2 年薪資上限），支援英阿雙語 RTL（UAE）。
- `zh-CN`: 依阿联酋《联邦第 33/2021 号法令》离线试算离职酬金（前 5 年 21 天／后 30 天、2 年薪资上限），支持英阿双语 RTL（UAE）。
- `ja`: UAE連邦法第33/2021号に基づく退職金（21日・30日基準、2年上限）をオフラインで試算できます（英語・アラビア語RTL対応）。
- `ko`: UAE 연방법 제33/2021호 기준 퇴직금(21일/30일, 2년 상한)을 영어·아랍어 RTL로 오프라인 계산합니다.
- `es`: Calcula offline la gratificación de fin de servicio en EAU (Ley 33/2021: 21/30 días/año, tope de 2 años) en inglés y árabe RTL.
- `pt`: Calcule offline a indenização de fim de serviço nos EAU (Lei 33/2021: 21/30 dias/ano, teto de 2 anos) em inglês e árabe RTL.
- `fr`: Calculez hors ligne l’indemnité de fin de service aux Émirats (loi 33/2021 : 21/30 j/an, plafond 2 ans) en anglais et arabe RTL.
- `de`: Berechnet offline die VAE-Abfindung nach Gesetz 33/2021 (21/30 Tage/Jahr, 2-Jahres-Deckel) auf Englisch und Arabisch (RTL).
- `it`: Calcola offline l’indennità di fine servizio EAU (Legge 33/2021: 21/30 giorni/anno, tetto 2 anni) in inglese e arabo RTL.
- `ru`: Офлайн-расчёт выходного пособия ОАЭ по закону № 33/2021 (21/30 дней в год, лимит 2 года) на английском и арабском (RTL).
- `tr`: BAE 33/2021 sayılı kanuna göre kıdem tazminatını (21/30 gün, 2 yıl tavan) İngilizce ve Arapça RTL olarak çevrimdışı hesaplar.
- `ar`: احسب مكافأة نهاية الخدمة في الإمارات وفق المرسوم بقانون 33/2021 (21/30 يومًا، سقف سنتين) دون إنترنت بالعربية والإنجليزية.
- `hi`: यूएई कानून 33/2021 के तहत ग्रेच्युटी (21/30 दिन/वर्ष, 2 वर्ष सीमा) की अंग्रेजी और अरबी RTL में ऑफलाइन गणना करें।
- `bn`: ইউএই আইন ৩৩/২০২১ অনুযায়ী গ্র্যাচুইটি (২১/৩০ দিন/বছর, ২ বছরের সীমা) ইংরেজি ও আরবি RTL-এ অফলাইনে হিসাব করুন।
- `id`: Hitung pesangon UEA sesuai UU 33/2021 (21/30 hari/tahun, batas 2 tahun gaji) secara luring dalam bahasa Inggris dan Arab RTL.
- `vi`: Tính trợ cấp thôi việc UAE theo Luật 33/2021 (21/30 ngày/năm, trần 2 năm lương) ngoại tuyến với tiếng Anh và Ả Rập RTL.
- `th`: คำนวณเงินชดเชยเลิกจ้าง UAE ตามกฎหมาย 33/2021 (21/30 วัน/ปี เพดาน 2 ปี) แบบออฟไลน์ รองรับอังกฤษและอาหรับ RTL

## 預覽編號與歷史版本

- 預覽編號：`v001`（由 `node tools/prepare-preview.mjs` 編版）。
- 歷史版本：`history/index.json` 為首發空陣列 `[]`，`tools/blocked-versions.json` 為 `[]`。

## GitHub 發布紀錄（GH 發布員）
- **發布時間**：2026-12-28T02:15:04.117Z
- **GitHub 儲存庫**：https://github.com/peterkuo/ae-gratuity-eos（Public，分支 `main`）
- **Pages 來源**：`main` 根目錄（`/`）
- **正式網址**：https://peterkuo.github.io/ae-gratuity-eos/
- **發布版號**：v001
- **公關佇列**：已透過 `publish-app.mjs ae-gratuity-eos --sync --queue` 投遞至 `webApps` 待合批收錄。

## v002 A 軌同位取代（`calculator-kit` v1.1.0）

- **換代版本**：`v002 · Beta`（對應 `origin/main` 的 `v001` 依 `prepare-preview.mjs` 正常進版至 `v002`）。
- **法規書 R0 雙核**：`node tools/check-law-spec.mjs ae-gratuity-eos --require-r0-verified` → **PASS (`R0-VERIFIED`, 2 來源 / 5 獨立手算 / 2 覆核紀錄)**；對齊 `effectiveFrom: 2022-02-02`、`effectiveTo: 2026-12-31`、`reviewDue: 2027-01-15`（`Asia/Dubai`，不自動順延；後續跨年 2027 須另查官方來源更新 `ruleSets`）。
- **承接既有未提交修正**：100% 保留工作樹原 `AE-GRATUITY-EOS-P2-001`（`netDays < 365` 顯示 `364 days · 1 day(s) to one year` / 阿文 `يوم حتى إكمال سنة`）與既有 4 項核心賣點（固定津貼 2 年上限基數、Art. 51(4) 無薪假扣減、Art. 51(7) 依法抵銷、A4 對帳單與英阿雙語 RTL）。
- **Parity Matrix**：
  - `improved`：基本月薪／津貼／抵銷／日期運算全數改由純 L1 JSON DAG（`tools/calculator-kit/descriptor.json` → `calc-kit.js` / `calc-descriptor.js`）以 `BigInt` 精確分數 `mulDivRound(..., 10950, 'HALF_UP')` 執行；`.chip-row` gap 由 `2px` 調至 `6px` 降低誤觸；非法輸入統一撤回金額並禁用 `Share` / `Print`（附 `aria-invalid` 柔和紅框）；儲存改用 `createRevisionSafeStorage` 無損遷移 `ae-gratuity-eos.state.v1` ↔ `v2` 並防壞 JSON／未來 schemaVersion 覆寫。
  - `corrected`：`LAW_META.reviewDue` 由 `2027-06-30` 校正對齊 `docs/LAW-SPEC.md` 的 `2027-01-15`（`Asia/Dubai`）；修正 `index.html` 靜態預設文字 `93,750.00 AED` → `79,993.15 AED`；修正舊引擎 IEEE-754 浮點 `.5` fil 捨入誤差（`R-8085`：`50,156.11 AED`, `2002-11-13`..`2019-01-13`, `586` 無薪假, `0.81` 扣抵 → `65,580,832` fils uncapped / `65,580,751` fils net）。
  - `preserved`：`calc.js` 作為薄相容層完整保留舊 API 匯出；`manifest.webmanifest`（`scope/start_url: "./"`）、`sw.js`（新增 `./calc-kit.js` 與 `./calc-descriptor.js`）、`offline.html`（已重建）、`#moreApps`、`R053` 隱私零薪資 URL 分享、`ar`/`en` 雙語 RTL 與 `<bdi dir="ltr">` 隔離全數保留。
- **全套驗收結果**：
  - **三方對拍（舊引擎 × 新引擎 × 獨立 BigInt Oracle）**：**10,200 組全過**（`oracleVerifiedCount: 10,200`, `dualEngineMatchedCount: 10,199`, `regressions: 0`, `legacyBugsFixed: 1 [R-8085]`, `bothWrong: 0`, `unresolved: 0`, `invariants: 51,000/51,000`, `metamorphic: 200/200`, `mutations caught: 6/6`）。
  - **`node --test tools/verify.mjs`**：**25 / 25 PASS**（原 20 項全留＋新增 Oracle 全案、`R-8085`、`AE-GRATUITY-EOS-P2-001` 邊界、無效撤回與守恆、`v1 ↔ v2` 無損遷移與回退往返）。
  - **`verify-calc-app.mjs ae-gratuity-eos --require-law-spec --smoke`**：**PASS (`ok: true`, 6.58s, 16 file Oracles, 6 R230 checks, `stability-lint --strict`: 0 error / 0 warn, `stability-smoke`: 8/8 gates)**。
  - **雙端與離線截圖自評（評審團 2.1）**：**94 / 100（0 P0 / 0 P1）** — 桌機 `1280×800` `shRatio = 1.02`、`headerH = 44px`、`chipGap = 6px`；手機 `390×844` en/ar `headerH = 49px`、`scrollW === 390` 零溢位；`364d` 顯示 `364 days · 1 day(s) to one year`；逆序日期全欄位撤回成 `—` 且 `shareBtn`/`printBtn` 禁用；`26 yrs` 封頂裁切 `-5,000.00 AED` → `240,000.00 AED`；`offline.html` `file://` 與真實瀏覽器 `v1 → v2` 遷移驗證全過、0 console/pageerror。
- **跨年待辦**：`ruleSets` 覆蓋至 `2026-12-31`（`reviewDue: 2027-01-15`）；逾期後會顯示低調黃條並保持開放試算，跨年度法規更新須另行查證官方來源後再修訂 `descriptor.json`。
