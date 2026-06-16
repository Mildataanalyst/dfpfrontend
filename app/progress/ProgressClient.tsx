'use client';

import { useMemo, useState } from 'react';
import { PM_PROFILES, DEFAULT_DASHBOARD_DATA } from '@/lib/progressData';
import { openSafeExternalUrl } from '@/lib/urlSafety';

type DashboardData = any;
function num(v:any){ const n=Number(v); return Number.isFinite(n)?n:0; }
function csvParse(text:string){
  const rows:string[][]=[]; let row:string[]=[]; let cell=''; let q=false;
  for(let i=0;i<text.length;i++){ const c=text[i], n=text[i+1]; if(q){ if(c==='"'&&n==='"'){cell+='"';i++;} else if(c==='"'){q=false;} else cell+=c; } else { if(c==='"')q=true; else if(c===','){row.push(cell);cell='';} else if(c==='\n'){row.push(cell); rows.push(row); row=[]; cell='';} else if(c==='\r'){} else cell+=c; }}
  if(cell || row.length){ row.push(cell); rows.push(row); }
  const header=(rows.shift()||[]).map(h=>h.trim());
  return rows.filter(r=>r.some(x=>String(x).trim())).map(r=>Object.fromEntries(header.map((h,i)=>[h,(r[i]||'').trim()])));
}
function download(name:string,text:string){ const a=document.createElement('a'); a.href=URL.createObjectURL(new Blob([text],{type:'text/csv'})); a.download=name; a.click(); URL.revokeObjectURL(a.href); }
const emptyData = JSON.parse(JSON.stringify(DEFAULT_DASHBOARD_DATA));

export default function ProgressClient({ initialData }: { initialData: DashboardData }){
  const [data,setData]=useState<DashboardData>(initialData || emptyData);
  const [view,setView]=useState<'team'|'people'>('team');
  const [admin,setAdmin]=useState(false);
  const [aboutOpen,setAboutOpen]=useState<Record<string,boolean>>({});
  const [teamRows,setTeamRows]=useState<any[]>([]);
  const [pmRows,setPmRows]=useState<any[]>([]);
  const [fastestFirst,setFastestFirst]=useState(data?.recognition?.fastestFirst || '');
  const [fastestSecond,setFastestSecond]=useState(data?.recognition?.fastestSecond || '');
  const [sheetLink,setSheetLink]=useState(data?.sheetLink || '');
  const [password,setPassword]=useState('');
  const [ok,setOk]=useState('');
  const funnel = data?.funnel || {};
  const pmStats = data?.pmStats || {};
  function buildData(){
    const f={repositoryOutput:0,firstReviewed:0,firstYes:0,secondReviewed:0,secondYes:0,finalShortlist:0};
    for(const r of teamRows){ const key=String(r.metric||r.Metric||r.key||r.Key||'').trim(); const val=num(r.value||r.Value); if(key in f) (f as any)[key]=val; }
    const pStats:any={};
    for(const r of pmRows){ const pm=r.program_manager||r['Program Manager']||r.pm_name||r.PM||r.Name||r.name; if(!pm) continue; const stage=String(r.stage||r.Stage||'').toLowerCase(); pStats[pm]=pStats[pm]||{assigned:0,reviewed:0,yes:0,secondReviewed:0,secondYes:0}; if(stage.includes('second')){ pStats[pm].secondReviewed += num(r.total_reviewed||r.reviewed||r.Reviewed); pStats[pm].secondYes += num(r.total_yes||r.yes||r.Yes); } else { pStats[pm].assigned += num(r.total_assigned||r.assigned||r.Assigned); pStats[pm].reviewed += num(r.total_reviewed||r.reviewed||r.Reviewed); pStats[pm].yes += num(r.total_yes||r.yes||r.Yes); } }
    return { lastUpdated:new Date().toLocaleString('en-IN',{dateStyle:'medium',timeStyle:'short'}), sheetLink, recognition:{fastestFirst,fastestSecond}, funnel:f, pmStats:pStats };
  }
  function apply(){ const next=buildData(); setData(next); setOk('Applied locally. Publish to everyone when ready.'); }
  async function publish(){ const next=buildData(); setOk('Publishing…'); try{ const res=await fetch('/api/update',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({password,data:next})}); const text=await res.text(); let json:any; try{json=JSON.parse(text);}catch{setOk('Server did not return JSON: '+text.slice(0,100)); return;} if(!res.ok||!json.ok){setOk(json.error||('Server said '+res.status));return;} setData(next); setOk('Published to everyone.'); }catch(err:any){setOk(err?.message||'Publish failed.');}}
  const stages=[['repositoryOutput','Repository output','accent'],['firstReviewed','First shortlist reviewed',''],['firstYes','First shortlist yes','win'],['secondReviewed','Second shortlist reviewed',''],['secondYes','Second shortlist yes','win'],['finalShortlist','Final shortlist','link']];
  return <div className="progress-page">
    <header className="top"><div className="wrap topin"><div className="brand"><b>DFP</b><span className="dot">·</span><span className="v">2.0</span></div><a className="homelink" href="/">Home</a></div></header>
    <main className="wrap"><section className="hero"><span className="eyebrow">For internal use only</span><h1>Pilot progress</h1><p className="updated">Last updated <b>{data?.lastUpdated || '—'}</b></p>{data?._dashboardWarning && <div className="errbox show" style={{marginTop:16}}>{data._dashboardWarning}</div>}<div className="tabs"><button className={view==='team'?'tab active':'tab'} onClick={()=>setView('team')}>Team overview</button><button className={view==='people'?'tab active':'tab'} onClick={()=>setView('people')}>The people</button></div></section>
    <section className="section">
      <div className={view==='team'?'view active':'view'}><p className="blockhdr">Progress funnel</p><div className="funnel">{stages.map(([key,label,cls])=><div key={key} className={'stage '+cls} onClick={()=>key==='finalShortlist'&&data?.sheetLink&&openSafeExternalUrl(data.sheetLink)}><div className="n">{num(funnel[key])}</div><div className="l">{label}</div>{key==='finalShortlist'&&<div className={data?.sheetLink?'go':'go off'}>{data?.sheetLink?'Final shortlist ↗':'No sheet link'}</div>}</div>)}</div><p className="blockhdr" style={{marginTop:40}}>Fastest reviewer</p><div className="reco"><div className="recocard"><span className="reco-dot"/><div><div className="reco-l">First shortlist first</div><div className="reco-name">{data?.recognition?.fastestFirst || '—'}</div></div></div><div className="recocard second"><span className="reco-dot"/><div><div className="reco-l">Second shortlist first</div><div className="reco-name">{data?.recognition?.fastestSecond || '—'}</div></div></div></div></div>
      <div className={view==='people'?'view active':'view'}><div className="pmgrid">{(PM_PROFILES as unknown as any[]).map(pm=>{ const st=pmStats[pm.name]||{}; return <div className="pmcard" key={pm.name}><div className="name">{pm.name}</div><div className="pmstats"><div className="stat"><div className="v">{num(st.assigned)}</div><div className="k">Assigned</div></div><div className="stat"><div className="v">{num(st.reviewed)}</div><div className="k">Reviewed</div></div><div className="stat"><div className="v g">{num(st.yes)}</div><div className="k">Yes</div></div><div className="stat"><div className="v">{num(st.secondReviewed)}</div><div className="k">Second reviewed</div></div><div className="stat"><div className="v g">{num(st.secondYes)}</div><div className="k">Second yes</div></div></div><button className="aboutbtn" onClick={()=>setAboutOpen(o=>({...o,[pm.name]:!o[pm.name]}))}>About PM</button><div className="aboutpanel" hidden={!aboutOpen[pm.name]}><img src={pm.img} alt={pm.name}/><div><div className="tag">{pm.tagline}</div><div className="role">{pm.role}</div><p className="about">{pm.about}</p></div></div></div>})}</div></div>
    </section><footer className="foot"><span>For internal use only</span></footer></main>
    <button className="gear" onClick={()=>setAdmin(true)} title="Edit">⚙</button><div className={admin?'scrim open':'scrim'} onClick={()=>setAdmin(false)}/><aside className={admin?'admin open':'admin'}><div className="ahead"><h3>Update dashboard</h3><button className="x" onClick={()=>setAdmin(false)}>×</button></div><div className="abody"><p className="ahint">Upload the two CSVs, type the two recognition names and sheet link, then publish. The deployed app saves this server-side.</p><div className="arow"><label>Team CSV → fills the funnel</label><div className="uprow"><label className="filebtn">Choose Team CSV<input type="file" accept=".csv" hidden onChange={async e=>{const f=e.target.files?.[0]; if(f){setTeamRows(csvParse(await f.text())); setOk('Team CSV loaded.')}}}/></label><span className="samplink" onClick={()=>download('team_sample.csv','metric,value\nrepositoryOutput,1000\nfirstReviewed,620\nfirstYes,280\nsecondReviewed,140\nsecondYes,90\nfinalShortlist,35\n')}>download sample</span></div></div><div className="arow"><label>PM CSV → fills each reviewer&apos;s numbers</label><div className="uprow"><label className="filebtn">Choose PM CSV<input type="file" accept=".csv" hidden onChange={async e=>{const f=e.target.files?.[0]; if(f){setPmRows(csvParse(await f.text())); setOk('PM CSV loaded.')}}}/></label><span className="samplink" onClick={()=>download('pm_sample.csv','program_manager,stage,total_assigned,total_reviewed,total_pending,total_yes\nMilan,First Shortlist,143,110,33,42\nAvika,Second Shortlist,42,30,12,18\n')}>download sample</span></div></div><div className="arow"><label>Fastest first shortlist</label><input type="text" value={fastestFirst} onChange={e=>setFastestFirst(e.target.value)} placeholder="e.g. Avika"/></div><div className="arow"><label>Fastest second shortlist</label><input type="text" value={fastestSecond} onChange={e=>setFastestSecond(e.target.value)} placeholder="e.g. Ipshita"/></div><div className="arow"><label>Master sheet link</label><input type="text" value={sheetLink} onChange={e=>setSheetLink(e.target.value)} placeholder="https://docs.google.com/..."/></div><div className="arow"><label>Upload password</label><input type="password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="ADMIN_PASSWORD set in Vercel"/></div><div className="ok">{ok}</div></div><div className="afoot"><button className="btn apply" onClick={apply}>Apply</button><button className="btn save" onClick={publish}>↑ Publish to everyone</button></div></aside>
  </div>
}
