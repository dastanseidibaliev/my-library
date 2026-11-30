import {createServer} from 'node:http';
import {createReadStream,statSync} from 'node:fs';
import {resolve,extname,sep} from 'node:path';
import {createLibraryMiddleware} from './library.mjs';
const root=resolve('dist');
const api=createLibraryMiddleware(undefined,{publicMode:true});
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.json':'application/json; charset=utf-8','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.pdf':'application/pdf','.ico':'image/x-icon'};
function staticFile(req,res){
  if(!['GET','HEAD'].includes(req.method)){res.writeHead(405);return res.end();}
  try{
    const url=new URL(req.url,'http://localhost');
    if(url.pathname.startsWith('/api/')){res.writeHead(404);return res.end();}
    const path=resolve(root,'.'+decodeURIComponent(url.pathname));
    if(path!==root&&!path.startsWith(root+sep)){res.writeHead(403);return res.end();}
    let file=path;
    try{if(!statSync(file).isFile())file=resolve(root,'index.html');}catch{if(extname(file)){res.writeHead(404);return res.end();}file=resolve(root,'index.html');}
    const info=statSync(file);res.setHeader('Content-Type',mime[extname(file)]||'application/octet-stream');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Content-Length',info.size);res.setHeader('Cache-Control','no-cache');
    if(req.method==='HEAD')return res.end();createReadStream(file).pipe(res);
  }catch{res.writeHead(404);res.end();}
}
const port=Number(process.env.PORT||4173);
createServer((req,res)=>api(req,res,()=>staticFile(req,res))).listen(port,'0.0.0.0',()=>console.log(`LibraryHub: port ${port}`));
