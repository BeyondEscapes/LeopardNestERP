import {MongoClient, Db, ClientSession} from 'mongodb';
import {State,emptyState} from './domain';
import {seedDemo} from './demo';
import fs from 'node:fs/promises';
import path from 'node:path';
const demo=()=>process.env.DEMO_MODE==='true'&&process.env.NODE_ENV!=='production';
export const isDemo=demo;
let client:MongoClient|undefined;
export async function database():Promise<Db>{
 if(!process.env.MONGODB_URI)throw new Error('MongoDB is not configured. Set MONGODB_URI.');
 client??=new MongoClient(process.env.MONGODB_URI,{maxPoolSize:10});
 await client.connect();
 return client.db(process.env.MONGODB_DB||'leopard_nest_erp');
}
export async function runInTransaction<T>(work:(db:Db,session:ClientSession)=>Promise<T>):Promise<T>{
 const db=await database(),session=client!.startSession();
 try{let result:T;await session.withTransaction(async()=>{result=await work(db,session)});return result!}finally{await session.endSession()}
}
const demoPath=path.join(process.cwd(),'.demo-data','state.json');
let demoQueue:Promise<unknown>=Promise.resolve();
async function readDemo():Promise<State>{try{return JSON.parse(await fs.readFile(demoPath,'utf8'))}catch(e){if((e as NodeJS.ErrnoException).code!=='ENOENT')throw e;return seedDemo()}}
const keys=['movements','records','bookings','audit','imports'] as const;
async function readMongo(db:Db,session?:ClientSession):Promise<State>{
 const result=emptyState();
 for(const key of keys){result[key]=await db.collection(key).find({},{projection:{_id:0},session}).toArray() as never}
 return result;
}
export async function readState():Promise<State>{return demo()?readDemo():readMongo(await database())}
export async function mutate<T>(fn:(s:State)=>T):Promise<T>{
 if(demo()){
  const op=demoQueue.then(async()=>{const s=await readDemo();const result=fn(s);await fs.mkdir(path.dirname(demoPath),{recursive:true});await fs.writeFile(demoPath+'.tmp',JSON.stringify(s));await fs.rename(demoPath+'.tmp',demoPath);return result});
  demoQueue=op.catch(()=>{});return op;
 }
 const db=await database(), session=client!.startSession();let value:T|undefined;
 try{await session.withTransaction(async()=>{
 // A shared lock document serialises balance-sensitive writes and forces retry on write conflict.
 await db.collection('writeLocks').updateOne({_id:'operations' as never},{$inc:{revision:1}},{upsert:true,session});
 const state=await readMongo(db,session);
 const before=Object.fromEntries(keys.map(k=>[k,new Map(state[k].map(x=>[x.id,JSON.stringify(x)]))]));
 value=fn(state);
 for(const k of keys){
 const collection=db.collection(k);
 const prior=before[k]; const after=new Set(state[k].map(x=>x.id));
 for(const id of prior.keys())if(!after.has(id))await collection.deleteOne({id},{session});
 for(const row of state[k])if(prior.get(row.id)!==JSON.stringify(row))await collection.replaceOne({id:row.id},row,{upsert:true,session});
 }
 });return value as T}finally{await session.endSession()}
}
