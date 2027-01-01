using System;
using System.Linq;
using System.Drawing;
using System.Windows.Forms;
using System.IO;
using System.Text;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using System.Collections.Generic;
using OxyPlot;
using OxyPlot.Axes;
using OxyPlot.Series;

namespace TaipeiWin
{
    public partial class Form1 : Form
    {
        CityData data;
        List<District> rows = new List<District>();
        bool migration;
        public Form1()
        {
            InitializeComponent();
            grid.AllowUserToAddRows = grid.AllowUserToDeleteRows = grid.AllowUserToResizeRows = false;
            grid.RowHeadersVisible=false;
            grid.BackgroundColor=Color.White;
            grid.AutoSizeColumnsMode=DataGridViewAutoSizeColumnsMode.Fill;
            grid.ColumnHeadersHeight=38;
            grid.RowTemplate.Height=30;
            grid.DefaultCellStyle.Alignment=DataGridViewContentAlignment.MiddleCenter;
            grid.ColumnHeadersDefaultCellStyle.Alignment=grid.DefaultCellStyle.Alignment;
            grid.Columns.Add(new DataGridViewCheckBoxColumn { HeaderText="選", FillWeight=46 });
            foreach (string h in new[]{"行政區","萬／坪","總價(萬)","遷入","遷出","淨遷徙(人)"})
                grid.Columns[grid.Columns.Add(h,h)].ReadOnly=true;
            foreach (DataGridViewColumn col in grid.Columns)
                col.SortMode=DataGridViewColumnSortMode.NotSortable;
            grid.Columns[6].FillWeight=125;
            grid.CellClick += delegate(object sender, DataGridViewCellEventArgs e) {
                if (e.RowIndex>=0) ShowDistrict(rows[e.RowIndex]);
            };
            grid.CurrentCellDirtyStateChanged += delegate {
                if (grid.IsCurrentCellDirty) grid.CommitEdit(DataGridViewDataErrorContexts.Commit);
            };
            grid.CellValueChanged += delegate { CountChecked(); };
        }

        private async void Form1_Shown(object sender,EventArgs e) { await LoadData(); }
        private async void refresh_Click(object sender,EventArgs e) { await LoadData(); }
        async Task LoadData()
        {
            refresh.Enabled=false;
            status.Text="正在向臺北市政府讀取兩份資料…";
            try
            {
                data=await CityData.Download();
                status.Text="市府連線成功　｜　"+DateTime.Now.ToString("yyyy/MM/dd HH:mm:ss");
            }
            catch (Exception ex)
            {
                Console.WriteLine(ex);
                try {
                    data=CityData.Sample();
                    status.Text="連線失敗，使用離線資料　"+DateTime.Parse(data.fetched).ToString("yyyy/MM/dd");
                } catch {
                    status.Text="無法載入資料，請重新更新";
                    MessageBox.Show(ex.Message); return;
                }
            }
            finally { refresh.Enabled=true; }
            period.Items.Clear();
            foreach (var q in data.records.Select(x=>x.period).Distinct().OrderByDescending(x=>x))
                period.Items.Add(q);
            period.SelectedIndex=0;
        }

        private void FilterChanged(object sender,EventArgs e)
        {
            if (period.SelectedIndex<0 || data==null) return;
            rows=data.records.Where(x=>x.period==period.Text).OrderBy(x=>x.unit).ToList();
            grid.Rows.Clear();
            foreach (District d in rows)
                grid.Rows.Add(false,d.area,d.unit.ToString("0.00"),(d.unit*sizeBox.Value).ToString("N2"),
                              d.@in.ToString("N0"),d.@out.ToString("N0"),d.Balance.ToString("+#,0;-#,0;0"));
            grid.ClearSelection();
            if (rows.Count>0) ShowDistrict(rows[0]);
            CountChecked();
            DrawChart();
        }
        bool Affordable(District d) { return d.unit*sizeBox.Value<=budget.Value; }

        void ShowDistrict(District d)
        {
            decimal gap=budget.Value-d.unit*sizeBox.Value;
            detail.Text=string.Format("  {0}　{1}　每坪 {2:N2} 萬元\r\n  {3} 坪估算 {4:N2} 萬元，{5} {6:N2} 萬元\r\n  遷入 {7:N0} 人，遷出 {8:N0} 人\r\n  淨遷徙 {9:+#,0;-#,0;0} 人",
                d.area,d.period,d.unit,sizeBox.Value,d.unit*sizeBox.Value,
                gap>=0?"剩餘":"超出",Math.Abs(gap),d.@in,d.@out,d.Balance);
        }

        void DrawChart()
        {
            if (rows.Count==0) return;
            var model=new PlotModel { Background=OxyColors.White, DefaultFont="Microsoft JhengHei UI",
                DefaultFontSize=13, PlotAreaBorderThickness=new OxyThickness(0),
                TextColor=OxyColors.Black };
            var areas=new CategoryAxis { Position=AxisPosition.Left, GapWidth=0.45 };
            model.Axes.Add(areas);
            model.Axes.Add(new LinearAxis { Position=AxisPosition.Bottom, MajorGridlineStyle=LineStyle.Dot,
                StringFormat="#,0", Minimum=migration?double.NaN:0 });
            var bars=new BarSeries { LabelFormatString="{0:#,0}", LabelPlacement=LabelPlacement.Outside };
            foreach (var d in rows.AsEnumerable().Reverse())
            {
                areas.Labels.Add(d.area);
                bars.Items.Add(new BarItem { Value=migration?d.Balance:(double)(d.unit*sizeBox.Value),
                    Color=OxyColors.Gray });
            }
            model.Axes[1].MaximumPadding=0.24;
            model.Axes[1].MinimumPadding=0.24;
            model.Series.Add(bars);
            plot.Model=model;
            heading.Text=migration?"各區淨遷徙（人）":"各區估算總價（萬元）";
            toggle.Text=migration?"看估算總價":"看淨遷徙人數";
            summary.Text=migration?"淨遷徙 ＝ 遷入 − 遷出（人）":
                string.Format("預算內共 {0} 區　｜　以 {1} 坪試算，不含車位",rows.Count(Affordable),sizeBox.Value);
        }
        private void toggle_Click(object sender,EventArgs e)
        {
            migration=!migration;
            DrawChart();
        }
        private void choose_Click(object sender,EventArgs e)
        {
            foreach (DataGridViewRow r in grid.Rows) r.Cells[0].Value=Affordable(rows[r.Index]);
        }
        private void clear_Click(object sender,EventArgs e)
        {
            foreach (DataGridViewRow r in grid.Rows) r.Cells[0].Value=false;
        }
        List<District> CheckedRows()
        {
            return grid.Rows.Cast<DataGridViewRow>().Where(r=>Convert.ToBoolean(r.Cells[0].Value))
                .Select(r=>rows[r.Index]).ToList();
        }
        void CountChecked()
        {
            int count=CheckedRows().Count;
            selected.Text="已選取 "+count+" / "+rows.Count+" 區";
            csv.Enabled=json.Enabled=count>0;
        }
        private void csv_Click(object sender,EventArgs e) { Export("csv"); }
        private void json_Click(object sender,EventArgs e) { Export("json"); }

        void Export(string ext)
        {
            using (var dialog=new SaveFileDialog())
            {
                dialog.Filter=ext.ToUpper()+"|*."+ext;
                dialog.FileName="Taipei_"+period.Text+"."+ext;
                if (dialog.ShowDialog()!=DialogResult.OK) return;
                try { SaveRows(dialog.FileName,ext); selected.Text="已儲存 "+CheckedRows().Count+" 區"; }
                catch (Exception ex) { MessageBox.Show(ex.Message,"儲存失敗"); }
            }
        }
        public void SaveRows(string path,string ext)
        {
            var output=CheckedRows().Select(d=>new { 季度=d.period,行政區=d.area,單價萬元每坪=d.unit,
                坪數=sizeBox.Value,估算萬元=d.unit*sizeBox.Value,預算萬元=budget.Value,
                遷入=d.@in,遷出=d.@out,淨遷徙=d.Balance }).ToList();
            if (output.Count==0) return;
            if (ext=="json")
                File.WriteAllText(path,new JavaScriptSerializer().Serialize(output),new UTF8Encoding(false));
            else
            {
                var lines=new StringBuilder("季度,行政區,單價萬元每坪,坪數,估算萬元,預算萬元,遷入,遷出,淨遷徙\r\n");
                foreach (var x in output)
                    lines.AppendLine(string.Format(System.Globalization.CultureInfo.InvariantCulture,
                        "{0},{1},{2},{3},{4},{5},{6},{7},{8}",x.季度,x.行政區,x.單價萬元每坪,
                        x.坪數,x.估算萬元,x.預算萬元,x.遷入,x.遷出,x.淨遷徙));
                File.WriteAllText(path,lines.ToString(),new UTF8Encoding(true));
            }
        }
    }
}
