using System.IO;
using System.Text;
using System.Text.Json;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Media;
using Microsoft.Win32;

namespace TaipeiWpf;

public class Row
{
    public bool Pick { get; set; }
    public required string Area { get; init; }
    public decimal Price { get; init; }
    public decimal Total { get; init; }
    public int In { get; init; }
    public int Out { get; init; }
    public int Net => In - Out;
}

public partial class MainWindow : Window
{
    CityData? data;
    List<Row> rows = [];
    public MainWindow()
    {
        InitializeComponent();
        ShowUrl();
    }

    void SourceChanged(object sender, SelectionChangedEventArgs e) => ShowUrl();
    void ShowUrl()
    {
        if (UrlTextBox == null) return;
        var id = Source.SelectedIndex == 0 ? CityData.PriceId : CityData.MoveId;
        UrlTextBox.Text = CityData.Api + id + "?scope=resourceAquire&limit=1000&offset=0";
    }

    async void Load_Click(object sender, RoutedEventArgs e)
    {
        GetDataButton.IsEnabled = false;
        Status.Text = "正在取得房價及人口遷徙資料…";
        try
        {
            data = await CityData.Download();
            Status.Text = $"市府連線成功　讀取時間：{DateTime.Now:yyyy/MM/dd HH:mm:ss}";
        }
        catch (Exception)
        {
            try
            {
                data = CityData.Sample();
                Status.Text = $"連線失敗，使用離線資料：{DateTime.Parse(data.fetched):yyyy/MM/dd}";
            }
            catch (Exception)
            {
                Status.Text = "無法更新，請確認網路或 sample.json。";
                return;
            }
        }
        finally { GetDataButton.IsEnabled = true; }

        Period.ItemsSource = data.records.Select(x => x.period).Distinct().OrderDescending().ToList();
        Period.SelectedIndex = 0;
        RefreshRows();
    }

    void PeriodChanged(object sender, SelectionChangedEventArgs e) => RefreshRows();
    void AmountChanged(object sender, RoutedPropertyChangedEventArgs<object> e) => RefreshRows();
    void RefreshRows()
    {
        if (data == null || Period.SelectedItem is not string season) return;
        var size = SizeBox.Value;
        var budget = Budget.Value;
        rows = data.records.Where(x => x.period == season && size != null && budget != null)
            .OrderBy(x => x.unit).Select(x => new Row {
                Area = x.area, Price = x.unit, Total = x.unit * size.GetValueOrDefault(),
                In = x.@in, Out = x.@out
            }).ToList();
        Table.ItemsSource = rows;
        Table.SelectedIndex = rows.Count > 0 ? 0 : -1;
        Summary.Content = rows.Count == 0 ? "請填入預算和坪數" :
            $"預算內共 {rows.Count(x => x.Total <= budget)} 區（不含車位）";
        UpdateSelection();
        DrawChart();
    }

    void RowChanged(object sender, SelectionChangedEventArgs e)
    {
        if (Table.SelectedItem is not Row r) { Detail.Text = ""; return; }
        decimal gap = Budget.Value.GetValueOrDefault() - r.Total;
        Detail.Text = $"{r.Area}　{Period.SelectedItem}　每坪 {r.Price:N2} 萬元\n" +
            $"{SizeBox.Value} 坪估算 {r.Total:N2} 萬元，{(gap>=0?"剩餘":"超出")} {Math.Abs(gap):N2} 萬元\n" +
            $"遷入 {r.In:N0} 人，遷出 {r.Out:N0} 人\n淨遷徙 {r.Net:+#,0;-#,0;0} 人";
    }

    void ChartChanged(object sender, SelectionChangedEventArgs e)
    {
        if (Chart != null) DrawChart();
    }
    // 每列共用相同的零點和比例；負值往左，正值往右。
    void DrawChart()
    {
        Chart.Children.Clear();
        Chart.RowDefinitions.Clear();
        if (rows.Count == 0) return;
        bool net = ChartType.SelectedIndex == 1;
        var values = rows.Select(x => net ? (double)x.Net : (double)x.Total).ToList();
        double min = Math.Min(0, values.Min()), max = Math.Max(0, values.Max());
        for (int i = 0; i < rows.Count; i++)
        {
            Chart.RowDefinitions.Add(new RowDefinition());
            var panel = new DockPanel { Margin = new Thickness(2,3,2,3) };
            panel.Children.Add(new TextBlock { Text=rows[i].Area, Width=55,
                VerticalAlignment=VerticalAlignment.Center });
            var label = new TextBlock { Text=values[i].ToString("N0"), Width=64,
                TextAlignment=TextAlignment.Right, VerticalAlignment=VerticalAlignment.Center };
            DockPanel.SetDock(label, Dock.Right);
            panel.Children.Add(label);
            var bars = new Grid();
            double left = Math.Min(0, values[i]) - min;
            double right = max - Math.Max(0, values[i]);
            foreach (double width in new[] { left, Math.Abs(values[i]), right })
                bars.ColumnDefinitions.Add(new ColumnDefinition {
                    Width=new GridLength(width,GridUnitType.Star) });
            var bar = new Border { Background=Brushes.Gray, MaxHeight=19 };
            Grid.SetColumn(bar,1);
            bars.Children.Add(bar);
            panel.Children.Add(bars);
            Grid.SetRow(panel,i);
            Chart.Children.Add(panel);
        }
    }

    void Choose_Click(object sender, RoutedEventArgs e) => SelectRows(true);
    void Clear_Click(object sender, RoutedEventArgs e) => SelectRows(false);
    void SelectRows(bool choose)
    {
        foreach (var r in rows) r.Pick = choose && r.Total <= Budget.Value;
        Table.Items.Refresh();
        UpdateSelection();
    }

    void Pick_Click(object sender, RoutedEventArgs e) => UpdateSelection();
    void UpdateSelection()
    {
        int count = rows.Count(x => x.Pick);
        SelectedCount.Content = $"已選取 {count} / {rows.Count} 區";
        Csv.IsEnabled = Json.IsEnabled = count > 0;
    }

    void Export_Click(object sender, RoutedEventArgs e)
    {
        string ext = sender == Csv ? "csv" : "json";
        var dialog = new SaveFileDialog {
            FileName = $"Taipei_{Period.SelectedItem}.{ext}",
            Filter = $"{ext.ToUpper()}|*.{ext}"
        };
        if (dialog.ShowDialog(this) != true) return;
        try
        {
            SaveRows(dialog.FileName, ext);
            SelectedCount.Content = $"已儲存 {rows.Count(x=>x.Pick)} 區";
        }
        catch (Exception ex) { MessageBox.Show(ex.Message, "存檔失敗"); }
    }

    void SaveRows(string path, string ext)
    {
        var output = rows.Where(r => r.Pick).Select(r => new {
            季度=Period.SelectedItem, 行政區=r.Area, 單價萬元每坪=r.Price,
            坪數=SizeBox.Value, 估算萬元=r.Total, 預算萬元=Budget.Value,
            遷入=r.In, 遷出=r.Out, 淨遷徙=r.Net
        }).ToList();
        if (output.Count == 0) return;
        if (ext == "json")
            File.WriteAllText(path, JsonSerializer.Serialize(output));
        else
        {
            var csv = new StringBuilder("季度,行政區,單價萬元每坪,坪數,估算萬元,預算萬元,遷入,遷出,淨遷徙\r\n");
            foreach (var x in output)
                csv.AppendLine(FormattableString.Invariant(
                    $"{x.季度},{x.行政區},{x.單價萬元每坪},{x.坪數},{x.估算萬元},{x.預算萬元},{x.遷入},{x.遷出},{x.淨遷徙}"));
            File.WriteAllText(path, csv.ToString(), new UTF8Encoding(true));
        }
    }
}
