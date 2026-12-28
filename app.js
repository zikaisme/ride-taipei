'use strict';
const $ = id => document.getElementById(id);
const paths={
  info:'M12 11v6m0-10v.5M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0',
  refresh:'M20 10a8 8 0 0 0-14-4L3 9m0-6v6h6m-5 5a8 8 0 0 0 14 4l3-3m0 6v-6h-6',
  date:'M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2M3 10h18M8 3v4m8-4v4',
  calc:'M6 2h12q2 0 2 2v16q0 2-2 2H6q-2 0-2-2V4q0-2 2-2M8 7h8m-8 5h.1m4 0h.1m4 0h.1M8 17h.1m4 0h.1m4 0h.1',
  tip:'M9 17c0-4-4-4-4-9a7 7 0 0 1 14 0c0 5-4 5-4 9H9m1 4h4',
  download:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5'
};
document.querySelectorAll('[data-i]').forEach(i=>{
  i.innerHTML=`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"
   stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
   <path d="${paths[i.dataset.i]}"/></svg>`;
});
const fmt=(x,d=0)=>x.toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d});
const sign=x=>x>0?'+'+fmt(x):fmt(x);
const periodText=p=>p.replace('Q',' 年第 ')+' 季';
const stamp=time=>new Date(time).toLocaleString('sv-SE',{timeZone:'Asia/Taipei'}).slice(0,16);
const regions='松山 信義 大安 中山 中正 大同 萬華 文山 南港 內湖 士林 北投'.split(' ').map(s=>s+'區');
const chosen=new Set();
const local=['127.0.0.1','localhost'].includes(location.hostname);
let data,period,chart,trend=false,sort='unit',order=1,timer;
function notify(message) {
  $('toast').hidden=false;
  $('toast').textContent=message;
  clearTimeout(timer);
  timer=setTimeout(()=>$('toast').hidden=true,3000);
}
function validate(d) {
  if (!Number.isFinite(Date.parse(d.fetched)) || !d.records?.length) throw Error('無資料');
  for (const r of d.records) {
    if (!/^20\d\dQ[1-4]$/.test(r.period) || !['全市',...regions].includes(r.area) ||
        ![r.unit,r.total,r.index,r.in,r.out,r.net].every(Number.isFinite) ||
        r.net!==r.in-r.out || r.unit<=0) throw Error('資料欄位異常');
  }
  for (const p of new Set(d.records.map(r=>r.period))) {
    const rows=d.records.filter(r=>r.period===p);
    if (rows.length!==13 || new Set(rows.map(r=>r.area)).size!==13) throw Error('區域不完整');
  }
  return d;
}
async function read(url) {
  const r=await fetch(url,{cache:'no-store',signal:AbortSignal.timeout(22000)});
  if (!r.ok) throw Error('讀取失敗');
  return validate(await r.json());
}

// 本機版即時向市府查詢。GitHub Pages 沒有常駐後端，讀取最近發布的彙整檔。
async function load() {
  $('refresh').disabled=true;
  $('status').textContent='讀取中…';
  let kind=local?'live':'file';
  const last=data?.records.map(r=>r.period).sort().at(-1);
  try {
    if (location.protocol==='file:') throw Error('請啟動伺服器');
    data=await read(local?'api/taipei':'data/taipei.json');
    try { localStorage.setItem('home-tpe',JSON.stringify(data)); } catch {}
  } catch {
    kind='old';
    try { data ||= validate(JSON.parse(localStorage.getItem('home-tpe'))); } catch {}
    if (!data && local) {
      try { data=await read('data/taipei.json'); } catch {}
    }
  }
  $('refresh').disabled=false;
  $('notice').hidden=kind!=='old';
  $('notice').textContent=data?'更新失敗，目前顯示先前取得的資料，請確認擷取時間。':
    '目前無法讀取資料。請檢查網路後重新更新，或以啟動檔開啟本機版。';
  $('status').dataset.mode=kind;
  if (!data) {
    $('status').textContent='無可用資料';
    return;
  }
  const label={file:'公開版資料',live:'市府即時查詢',old:'備份資料'}[kind];
  $('status').textContent=label+'　擷取於 '+stamp(data.fetched)+'（臺灣）';
  $('dates').textContent='市府匯入日期：房價 '+data.prices+'，遷徙 '+data.moves+'。';
  $('mode').textContent=local?'本機版每次更新會重新連線至臺北市 API。':
    '公開版更新會重新讀取專案最近發布的資料。要直接向市府查詢，請執行專案的本機版。';
  const periods=[...new Set(data.records.map(r=>r.period))].sort().reverse();
  if (!periods.includes(period) || period===last) period=periods[0];
  $('period').replaceChildren(...periods.map(p=>new Option(periodText(p),p)));
  $('period').value=period;
  $('period').disabled=false;
  $('dashboard').hidden=false;
  render();
}
const series=area=>data.records.filter(r=>r.area===area && r.period<=period)
  .sort((a,b)=>a.period.localeCompare(b.period));
const districts=()=>data.records.filter(r=>r.area!=='全市' && r.period===period);
function budget() {
  const money=$('budget').valueAsNumber, size=$('size').valueAsNumber;
  if (!money || !size || !$('budget').validity.valid || !$('size').validity.valid) return null;
  return {money,size,limit:money/size};
}
const estimate=r=>budget()?Math.round(r.unit*budget().size*100)/100:null;
const fits=r=>budget() && estimate(r)<=budget().money;


function spark(values,color) {
  if (values.length<2) return '';
  const min=Math.min(...values),max=Math.max(...values);
  const points=values.map((x,i)=>[i*76/(values.length-1)+2,29-25*(x-min)/(max-min||1)]);
  const [x,y]=points.at(-1);
  return `<svg viewBox="0 0 82 35" aria-hidden="true">
    <polygon points="2,35 ${points.join(' ')} 78,35" fill="${color}" opacity=".07"/>
    <polyline points="${points.join(' ')}" fill="none" stroke="${color}" stroke-width="2"/>
    <circle cx="${x}" cy="${y}" r="3" fill="${color}"/></svg>`;
}
function summary() {
  const city=series('全市').slice(-8);
  const specs=[['unit','全市標準住宅單價','萬元／坪','#285bd0'],
    ['in','全市遷入','人','#008672'],['out','全市遷出','人','#d27639'],
    ['net','全市淨遷徙','人','#8661d1']];
  $('summary').innerHTML=specs.map(([key,title,unit,color])=>{
    const n=city.at(-1)[key];
    const value=key==='net'?sign(n):fmt(n,key==='unit'?2:0);
    return `<div class="metric"><p>${title}</p><b>${value}</b><small>${unit}</small>
      ${spark(city.map(r=>r[key]),color)}</div>`;
  }).join('');
}
function calculate() {
  const b=budget();
  const matches=districts().filter(fits).sort((a,b)=>a.unit-b.unit);
  $('choose').disabled=!matches.length;
  $('result').innerHTML=b?`
    <div>每坪預算上限　<b>${fmt(b.limit,2)}</b> 萬元</div>
    <div>符合預算　<strong>${matches.length} / 12 區</strong></div>
    <div class="matches">${matches.map(r=>'<span>'+r.area+'</span>').join('') ||
      '這個季度沒有符合的行政區。'}</div>`:
    '請輸入 1 至 999999 萬元的整數預算，坪數為 1 至 999，最多一位小數。';
}
function table() {
  const rows=districts();
  const key=r=>sort==='estimate'?estimate(r):r[sort];
  rows.sort((a,b)=>order*(key(a)-key(b)));
  for (const button of document.querySelectorAll('[data-sort]')) {
    const dir=order===1?'ascending':'descending';
    button.parentElement.setAttribute('aria-sort',sort===button.dataset.sort?dir:'none');
  }
  $('rows').innerHTML=rows.map(r=>{
    const checked=chosen.has(r.area);
    const unit=fmt(r.unit,2),cost=estimate(r);
    return `<tr class="${checked?'checked':''}">
      <td><input type="checkbox" aria-label="選取${r.area}" value="${r.area}"
        ${checked?'checked':''}></td>
      <td><button data-area="${r.area}">${r.area}</button></td>
      <td>${unit}</td><td>${fmt(r.total)}</td>
      <td class="${fits(r)?'positive':''}">${cost===null?'—':fmt(cost,2)}</td>
      <td>${fmt(r.in)}</td><td>${fmt(r.out)}</td>
      <td class="${r.net>0?'positive':r.net<0?'negative':''}">${sign(r.net)}</td>
    </tr>`;
  }).join('');
  $('all').checked=chosen.size===12;
  $('all').indeterminate=chosen.size>0 && chosen.size<12;
  $('count').textContent='已選 '+chosen.size+' 區';
  $('clear').disabled=$('csv').disabled=$('json').disabled=!chosen.size;
}
function choose(rows) {
  chosen.clear();
  rows.forEach(r=>chosen.add(r.area));
  table();
}


// 在散點旁挑選沒有遮住其他地點的標籤位置；小螢幕可點資料點看數值。
function drawNames(c) {
  const ctx=c.ctx,{left,top,bottom,right}=c.chartArea;
  const points=c.getDatasetMeta(0).data;
  const occupied=points.map(p=>[p.x-7,p.y-7,p.x+7,p.y+7]);
  ctx.save();
  ctx.textBaseline='middle';
  ctx.textAlign='center';
  ctx.font='600 12px "Microsoft JhengHei", sans-serif';
  for (const [i,pt] of points.entries()) {
    const name=c.data.datasets[0].data[i].area;
    const offsets=[[31,0],[-31,0],[0,-17],[0,17],[25,16],[-25,-16],[25,-16],[-25,16]];
    for (const [dx,dy] of offsets) {
      const x=pt.x+dx,y=pt.y+dy;
      if (x-19<left || x+19>right || y-8<top || y+8>bottom) continue;
      if (occupied.some(([l,t,r,b])=>x+20>l && x-20<r && y+9>t && y-9<b)) continue;
      occupied.push([x-20,y-9,x+20,y+9]);
      ctx.fillStyle='#34496a';
      ctx.fillText(name,x,y);
      break;
    }
  }
  ctx.restore();
}
function scatter() {
  const rows=districts(),highest=rows.slice().sort((a,b)=>b.net-a.net)[0];
  $('chartTitle').textContent='房價與淨遷徙分布';
  $('axis').textContent='縱軸：淨遷徙（人）　橫軸：單價（萬元／坪）';
  $('legend').innerHTML=budget()?'<span>預算內</span><span>超過預算</span>':'';
  $('insight').textContent='本季淨遷徙最高為'+highest.area+'（'+sign(highest.net)+
    ' 人），每坪 '+fmt(highest.unit,2)+' 萬元。';
  return {
    type:'scatter',
    data:{datasets:[{
      data:rows.map(r=>({...r,x:r.unit,y:r.net})),
      backgroundColor:rows.map(r=>fits(r)?'#008976':'#527aea'),
      pointRadius:6,pointHoverRadius:8,pointHitRadius:8
    }]},
    plugins:[{id:'districtNames',afterDatasetsDraw:drawNames}],
    options:{
      plugins:{legend:{display:false},tooltip:{callbacks:{
        label:({raw:r})=>r.area+'　'+fmt(r.unit,2)+' 萬／坪，淨遷徙 '+sign(r.net)+' 人'
      }}},
      scales:{
        x:{grace:'8%',grid:{color:'#edf1f6'},ticks:{maxTicksLimit:7}},
        y:{beginAtZero:true,grace:'10%',grid:{
          color:ctx=>ctx.tick.value===0?'#91a3bd':'#e6ebf4'
        },ticks:{maxTicksLimit:7,callback:sign}}
      }
    }
  };
}

function timeline() {
  const area=$('focus').value;
  const rows=series(area),end=rows.at(-1);
  $('chartTitle').textContent='歷季走勢';
  $('axis').textContent='左軸：單價（萬元／坪）　右軸：淨遷徙（人）';
  $('legend').innerHTML='<span>標準住宅單價</span><span>淨遷徙</span>';
  $('insight').textContent=periodText(period)+'　'+area+'每坪 '+fmt(end.unit,2)+
    ' 萬元，淨遷徙 '+sign(end.net)+' 人。';
  return {
    type:'bar',data:{labels:rows.map(r=>r.period),datasets:[
      {type:'line',label:'單價（萬元／坪）',data:rows.map(r=>r.unit),
        borderColor:'#008976',backgroundColor:'#008976',pointRadius:3,borderWidth:2.5},
      {label:'淨遷徙（人）',yAxisID:'y2',data:rows.map(r=>r.net),
        backgroundColor:'#92b0f9',borderRadius:4,maxBarThickness:30}
    ]},
    options:{
      plugins:{legend:{display:false}},interaction:{mode:'index',intersect:false},
      scales:{x:{grid:{display:false},ticks:{maxTicksLimit:7}},
        y:{type:'linear',position:'left',grace:'8%',grid:{color:'#e7edf4'},
          ticks:{color:'#007969',maxTicksLimit:6}},
        y2:{type:'linear',position:'right',beginAtZero:true,grid:{drawOnChartArea:false},
          ticks:{color:'#315fb6',maxTicksLimit:6,callback:sign}}}
    }
  };
}
function graph() {
  $('overview').setAttribute('aria-pressed',!trend);
  $('history').setAttribute('aria-pressed',trend);
  $('focus').hidden=!trend;
  chart?.destroy();
  const config=trend?timeline():scatter();
  $('chart').setAttribute('aria-label',$('chartTitle').textContent+'，'+$('axis').textContent);
  Object.assign(config.options,{responsive:true,maintainAspectRatio:false,animation:false});
  chart=new Chart($('chart'),config);
}
function render() {
  summary();
  calculate();
  graph();
  table();
}
// 匯出來源只使用當季與勾選區域。檔內保留比較條件，可驗算試算值。
function download(type) {
  const b=budget();
  const rows=Array.from($('rows').querySelectorAll(':checked')).map(box=>{
    const r=districts().find(x=>x.area===box.value);
    return {季度:r.period,行政區:r.area,標準住宅單價_萬元每坪:r.unit,
      標準住宅總價_萬元:r.total,季指數:r.index,遷入人數:r.in,遷出人數:r.out,
      淨遷徙人數:r.net,預算_萬元:b?.money??null,坪數:b?.size??null,
      試算總價_萬元:estimate(r),擷取時間_UTC:data.fetched};
  });
  if (!rows.length) return;
  const quote=x=>'"'+String(x??'').replaceAll('"','""')+'"';
  const csv=type==='csv';
  const content=csv?'\uFEFF'+[Object.keys(rows[0]),...rows.map(Object.values)]
    .map(line=>line.map(quote).join(',')).join('\r\n'):JSON.stringify(rows,null,2);
  const blob=new Blob([content],{type:csv?'text/csv;charset=utf-8':'application/json'});
  const a=document.createElement('a');
  a.download='安居臺北_'+period+'_'+rows.length+'區.'+type;
  a.href=URL.createObjectURL(blob);
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),10000);
  notify('已送出 '+rows.length+' 區的下載要求');
}

$('focus').replaceChildren(...['全市',...regions].map(a=>new Option(a,a)));
$('focus').onchange=graph;
$('period').onchange=e=>{period=e.target.value;render()};
$('overview').onclick=()=>{trend=false;if(data)graph()};
$('history').onclick=()=>{trend=true;if(data)graph()};
$('help').onclick=()=>$('about').showModal();
$('refresh').onclick=load;
$('refresh').setAttribute('aria-label','更新資料');
$('budget').oninput=$('size').oninput=()=>{calculate();table();if(!trend)graph()};
$('choose').onclick=()=>{
  choose(districts().filter(fits));
  $('detail').scrollIntoView({block:'start'});
};
$('clear').onclick=()=>choose([]);
$('all').onchange=e=>choose(e.target.checked?districts():[]);
$('rows').onchange=e=>{
  const input=e.target;
  if(input.checked) chosen.add(input.value);
  else chosen.delete(input.value);
  table();
  $('rows').querySelector('input[value="'+input.value+'"]').focus({preventScroll:true});
};
$('rows').onclick=e=>{
  const area=e.target.dataset.area;
  if(!area) return;
  trend=true;
  $('focus').value=area;
  graph();
  $('overview').scrollIntoView({block:'start'});
};
for (const button of document.querySelectorAll('[data-sort]')) {
  button.onclick=()=>{
    order=button.dataset.sort===sort?-order:-1;
    sort=button.dataset.sort;
    table();
  };
}
$('csv').onclick=()=>download('csv');
$('json').onclick=()=>download('json');
load();
