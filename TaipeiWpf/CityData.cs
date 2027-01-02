using System;
using System.Collections.Generic;
using System.Linq;
using System.Net.Http;
using System.IO;
using System.Globalization;
using System.Text.Json;
using System.Threading.Tasks;
using Raw = System.Collections.Generic.Dictionary<string,object>;

namespace TaipeiWpf
{
    public class District
    {
        public string period = "", area = "";
        public decimal unit;
        public int @in, @out;
        public int Balance { get { return @in - @out; } }
    }

    public class CityData
    {
        public string fetched = "";
        public List<District> records = new List<District>();
        public class Response { public Page result = new(); }
        public class Page { public int count=0; public Raw[] results = []; }
        static readonly JsonSerializerOptions Options = new() { IncludeFields=true };
        static readonly HttpClient client = new HttpClient() { Timeout = TimeSpan.FromSeconds(5) };

        public const string Api = "https://data.taipei/api/v1/dataset/";
        public const string PriceId = "3210976b-f578-483c-8853-3ceec3796877";
        public const string MoveId = "120906e8-cebe-475d-bf84-a0b815eec3a2";
        static async Task<List<Raw>> Read(string id)
        {
            var rows = new List<Raw>();
            int count;
            do
            {
                string url = Api + id
                    + "?scope=resourceAquire&limit=1000&offset=" + rows.Count;
                string? json=null;
                try { json = await client.GetStringAsync(url); }
                catch (Exception ex)
                {
                    if (!(ex is TaskCanceledException || ex is HttpRequestException)) throw;
                    // Windows 內建 curl 作為第二種 HTTPS 傳輸方式，網址只取自固定資料集。
                }
                if (json==null) json=await Task.Run(()=>ReadWithCurl(url));
                var page = JsonSerializer.Deserialize<Response>(json, Options)!.result;
                if (page.results.Length == 0) throw new InvalidDataException("市府回傳空資料");
                rows.AddRange(page.results);
                count = page.count;
            } while (rows.Count < count);
            return rows;
        }

        static string ReadWithCurl(string url)
        {
            var start=new System.Diagnostics.ProcessStartInfo {
                FileName=Path.Combine(Environment.SystemDirectory,"curl.exe"),
                Arguments="-q -fsS --max-time 15 \""+url+"\"",
                UseShellExecute=false, CreateNoWindow=true, RedirectStandardOutput=true,
                StandardOutputEncoding=System.Text.Encoding.UTF8
            };
            using (var p=System.Diagnostics.Process.Start(start)!)
            {
                string json=p.StandardOutput.ReadToEnd();
                p.WaitForExit();
                if (p.ExitCode!=0) throw new IOException("市府資料下載失敗");
                return json;
            }
        }

        static string Field(Raw row, string name)
        {
            return Convert.ToString(row.FirstOrDefault(x => x.Key.Trim() == name).Value)!.Trim();
        }

        public static async Task<CityData> Download()
        {
            System.Net.ServicePointManager.SecurityProtocol = System.Net.SecurityProtocolType.Tls12;
            var data = await Task.WhenAll(Read(PriceId),
                                          Read(MoveId));
            var months = new Dictionary<string,District>();
            foreach (var r in data[1])
            {
                int year, month, arrivals, departures;
                if (!int.TryParse(Field(r,"年份"),out year) || year<111 ||
                    !int.TryParse(Field(r,"月份"),out month) || month<1 || month>12 ||
                    !int.TryParse(Field(r,"遷入人數"),out arrivals) ||
                    !int.TryParse(Field(r,"遷出人數"),out departures)) continue;
                string area = Field(r,"行政區");
                if (area=="總計") area="全市";
                string key = (year+1911)+"Q"+((month+2)/3)+area+((month-1)%3);
                months.Add(key,new District { @in=arrivals, @out=departures });
            }

            var rows = new List<District>();
            foreach (var r in data[0])
            {
                string area = Field(r,"住宅價格季指數類別");
                if (area=="") area=Field(r,"宅價格季指數類別");
                string season = Field(r,"期別");
                int year;
                decimal price;
                if (season.Length!=5 || !int.TryParse(season.Substring(0,3),out year) ||
                    !decimal.TryParse(Field(r,"標準住宅單價（新台幣萬元每坪）"),
                        NumberStyles.Number,CultureInfo.InvariantCulture,out price) || price<=0) continue;
                string period = (year+1911)+season.Substring(3);
                string key = period+area;
                if (!Enumerable.Range(0,3).All(i=>months.ContainsKey(key+i))) continue;
                var quarter = Enumerable.Range(0,3).Select(i=>months[key+i]);
                rows.Add(new District { area=area, period=period, unit=price,
                    @in=quarter.Sum(x=>x.@in), @out=quarter.Sum(x=>x.@out) });
            }
            var output = new CityData { fetched=DateTime.UtcNow.ToString("o") };
            foreach (var group in rows.GroupBy(x=>x.period))
            {
                var city=group.FirstOrDefault(x=>x.area=="全市");
                var parts=group.Where(x=>x.area.EndsWith("區")).ToList();
                if (city!=null && parts.Count==12 && parts.Select(x=>x.area).Distinct().Count()==12 &&
                    parts.Sum(x=>x.@in)==city.@in && parts.Sum(x=>x.@out)==city.@out)
                    output.records.AddRange(parts);
            }
            if (output.records.Count==0) throw new InvalidDataException("沒有完整季度");
            return output;
        }

        public static CityData Sample()
        {
            string path=Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"sample.json");
            var data=JsonSerializer.Deserialize<CityData>(File.ReadAllText(path), Options)!;
            data.records.RemoveAll(x=>x.area=="全市");
            return data;
        }
    }
}
