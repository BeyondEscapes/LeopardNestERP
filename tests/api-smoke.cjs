const assert=require('node:assert/strict');const fs=require('node:fs');
const url='http://127.0.0.1:3000/api/';
async function req(p,method='GET',body){const r=await fetch(url+p,{method,headers:body instanceof FormData?{}:{'Content-Type':'application/json'},body:body instanceof FormData?body:body?JSON.stringify(body):undefined});return {status:r.status,data:await r.json()}}
const amount=(s)=>s.movements.filter(x=>x.status!=='Draft').reduce((x,m)=>x+(m.to==='Master Account'?m.amount:0)-(m.from==='Master Account'?m.amount:0),0);
(async()=>{
 let s=(await req('state')).data.state;const base=amount(s);
 const tx={type:'expense',date:'2026-12-17',description:'API smoke expense',from:'Master Account',to:'',amount:12550,reference:'SMOKE'};
 let resp=await req('finance','POST',tx);assert.equal(resp.status,201);let id=resp.data.id;
 assert.equal(amount((await req('state')).data.state),base);
 resp=await req('finance/'+id+'/post','POST');assert.equal(resp.status,200);assert.equal(amount((await req('state')).data.state),base-12550);
 assert.equal((await req('finance/'+id+'/post','POST')).status,400);
 assert.equal((await req('finance/'+id,'DELETE')).status,400);
 assert.equal((await req('finance/'+id+'/reverse','POST')).status,200);assert.equal(amount((await req('state')).data.state),base);
 assert.equal((await req('finance/'+id+'/reverse','POST')).status,400);
 const supp={name:'API Smoke Supplier',department:'Guest Meals',date:'2026-12-17',notes:'',status:'Active',fields:{contact:'John'}};
 resp=await req('records/suppliers','POST',supp);assert.equal(resp.status,200);const sid=resp.data.id;assert.equal((await req('records/suppliers/'+sid,'PATCH',{...supp,name:'Updated Supplier'})).status,200);assert.equal((await req('records/suppliers/'+sid,'DELETE')).status,200);
 const po={name:'Test PO',department:'Guest Meals',date:'2026-12-17',notes:'',status:'Draft',fields:{supplier:'Example',item:'rice',quantity:2,unit:'kg',unitCost:500}};
 resp=await req('records/purchase-orders','POST',po);assert.equal(resp.status,200);const pid=resp.data.id;assert.equal((await req('records/purchase-orders/'+pid,'PATCH',{...po,status:'Approved'})).status,400);assert.equal((await req('records/purchase-orders/'+pid,'PATCH',{...po,status:'Submitted'})).status,200);assert.equal((await req('records/purchase-orders/'+pid,'PATCH',{...po,status:'Approved'})).status,200);
 const fn='Approved Beverage Purchase Order  10.04.2026_114930.xlsx';const bytes=fs.readFileSync('../workbooks/'+fn);const f=new FormData();f.append('file',new Blob([bytes]),fn);
 resp=await req('imports','POST',f);assert.equal(resp.status,201,JSON.stringify(resp.data));assert(resp.data.rowCount>0);const job=await req('imports/'+resp.data.id);assert.equal(job.status,200);assert(job.data.rows.some(row=>row.kind==='Legacy template'));const f2=new FormData();f2.append('file',new Blob([bytes]),fn);assert.equal((await req('imports','POST',f2)).status,400);assert.equal(amount((await req('state')).data.state),base);
 const html=await fetch('http://127.0.0.1:3000/').then(r=>r.text());assert(html.includes('Operations overview'));console.log('API smoke passed: finance, repeat posting, reversal, supplier CRUD, PO status transitions, real workbook staging & duplicate detection, dashboard server response.');
})().catch(e=>{console.error(e);process.exit(1)});
