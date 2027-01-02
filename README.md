# 安居臺北｜購屋預算與人口遷徙查詢

視窗程式設計期末專題 · C# WPF · .NET 8 · Visual Studio 2022

在臺北市買 30 坪的住宅，預算 2,000 萬元可以選哪些行政區？安居臺北將住宅單價與戶籍遷徙資料按季對齊，讓使用者比較 12 區的估算總價、預算差額及人口變化，並只儲存自己勾選的行政區。

**[WPF 專案與原始碼](TaipeiWpf/)** · [期末報告 PDF](TaipeiWpf/docs/TaipeiWpf.pdf) · [可編輯 Word](TaipeiWpf/docs/TaipeiWpf.docx)

![2026 年第二季，30 坪、2,000 萬元的預算試算與勾選結果](TaipeiWpf/docs/chosen.png)

## 用 Visual Studio 2022 執行

1. 安裝「.NET 桌面開發」工作負載與 .NET 8 SDK。
2. 在此頁選 **Code → Download ZIP**，完整解壓縮後開啟 [TaipeiWpf/TaipeiWpf.sln](TaipeiWpf/TaipeiWpf.sln)。
3. 第一次開啟請連網還原 NuGet 套件，按 **F5** 執行。視窗下方會顯示連線結果與讀取時間。

## 操作示範

| 操作 | 觀察結果 |
| --- | --- |
| 按「取得資料」 | 同時查詢住宅價格和人口遷徙資料。上方選單可查看兩個來源網址。 |
| 選 2026Q2、30 坪、2,000 萬元，按「勾選預算內」 | 選出北投、萬華、文山、士林及大同。 |
| 將預算調至 2,500 萬元，重新勾選 | 符合預算的行政區由 5 區增至 9 區。 |
| 點選南港區，切換右側圖表至「各區淨遷徙」 | 該季遷入 1,520 人、遷出 1,348 人，淨遷入 172 人。 |
| 按「清除」，只勾選北投與萬華，匯出 CSV 或 JSON | 檔案只包含這兩區的試算條件、總價及人口資料。 |

![南港區明細及各區淨遷徙長條圖](TaipeiWpf/docs/migration.png)

## 資料來源與計算方式

- [臺北市住宅價格季指數](https://data.gov.tw/dataset/121969)：估算總價（萬元）＝標準住宅單價（萬元／坪）× 坪數，不含車位及其他費用。
- [臺北市各區遷徙、出生及死亡人口數](https://data.gov.tw/dataset/132910)：季度淨遷徙＝三個月遷入人數合計 − 遷出人數合計。戶籍遷徙不等於購屋人數。

程式啟動或按「取得資料」時即時查詢臺北市政府 API。房價按季、人口按月公布，因此只列出兩份資料都完整、12 區遷入與遷出加總均符合全市統計的季度。連線失敗時會標示離線備份日期。

資料由臺北市政府提供，依[政府資料開放授權條款第 1 版](https://data.gov.tw/license)使用。

## 課堂範例與實作

沿用[範例 6](https://github.com/chendh/2026_WpfApp6)的 WPF 架構。預算與坪數採用第三方套件 Extended.Wpf.Toolkit 5.1.2 的 IntegerUpDown，長條圖使用 WPF Grid 繪製。

- [MainWindow.xaml](TaipeiWpf/MainWindow.xaml)：視窗配置與控制項。
- [MainWindow.xaml.cs](TaipeiWpf/MainWindow.xaml.cs)：事件處理、試算、圖表和匯出。
- [CityData.cs](TaipeiWpf/CityData.cs)：分頁下載、季度配對及資料檢查。

程式、測試及文件整理使用 AI 輔助。

<details>
<summary>舊版存檔：Windows Forms 與網頁版</summary>

[Windows Forms 舊版](WindowsForms/) 僅供對照。下方說明適用於網頁版，期末展示請使用上方 WPF 方案。

### 網頁版執行方式


1. 下載 ZIP 並解壓縮，使用 Node.js 20 或更新版本，不需要 npm install、金鑰或資料庫。
2. Windows 雙擊 `Start.cmd`。其他環境可在專案目錄執行 `node server.mjs`，再開啟 <http://127.0.0.1:8765/>。關閉時在終端機按 Ctrl+C。
3. 每次開啟本機網頁或按「更新資料」，Node.js 就會並行讀取臺北市政府的兩份資料，依季度重新計算。畫面會標示擷取時間。官方房價為季資料，戶籍遷徙為月資料，並非即時成交行情。

市府 API 限制跨站請求。GitHub Pages 是公開展示版，載入時或按更新會重新讀取最近發布的 `data/taipei.json`。發布者可執行 `node server.mjs --save` 擷取新資料，提交更新後重新發布。連線失敗時會提示使用舊資料；沒有資料時不顯示圖表。

### 示範步驟

- 選擇 2026 年第 2 季，輸入 2,000 萬元與 30 坪，觀察散點圖的顏色。每個點代表一區。
- 按「選取預算內行政區」，會勾選北投、萬華、文山、士林及大同。勾選可以手動變更；按欄名排序，透過 CSV（含 UTF-8 BOM）或 JSON 只下載所選區域。
- 點選明細表的「南港區」檢視歷季走勢。綠線看左軸的每坪單價，藍色長條看右軸的淨遷徙人數。點「區域總覽」回到散點圖。

### 統計與限制

- [臺北市住宅價格季指數](https://data.gov.tw/dataset/121969)：標準住宅單價（萬元／坪）和標準住宅總價是官方指標。以相同坪數試算時不包含車位及其他成本。
- [臺北市各區遷徙、出生及死亡人口數](https://data.gov.tw/dataset/132910)：選用 111 年起的月資料。淨遷徙為當季戶籍遷入減遷出，並不表示實際買房人數，也不能推論因果。
- 只展示三個月完整且 12 區遷入、遷出皆與全市加總相符的共同季度。資料由臺北市政府提供，採[政府資料開放授權條款第 1 版](https://data.gov.tw/license)。

### 結構

`index.html`、`style.css`、`mark.svg` 控制版面。圖表、試算與存檔在 `app.js`。資料擷取與檢查在 `data-source.mjs`，本機 API 在 `server.mjs`。圖表使用 [Chart.js](https://www.chartjs.org/) 4.6.3，附 [MIT 授權](vendor/LICENSE.md)。`docs/` 提供操作畫面、Word、PDF。

開發過程使用 AI 協助程式設計、測試及文件整理。

</details>
