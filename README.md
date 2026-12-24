# 騎點 Taipei｜臺北市公共自行車即時站況

政府開放資料期末專題。從臺北市 YouBike 2.0 的即時資料，找出能借車、能還車的站點，比較沿線庫存，並將指定站點另存成檔案。

[線上操作](https://zikaisme.github.io/ride-taipei/) · [專題報告與程式碼 PDF](docs/RideTaipei.pdf) · [政府資料集 137993](https://data.gov.tw/dataset/137993)

![站點總覽實際畫面](docs/overview.png)

## 執行

下載本專案 ZIP 並解壓縮，保留資料夾結構，用 Chrome 或 Edge 開啟 index.html。第一次取得站況需要網路。無須安裝套件、申請金鑰或啟動資料庫。也可以在專案目錄用 `python -m http.server 8000` 開啟本機網站後瀏覽 http://localhost:8000/ 。

## 示範操作

1. 確認右上角的資料時間。網站開啟時讀取一次，之後每 60 秒再讀取，亦可手動更新。
2. 按「全部清除」移除初次開啟的四個範例選站。搜尋「捷運」，選大安區、可借車，點「可借」由多至少排列。
3. 勾選 2 至 6 個站點。比較圖中綠色代表可借車輛，藍色為可還空位。切換頁碼或篩選不會清掉勾選。
4. 按「匯出 CSV」用試算表開啟，或按「匯出 JSON」保留數字資料。只選一站也能下載。檔名取自資料時間。
5. 點星號加入「我的收藏」。點站名可看三個最近且同時可借可還的替代站，距離為直線估算，點地圖連結可查位置。

![篩選與比較截圖](docs/compare.png)

## 資料與限制

- [臺北市政府交通局：YouBike2.0臺北市公共自行車即時資訊](https://data.gov.tw/dataset/137993)，依[政府資料開放授權條款第 1 版](https://data.gov.tw/license)使用。[原始 JSON](https://tcgbusfs.blob.core.windows.net/dotapp/youbike/v2/youbike_immediate.json)
- 全市統計不隨篩選變動；暫停營運站只列入站點總數，匯出的可借、可還欄位留空或為 null。來源時間與站點回報時間可能不同，庫存也可能在抵達前改變。
- 收藏、比較清單與上次資料存在同一瀏覽器的 localStorage。連線失敗會註明舊資料，首次離線無快取會提示重試。網頁本身需已載入或使用本機檔案。
- 站況資料採即時查詢，截圖為測試當下的紀錄。若來源改版，請檢查 app.js 的 normalize() 欄位對應。

## 程式結構

| 檔案 | 用途 |
| --- | --- |
| index.html | 站況總覽、查詢表單、列表、比較與對話框 |
| style.css | 電腦及手機版面 |
| app.js | 取得與檢核資料、篩選、快取、圖表、距離及匯出 |
| bike.svg、taipei.svg | 識別圖案與臺北街景插圖 |
| vendor | [Chart.js](https://www.chartjs.org/) 4.6.3 本機發行檔及 [MIT 授權](vendor/LICENSE.md) |
| docs | 實際操作畫面及報告 |

開發過程使用 AI 協助撰寫程式、測試與整理文件。
