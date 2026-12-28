import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
test('Inventory API, session, stock and export',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'stock-test-')),password='Fixture-password-123';
 const child=spawn(process.execPath,['server.mjs'],{env:{...process.env,PORT:'0',ADMIN_PASSWORD:password,DATA_DIR:dir},stdio:['ignore','pipe','inherit']});
 try{
 const port=await new Promise((ok,no)=>{const timeout=setTimeout(()=>no(Error('Server startup timed out')),5000);child.stdout.on('data',d=>{const m=String(d).match(/running on (\d+)/);if(m){clearTimeout(timeout);ok(m[1])}});child.on('error',no)});
 let cookie='';const call=async(path,body)=>fetch('http://127.0.0.1:'+port+'/api/'+path,{headers:{Cookie:cookie,...(body?{'Content-Type':'application/json'}:{})},...(body?{method:'POST',body:JSON.stringify(body)}:{})});
 assert.equal((await call('state')).status,401);assert.equal((await call('login',{password:'wrong'})).status,401);
 let r=await call('login',{password});assert.equal(r.status,200);cookie=r.headers.get('set-cookie').split(';')[0];
 r=await call('suppliers',{name:'Sample supplier',email:'demo@example.com'});assert.equal(r.status,201);const supplier=(await r.json()).id;
 const product={name:'Sample product',sku:'A1',barcode:'123',category:'Demo',price:199,reorder:3,supplier};
 r=await call('products',product);assert.equal(r.status,201);const id=(await r.json()).id;
 assert.equal((await call('products',product)).status,409);
 assert.equal((await call('movements',{product:id,direction:'IN',qty:10,reason:'Delivery'})).status,201);
 assert.equal((await call('movements',{product:id,direction:'OUT',qty:4,reason:'Sale'})).status,201);
 assert.equal((await call('movements',{product:id,direction:'OUT',qty:7,reason:'Too much'})).status,409);
 const state=await(await call('state')).json();assert.equal(state.products[0].qty,6);assert.equal(state.movements.length,2);
 r=await call('export');assert.equal(r.status,200);assert.match(await r.text(),/Sample product/);
 assert.equal((await call('logout',{})).status,200);assert.equal((await call('state')).status,401);
 }finally{child.kill();await new Promise(ok=>child.on('exit',ok));rmSync(dir,{recursive:true,force:true})}
});
