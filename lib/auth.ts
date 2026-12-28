import {cookies} from 'next/headers';import {randomBytes,createHash} from 'node:crypto';import {database,isDemo} from './store';import {Actor,Role} from './domain';import bcrypt from 'bcryptjs';
const hash=(v:string)=>createHash('sha256').update(v).digest('hex');
const cookieName='ln_session';
export async function actor():Promise<Actor|null>{
 if(isDemo())return {id:'demo',name:'Demo Manager',role:'Admin'};
 const token=(await cookies()).get(cookieName)?.value;if(!token)return null;
 const db=await database();const session=await db.collection('sessions').findOne({tokenHash:hash(token),expiresAt:{$gt:new Date()}});
 if(!session)return null;const user=await db.collection('users').findOne({id:session.userId,active:true});if(!user)return null;
 return {id:user.id,name:user.name,role:user.role as Role};
}
export async function login(email:string,password:string){
 const db=await database();const e=email.trim().toLowerCase(), now=new Date(), cutoff=new Date(Date.now()-15*60_000);
 const attempts=db.collection('loginAttempts');const n=await attempts.countDocuments({email:e,at:{$gt:cutoff}});
 if(n>=8)throw new Error('Too many attempts. Try again in 15 minutes.');
 await attempts.insertOne({email:e,at:now});const user=await db.collection('users').findOne({email:e,active:true});
 if(!user||!await bcrypt.compare(password,user.passwordHash))throw new Error('Invalid email or password.');
 const token=randomBytes(32).toString('hex'),expiresAt=new Date(Date.now()+8*60*60*1000);
 await db.collection('sessions').insertOne({tokenHash:hash(token),userId:user.id,expiresAt});
 (await cookies()).set(cookieName,token,{httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'strict',expires:expiresAt,path:'/'});
 await attempts.deleteMany({email:e});
}
export async function signup(name:string,email:string,password:string){
 if(isDemo())throw new Error('Account registration is available after connecting the live user database.');
 const db=await database(), users=db.collection('users');
 const e=email.trim().toLowerCase(), displayName=name.trim();
 if(displayName.length<2||displayName.length>100)throw new Error('Enter a name between 2 and 100 characters.');
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)||e.length>254)throw new Error('Enter a valid email address.');
 if(password.length<12||password.length>128)throw new Error('Password must be between 12 and 128 characters.');
 await users.createIndex({email:1},{unique:true});
 try{
  await users.insertOne({id:randomBytes(16).toString('hex'),email:e,name:displayName,role:'Auditor',active:true,passwordHash:await bcrypt.hash(password,12),createdAt:new Date()});
 }catch(error){
  if((error as {code?:number}).code===11000)throw new Error('An account with this email already exists.');
  throw error;
 }
}
export async function logout(){const jar=await cookies(), t=jar.get(cookieName)?.value;if(t&&!isDemo())await (await database()).collection('sessions').deleteOne({tokenHash:hash(t)});jar.delete(cookieName)}
