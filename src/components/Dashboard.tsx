"use client";
import { useEffect, useMemo, useState } from "react";
type AnyRow = any;
export default function Dashboard({email,initialTrades,initialReports,initialScans,tradingMode,tradingEnvironment}:{email:string;initialTrades:AnyRow[];initialReports:AnyRow[];initialScans:AnyRow[];tradingMode?:string;tradingEnvironment?:string}) {
  const [trades,setTrades]=useState(initialTrades),[reports,setReports]=useState(initialReports),[scans,setScans]=useState(initialScans);
  const [candidates,setCandidates]=useState<AnyRow[]>([]),[busy,setBusy]=useState(false),[message,setMessage]=useState("");
  const [form,setForm]=useState({symbol:"",name:"",assetType:"CRYPTO",side:"BUY",quantity:"",price:"",fees:"0",notes:""});
  const [wallet,setWallet]=useState<AnyRow[]>([]);
  const [liveConfirmed,setLiveConfirmed]=useState(false);
  useEffect(()=>{
    if(tradingMode==="live"){
      fetch("/api/binance/account")
        .then(async r=>{const d=await r.json();if(r.ok)setWallet(d.balances||[]);else setMessage(d.error);})
        .catch(()=>setMessage("Unable to retrieve Binance account."));
    }
  },[tradingMode]);
  const totals=useMemo(()=>{
    let cash=75,realised=0; const positions=new Map<string,{qty:number;basis:number}>();
    for(const t of trades){const key=t.asset.symbol+":"+t.asset.assetType;const p=positions.get(key)||{qty:0,basis:0};const q=Number(t.quantity),gross=q*Number(t.price),fee=Number(t.fees);
      if(t.side==="BUY"){p.qty+=q;p.basis+=gross+fee;cash-=gross+fee;}
      else {const avg=p.qty?p.basis/p.qty:0;realised+=gross-fee-avg*q;p.qty-=q;p.basis-=avg*q;cash+=gross-fee;}
      positions.set(key,p);
    }
    return {cash,realised,open:[...positions.values()].filter(p=>p.qty>1e-10).length};
  },[trades]);
  async function scan(){setBusy(true);setMessage("");try{const r=await fetch("/api/scan");const d=await r.json();if(!r.ok)throw new Error(d.error);setCandidates(d.crypto);setScans([d.run,...scans]);setMessage("Scan complete. Scores are screening heuristics, not recommendations.");}catch(e:any){setMessage(e.message);}finally{setBusy(false);}}
  async function research(c:AnyRow){setBusy(true);setMessage("");try{const r=await fetch("/api/research",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(c)});const d=await r.json();if(!r.ok)throw new Error(d.error);setReports([d.report,...reports]);setMessage("Research report saved.");}catch(e:any){setMessage(e.message);}finally{setBusy(false);}}
  async function addTrade(e:React.FormEvent){e.preventDefault();setBusy(true);setMessage("");try{const body={...form,quantity:Number(form.quantity),price:Number(form.price),fees:Number(form.fees),confirmed:tradingMode==="live"?liveConfirmed:true,idempotencyKey:tradingMode==="live"?crypto.randomUUID():undefined};const r=await fetch("/api/portfolio",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});const d=await r.json();if(!r.ok)throw new Error(d.error);setTrades([...trades,d.trade]);setMessage(tradingMode==="live"?"Live Binance order submitted.":"Paper trade saved.");setLiveConfirmed(false);setForm({...form,symbol:"",name:"",quantity:"",price:"",notes:""});}catch(e:any){setMessage(e.message);}finally{setBusy(false);}}
  async function logout(){await fetch("/api/auth/logout",{method:"POST"});location.reload();}
  return <main className="shell">
    <header className="top"><div><h1>Autonomous Investment Agent</h1><div className="muted">Signed in as {email} · <b>{tradingMode==="live"?`Live mode (${tradingEnvironment})`:"Paper mode"}</b></div></div><button className="btn secondary" onClick={logout}>Sign out</button></header>
    <div className="panel"><b>{tradingMode==="live"?"Live Binance trading enabled.":"Live trading is disabled; paper mode is active."}</b><p className="muted">{tradingMode==="live"?"Orders are submitted to the configured Binance environment. Withdrawal is never enabled or requested.":"This release records simulated trades without sending real orders."}</p></div>
    {tradingMode==="live"&&<section className="panel"><h2>Binance wallet balances</h2>{wallet.length===0?<p className="muted">No positive balances returned.</p>:<div style={{overflowX:"auto"}}><table className="table"><thead><tr><th>Asset</th><th>Available</th><th>Locked</th></tr></thead><tbody>{wallet.map(b=><tr key={b.asset}><td><b>{b.asset}</b></td><td>{b.free}</td><td>{b.locked}</td></tr>)}</tbody></table></div>}</section>}
    {tradingMode==="live"?<div className="grid">
      <div className="panel"><div className="muted">Trading environment</div><div className="metric">{tradingEnvironment}</div></div>
      <div className="panel"><div className="muted">Wallet assets</div><div className="metric">{wallet.length}</div></div>
    </div>:<div className="grid">
      <div className="panel"><div className="muted">Paper cash balance</div><div className="metric">AED {totals.cash.toFixed(2)}</div></div>
      <div className="panel"><div className="muted">Realised paper P/L</div><div className="metric">AED {totals.realised.toFixed(2)}</div></div>
      <div className="panel"><div className="muted">Open positions</div><div className="metric">{totals.open}</div></div>
      <div className="panel"><div className="muted">Initial experiment capital</div><div className="metric">AED 75</div><small>Paper ledger uses AED. Crypto prices are converted from Binance USD/USDT prices using live USD/AED exchange data.</small></div>
    </div>}
    {message&&<p className={message.toLowerCase().includes("error")?"error":"success"}>{message}</p>}
    <section className="panel"><div className="top"><h2>Market discovery</h2><button className="btn" disabled={busy} onClick={scan}>{busy?"Working…":"Run scan"}</button></div>
      <p className="muted">Binance USDT volume-ranked crypto scan and SEC issuer directory. SEC issuer listings are not live stock prices.</p>
      {candidates.length>0&&<div style={{overflowX:"auto"}}><table className="table"><thead><tr><th>Asset</th><th>AED price</th><th>24h</th><th>24h volume</th><th>Screen</th><th>Action</th></tr></thead><tbody>
        {candidates.slice(0,20).map(c=><tr key={c.id}><td><b>{c.name}</b><br/><small>{c.symbol}</small></td><td>AED {Number(c.priceAed || c.priceUsd).toLocaleString()}</td><td>{c.change24h.toFixed(2)}%</td><td>{(c.volume24h/1e6).toFixed(2)}M</td><td><span className="pill">{c.score}/100</span></td><td><button className="btn secondary" disabled={busy} onClick={()=>research(c)}>Research</button><br/><a href={c.sourceUrl} target="_blank" rel="noreferrer"><small>Binance source</small></a></td></tr>)}
      </tbody></table></div>}
    </section>
    <section className="panel"><h2>{tradingMode==="live"?"Submit Binance Spot order":"Record simulated trade"}</h2><form onSubmit={addTrade}>
      <div className="row">{[["symbol","Ticker / token"],["name","Asset name"],["quantity","Quantity"],["price","Execution price AED"],["fees","Fees AED"]].map(([k,label])=><div className="field" key={k}><label>{label}</label><input required={k!=="fees"} type={["quantity","price","fees"].includes(k)?"number":"text"} step={["quantity","price","fees"].includes(k)?"any":undefined} value={(form as any)[k]} onChange={e=>setForm({...form,[k]:e.target.value})}/></div>)}</div>
      <div className="row" style={{marginTop:12}}><div className="field"><label>Asset type</label><select value={form.assetType} onChange={e=>setForm({...form,assetType:e.target.value})}><option value="CRYPTO">Crypto</option><option value="STOCK" disabled={tradingMode==="live"}>Stock</option></select></div><div className="field"><label>Side</label><select value={form.side} onChange={e=>setForm({...form,side:e.target.value})}><option value="BUY">Buy</option><option value="SELL">Sell</option></select></div><div className="field"><label>Notes</label><input value={form.notes} onChange={e=>setForm({...form,notes:e.target.value})}/></div><button className="btn" disabled={busy} style={{alignSelf:"end"}}>{tradingMode==="live"?"Submit live order":"Save paper trade"}</button></div>
      {tradingMode==="live"&&<label style={{display:"block",marginTop:12}}><input type="checkbox" checked={liveConfirmed} onChange={e=>setLiveConfirmed(e.target.checked)} /> I confirm this is a real Binance order in {tradingEnvironment} mode.</label>}
    </form></section>
    <section className="panel"><h2>Trade ledger</h2>{trades.length===0?<p className="muted">No simulated trades yet.</p>:<div style={{overflowX:"auto"}}><table className="table"><thead><tr><th>Date</th><th>Asset</th><th>Side</th><th>Quantity</th><th>Price</th><th>Fees</th></tr></thead><tbody>{trades.map(t=><tr key={t.id}><td>{new Date(t.executedAt).toLocaleDateString()}</td><td>{t.asset.name} ({t.asset.symbol})</td><td>{t.side}</td><td>{t.quantity}</td><td>AED {t.price}</td><td>AED {t.fees}</td></tr>)}</tbody></table></div>}</section>
    <section className="panel"><h2>Research reports</h2>{reports.length===0?<p className="muted">Run a scan and research a candidate to create a report.</p>:reports.map(r=><details key={r.id}><summary><b>{r.title}</b> · Score {r.score}/100</summary><p>{r.thesis}</p><p><b>Bull:</b> {r.bullCase}</p><p><b>Base:</b> {r.baseCase}</p><p><b>Bear:</b> {r.bearCase}</p><p><b>Risks:</b> {r.risks}</p>{Array.isArray(r.sources)&&r.sources.map((s:any)=><p key={s.url}><a href={s.url} target="_blank" rel="noreferrer">{s.label}</a></p>)}</details>)}</section>
    <section className="panel"><h2>Recent scan runs</h2>{scans.length?scans.map(s=><p key={s.id}>{s.source} · {s.status} · {s.candidates} candidates · {new Date(s.createdAt).toLocaleString()}</p>):<p className="muted">No scans yet.</p>}</section>
  </main>;
}