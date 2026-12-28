'use client';
import {useEffect,useState} from 'react';
import {ArrowRight,TreePine} from 'lucide-react';

export default function Login(){
 const [email,setEmail]=useState(''),[password,setPassword]=useState(''),[name,setName]=useState(''),[setupKey,setSetupKey]=useState(''),[error,setError]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false),[signingUp,setSigningUp]=useState(false),[signupAsAdmin,setSignupAsAdmin]=useState(false),[adminSetupAvailable,setAdminSetupAvailable]=useState(false),[adminSetupCheckFailed,setAdminSetupCheckFailed]=useState(false);
 useEffect(()=>{fetch('/api/admin-signup').then(async res=>{if(!res.ok)throw new Error('Unable to check administrator setup.');return res.json()}).then(body=>setAdminSetupAvailable(body.available===true)).catch(()=>setAdminSetupCheckFailed(true))},[]);
 async function submit(e:React.FormEvent<HTMLFormElement>){
  e.preventDefault();setBusy(true);setError('');setNotice('');
  try{
   const url=signingUp?(signupAsAdmin?'/api/admin-signup':'/api/signup'):'/api/login';
   const payload=signingUp?(signupAsAdmin?{name,email,password,setupKey}:{name,email,password}):{email,password};
   const res=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
   const body=await res.json();if(!res.ok)throw Error(body.error||'Request failed.');
   if(signingUp){setNotice(body.message);setPassword('');setSetupKey('');if(signupAsAdmin){setAdminSetupAvailable(false);setSignupAsAdmin(false)}}
   else location.href='/';
  }catch(e){setError((e as Error).message)}finally{setBusy(false)}
 }
 function changeMode(next:boolean){setSigningUp(next);setSignupAsAdmin(false);setSetupKey('');setError('');setNotice('');}
 function selectSignupRole(admin:boolean){setSignupAsAdmin(admin);setSetupKey('');setError('');setNotice('');}
 return <main className="login"><div className="login-card"><div className="brand-mark"><TreePine/></div><h1>{signingUp?(signupAsAdmin?'Create admin account':'Create user account'):'Welcome back'}</h1><p>{signingUp?(signupAsAdmin?'Complete the one-time administrator setup.':'Create a read-only user account for Leopard Nest Operations Hub.'):'Sign in to Leopard Nest Operations Hub.'}</p>{signingUp&&<><div className="signup-role" aria-label="Account type"><span className="signup-role-label">Choose account type</span><button type="button" className={!signupAsAdmin?'selected':''} aria-pressed={!signupAsAdmin} onClick={()=>selectSignupRole(false)}><strong>User</strong><small>Read-only access</small></button><button type="button" className={signupAsAdmin?'selected':''} aria-pressed={signupAsAdmin} disabled={!adminSetupAvailable||adminSetupCheckFailed} onClick={()=>selectSignupRole(true)}><strong>Admin</strong><small>{adminSetupAvailable?'Initial administrator setup':'Setup unavailable'}</small></button></div>{!adminSetupAvailable&&!adminSetupCheckFailed&&<p role="status" className="signup-status">Admin setup is disabled or already completed.</p>}{adminSetupCheckFailed&&<p role="status" className="signup-status">Administrator setup availability could not be checked. Refresh the page to try again.</p>}</>}<form onSubmit={submit}>
  {signingUp&&<label>Full name<input type="text" autoComplete="name" required minLength={2} maxLength={100} value={name} onChange={e=>setName(e.target.value)}/></label>}
  <label>Email<input type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)}/></label>
  <label>Password<input type="password" autoComplete={signingUp?'new-password':'current-password'} required minLength={signingUp?12:undefined} maxLength={128} value={password} onChange={e=>setPassword(e.target.value)}/>{signingUp&&<small>Use at least 12 characters.</small>}</label>
  {signingUp&&signupAsAdmin&&<label>Administrator setup key<input type="password" autoComplete="off" required minLength={32} maxLength={256} value={setupKey} onChange={e=>setSetupKey(e.target.value)}/><small>Use the ADMIN_SETUP_KEY configured in Vercel.</small></label>}
  {error&&<p role="alert" className="error">{error}</p>}{notice&&<p role="status" className="signup-notice">{notice}</p>}
  <button className="primary" disabled={busy}>{busy?(signingUp?'Creating account…':'Signing in…'):(signingUp?(signupAsAdmin?'Create administrator account':'Create account'):'Sign in')}<ArrowRight size={16}/></button>
 </form><div className="signup-prompt"><span>{signingUp?'Already have an account?':'Don’t have an account?'}</span><button type="button" onClick={()=>changeMode(!signingUp)}>{signingUp?'Sign in':'Create account'}</button></div></div></main>
}

