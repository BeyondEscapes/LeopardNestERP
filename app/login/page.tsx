'use client';
import {useEffect,useState} from 'react';
import {ArrowRight,TreePine} from 'lucide-react';

export default function Login(){
 const [email,setEmail]=useState(''),[password,setPassword]=useState(''),[name,setName]=useState(''),[setupKey,setSetupKey]=useState(''),[error,setError]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false),[signingUp,setSigningUp]=useState(false),[signupAsAdmin,setSignupAsAdmin]=useState(false),[adminSetupStatus,setAdminSetupStatus]=useState<'checking'|'available'|'not-configured'|'already-completed'|'error'>('checking');
 useEffect(()=>{fetch('/api/admin-signup').then(async res=>{if(!res.ok)throw new Error('Unable to check administrator setup.');return res.json()}).then(body=>setAdminSetupStatus(body.status==='available'||body.status==='already-completed'?body.status:'not-configured')).catch(()=>setAdminSetupStatus('error'))},[]);
 async function submit(e:React.FormEvent<HTMLFormElement>){
  e.preventDefault();setBusy(true);setError('');setNotice('');
  try{
   const url=signingUp?(signupAsAdmin?'/api/admin-signup':'/api/signup'):'/api/login';
   const payload=signingUp?(signupAsAdmin?{name,email,password,setupKey}:{name,email,password}):{email,password};
   const res=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
   const body=await res.json();if(!res.ok)throw Error(body.error||'Request failed.');
   if(signingUp){setNotice(body.message);setPassword('');setSetupKey('');if(signupAsAdmin){setAdminSetupStatus('already-completed');setSignupAsAdmin(false)}}
   else location.href='/';
  }catch(e){setError((e as Error).message)}finally{setBusy(false)}
 }
 function changeMode(next:boolean){setSigningUp(next);setSignupAsAdmin(false);setSetupKey('');setError('');setNotice('');}
 function selectSignupRole(admin:boolean){setSignupAsAdmin(admin);setSetupKey('');setError('');setNotice('');}
 return <main className="login"><div className="login-card"><div className="brand-mark"><TreePine/></div><h1>{signingUp?(signupAsAdmin?'Create admin account':'Create user account'):'Welcome back'}</h1><p>{signingUp?(signupAsAdmin?'Complete the one-time administrator setup.':'Create a read-only user account for Leopard Nest Operations Hub.'):'Sign in to Leopard Nest Operations Hub.'}</p>{signingUp&&<><div className="signup-role" aria-label="Account type"><span className="signup-role-label">Choose account type</span><button type="button" className={!signupAsAdmin?'selected':''} aria-pressed={!signupAsAdmin} onClick={()=>selectSignupRole(false)}><strong>User</strong><small>Read-only access</small></button><button type="button" className={signupAsAdmin?'selected':''} aria-pressed={signupAsAdmin} disabled={adminSetupStatus!=='available'} onClick={()=>selectSignupRole(true)}><strong>Admin</strong><small>{adminSetupStatus==='available'?'Initial administrator setup':adminSetupStatus==='checking'?'Checking setup…':adminSetupStatus==='error'?'Check unavailable':adminSetupStatus==='already-completed'?'Already set up':'Setup unavailable'}</small></button></div>{adminSetupStatus==='not-configured'&&<p role="status" className="signup-status">To enable Admin signup, add ADMIN_SETUP_KEY (32+ characters) to Vercel Environment Variables and redeploy.</p>}{adminSetupStatus==='already-completed'&&<p role="status" className="signup-status">An Admin account already exists. Sign in with it, or use the secure setup script if you need to provision another.</p>}{adminSetupStatus==='error'&&<p role="status" className="signup-status">Could not check Admin setup. Verify the deployment’s MongoDB connection and refresh.</p>}</>}<form onSubmit={submit}>
  {signingUp&&<label>Full name<input type="text" autoComplete="name" required minLength={2} maxLength={100} value={name} onChange={e=>setName(e.target.value)}/></label>}
  <label>Email<input type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)}/></label>
  <label>Password<input type="password" autoComplete={signingUp?'new-password':'current-password'} required minLength={signingUp?12:undefined} maxLength={128} value={password} onChange={e=>setPassword(e.target.value)}/>{signingUp&&<small>Use at least 12 characters.</small>}</label>
  {signingUp&&signupAsAdmin&&<label>Administrator setup key<input type="password" autoComplete="off" required minLength={32} maxLength={256} value={setupKey} onChange={e=>setSetupKey(e.target.value)}/><small>Use the ADMIN_SETUP_KEY configured in Vercel.</small></label>}
  {error&&<p role="alert" className="error">{error}</p>}{notice&&<p role="status" className="signup-notice">{notice}</p>}
  <button className="primary" disabled={busy}>{busy?(signingUp?'Creating account…':'Signing in…'):(signingUp?(signupAsAdmin?'Create administrator account':'Create account'):'Sign in')}<ArrowRight size={16}/></button>
 </form><div className="signup-prompt"><span>{signingUp?'Already have an account?':'Don’t have an account?'}</span><button type="button" onClick={()=>changeMode(!signingUp)}>{signingUp?'Sign in':'Create account'}</button></div></div></main>
}

