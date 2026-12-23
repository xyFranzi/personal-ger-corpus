const http=require('node:http'), fs=require('node:fs')
const types={html:'text/html',css:'text/css',js:'text/javascript',webmanifest:'application/manifest+json',png:'image/png',svg:'image/svg+xml'}
http.createServer((req,res)=>{
 const file=req.url.split('?')[0].slice(1)||'index.html'
 if(!/^(index\.html|style\.css|(?:app|icons|archive|sw)\.js|manifest\.webmanifest|icon-\d+\.png|berlin\.svg)$/.test(file)){res.writeHead(404).end();return}
 res.setHeader('content-type',types[file.split('.').pop()])
 res.setHeader('Cache-Control','no-cache')
 fs.createReadStream(__dirname+'/'+file).on('error',()=>res.writeHead(404).end()).pipe(res)
}).listen(process.env.PORT||4173,'127.0.0.1')
