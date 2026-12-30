import {NextRequest,NextResponse} from 'next/server';import {randomUUID} from 'node:crypto';import {actor,adminSignupStatus,createBranchManagerInvite,LoginError,login,logout,signup,signupAdmin,signupBranchManager} from '@/lib/auth';import {isDemo,mutate,readState} from '@/lib/store';import {bookingInput,can,checkPost,balances,movementInput,recordInput,modules,moduleConfig,validateRecord,State,Module,Movement,Actor,RecordData,Booking,today} from '@/lib/domain';import {stageWorkbook} from '@/lib/imports';
export const runtime='nodejs';
const json=(x:unknown,status=200)=>NextResponse.json(x,{status,headers:{'Cache-Control':'no-store'}});
const err=(e:unknown)=>json({error:e instanceof Error?e.message:'Request failed'},e instanceof LoginError?e.status:400);
function assert(v:unknown,message:string):asserts v {if(!v)throw new Error(message)}
const now=()=>new Date().toISOString();
const id=(prefix:string)=>prefix+'-'+randomUUID().slice(0,8).toUpperCase();
function log(s:State,a:Actor,action:string,entity:string,recordId:string,before?:unknown,after?:unknown){s.audit.unshift({id:randomUUID(),date:now(),actor:a.name,action,entity,recordId,before,after})}
function sameOrigin(req:NextRequest){const origin=req.headers.get('origin');if(origin){const host=req.headers.get('host');if(new URL(origin).host!==host)throw new Error('Cross-origin request denied.');}}
type Ctx={params:Promise<{path:string[]}>};
export async function GET(req:NextRequest,ctx:Ctx){
 try{const [key,recordId]= (await ctx.params).path;if(key==='admin-signup')return json({status:await adminSignupStatus()});const a=await actor();if(!a)return json({error:'Sign in required'},401);
 if(key==='session')return json({actor:a,demo:isDemo()});
 const s=await readState();
 if(key==='state'){
 const full=['Admin','Manager','Accounts','Auditor'].includes(a.role);
 return json({actor:a,demo:isDemo(),state:{movements:full?s.movements:[],records:a.role==='BranchManager'?[]:full?s.records:s.records.filter(r=>a.role==='Chef'?['meal-plans','purchase-orders'].includes(r.module):['items','purchase-orders','fuel-logs','maintenance'].includes(r.module)),bookings:can(a.role,'read','bookings')?s.bookings:[],audit:full?s.audit.slice(0,500):[],imports:full?s.imports.map(({rows,...job})=>({...job,rowCount:rows.length,flaggedCount:rows.filter(r=>r.flags.length).length})):[]}});
 }
 if(key==='bookings'){assert(can(a.role,'read','bookings'),'Access denied');return json(s.bookings)}
 if(key==='imports'&&recordId){assert(can(a.role,'import')||a.role==='Auditor','Access denied');const job=s.imports.find(x=>x.id===recordId);assert(job,'Import not found');const page=Math.max(1,Number(req.nextUrl.searchParams.get('page'))||1),limit=50;return json({...job,rows:job.rows.slice((page-1)*limit,page*limit),count:job.rows.length})}
 return json({error:'Not found'},404)}catch(e){return err(e)}
}
async function handler(req:NextRequest,ctx:Ctx){
 try{sameOrigin(req);const [key,rid,action]= (await ctx.params).path;
 if(key==='login'&&req.method==='POST'){if(isDemo())return json({ok:true});const data=await req.json();assert(typeof data.email==='string'&&typeof data.password==='string'&&data.email.length<250&&data.password.length<250,'Invalid credentials');await login(data.email,data.password);return json({ok:true})}
 if(key==='admin-signup'&&req.method==='POST'){const data=await req.json();assert(typeof data.name==='string'&&typeof data.email==='string'&&typeof data.password==='string'&&typeof data.setupKey==='string'&&data.setupKey.length<=256,'Enter your name, email, password, and administrator setup key.');await signupAdmin(data.name,data.email,data.password,data.setupKey);return json({ok:true,message:'Administrator account created. You can sign in now.'},201)}
 if(key==='branch-manager-signup'&&req.method==='POST'){const data=await req.json();assert(typeof data.name==='string'&&typeof data.email==='string'&&typeof data.password==='string'&&typeof data.inviteToken==='string','Enter your name, email, password, and invitation code.');await signupBranchManager(data.name,data.email,data.password,data.inviteToken);return json({ok:true,message:'Branch Manager account created. You can sign in now.'},201)}
 if(key==='signup'&&req.method==='POST'){const data=await req.json();assert(typeof data.name==='string'&&typeof data.email==='string'&&typeof data.password==='string','Enter your name, email, and password.');await signup(data.name,data.email,data.password);return json({ok:true,message:'Account created with read-only access. You can sign in now.'},201)}
 if(key==='logout'&&req.method==='POST'){await logout();return json({ok:true})}
 const a=await actor();if(!a)return json({error:'Sign in required'},401);
 if(key==='branch-manager-invites'&&req.method==='POST'){assert(a.role==='Admin','Only an Admin can invite a Branch Manager.');return json(await createBranchManagerInvite(a.id),201)}
 if(key==='bookings'){
 assert(can(a.role,req.method==='GET'?'read':'write','bookings'),'Access denied');
 if(req.method==='POST'){const input=bookingInput.parse(await req.json());return json(await mutate(s=>{const booking:Booking={...input,id:id('BK'),createdBy:a.id,createdAt:now(),updatedAt:now()};s.bookings.push(booking);log(s,a,'Created','booking',booking.id,undefined,booking);return booking}),201)}
 assert(rid,'Booking ID required');
 if(req.method==='PATCH'){const input=bookingInput.parse(await req.json());return json(await mutate(s=>{const booking=s.bookings.find(x=>x.id===rid);assert(booking,'Booking not found');const before={...booking};Object.assign(booking,input,{updatedAt:now()});log(s,a,'Updated','booking',rid,before,booking);return booking}))}
 if(req.method==='DELETE'){assert(a.role==='Admin','Only an Admin can delete a booking.');return json(await mutate(s=>{const booking=s.bookings.find(x=>x.id===rid);assert(booking,'Booking not found');s.bookings=s.bookings.filter(x=>x.id!==rid);log(s,a,'Deleted','booking',rid,booking);return {ok:true}}))}
 }
 if(key==='imports'&&req.method==='POST'){assert(can(a.role,'import'),'Access denied');const form=await req.formData();const file=form.get('file');assert(file instanceof File,'Workbook required');const job=await stageWorkbook(file,a.id);return json(await mutate(s=>{assert(!s.imports.some(j=>j.hash===job.hash),'This exact workbook has already been staged.');s.imports.push(job);log(s,a,'Staged','import',job.id);return {id:job.id,rowCount:job.rows.length}}),201)}
 if(key==='finance'){
 if(req.method==='POST'&&!rid){assert(can(a.role,'write'),'Access denied');const data=movementInput.parse(await req.json());return json(await mutate(s=>{const m:Movement={...data,id:id('TX'),status:'Draft',createdBy:a.id,createdAt:now(),updatedAt:now()};s.movements.push(m);log(s,a,'Created','movement',m.id,undefined,m);return m}),201)}
 assert(rid,'Record ID required');const data=req.method==='PATCH'?movementInput.parse(await req.json()):null;
 return json(await mutate(s=>{const m=s.movements.find(x=>x.id===rid);assert(m,'Transaction not found');const before={...m};
 if(req.method==='PATCH'){assert(can(a.role,'write'),'Access denied');assert(m.status==='Draft','Posted transactions cannot be edited.');Object.assign(m,data,{updatedAt:now()});log(s,a,'Updated','movement',m.id,before,m);return m;}
 if(req.method==='DELETE'){assert(can(a.role,'write'),'Access denied');assert(m.status==='Draft','Posted transactions cannot be deleted.');s.movements=s.movements.filter(x=>x.id!==rid);log(s,a,'Deleted draft','movement',rid,before);return {ok:true}}
 if(action==='post'){assert(can(a.role,'post'),'Access denied');checkPost(m,s);m.status='Posted';m.updatedAt=now();log(s,a,'Posted','movement',rid,before,m);return m}
 if(action==='reverse'){assert(can(a.role,'reverse'),'Access denied');assert(m.status==='Posted'&&m.type!=='reversal','Only unreversed posted movements can be reversed.');if(m.to)assert(balances(s.movements)[m.to as keyof ReturnType<typeof balances>]>=m.amount,'Insufficient funds to reverse this transaction.');m.status='Reversed';m.updatedAt=now();const rev:Movement={...m,id:id('RV'),type:'reversal',from:m.to,to:m.from,description:'Reversal: '+m.description,reference:m.id,reversedId:m.id,status:'Posted',date:today(),createdBy:a.id,createdAt:now(),updatedAt:now()};s.movements.push(rev);log(s,a,'Reversed','movement',rid,before,rev);return rev}
 throw new Error('Unsupported transaction action.');
 }))
 }
 if(key==='records'){const module=rid as Module;assert(modules.includes(module),'Unknown module');const recordId=action;
 assert(can(a.role,'write',module)||can(a.role,'approve',module),'Access denied');
 const data=req.method==='POST'||req.method==='PATCH'?validateRecord(module,recordInput.parse(await req.json())):null;
 return json(await mutate(s=>{
 const cfg=moduleConfig[module];
 if(req.method==='POST'){assert(can(a.role,'write',module),'Access denied');assert(data,'Data required');if(module==='purchase-orders')assert(data.status==='Draft','Create purchase orders as drafts.');
 if(module==='items')assert(!s.records.some(r=>r.module===module&&String(r.fields.sku).toLowerCase()===String(data.fields.sku).toLowerCase()),'SKU already exists.');
 const r:RecordData={...data,id:id(module==='purchase-orders'?'PO':'REC'),module,createdBy:a.id,createdAt:now(),updatedAt:now()};s.records.push(r);log(s,a,'Created',module,r.id,undefined,r);return r}
 const r=s.records.find(x=>x.id===recordId&&x.module===module);assert(r,'Record not found');const before={...r,fields:{...r.fields}};
 if(req.method==='DELETE'){assert(can(a.role,'write',module),'Access denied');if(module==='purchase-orders')assert(r.status==='Draft','Only draft orders may be deleted.');s.records=s.records.filter(x=>x.id!==recordId);log(s,a,'Deleted',module,r.id,before);return {ok:true}}
 if(req.method==='PATCH'){assert(data,'Data required');if(module==='purchase-orders'){
 const transition:Record<string,string[]>={Draft:['Draft','Submitted','Cancelled'],Submitted:['Submitted','Approved','Rejected','Cancelled'],Rejected:['Rejected','Draft','Cancelled'],Approved:['Approved','Ordered','Cancelled'],Ordered:['Ordered','Received','Cancelled'],Received:['Received'],Cancelled:['Cancelled']};
 assert(transition[r.status]?.includes(data.status),'Invalid order status transition.');
 if(['Approved','Rejected'].includes(data.status)&&data.status!==r.status){assert(can(a.role,'approve',module),'Manager approval required.');assert(isDemo()||r.createdBy!==a.id,'A requester cannot approve their own order.')}
 if(r.status!=='Draft'&&r.status!=='Rejected')assert(r.name===data.name&&r.department===data.department&&JSON.stringify(r.fields)===JSON.stringify(data.fields),'Submitted orders cannot change material details; return to draft.');
 }
 if(module==='items')assert(!s.records.some(x=>x.id!==r.id&&x.module===module&&String(x.fields.sku).toLowerCase()===String(data.fields.sku).toLowerCase()),'SKU already exists.');
 assert(cfg.statuses.includes(data.status),'Invalid status.');Object.assign(r,data,{updatedAt:now()});log(s,a,'Updated',module,r.id,before,r);return r}
 throw new Error('Unsupported action');
 }))
 }
 return json({error:'Not found'},404);
 }catch(e){return err(e)}
}
export const POST=handler;export const PATCH=handler;export const DELETE=handler;
