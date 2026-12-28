import http from 'node:http';
import {DatabaseSync} from 'node:sqlite';
import {randomBytes,timingSafeEqual} from 'node:crypto';
import {mkdirSync,readFileSync} from 'node:fs';
import {resolve} from 'node:path';
const data=process.env.DATA_DIR||'data';mkdirSync(data,{recursive:true});
const db=new DatabaseSync(resolve(data,'inventory.sqlite'));
db.exec(`PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS suppliers(id INTEGER PRIMARY KEY,name TEXT NOT NULL UNIQUE,email TEXT NOT NULL DEFAULT '');
CREATE TABLE IF NOT EXISTS products(id INTEGER PRIMARY KEY,sku TEXT UNIQUE NOT NULL,name TEXT NOT NULL,barcode TEXT UNIQUE,category TEXT NOT NULL,price INTEGER NOT NULL CHECK(price>=0),qty INTEGER NOT NULL DEFAULT 0 CHECK(qty>=0),reorder INTEGER NOT NULL CHECK(reorder>=0),supplier INTEGER REFERENCES suppliers(id));
CREATE TABLE IF NOT EXISTS movements(id INTEGER PRIMARY KEY,product INTEGER NOT NULL REFERENCES products(id),direction TEXT NOT NULL CHECK(direction IN ('IN','OUT')),qty INTEGER NOT NULL CHECK(qty>0),reason TEXT NOT NULL,created TEXT DEFAULT CURRENT_TIMESTAMP);`);
const password=process.env.ADMIN_PASSWORD;
if(!password||password.length<12){console.error('Set ADMIN_PASSWORD to at least 12 characters.');process.exit(1);}
const sessions=new Map(),sessionMs=8*3600000;
const json=(res,status,value)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(value));};
const bad=(msg,status=400)=>Object.assign(new Error(msg),{status});
const str=(v,max=150)=>{if(typeof v!=='string'||!v.trim()||v.trim().length>max)throw bad('Invalid text field');return v.trim()};
const int=(v,min=0)=>{if(!Number.isSafeInteger(v)||v<min||v>100000000)throw bad('Invalid quantity or price');return v};
async function body(req){let s='';for await(const chunk of req){s+=chunk;if(s.length>20000)throw bad('Request too large',413)}try{const x=JSON.parse(s);if(!x||typeof x!=='object'||Array.isArray(x))throw Error();return x}catch{throw bad('Invalid JSON')}}
function token(req){return /(?:^|; )sid=([a-f0-9]+)/.exec(req.headers.cookie||'')?.[1]}
function equal(a,b){const x=Buffer.from(a),y=Buffer.from(b);return x.length===y.length&&timingSafeEqual(x,y)}
function tx(fn){db.exec('BEGIN IMMEDIATE');try{const result=fn();db.exec('COMMIT');return result}catch(e){db.exec('ROLLBACK');throw e}}
const list=()=>db.prepare('SELECT p.*,s.name AS supplier_name FROM products p LEFT JOIN suppliers s ON s.id=p.supplier ORDER BY p.name').all();
const movements=()=>db.prepare('SELECT m.*,p.name,p.sku FROM movements m JOIN products p ON p.id=m.product ORDER BY m.id DESC').all();
function csv(rows){const safe=x=>{let s=String(x??'');if(/^[=+\-@\t\r]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"'};return rows.map(r=>r.map(safe).join(',')).join('\r\n')}
const server=http.createServer(async(req,res)=>{
try{
 const path=new URL(req.url,'http://localhost').pathname,method=req.method;
 if(!path.startsWith('/api/')){const files={'/':'index.html','/app.js':'app.js','/style.css':'style.css'};const file=files[path];if(!file||method!=='GET')return json(res,404,{error:'Not found'});res.writeHead(200,{'Content-Type':file.endsWith('.html')?'text/html; charset=utf-8':file.endsWith('.js')?'text/javascript; charset=utf-8':'text/css; charset=utf-8','Content-Security-Policy':"default-src 'self'; style-src 'self'; script-src 'self'; object-src 'none'; frame-ancestors 'none'",'X-Content-Type-Options':'nosniff'});return res.end(readFileSync(new URL('./public/'+file,import.meta.url)))}
 if(method==='POST'&&req.headers['content-type']?.split(';')[0]!=='application/json')throw bad('JSON required',415);
 if(path==='/api/login'&&method==='POST'){const x=await body(req);if(typeof x.password!=='string'||!equal(x.password,password))throw bad('Invalid password',401);const sid=randomBytes(32).toString('hex');sessions.set(sid,Date.now()+sessionMs);res.setHeader('Set-Cookie','sid='+sid+'; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800');return json(res,200,{ok:true})}
 const sid=token(req);if(!sid||!(sessions.get(sid)>Date.now()))throw bad('Please sign in',401);
 if(path==='/api/logout'&&method==='POST'){sessions.delete(sid);res.setHeader('Set-Cookie','sid=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0');return json(res,200,{ok:true})}
 if(path==='/api/state'&&method==='GET')return json(res,200,{products:list(),suppliers:db.prepare('SELECT * FROM suppliers ORDER BY name').all(),movements:movements()});
 if(path==='/api/suppliers'&&method==='POST'){const x=await body(req);const r=db.prepare('INSERT INTO suppliers(name,email) VALUES (?,?)').run(str(x.name),typeof x.email==='string'?x.email.slice(0,200):'');return json(res,201,{id:Number(r.lastInsertRowid)})}
 if(path==='/api/products'&&method==='POST'){const x=await body(req);const r=db.prepare('INSERT INTO products(sku,name,barcode,category,price,reorder,supplier) VALUES (?,?,?,?,?,?,?)').run(str(x.sku),str(x.name),x.barcode?str(x.barcode):null,str(x.category),int(x.price),int(x.reorder),x.supplier?int(x.supplier,1):null);return json(res,201,{id:Number(r.lastInsertRowid)})}
 if(path==='/api/movements'&&method==='POST'){const x=await body(req);const id=int(x.product,1),qty=int(x.qty,1),direction=x.direction,reason=str(x.reason);if(!['IN','OUT'].includes(direction))throw bad('Invalid direction');const result=tx(()=>{const product=db.prepare('SELECT * FROM products WHERE id=?').get(id);if(!product)throw bad('Product not found',404);const next=product.qty+(direction==='IN'?qty:-qty);if(next<0)throw bad('Insufficient stock',409);if(next>100000000)throw bad('Stock limit exceeded');db.prepare('UPDATE products SET qty=? WHERE id=?').run(next,id);db.prepare('INSERT INTO movements(product,direction,qty,reason) VALUES(?,?,?,?)').run(id,direction,qty,reason);return {qty:next}});return json(res,201,result)}
 if(path==='/api/export'&&method==='GET'){const rows=[['SKU','Name','Barcode','Category','Price EUR','Stock','Reorder level','Supplier'],...list().map(p=>[p.sku,p.name,p.barcode,p.category,(p.price/100).toFixed(2),p.qty,p.reorder,p.supplier_name])];res.writeHead(200,{'Content-Type':'text/csv; charset=utf-8','Content-Disposition':'attachment; filename="inventory.csv"','Cache-Control':'no-store'});return res.end(csv(rows))}
 return json(res,404,{error:'Not found'});
}catch(e){if(e.code?.startsWith('SQLITE_CONSTRAINT')||/UNIQUE constraint|FOREIGN KEY constraint/.test(e.message))return json(res,409,{error:'Duplicate SKU, barcode, supplier or invalid reference'});if(!e.status)console.error(e);return json(res,e.status||500,{error:e.status?e.message:'Server error'})}
});
server.listen(Number(process.env.PORT||3000),'127.0.0.1',()=>console.log('DC Stock Manager running on '+server.address().port));
