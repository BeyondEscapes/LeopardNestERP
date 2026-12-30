import {z} from 'zod';
export const accounts = ['Master Account','Guest Meals','Staff Meals','Fuel','Hardware & Maintenance','Beverages','Housekeeping','General Operations'] as const;
export type Account = typeof accounts[number];
export const roles = ['Admin','Manager','Accounts','Storekeeper','Chef','Auditor','BranchManager'] as const;
export type Role = typeof roles[number];
export type Actor = {id:string;name:string;role:Role};
export const modules = ['suppliers','items','purchase-orders','meal-plans','fuel-logs','maintenance','budgets'] as const;
export type Module = typeof modules[number];
export const dept = accounts.filter(x=>x!=='Master Account');
export type Movement = {id:string; date:string; description:string; type:'receipt'|'expense'|'transfer'|'opening'|'reversal'; from:string; to:string; amount:number; status:'Draft'|'Posted'|'Reversed'; createdBy:string; reference:string; reversedId?:string; createdAt:string; updatedAt:string};
export type RecordData = {id:string;module:Module;name:string;department:string;status:string;date:string;notes:string;fields:Record<string,string|number>;createdBy:string;createdAt:string;updatedAt:string};
export type Booking = {id:string;guestName:string;checkIn:string;checkOut:string;rooms:string;roomRateUsdMinor:number;pax:string;mealPlan:string;bookingMethod:string;accommodationLkrMinor:number;paymentMethod:string;paymentStatus:'Pending'|'Advance paid'|'Paid'|'Settled'|'Cancelled';safariUsdMinor:number;safariLkrMinor:number;safariStatus:'Paid'|'Unpaid'|'Not applicable';activityUsdMinor:number;activityLkrMinor:number;activityStatus:'Paid'|'Unpaid'|'Not applicable';foodAndBeverageLkrMinor:number;serviceChargeLkrMinor:number;remarks:string;createdBy:string;createdAt:string;updatedAt:string};
export type Audit = {id:string;date:string;actor:string;action:string;entity:string;recordId:string;before?:unknown;after?:unknown};
export type StagedRow = {sheet:string;row:number;cells:(string|number|null)[];flags:string[];kind:string};
export type ImportJob = {id:string;filename:string;hash:string;date:string;rows:StagedRow[];status:'Review required';createdBy:string};
export type State = {movements:Movement[];records:RecordData[];bookings:Booking[];audit:Audit[];imports:ImportJob[]};
export const emptyState=():State=>({movements:[],records:[],bookings:[],audit:[],imports:[]});
export const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Colombo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
export const money=(cents:number)=>new Intl.NumberFormat('en-LK',{style:'currency',currency:'LKR',maximumFractionDigits:2}).format(cents/100);
export const amountToMinor=(value:string)=>{if(!/^\d+(\.\d{1,2})?$/.test(value))throw new Error('Enter a positive amount with up to 2 decimal places.');const [a,b='']=value.split('.');const n=Number(a)*100+Number(b.padEnd(2,'0'));if(!Number.isSafeInteger(n)||n<=0||n>1000000000000)throw new Error('Invalid amount.');return n;};
const validDate=z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(v=>{const d=new Date(v+'T00:00:00Z');return !isNaN(+d)&&d.toISOString().slice(0,10)===v},'Invalid date');
export const movementInput=z.object({date:validDate,description:z.string().trim().min(1).max(250),type:z.enum(['receipt','expense','transfer','opening']),from:z.string(),to:z.string(),amount:z.number().int().positive().max(1000000000000),reference:z.string().max(200).default('')}).superRefine((v,c)=>{
 const is=(s:string)=>accounts.includes(s as Account);
 if(v.type==='transfer'&&(!is(v.from)||!is(v.to)||v.from===v.to))c.addIssue({code:'custom',message:'Select two different internal accounts.'});
 if((v.type==='receipt'||v.type==='opening')&&(v.from!==''||!is(v.to)))c.addIssue({code:'custom',message:'Select a destination account only.'});
 if(v.type==='expense'&&(!is(v.from)||v.to!==''))c.addIssue({code:'custom',message:'Select a source account only.'});
});
export const recordInput=z.object({name:z.string().trim().min(1).max(160),department:z.string().refine(v=>accounts.includes(v as Account)),date:validDate,status:z.string().max(40),notes:z.string().max(2000).default(''),fields:z.record(z.union([z.string().max(500),z.number().finite()]))});
const amountMinor=z.number().int().min(0).max(100_000_000_000);
export const bookingInput=z.object({
 guestName:z.string().trim().min(2).max(160),checkIn:validDate,checkOut:validDate,rooms:z.string().trim().min(1).max(500),roomRateUsdMinor:amountMinor,pax:z.string().trim().min(1).max(40),mealPlan:z.string().trim().min(1).max(40),bookingMethod:z.string().trim().min(1).max(120),accommodationLkrMinor:amountMinor,paymentMethod:z.string().max(160),paymentStatus:z.enum(['Pending','Advance paid','Paid','Settled','Cancelled']),safariUsdMinor:amountMinor,safariLkrMinor:amountMinor,safariStatus:z.enum(['Paid','Unpaid','Not applicable']),activityUsdMinor:amountMinor,activityLkrMinor:amountMinor,activityStatus:z.enum(['Paid','Unpaid','Not applicable']),foodAndBeverageLkrMinor:amountMinor,serviceChargeLkrMinor:amountMinor,remarks:z.string().max(2000)
}).superRefine((booking,ctx)=>{if(booking.checkOut<=booking.checkIn)ctx.addIssue({code:'custom',path:['checkOut'],message:'Check-out must be after check-in.'})});
export type BookingInput=z.infer<typeof bookingInput>;
export const bookingTotalMinor=(booking:Pick<Booking,'accommodationLkrMinor'|'safariLkrMinor'|'activityLkrMinor'|'foodAndBeverageLkrMinor'|'serviceChargeLkrMinor'>)=>booking.accommodationLkrMinor+booking.safariLkrMinor+booking.activityLkrMinor+booking.foodAndBeverageLkrMinor+booking.serviceChargeLkrMinor;
export const moduleConfig:Record<Module,{label:string;singular:string;description:string;statuses:string[];fields:{key:string;label:string;kind:'text'|'number'|'email'|'date'|'select';options?:string[];required?:boolean}[]}> = {
 suppliers:{label:'Suppliers',singular:'supplier',description:'Contacts, product categories and payment terms.',statuses:['Active','Inactive'],fields:[{key:'contact',label:'Contact person',kind:'text'},{key:'phone',label:'Phone number',kind:'text'},{key:'email',label:'Email address',kind:'email'},{key:'terms',label:'Payment terms',kind:'text'},{key:'category',label:'Product category',kind:'text'}]},
 items:{label:'Inventory',singular:'stock item',description:'Manage the item catalogue and opening stock records.',statuses:['Active','Inactive'],fields:[{key:'sku',label:'SKU',kind:'text',required:true},{key:'category',label:'Category',kind:'text',required:true},{key:'unit',label:'Base unit',kind:'select',options:['kg','g','L','ml','pcs','bottle','packet','box','bag'],required:true},{key:'quantity',label:'Stock count',kind:'number',required:true},{key:'reorder',label:'Reorder level',kind:'number',required:true},{key:'location',label:'Storage location',kind:'text'}]},
 'purchase-orders':{label:'Purchase orders',singular:'purchase order',description:'Create purchase orders and track management decisions.',statuses:['Draft','Submitted','Approved','Rejected','Ordered','Received','Cancelled'],fields:[{key:'supplier',label:'Supplier',kind:'text',required:true},{key:'item',label:'Item / order description',kind:'text',required:true},{key:'quantity',label:'Quantity',kind:'number',required:true},{key:'unit',label:'Unit of measure',kind:'text',required:true},{key:'unitCost',label:'Unit price (LKR)',kind:'number',required:true},{key:'requiredBy',label:'Required by',kind:'date'}]},
 'meal-plans':{label:'Meal plans',singular:'meal plan',description:'Plan guest and staff meals by date, menu and pax.',statuses:['Planned','Completed','Cancelled'],fields:[{key:'meal',label:'Meal type',kind:'select',options:['Breakfast','Lunch','Dinner','BBQ'],required:true},{key:'pax',label:'Pax',kind:'number',required:true},{key:'menu',label:'Menu / dietary requirements',kind:'text',required:true},{key:'estimatedCost',label:'Estimated cost (LKR)',kind:'number'}]},
 'fuel-logs':{label:'Fuel logs',singular:'fuel log',description:'Track diesel and petrol purchases and issues.',statuses:['Recorded','Voided'],fields:[{key:'fuel',label:'Fuel type',kind:'select',options:['Diesel','Petrol','Kerosene'],required:true},{key:'direction',label:'Movement',kind:'select',options:['Purchase','Issue'],required:true},{key:'litres',label:'Litres',kind:'number',required:true},{key:'equipment',label:'Equipment / vehicle',kind:'text'},{key:'cost',label:'Total cost (LKR)',kind:'number'}]},
 maintenance:{label:'Maintenance',singular:'maintenance request',description:'Track repairs, property issues and assigned work.',statuses:['Open','Assigned','In progress','Waiting for materials','Completed','Cancelled'],fields:[{key:'location',label:'Location / asset',kind:'text',required:true},{key:'priority',label:'Priority',kind:'select',options:['Low','Normal','High','Urgent'],required:true},{key:'assignee',label:'Assigned to',kind:'text'},{key:'cost',label:'Estimated cost (LKR)',kind:'number'}]},
 budgets:{label:'Budgets',singular:'budget',description:'Set and monitor department spending limits.',statuses:['Active','Closed'],fields:[{key:'period',label:'Period (YYYY-MM)',kind:'text',required:true},{key:'limit',label:'Budget (LKR)',kind:'number',required:true}]}
};
export function can(role:Role,action:string,module?:Module|'bookings'){
 if(role==='Admin')return true;
 if(role==='BranchManager')return module==='bookings'&&['read','write'].includes(action);
 if(module==='bookings')return false;
 if(role==='Auditor') return action==='read';
 if(role==='Manager') return ['read','write','approve','post','reverse','import'].includes(action);
 if(role==='Accounts') return ['read','post','reverse','import'].includes(action)||action==='write'&&(!module||['suppliers','budgets','purchase-orders'].includes(module));
 if(role==='Storekeeper') return action==='read'||action==='write'&&!!module&&['items','purchase-orders','fuel-logs','maintenance'].includes(module);
 if(role==='Chef') return action==='read'||action==='write'&&!!module&&['meal-plans','purchase-orders'].includes(module);
 return false;
}
export function balances(movements:Movement[]){
 const result=Object.fromEntries(accounts.map(a=>[a,0])) as Record<Account,number>;
 for(const m of movements){if(m.status==='Draft')continue;if(m.from)result[m.from as Account]-=m.amount;if(m.to)result[m.to as Account]+=m.amount}
 return result;
}
export function totals(movements:Movement[],period?:string){
 const original=new Map(movements.map(m=>[m.id,m]));
 let receipts=0,expenses=0,transfers=0;
 for(const m of movements.filter(x=>x.status!=='Draft'&&(!period||x.date.startsWith(period)))){
 const type=m.type==='reversal'?original.get(m.reversedId||'')?.type:m.type;
 const sign=m.type==='reversal'?-1:1;
 if(type==='receipt')receipts+=m.amount*sign;if(type==='expense')expenses+=m.amount*sign;if(type==='transfer')transfers+=m.amount*sign;
 }
 return {receipts,expenses,transfers};
}
export function checkPost(m:Movement,state:State){
 if(m.status!=='Draft')throw new Error('Only draft transactions can be posted.');
 if(m.from&&balances(state.movements)[m.from as Account]<m.amount)throw new Error('Insufficient available funds in the source account.');
 if(m.type==='opening'&&state.movements.some(x=>x.status!=='Draft'&&x.type==='opening'&&x.to===m.to))throw new Error('Opening balance already exists for this account.');
}
export function validateRecord(module:Module,data:z.infer<typeof recordInput>){
 const cfg=moduleConfig[module]; if(!cfg.statuses.includes(data.status))throw new Error('Invalid status.');
 const allowed:Record<string,string|number>={};
 for(const field of cfg.fields){const v=data.fields[field.key];if(field.required&&(v===undefined||v===''))throw new Error(field.label+' is required.');
 if(v!==undefined&&v!==''){if(field.kind==='number'&&(typeof v!=='number'||v<0||!Number.isFinite(v)))throw new Error(field.label+' must be a non-negative number.');
 if(field.kind==='select'&&!field.options?.includes(String(v)))throw new Error('Invalid '+field.label);
 if(field.kind==='email'&&!z.string().email().safeParse(v).success)throw new Error('Invalid email.');
 if(field.kind==='date'&&!validDate.safeParse(v).success)throw new Error('Invalid date.');
 if(field.kind!=='number'&&typeof v!=='string')throw new Error('Invalid '+field.label);
 allowed[field.key]=v;}}
 return {...data,fields:allowed};
}
