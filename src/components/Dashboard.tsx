"use client";
import { useMemo, useState } from "react";
type AnyRow = any;
export default function Dashboard({email,initialTrades,initialReports,initialScans}:{email:string;initialTrades:AnyRow[];initialReports:AnyRow[];initialScans:AnyRow[]}) {
  const [trades,setTrades]=useState(initialTrades),[reports,setReports]=useState(initialReports),[scans,setScans]=useState(initialScans);
  const [candidates,setCandidates]=useState<AnyRow[]>([]),[busy,setBusy]=useState(false),[message,setMessage]=useState("");
  const [form,setForm]=useState({symbol:"",name:"",assetType:"CRYPTO",side:"BUY",quantity:"",price:"",fees:"0",notes:""});
  const totals=useMemo(()=>{
    let cash=1000,realised=0; const positions=new Map<string,{qty:number;basis:number}>();
    for(const t of trades){const key=t.asset.symbol+":"+t.asset.assetType;const p=positions.get(key)||{qty:0,basis:0};const q=Number(t.quantity),gross=q*Number(t.price),fee=Number(t.fees);
      if(t.side==="BUY"){p.qty+=q;p.basis+=gross+fee;cash-=gross+fee;}
      else {const avg=p.qty?p.basis/p.qty:0;realised+=gross-fee-avg*q;p.qty-=q;p.basis-=avg*q;cash+=gross-fee;}
      positions.set(key,p);
    }
    return {cash,realised,open:[...positions.values()].filter(p=>p.qty>1e-10).length};
  },[trades]);
  async function scan(){setBusy(true);setMessage("");try{const r=await fetch("/api/scan");const d=await r.json();if(!r.ok)throw new Error(d.error);setCandidates(d.crypto);setScans([d.run,...scans]);setMessage("Scan complete. Scores are screening heuristics, not recommendations.");}catch(e:any){setMessage(e.message);}finally{setBusy(false);}}
  async function research(c:AnyRow){setBusy(true);setMessage("");try{const r=await fetch("/api/research",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(c)});const d=await r.json();if(!r.ok)throw new Error(d.error);setReports([d.report,...reports]);setMessage("Research report saved.");}catch(e:any){setMessage(e.message);}finally{setBusy(false);}}
  async function addTrade(e:React.FormEvent){e.preventDefault();setBusy(true);setMessage("");try{const body={...form,quantity:Number(form.quantity),price:Number(form.price),fees:Number(form.fees)};const r=await fetch("/api/portfolio",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});const d=await r.json();if(!r.ok)throw new Error(d.error);setTrades([...trades,d.trade]);setMessage("Paper trade saved.");setForm({...form,symbol:"",name:"",quantity:"",price:"",notes:""});}catch(e:any){setMessage(e.message);}finally{setBusy(false);}}
  async function logout(){await fetch("/api/auth/logout",{method:"POST"});location.reload();}
  return <main className="shell">
    <header className="top"><div><h1>Autonomous Investment Agent</h1><div className="muted">Signed in as {email} · <b>Paper mode only</b></div></div><button className="btn secondary" onClick={logout}>Sign out</button></header>
    <div className="panel"><b>Live trading is disabled in this build.</b><p className="muted">This release researches markets and records simulated trades. It does not connect to a broker or send real orders. Your cash-only restrictions are designed into the order validation layer.</p></div>
    <div className="grid">
      <div className="panel"><div className="muted">Paper cash balance</div><div className="metric">${totals.cash.toFixed(2)}</div></div>
      <div className="panel"><div className="muted">Realised paper P/L</div><div className="metric">${totals.realised.toFixed(2)}</div></div>
      <div className="panel"><div className="muted">Open positions</div><div className="metric">{totals.open}</div></div>
      <div className="panel"><div className="muted">Initial experiment capital</div><div className="metric">₹1,000</div><small>Paper ledger uses USD for example execution prices. FX conversion is not implemented.</small></div>
    </div>
    {message&&<p className={message.toLowerCase().includes("error")?"error":"success"}>{message}</p>}
    <section className="panel"><div className="top"><h2>Market discovery</h2><button className="btn" disabled={busy} onClick={scan}>{busy?"Working…":"Run scan"}</button></div>
      <p className="muted">Binance USDT volume-ranked crypto scan and SEC issuer directory. SEC issuer listings are not live stock prices.</p>
      {candidates.length>0&&<div style={{overflowX:"auto"}}><table className="table"><thead><tr><th>Asset</th><th>USD price</th><th>24h</th><th>24h volume</th><th>Screen</th><th>Action</th></tr></thead><tbody>
        {candidates.slice(0,20).map(c=><tr key={c.id}><td><b>{c.name}</b><br/><small>{c.symbol}</small></td><td>${c.priceUsd.toLocaleString()}</td><td>{c.change24h.toFixed(2)}%</td><td>${(c.volume24h/1e6).toFixed(2)}M</td><td><span className="pill">{c.score}/100</span></td><td><button className="btn secondary" disabled={busy} onClick={()=>research(c)}>Research</button><br/><a href={c.sourceUrl} target="_blank" rel="noreferrer"><small>Binance source</small></a></td></tr>)}
      </tbody></table></div>}
    </section>
    <section className="panel"><h2>Record simulated trade</h2><form onSubmit={addTrade}>
      <div className="row">{[["symbol","Ticker / token"],["name","Asset name"],["quantity","Quantity"],["price","Execution price USD"],["fees","Fees USD"]].map(([k,label])=><div className="field" key={k}><label>{label}</label><input required={k!=="fees"} type={["quantity","price","fees"].includes(k)?"number":"text"} step={["quantity","price","fees"].includes(k)?"any":undefined} value={(form as any)[k]} onChange={e=>setForm({...form,[k]:e.target.value})}/></div>)}</div>
      <div className="row" style={{marginTop:12}}><div className="field"><label>Asset type</label><select value={form.assetType} onChange={e=>setForm({...form,assetType:e.target.value})}><option value="CRYPTO">Crypto</option><option value="STOCK">Stock</option></select></div><div className="field"><label>Side</label><select value={form.side} onChange={e=>setForm({...form,side:e.target.value})}><option value="BUY">Buy</option><option value="SELL">Sell</option></select></div><div className="field"><label>Notes</label><input value={form.notes} onChange={e=>setForm({...form,notes:e.target.value})}/></div><button className="btn" disabled={busy} style={{alignSelf:"end"}}>Save paper trade</button></div>
    </form></section>
    <section className="panel"><h2>Trade ledger</h2>{trades.length===0?<p className="muted">No simulated trades yet.</p>:<div style={{overflowX:"auto"}}><table className="table"><thead><tr><th>Date</th><th>Asset</th><th>Side</th><th>Quantity</th><th>Price</th><th>Fees</th></tr></thead><tbody>{trades.map(t=><tr key={t.id}><td>{new Date(t.executedAt).toLocaleDateString()}</td><td>{t.asset.name} ({t.asset.symbol})</td><td>{t.side}</td><td>{t.quantity}</td><td>${t.price}</td><td>${t.fees}</td></tr>)}</tbody></table></div>}</section>
    <section className="panel"><h2>Research reports</h2>{reports.length===0?<p className="muted">Run a scan and research a candidate to create a report.</p>:reports.map(r=><details key={r.id}><summary><b>{r.title}</b> · Score {r.score}/100</summary><p>{r.thesis}</p><p><b>Bull:</b> {r.bullCase}</p><p><b>Base:</b> {r.baseCase}</p><p><b>Bear:</b> {r.bearCase}</p><p><b>Risks:</b> {r.risks}</p>{Array.isArray(r.sources)&&r.sources.map((s:any)=><p key={s.url}><a href={s.url} target="_blank" rel="noreferrer">{s.label}</a></p>)}</details>)}</section>
    <section className="panel"><h2>Recent scan runs</h2>{scans.length?scans.map(s=><p key={s.id}>{s.source} · {s.status} · {s.candidates} candidates · {new Date(s.createdAt).toLocaleString()}</p>):<p className="muted">No scans yet.</p>}</section>
  </main>;
}