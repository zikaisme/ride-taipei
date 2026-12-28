// 臺北市資料大平臺。住房原表按季，遷徙取 111 年起的每月各區統計。
export const ids = [
  '3210976b-f578-483c-8853-3ceec3796877',
  '120906e8-cebe-475d-bf84-a0b815eec3a2'
];
export const areas = '松山 信義 大安 中山 中正 大同 萬華 文山 南港 內湖 士林 北投'
  .split(' ').map(s => s+'區');
const priceKey = '標準住宅單價（新台幣萬元每坪）';
const totalKey = '標準住宅總價（新台幣萬元）';
const normalize = row => Object.fromEntries(Object.entries(row)
  .map(([k,v]) => [k.trim(),String(v ?? '').trim()]));
const quarter = (year,q) => (+year+1911)+'Q'+q;
const valid = x => /^\d+(\.\d+)?$/.test(x) && Number.isFinite(+x);

async function read(id) {
  const list = [];
  // 來源每頁最多 1000 筆，依 count 繼續讀取新增年度。
  let count;
  do {
    const url = 'https://data.taipei/api/v1/dataset/'+id+
      '?scope=resourceAquire&limit=1000&offset='+list.length;
    const response = await fetch(url,{signal:AbortSignal.timeout(15000)});
    if (!response.ok) throw Error('市府 API 回應 '+response.status);
    const {result} = await response.json();
    if (!result?.results?.length || !Number.isInteger(result.count)) {
      throw Error('市府資料格式異常');
    }
    list.push(...result.results);
    count = result.count;
  } while (list.length < count);
  return list;
}

export function join(prices,moves) {
  const price = new Map(), months = new Map();
  function put(map,key,item) {
    if (map.has(key)) throw Error('同一地區與期間出現重複資料：'+key);
    map.set(key,item);
  }
  for (const raw of prices) {
    const r = normalize(raw);
    // 來源部分版本的欄名少一個「住」字。
    const area = r['住宅價格季指數類別'] || r['宅價格季指數類別'];
    const m = /^(\d{3})Q([1-4])$/.exec(r['期別']);
    if (!m || !['全市',...areas].includes(area)) continue;
    if (![r[priceKey],r[totalKey],r['季指數']].every(v => valid(v)&&+v>0)) continue;
    const period=quarter(m[1],m[2]);
    put(price,period+area,{period,area,unit:+r[priceKey],total:+r[totalKey],
      index:+r['季指數']});
  }
  for (const raw of moves) {
    const r=normalize(raw), month=+r['月份'];
    const area=r['行政區']==='總計'?'全市':r['行政區'];
    if (!['全市',...areas].includes(area) || !/^\d{3}$/.test(r['年份'])) continue;
    if (!Number.isInteger(month) || month<1 || month>12) continue;
    if (![r['遷入人數'],r['遷出人數']].every(v => /^\d+$/.test(v))) continue;
    const key=quarter(r['年份'],Math.ceil(month/3))+area;
    put(months,key+((month-1)%3),{in:+r['遷入人數'],out:+r['遷出人數']});
  }
  // 三個月都在才合計。缺值不當成 0；全市單價直接用官方「全市」列。
  const records=[];
  for (const [key,p] of price) {
    const ms=[0,1,2].map(n => months.get(key+n));
    if (ms.some(x=>!x)) continue;
    const sum=k => ms.reduce((n,m)=>n+m[k],0);
    records.push({...p,in:sum('in'),out:sum('out'),net:sum('in')-sum('out')});
  }
  const periods=[...new Set(records.map(r=>r.period))].sort().reverse();
  const complete=periods.filter(p => {
    const rows=records.filter(r=>r.period===p);
    if (rows.length!==areas.length+1) return false;
    const city=rows.find(r=>r.area==='全市');
    const districts=rows.filter(r=>r!==city);
    return ['in','out'].every(k=>districts.reduce((a,r)=>a+r[k],0)===city[k]);
  });
  if (!complete.length) throw Error('找不到資料完整且全市加總相符的季度');
  return records.filter(r=>complete.includes(r.period));
}

export async function collect() {
  const [prices,moves]=await Promise.all(ids.map(read));
  const records=join(prices,moves);
  const imports=rows=>rows.map(r=>r._importdate?.date?.slice(0,10)).filter(Boolean).sort().at(-1);
  return {fetched:new Date().toISOString(),prices:imports(prices),moves:imports(moves),records};
}
