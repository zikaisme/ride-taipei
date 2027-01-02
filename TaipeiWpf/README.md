# 安居臺北｜C# WPF 視窗程式設計期末專題

依照[課堂範例 6](https://github.com/chendh/2026_WpfApp6)的專案類型製作：WPF、.NET 8、Extended.Wpf.Toolkit 5.1.2。白底視窗採三列 Grid，中央可拖動分隔線。兩個 IntegerUpDown 是第三方元件，長條圖由 WPF Grid 繪製。

## 開啟及測試
1. Visual Studio 2022 安裝「.NET 桌面開發」及 .NET 8 SDK。解壓後開啟 TaipeiWpf.sln，第一次請連網還原 NuGet 套件，按 F5。
2. MainWindow.xaml 是版面，MainWindow.xaml.cs 處理事件、圖表及存檔；CityData.cs 整理兩個來源。上方下拉選單可檢視兩份網址，按「取得資料」會同時下載兩份資料。
3. 選 2026Q2、30 坪、2,000 萬元，按「勾選預算內」選取 5 區。改為 2,500 萬後重新勾選會得到 9 區。
4. 點表格看各區明細。右側選單可改看淨遷徙，負值向左。清除後只勾北投和萬華，匯出 CSV 或 JSON，確認只有兩筆。
5. 每次啟動或按取得資料時查詢市府；HttpClient 失敗時使用 Windows curl，兩者失敗則顯示離線備份日期。

[報告 PDF](docs/TaipeiWpf.pdf) · [可編輯 Word](docs/TaipeiWpf.docx)

![操作畫面](docs/chosen.png)

臺北市政府：[住宅價格季指數](https://data.gov.tw/dataset/121969)、[各區遷徙、出生及死亡人口數](https://data.gov.tw/dataset/132910)，依政府資料開放授權條款第 1 版使用。房價按季公布，人口按月公布；總價試算不含車位，戶籍遷徙不等於買房人數。程式、測試及報告使用 AI 輔助。