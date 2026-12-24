"use client";
import { useState } from "react";
export default function Login() {
  const [email,setEmail]=useState(""); const [password,setPassword]=useState("");
  const [busy,setBusy]=useState(false); const [error,setError]=useState("");
  async function send(path:string) {
    setBusy(true); setError("");
    try {
      const res=await fetch(path,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({email,password})});
      const data=await res.json(); if(!res.ok) throw new Error(data.error||"Request failed");
      location.reload();
    } catch(e:any) { setError(e.message); } finally { setBusy(false); }
  }
  return <main className="shell" style={{maxWidth:470,paddingTop:65}}>
    <h1>Autonomous Investment Agent</h1><p className="muted">Private research workspace · paper trading only</p>
    <div className="panel"><div className="field"><label>Email</label><input type="email" autoComplete="username" value={email} onChange={e=>setEmail(e.target.value)}/></div>
    <div className="field" style={{marginTop:12}}><label>Password (minimum 16 characters for first setup)</label><input type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)}/></div>
    {error&&<p className="error">{error}</p>}<div className="row" style={{marginTop:16}}>
      <button className="btn" disabled={busy} onClick={()=>send("/api/auth/login")}>Sign in</button>
      <button className="btn secondary" disabled={busy} onClick={()=>send("/api/auth/bootstrap")}>Create first admin</button>
    </div><small>First admin creation is one-time and must match the server environment variables.</small></div>
  </main>;
}