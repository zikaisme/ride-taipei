// Node.js 20 以上，無須安裝套件。node server.mjs --save 可更新靜態版備份。
import { createServer } from 'node:http';
import { execFile } from 'node:child_process';
import { readFile,writeFile,rename } from 'node:fs/promises';
import { collect } from './data-source.mjs';
const path = name => new URL(name,import.meta.url);
if (process.argv.includes('--save')) {
  const data=await collect();
  const name='data/taipei.json';
  await writeFile(path(name+'.tmp'),JSON.stringify(data)+'\n');
  await rename(path(name+'.tmp'),path(name));
  console.log(data.fetched, data.records.length, '筆資料');
} else {
  const files=new Map([
    ['index.html','text/html'],['app.js','text/javascript'],['style.css','text/css'],
    ['mark.svg','image/svg+xml'],['vendor/chart.umd.min.js','text/javascript'],
    ['data/taipei.json','application/json']
  ]);
  let pending;
  const server=createServer(async(req,res)=>{
    function reply(code,type,body) {
      res.writeHead(code,{'Content-Type':type+'; charset=utf-8','Cache-Control':'no-store',
        'X-Content-Type-Options':'nosniff'});
      res.end(body);
    }
    const file=req.url.split('?')[0].slice(1)||'index.html';
    try {
      if (file==='api/taipei') {
        pending ??= collect().finally(()=>{pending=null});
        return reply(200,'application/json',JSON.stringify(await pending));
      }
      if (files.has(file)) return reply(200,files.get(file),await readFile(path(file)));
      reply(404,'text/plain','找不到此檔案');
    } catch (e) {
      console.error(e.message);
      reply(502,'text/plain','無法更新，請稍後再試。');
    }
  });
  server.listen(8765,'127.0.0.1',()=>{
    const url='http://127.0.0.1:8765/';
    console.log('安居臺北 '+url);
    if (process.platform==='win32' && process.argv.includes('--open')) {
      execFile('explorer.exe',[url],{windowsHide:true},()=>{});
    }
  });
}
