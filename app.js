'use strict';
const api = 'https://tcgbusfs.blob.core.windows.net/dotapp/youbike/v2/youbike_immediate.json';
const $ = id => document.getElementById(id);
const fmt = n => n.toLocaleString('en-US');
const esc = s => String(s).replaceAll('&','&amp;').replaceAll('<','&lt;')
  .replaceAll('>','&gt;').replaceAll('"','&quot;');
const paths = {
  sync:'M20 10a8 8 0 0 0-14-4L3 9m0-6v6h6m-5 5a8 8 0 0 0 14 4l3-3m0 6v-6h-6',
  pin:'M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  bike:'M9 16a4 4 0 1 1-8 0 4 4 0 1 1 8 0m14 0a4 4 0 1 1-8 0 4 4 0 1 1 8 0M5 16l4-8h7l-5 8H5m6 0L8 5H6m13 11L15 4h3',
  park:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M10 17V7h3a3 3 0 0 1 0 6h-3',
  alert:'M12 9v4m0 4v.1M10 4 2 18q-1 3 2 3h16q3 0 2-3L14 4q-2-3-4 0Z',
  search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6',
  save:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  star:'M12 2l3 6.4 7 1-5 5 1.2 7-6.2-3.3-6.2 3.3 1.2-7-5-5 7-1Z'
};
function icon(name) {
  return `<svg viewBox="0 0 24 24" aria-hidden="true" stroke="currentColor" fill="none"
    stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
    <path d="${paths[name]}"/></svg>`;
}
document.querySelectorAll('i[data-icon]').forEach(i => i.innerHTML = icon(i.dataset.icon));
$('refresh').setAttribute('aria-label','立即更新');

function load(key, fallback) {
  try { return JSON.parse(localStorage.getItem('ride:'+key)) ?? fallback; }
  catch { return fallback; }
}
function save(key, data) {
  try { localStorage.setItem('ride:'+key, JSON.stringify(data)); }
  catch { toast('瀏覽器儲存空間不足或已停用，無法保存'); }
}
let stations = [], stamp = '', page = 1, favoritesOnly = false;
let chart, toastTimer, sortKey = '', direction = -1, openId;
const favorites = new Set(load('stars', []));
const selected = new Set(load('selected', ['500101001','500101022','500101101','500101133']));
const pageSize = 8;
function toast(message) {
  $('toast').textContent = message;
  $('toast').hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('toast').hidden = true, 3000);
}

// 整理政府資料。暫停營運的站點不計入可使用的車輛或空位。
function normalize(rows) {
  const result = rows.filter(x => /^\d+$/.test(x.sno) && x.sna && x.sarea &&
    [x.available_rent_bikes,x.available_return_bikes,x.latitude,x.longitude]
      .every(v => v != null && v !== '' && Number.isFinite(+v)))
    .map(x => ({
      id:String(x.sno), name:x.sna.replace(/^YouBike2\.0_/,''),
      area:x.sarea, address:x.ar, active:String(x.act)==='1',
      rent:+x.available_rent_bikes, back:+x.available_return_bikes,
      lat:+x.latitude, lon:+x.longitude, time:x.infoTime || x.mday, source:x.updateTime
    }));
  if (!result.length) throw Error('資料格式異常');
  return result;
}

async function refresh() {
  if ($('refresh').disabled) return;
  $('refresh').disabled = true;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  let offline = false;
  try {
    const response = await fetch(api, {cache:'no-store', signal:controller.signal});
    if (!response.ok) throw Error(response.status);
    stations = normalize(await response.json());
    save('cache', stations);
  } catch {
    offline = true;
    if (!stations.length) stations = load('cache', []);
  } finally {
    clearTimeout(timer);
    $('refresh').disabled = false;
  }
  stamp = stations[0]?.source || '';
  const age = Date.now() - Date.parse(stamp.replace(' ','T') + '+08:00');
  const stale = !Number.isFinite(age) || age > 300000;
  $('notice').hidden = !(offline || stale);
  $('status').classList.toggle('warn',offline || stale);
  $('status').textContent = !stations.length ? '無資料' :
    (offline ? '上次資料 ' : stale ? '延遲 ' : '更新於 ') + stamp.slice(11);
  $('notice').textContent = !stations.length ? '無法取得站點，請確認網路再按更新。' :
    (offline ? '連線失敗，顯示上次成功讀取的資料：' : '來源時間異常或超過五分鐘：') + stamp;
  $('stamp').textContent = stamp && '資料時間：' + stamp + '（臺灣）';
  const active = stations.filter(s => s.active);
  if (stations.length) {
    $('total').textContent = fmt(stations.length);
    for (const key of ['rent','back']) {
      $(key).textContent = fmt(active.reduce((sum,s) => sum+s[key],0));
    }
    $('empty').textContent = fmt(active.filter(s => !s.rent).length);
    const area = $('area').value;
    const areas = new Set(stations.map(s => s.area));
    $('area').replaceChildren(new Option('全部區域',''), ...Array.from(areas,a => new Option(a,a)));
    if (areas.has(area)) $('area').value = area;
    for (const id of selected) if (!find(id)) selected.delete(id);
  }
  render();
  compare();
  if ($('detail').open) showStation(openId);
}
const find = id => stations.find(s => s.id===id);
const modes = {
  all:() => true, rent:s => s.active && s.rent>0, back:s => s.active && s.back>0,
  empty:s => s.active && !s.rent, full:s => s.active && !s.back, off:s => !s.active
};
function render() {
  const query = $('query').value.trim().toLowerCase().replaceAll('台','臺');
  const area = $('area').value;
  const list = stations.filter(s => (!favoritesOnly || favorites.has(s.id)) &&
    (!area || s.area===area) && modes[$('mode').value](s) &&
    (s.name+s.address).toLowerCase().replaceAll('台','臺').includes(query));
  if (sortKey) list.sort((a,b) => Number(b.active)-Number(a.active) ||
    direction*(a[sortKey]-b[sortKey]));
  $('byRent').textContent = '可借 ' + (sortKey==='rent' ? direction<0?'↓':'↑' : '↕');
  $('byBack').textContent = '可還 ' + (sortKey==='back' ? direction<0?'↓':'↑' : '↕');
  $('all').setAttribute('aria-pressed',!favoritesOnly);
  $('fav').setAttribute('aria-pressed',favoritesOnly);
  $('count').textContent = favorites.size;
  $('listTitle').textContent = favoritesOnly ? '我的收藏' : '站點列表';
  $('found').textContent = '共 ' + fmt(list.length) + ' 站';
  const pages = Math.ceil(list.length/pageSize) || 1;
  page = Math.min(pages, page);
  $('page').textContent = page+' / '+pages;
  $('prev').disabled = page===1;
  $('next').disabled = page===pages;
  $('rows').innerHTML = list.slice((page-1)*pageSize,page*pageSize).map(row).join('') ||
    '<tr><td colspan="5">'+(!stations.length?'暫無資料':favoritesOnly && !favorites.size ?
      '尚無收藏，請在總覽點選星號。':'查無符合的站點，請重設篩選。')+'</td></tr>';
}

function row(s) {
  const checked = selected.has(s.id);
  const name = esc(s.name);
  const cells = [s.rent,s.back].map(n =>
    `<td class="${!n && s.active?'zero':''}">${s.active?n:'—'}</td>`).join('');
  return `<tr class="${checked?'selected':''}">
    <td><input type="checkbox" value="${s.id}" aria-label="比較 ${name}"
      ${checked?'checked':''}></td>
    <td><button class="station" data-show="${s.id}">${name}</button>
      <p>${esc(s.area)} · ${s.active?esc(s.address):'暫停營運'}</p></td>
    ${cells}
    <td><button class="star" aria-pressed="${favorites.has(s.id)}"
      aria-label="收藏 ${name}" data-star="${s.id}">${icon('star')}</button></td>
  </tr>`;
}
const choices = () => Array.from(selected,find).filter(Boolean);
function counts(s) {
  return s.active ? `<b>借 ${s.rent}</b><b>還 ${s.back}</b>` : '<span>暫停</span>';
}

// 圖表、比較清單與匯出檔均依同一組站號排列，不受目前頁碼影響。
function compare() {
  const list = choices();
  $('chosen').textContent = list.length+' / 6';
  $('csv').disabled = $('json').disabled = $('clear').disabled = !list.length;
  $('selection').innerHTML = list.map(s => `
    <div class="pick">
      <button data-show="${s.id}">${esc(s.name)}</button>${counts(s)}
      <button data-remove="${s.id}" aria-label="移除 ${esc(s.name)}">×</button>
    </div>`).join('');
  chart?.destroy();
  $('hint').hidden = !!list.length;
  $('plot').hidden = !list.length;
  if (!list.length) return;
  $('plot').style.height = 42 + list.length*54 + 'px';
  function series(key,label,color) {
    return {label,backgroundColor:color,borderRadius:5,barThickness:12,
      data:list.map(s => s.active ? s[key] : null)};
  }
  chart = new Chart($('chart'), {
    type:'bar',
    data:{
      labels:list.map(s => s.name.length>8?s.name.slice(0,8)+'…':s.name),
      datasets:[series('rent','可借','#0aa88b'),series('back','可還','#5578e6')]
    },
    options:{
      indexAxis:'y',responsive:true,maintainAspectRatio:false,animation:false,
      plugins:{legend:{display:false}, tooltip:{
        callbacks:{title:items => list[items[0].dataIndex].name}
      }},
      scales:{
        x:{beginAtZero:true,suggestedMax:5,border:{display:false},
          ticks:{precision:0,maxTicksLimit:6},grid:{color:'#e8eeee'}},
        y:{grid:{display:false},border:{display:false},ticks:{
          color:'#354d58',autoSkip:false,font:{family:'Microsoft JhengHei, sans-serif'}
        }}
      }
    }
  });
}
function changeChoice(id, add) {
  if (!add) selected.delete(id);
  else if (selected.size<6) selected.add(id);
  else toast('最多比較 6 站，請先移除一站。');
  save('selected',[...selected]);
  render();
  compare();
}

// 球面直線距離（公尺），只用來找替代站，不代表道路里程。
function distance(a,b) {
  const rad = Math.PI/180;
  const h = Math.sin((b.lat-a.lat)*rad/2)**2 +
    Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.sin((b.lon-a.lon)*rad/2)**2;
  return Math.round(12742000*Math.asin(Math.sqrt(h)));
}
function showStation(id) {
  const s = find(id);
  if (!s) return $('detail').close();
  openId = id;
  const nearby = stations.filter(t => t.id!==id && t.active && t.rent>0 && t.back>0)
    .map(t => ({...t,meters:distance(s,t)})).sort((a,b) => a.meters-b.meters).slice(0,3);
  $('info').innerHTML = `
    <h2>${esc(s.name)}</h2><p>${esc(s.area)} · ${esc(s.address)}</p>
    <div class="near">${counts(s)}</div>
    <p>站點回報：${esc(s.time)}</p>
    <a target="_blank" rel="noopener"
      href="https://www.google.com/maps/search/?api=1&query=${s.lat},${s.lon}">在地圖開啟 ↗</a>
    <h3>附近可借也可還的站點</h3>
    ${nearby.map(t => `<div class="near"><button data-show="${t.id}">
      ${esc(t.name)} · ${t.meters} m</button>${counts(t)}</div>`).join('') || '暫無替代站'}
    <p>距離為直線估算，實際路程依道路而定。</p>`;
  if (!$('detail').open) $('detail').showModal();
}

// CSV 使用 UTF-8 BOM，對引號、逗號與試算表公式前綴做處理。
function csvCell(value) {
  let text = String(value ?? '');
  if (/^\s*[=+@-]/.test(text)) text = "'" + text;
  return '"' + text.replaceAll('"','""') + '"';
}
function download(type) {
  const rows = choices().map(s => ({
    站號:s.id,站名:s.name,區域:s.area,地址:s.address,營運:s.active?'正常':'暫停',
    可借:s.active?s.rent:null,可還:s.active?s.back:null,緯度:s.lat,經度:s.lon,
    站點回報:s.time,資料時間:s.source
  }));
  if (!rows.length) return;
  const csv = type==='csv';
  const content = csv ? '\uFEFF'+[Object.keys(rows[0]),...rows.map(Object.values)]
    .map(row => row.map(csvCell).join(',')).join('\r\n') : JSON.stringify(rows,null,2);
  const blob = new Blob([content], {type:csv?'text/csv;charset=utf-8':'application/json'});
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = 'YouBike_'+stamp.replace(/\D/g,'')+'.'+type;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10000);
  toast('已送出 '+rows.length+' 站的下載要求');
}
document.addEventListener('click', e => {
  const button = e.target.closest('button');
  if (!button) return;
  const {show,star,remove} = button.dataset;
  if (show) showStation(show);
  if (remove) changeChoice(remove,false);
  if (star) {
    if (favorites.has(star)) favorites.delete(star);
    else favorites.add(star);
    save('stars',[...favorites]);
    render();
  }
});
$('rows').onchange = e => changeChoice(e.target.value,e.target.checked);
function firstPage() { page = 1; render(); }
function reset() {
  $('query').value = $('area').value = sortKey = '';
  $('mode').value = 'all';
  firstPage();
}
function sortBy(key) {
  direction = sortKey===key ? -direction : -1;
  sortKey = key;
  firstPage();
}
$('all').onclick = () => { favoritesOnly = false; reset(); };
$('fav').onclick = () => { favoritesOnly = true; reset(); };
$('query').oninput = $('area').onchange = $('mode').onchange = firstPage;
$('reset').onclick = reset;
$('byRent').onclick = () => sortBy('rent');
$('byBack').onclick = () => sortBy('back');
$('prev').onclick = () => { page--; render(); };
$('next').onclick = () => { page++; render(); };
$('clear').onclick = () => { selected.clear(); changeChoice('',false); };
$('csv').onclick = () => download('csv');
$('json').onclick = () => download('json');
$('refresh').onclick = refresh;
refresh();
setInterval(refresh,60000);
