> **此為 Windows Forms 舊版。** 視窗程式設計期末專題請開啟 [WPF 正式版](../TaipeiWpf/) 或 [PDF 報告](../TaipeiWpf/docs/TaipeiWpf.pdf)。

# 安居臺北｜C# Windows Forms 期末專題

以 Visual Studio 2022 開啟 TaipeiWin.sln，使用「.NET 桌面開發」工作負載和 .NET Framework 4.8 開發人員套件。按 F5 執行。專案已附 OxyPlot 2.1.2 的兩個 DLL 及 MIT 授權，無須另裝 Node.js 或設定 API 金鑰。

- 在方案總管右鍵 Form1.cs → 檢視設計工具（Shift+F7）。按 F7 檢視程式碼。建議螢幕可用區域至少 1166 × 629。
- 程式進入點 Program.cs；表單配置 Form1.Designer.cs；控制項事件、圖表、匯出 Form1.cs；網路與資料整理 CityData.cs。
- 啟動或按「更新市府資料」連線讀取兩份官方資料，HTTPS 請求逾時會嘗試 Windows 內建 curl.exe。無法連線時讀取 sample.json 並顯示備份日期。季報、月報的統計期間與擷取時間不同。
- 選 2026Q2、30 坪、2000 萬元。按「勾選預算內」後選取 5 區，切換圖表時保留選取。改變預算、坪數或季度會清空勾選，避免把舊條件帶到新結果。
- 點選表格內任一區，右上方顯示該區的預算差額、遷入、遷出及淨遷徙。
- 點清除，再勾北投、萬華，按 CSV 或 JSON 選檔案位置，確認只輸出兩筆。CSV 用 UTF-8 BOM。
- [報告 PDF](docs/TaipeiWin.pdf) · [可編輯 Word](docs/TaipeiWin.docx)

![預算試算](docs/chosen.png)

[臺北市住宅價格季指數](https://data.gov.tw/dataset/121969) 與 [臺北市各區遷徙、出生及死亡人口數](https://data.gov.tw/dataset/132910) 由臺北市政府提供，依[政府資料開放授權條款第 1 版](https://data.gov.tw/license)使用。試算不含車位等成本。戶籍遷徙不能推論購屋動機。開發、測試與資料整理有 AI 協助。
