import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {extname} from 'node:path';
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css',
  '.png':'image/png','.svg':'image/svg+xml','.woff2':'font/woff2','.txt':'text/plain','.flow':'application/octet-stream','.zip':'application/zip'};

const server=createServer(async(req,res)=>{
  const path=req.url.split('?')[0];
  if(!/^\/naffidh\/[A-Za-z0-9./_-]*$/.test(path)||path.includes('..'))return res.writeHead(404).end();
  const file='build/site/'+path.slice('/naffidh/'.length)+(path.endsWith('/')?'index.html':'');
  try{
    const bytes=await readFile(file);
    res.writeHead(200,{'content-type':types[extname(file)]||'application/octet-stream'}).end(bytes);
  }catch{res.writeHead(404).end();}
});
server.listen(Number(process.env.SITE_PORT??8080),'127.0.0.1',()=>{
  console.log(`http://127.0.0.1:${server.address().port}/naffidh/`);
});
