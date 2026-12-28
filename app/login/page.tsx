'use client';
import {useState} from 'react';
import {ArrowRight,TreePine} from 'lucide-react';

export default function Login(){
 const [email,setEmail]=useState(''),[password,setPassword]=useState(''),[name,setName]=useState(''),[error,setError]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false),[signingUp,setSigningUp]=useState(false);
 async function submit(e:React.FormEvent<HTMLFormElement>){
  e.preventDefault();setBusy(true);setError('');setNotice('');
  try{
   const res=await fetch(signingUp?'/api/signup':'/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(signingUp?{name,email,password}:{email,password})});
   const body=await res.json();if(!res.ok)throw Error(body.error||'Request failed.');
   if(signingUp){setNotice(body.message);setPassword('');}
   else location.href='/';
  }catch(e){setError((e as Error).message)}finally{setBusy(false)}
 }
 function changeMode(next:boolean){setSigningUp(next);setError('');setNotice('');}
 return <main className="login"><div className="login-card"><div className="brand-mark"><TreePine/></div><h1>{signingUp?'Create account':'Welcome back'}</h1><p>{signingUp?'Create a read-only account for Leopard Nest Operations Hub.':'Sign in to Leopard Nest Operations Hub.'}</p><form onSubmit={submit}>
  {signingUp&&<label>Full name<input type="text" autoComplete="name" required minLength={2} maxLength={100} value={name} onChange={e=>setName(e.target.value)}/></label>}
  <label>Email<input type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)}/></label>
  <label>Password<input type="password" autoComplete={signingUp?'new-password':'current-password'} required minLength={signingUp?12:undefined} maxLength={128} value={password} onChange={e=>setPassword(e.target.value)}/>{signingUp&&<small>Use at least 12 characters.</small>}</label>
  {error&&<p role="alert" className="error">{error}</p>}{notice&&<p role="status" className="signup-notice">{notice}</p>}
  <button className="primary" disabled={busy}>{busy?(signingUp?'Creating account…':'Signing in…'):(signingUp?'Create account':'Sign in')}<ArrowRight size={16}/></button>
 </form><div className="signup-prompt"><span>{signingUp?'Already have an account?':'Don’t have an account?'}</span><button type="button" onClick={()=>changeMode(!signingUp)}>{signingUp?'Sign in':'Create account'}</button></div></div></main>
}

