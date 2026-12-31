# 安居臺北｜臺北市購屋與人口遷徙觀測站

**視窗程式設計期末專題**　[Visual Studio 2022 方案與操作教學](WindowsForms/) · [PDF 報告](WindowsForms/docs/TaipeiWin.pdf) · [Word 報告](WindowsForms/docs/TaipeiWin.docx) · [執行影片](WindowsForms/docs/TaipeiWin.mp4)

## 網頁版

用相同的坪數與購屋預算比較臺北市 12 個行政區，觀察各區的標準住宅單價及戶籍遷徙變化。可切換歷季圖表、排序明細，再匯出指定行政區。

[線上操作](https://zikaisme.github.io/ride-taipei/)　[期末報告 PDF](docs/HomeTaipei.pdf)　[可編輯 Word](docs/HomeTaipei.docx)

![安居臺北桌面總覽](docs/overview.png)

## 課堂展示：即時讀取官方資料

1. 下載 ZIP 並解壓縮，使用 Node.js 20 或更新版本，不需要 npm install、金鑰或資料庫。
2. Windows 雙擊 `Start.cmd`。其他環境可在專案目錄執行 `node server.mjs`，再開啟 <http://127.0.0.1:8765/>。關閉時在終端機按 Ctrl+C。
3. 每次開啟本機網頁或按「更新資料」，Node.js 就會並行讀取臺北市政府的兩份資料，依季度重新計算。畫面會標示擷取時間。官方房價為季資料，戶籍遷徙為月資料，並非即時成交行情。

市府 API 限制跨站請求。GitHub Pages 是公開展示版，載入時或按更新會重新讀取最近發布的 `data/taipei.json`。發布者可執行 `node server.mjs --save` 擷取新資料，提交更新後重新發布。連線失敗時會提示使用舊資料；沒有資料時不顯示圖表。

## 示範步驟

- 選擇 2026 年第 2 季，輸入 2,000 萬元與 30 坪，觀察散點圖的顏色。每個點代表一區。
- 按「選取預算內行政區」，會勾選北投、萬華、文山、士林及大同。勾選可以手動變更；按欄名排序，透過 CSV（含 UTF-8 BOM）或 JSON 只下載所選區域。
- 點選明細表的「南港區」檢視歷季走勢。綠線看左軸的每坪單價，藍色長條看右軸的淨遷徙人數。點「區域總覽」回到散點圖。

## 統計與限制

- [臺北市住宅價格季指數](https://data.gov.tw/dataset/121969)：標準住宅單價（萬元／坪）和標準住宅總價是官方指標。以相同坪數試算時不包含車位及其他成本。
- [臺北市各區遷徙、出生及死亡人口數](https://data.gov.tw/dataset/132910)：選用 111 年起的月資料。淨遷徙為當季戶籍遷入減遷出，並不表示實際買房人數，也不能推論因果。
- 只展示三個月完整且 12 區遷入、遷出皆與全市加總相符的共同季度。資料由臺北市政府提供，採[政府資料開放授權條款第 1 版](https://data.gov.tw/license)。

## 結構

`index.html`、`style.css`、`mark.svg` 控制版面。圖表、試算與存檔在 `app.js`。資料擷取與檢查在 `data-source.mjs`，本機 API 在 `server.mjs`。圖表使用 [Chart.js](https://www.chartjs.org/) 4.6.3，附 [MIT 授權](vendor/LICENSE.md)。`docs/` 提供操作畫面、Word、PDF。

開發過程使用 AI 協助程式設計、測試及文件整理。
