import {cookies} from 'next/headers';import {randomBytes,createHash,timingSafeEqual} from 'node:crypto';import {database,isDemo,runInTransaction} from './store';import {Actor,Role} from './domain';import bcrypt from 'bcryptjs';
const hash=(v:string)=>createHash('sha256').update(v).digest('hex');
const cookieName='ln_session';
export class LoginError extends Error{
 constructor(message:string,readonly status:number){super(message)}
}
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
 if(n>=8)throw new LoginError('Too many attempts. Try again in 15 minutes.',429);
 await attempts.insertOne({email:e,at:now});const user=await db.collection('users').findOne({email:e,active:true});
 if(!user||!await bcrypt.compare(password,user.passwordHash))throw new LoginError('Invalid email or password.',401);
 const token=randomBytes(32).toString('hex'),expiresAt=new Date(Date.now()+8*60*60*1000);
 await db.collection('sessions').insertOne({tokenHash:hash(token),userId:user.id,expiresAt});
 (await cookies()).set(cookieName,token,{httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'strict',expires:expiresAt,path:'/'});
 await attempts.deleteMany({email:e});
}
export async function signup(name:string,email:string,password:string){
 if(isDemo())throw new Error('Account registration is available after connecting the live user database.');
 const {e,displayName}=validateSignup(name,email,password),db=await database(),users=db.collection('users');
 await users.createIndex({email:1},{unique:true});
 try{
  await users.insertOne({id:randomBytes(16).toString('hex'),email:e,name:displayName,role:'Auditor',active:true,passwordHash:await bcrypt.hash(password,12),createdAt:new Date()});
 }catch(error){
  if((error as {code?:number}).code===11000)throw new Error('An account with this email already exists.');
  throw error;
 }
}
function validateSignup(name:string,email:string,password:string){
 const e=email.trim().toLowerCase(),displayName=name.trim();
 if(displayName.length<2||displayName.length>100)throw new Error('Enter a name between 2 and 100 characters.');
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)||e.length>254)throw new Error('Enter a valid email address.');
 if(password.length<12||password.length>128)throw new Error('Password must be between 12 and 128 characters.');
 return {e,displayName};
}
export async function adminSignupStatus():Promise<'available'|'not-configured'|'already-completed'>{
 const setupKey=process.env.ADMIN_SETUP_KEY;
 if(isDemo()||!setupKey||setupKey.length<32)return 'not-configured';
 const db=await database();
 if(await db.collection('users').findOne({role:'Admin'})||await db.collection<{_id:string;createdAt:Date}>('adminSetup').findOne({_id:'initial-admin'}))return 'already-completed';
 return 'available';
}
export async function signupAdmin(name:string,email:string,password:string,setupKey:string){
 if(isDemo())throw new Error('Administrator setup is available after connecting the live user database.');
 const expected=process.env.ADMIN_SETUP_KEY;
 if(!expected||expected.length<32)throw new Error('Administrator setup is not enabled. Configure ADMIN_SETUP_KEY in the deployment environment.');
 const actualBytes=Buffer.from(setupKey),expectedBytes=Buffer.from(expected);
 if(actualBytes.length!==expectedBytes.length||!timingSafeEqual(actualBytes,expectedBytes))throw new Error('Invalid administrator setup key.');
 const {e,displayName}=validateSignup(name,email,password),db=await database(),users=db.collection('users');
 await users.createIndex({email:1},{unique:true});
 try{
  await runInTransaction(async(db,session)=>{
   const users=db.collection('users');
   if(await users.findOne({role:'Admin'},{session}))throw new Error('An administrator account already exists.');
   await db.collection<{_id:string;createdAt:Date}>('adminSetup').insertOne({_id:'initial-admin',createdAt:new Date()},{session});
   await users.insertOne({id:randomBytes(16).toString('hex'),email:e,name:displayName,role:'Admin',active:true,passwordHash:await bcrypt.hash(password,12),createdAt:new Date()},{session});
  });
 }catch(error){
  if((error as {code?:number}).code===11000){
   if(await db.collection('users').findOne({role:'Admin'})||await db.collection<{_id:string;createdAt:Date}>('adminSetup').findOne({_id:'initial-admin'}))throw new Error('Administrator setup has already been completed.');
   throw new Error('An account with this email already exists.');
  }
  throw error;
 }
}
export async function createBranchManagerInvite(adminId:string){
 const token=randomBytes(32).toString('hex'),createdAt=new Date(),expiresAt=new Date(createdAt.getTime()+7*24*60*60*1000);
 const db=await database();
 await db.collection('branchManagerInvites').insertOne({tokenHash:hash(token),createdBy:adminId,createdAt,expiresAt,usedAt:null});
 return {token,expiresAt:expiresAt.toISOString()};
}
export async function signupBranchManager(name:string,email:string,password:string,inviteToken:string){
 if(isDemo())throw new Error('Branch Manager signup is available after connecting the live user database.');
 if(inviteToken.length<32||inviteToken.length>256)throw new Error('Enter a valid Branch Manager invitation.');
 const {e,displayName}=validateSignup(name,email,password),db=await database(),users=db.collection('users');
 await users.createIndex({email:1},{unique:true});
 try{
  await runInTransaction(async(db,session)=>{
   const now=new Date(),invites=db.collection('branchManagerInvites');
   const invite=await invites.findOne({tokenHash:hash(inviteToken),usedAt:null,expiresAt:{$gt:now}},{session});
   if(!invite)throw new Error('This Branch Manager invitation is invalid, expired, or already used.');
   const consumed=await invites.updateOne({_id:invite._id,usedAt:null,expiresAt:{$gt:now}},{$set:{usedAt:now}},{session});
   if(consumed.modifiedCount!==1)throw new Error('This Branch Manager invitation has already been used.');
   await users.insertOne({id:randomBytes(16).toString('hex'),email:e,name:displayName,role:'BranchManager',active:true,passwordHash:await bcrypt.hash(password,12),createdAt:now},{session});
  });
 }catch(error){
  if((error as {code?:number}).code===11000)throw new Error('An account with this email already exists.');
  throw error;
 }
}
export async function logout(){const jar=await cookies(), t=jar.get(cookieName)?.value;if(t&&!isDemo())await (await database()).collection('sessions').deleteOne({tokenHash:hash(t)});jar.delete(cookieName)}
