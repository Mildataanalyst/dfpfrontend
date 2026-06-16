'use client';

import { useEffect, useRef, useState } from 'react';
import Header from '@/components/Header';
import { safeExternalUrl } from '@/lib/urlSafety';

type AnyRow = Record<string, any>;
type SafeResponse = { ok: boolean; status: number; data: any; error: string | null };
const BACKEND = (process.env.NEXT_PUBLIC_BACKEND_URL || '').replace(/\/+$/, '');
const BACKEND_CONFIG_ERROR = 'Backend URL is not configured. Add NEXT_PUBLIC_BACKEND_URL in Vercel Settings → Environment Variables, then redeploy.';
const POLL_MS = 2500;

const districtsByState: Record<string,string[]> = {
  Karnataka: ['Bengaluru Urban','Belagavi','Kalaburagi','Mysuru','Raichur','Ballari','Tumakuru','Kolar','Dharwad','Vijayapura','Chikkaballapur','Dakshina Kannada'],
  Maharashtra: ['Mumbai','Pune','Nagpur','Nashik','Aurangabad'],
  'Tamil Nadu': ['Chennai','Coimbatore','Madurai','Tiruchirappalli','Salem'],
  Telangana: ['Hyderabad','Warangal','Karimnagar'],
  'Andhra Pradesh': ['Anantapur','Visakhapatnam','Guntur','Vijayawada']
};
function field(row:AnyRow,...keys:string[]){for(const k of keys) if(row?.[k]!==undefined && row?.[k]!==null && row?.[k] !== '') return row[k]; return '';}
async function safeJSON(url:string, opts?:RequestInit):Promise<SafeResponse>{
  if(!BACKEND) return {ok:false,status:0,data:null,error:BACKEND_CONFIG_ERROR};
  try{const res=await fetch(url,opts); const text=await res.text(); let data=null; try{data=JSON.parse(text);}catch{return {ok:false,status:res.status,data:null,error:'Server did not return JSON' + (text ? ' — '+text.slice(0,120):'')}} return {ok:res.ok,status:res.status,data,error:res.ok?null:'Server error '+res.status};}
  catch(err:any){return {ok:false,status:0,data:null,error:'Could not reach the server — '+(err?.message||'network error')}}
}
function Metric({label,value}:{label:string,value:any}){return <div className="metric"><div className="v">{value ?? '—'}</div><div className="k">{label}</div></div>}
function downloadUrl(runId:string,kind:string){return BACKEND ? `${BACKEND}/story/export/${encodeURIComponent(runId)}/${kind}` : '#'}

function statusText(data:any){return String(data?.run_status || data?.process_state || data?.stage || '').toLowerCase();}
function isFailureStatus(data:any){return ['error','failed','cancelled','canceled'].includes(statusText(data));}
function isTerminalStatus(data:any){return ['complete','completed','done','finished','success','succeeded'].includes(statusText(data));}
function storyResultsReady(data:any){
  const stage=String(data?.stage || '').toLowerCase();
  const stories=Array.isArray(data?.stories) ? data.stories : (Array.isArray(data?.rows) ? data.rows : []);
  const downloads=data?.downloads || {};
  return stage === 'results_ready' || stories.length > 0 || !!downloads.story_csv || !!downloads.stories;
}
function ExternalLink({ value, children }: { value: unknown; children: React.ReactNode }) {
  const url = safeExternalUrl(value);
  if (!url) return <>—</>;
  return <a href={url} target="_blank" rel="noopener noreferrer">{children}</a>;
}

export default function StoryDiscoveryPage(){
  const [state,setState]=useState('');
  const [district,setDistrict]=useState('');
  const [runId,setRunId]=useState<string|null>(null);
  const [polling,setPolling]=useState(false);
  const [status,setStatus]=useState<any>(null);
  const [results,setResults]=useState<any>(null);
  const [error,setError]=useState('');
  const [starting,setStarting]=useState(false);
  const timerRef=useRef<any>(null);
  const finalRetryRef=useRef(0);
  const districts = state ? districtsByState[state] || [] : [];

  async function startRun(){
    setError('');
    if(!BACKEND){ setError(BACKEND_CONFIG_ERROR); return; } setStatus(null); setResults(null); finalRetryRef.current = 0;
    if(!state || !district){setError('Pick a state and district first.'); return;}
    setStarting(true);
    const url=`${BACKEND}/story/start?state=${encodeURIComponent(state)}&district=${encodeURIComponent(district)}`;
    const r=await safeJSON(url,{method:'POST'});
    setStarting(false);
    if(!r.ok || !r.data){setError(r.error||'Could not start the run.'); return;}
    const id=r.data.run_id || r.data.runId || r.data?.data?.run_id;
    if(!id){setError('The server did not return a run id.'); return;}
    setRunId(id); setPolling(true);
  }
  async function cancelRun(){ if(!BACKEND){ setError(BACKEND_CONFIG_ERROR); return; } if(!runId) return; await safeJSON(`${BACKEND}/story/cancel/${encodeURIComponent(runId)}`,{method:'POST'}); setPolling(false); if(timerRef.current) clearTimeout(timerRef.current); }

  useEffect(()=>{
    if(!polling || !runId) return;
    let stopped=false;
    async function tick(){
      if(stopped || !runId) return;
      const s=await safeJSON(`${BACKEND}/story/status/${encodeURIComponent(runId)}`);
      if(s.ok && s.data) setStatus(s.data); else if(s.error) setError(s.error);
      const rr=await safeJSON(`${BACKEND}/story/results/${encodeURIComponent(runId)}`);
      if(rr.ok && rr.data) {
        setResults(rr.data);
        if(storyResultsReady(rr.data)){setPolling(false); finalRetryRef.current = 0; return;}
      }
      if(isFailureStatus(s.data)){setPolling(false); finalRetryRef.current = 0; return;}
      if(isTerminalStatus(s.data)){
        finalRetryRef.current += 1;
        if(finalRetryRef.current >= 5){
          setPolling(false);
          setError('Run finished, but final story results were not ready yet. Refresh this page or try the export button once available.');
          return;
        }
      } else {
        finalRetryRef.current = 0;
      }
      timerRef.current=setTimeout(tick,POLL_MS);
    }
    tick(); return ()=>{stopped=true; if(timerRef.current) clearTimeout(timerRef.current)};
  },[polling,runId]);

  const stories:AnyRow[]=results?.stories || results?.rows || [];
  const liveRows:AnyRow[]=results?.live_rows || [];
  const downloads=results?.downloads || status?.downloads || {};
  const current=status?.current_search || status?.current_url || status?.current_item || status?.stage || 'Waiting to start';

  return <>
    <Header active="story" />
    <main className="wrap story-page">
      <section className="hero"><div className="hero-card"><div className="eyebrow">Story Discovery Module</div><h1><span className="title-line">Trace Every</span><span className="title-line red">Story</span></h1><p className="lead">Pick a district. Story Discovery finds public transformation stories and traces each one back to the NGO behind it.</p></div></section>
      <section className="section">
        <div className="panel">
          <div className="controls">
            <div className="ctrl"><label>State</label><select value={state} onChange={e=>{setState(e.target.value); setDistrict('')}}><option value="">Select state</option>{Object.keys(districtsByState).map(s=><option key={s} value={s}>{s}</option>)}</select></div>
            <div className="ctrl"><label>District</label><select value={district} disabled={!state} onChange={e=>setDistrict(e.target.value)}><option value="">Select district</option>{districts.map(d=><option key={d} value={d}>{d}</option>)}</select></div>
            <button className="btn red" disabled={!state || !district || starting || polling} onClick={startRun}>{starting ? 'Starting…' : 'Find stories'}</button>
            {runId && polling && <button className="stopbtn" onClick={cancelRun}>Stop run safely</button>}
          </div>
          {error && <div className="errbox show">{error}</div>}
        </div>
        <div className={status || polling ? 'statuspanel show' : 'statuspanel'}><div className="statline"><span className="pulse"/><span className="stage-txt">{status?.stage || (polling ? 'Starting…' : 'Waiting')}</span></div><div className="current-txt">{current}</div><div className="metrics"><Metric label="District" value={district || '—'}/><Metric label="Queries" value={status?.processed ?? 0}/><Metric label="Total" value={status?.total ?? '—'}/><Metric label="Links" value={status?.links_found ?? '—'}/><Metric label="Stories" value={status?.stories_found ?? stories.length ?? '—'}/></div></div>
        {runId && <div className="downloads"><a className={downloads.story_csv||downloads.stories?'download ready':'download'} href={downloadUrl(runId,'stories')}>Story CSV</a><a className={downloads.audit?'download ready':'download'} href={downloadUrl(runId,'audit')}>Audit CSV</a><a className={downloads.errors?'download ready':'download'} href={downloadUrl(runId,'errors')}>Error Log</a></div>}
        {!!liveRows.length && <div className="tablewrap show"><div className="tablehead"><span className="tt">Live search progress</span><span className="tt">{liveRows.length} rows</span></div><div className="scroll"><table><thead><tr><th>Query</th><th>Status</th><th>URL</th><th>Note</th></tr></thead><tbody>{liveRows.map((r,i)=><tr key={i}><td>{field(r,'query','Query')}</td><td>{field(r,'status','Status')}</td><td><ExternalLink value={field(r,'url','URL','Article URL')}>open</ExternalLink></td><td>{field(r,'note','Note')}</td></tr>)}</tbody></table></div></div>}
        {!!stories.length && <div><p className="blockhdr">Stories found — traced to their NGO</p><div className="storygrid">{stories.map((r,i)=><div className="storycard" key={i}><h3>{field(r,'Story Title','story_title') || field(r,'Story Type','story_type') || 'Transformation story'}</h3><p>{field(r,'Story Summary','story_summary','summary')}</p><div className="meta"><span className="chip">{field(r,'Story Type','story_type') || 'story'}</span><span className="chip">{field(r,'NGO Name','ngo_name') || 'NGO needs check'}</span><span className="chip">{field(r,'Repository Status','repository_status') || 'needs_check'}</span></div><div className="source">{field(r,'Source','source')}{safeExternalUrl(field(r,'Article URL','article_url')) && <> · <ExternalLink value={field(r,'Article URL','article_url')}>open source</ExternalLink></>}</div><p>{field(r,'Traced Place','traced_place') || field(r,'District')}</p></div>)}</div></div>}
        {!status && !results && <div className="empty" style={{marginTop:18}}>Pick a state and district to run a capped story scan.</div>}
      </section>
      <footer className="foot"><span>For internal use only</span></footer>
    </main>
  </>;
}
