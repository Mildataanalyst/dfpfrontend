'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import Header from '@/components/Header';
import { safeExternalUrl } from '@/lib/urlSafety';

type AnyRow = Record<string, any>;
type SafeResponse = { ok: boolean; status: number; data: any; error: string | null };

const BACKEND = (process.env.NEXT_PUBLIC_BACKEND_URL || '').replace(/\/+$/, '');
const BACKEND_CONFIG_ERROR = 'Backend URL is not configured. Add NEXT_PUBLIC_BACKEND_URL in Vercel Settings → Environment Variables, then redeploy.';
const POLL_MS = 2500;
const RAPID_MAX = 20;
const BULK_MAX = 10000;

function field(row: AnyRow, ...keys: string[]) {
  for (const k of keys) if (row?.[k] !== undefined && row?.[k] !== null && row?.[k] !== '') return row[k];
  return '';
}
const rowName = (r: AnyRow) => field(r, 'NGO Name', 'ngo_name', 'name');
const rowStatus = (r: AnyRow) => field(r, 'Status', 'status');
const rowWebsite = (r: AnyRow) => field(r, 'Website', 'website', 'url');
const rowNote = (r: AnyRow) => field(r, 'Note', 'Notes', 'note', 'notes');
const rowLocation = (r: AnyRow) => field(r, 'Location', 'location', 'State', 'state');
const rowServes = (r: AnyRow) => field(r, 'Serves', 'serves', 'Who They Serve', 'who_they_serve');
const rowDigital = (r: AnyRow) => field(r, 'Digital Presence', 'digital_presence', 'Digital', 'digital');
const rowStory = (r: AnyRow) => field(r, 'Story', 'story', 'Story Signal', 'story_signal');
const rowConfidence = (r: AnyRow) => field(r, 'Confidence', 'confidence', 'conf');
const rowMatch = (r: AnyRow) => field(r, 'Match', 'match', 'Match Status', 'match_status');

async function safeJSON(url: string, opts?: RequestInit): Promise<SafeResponse> {
  if (!BACKEND) return { ok:false, status:0, data:null, error:BACKEND_CONFIG_ERROR };
  try {
    const res = await fetch(url, opts);
    const text = await res.text();
    let data: any = null;
    try { data = JSON.parse(text); }
    catch { return { ok:false, status:res.status, data:null, error:'Server did not return JSON' + (text ? ' — ' + text.slice(0,120) : '') }; }
    return { ok:res.ok, status:res.status, data, error:res.ok ? null : ('Server error ' + res.status) };
  } catch (err:any) {
    return { ok:false, status:0, data:null, error:'Could not reach the server — ' + (err?.message || 'network error') };
  }
}

function parseNames(text: string) { return text.split(/\n+/).map(s => s.trim()).filter(Boolean); }
function csvFromNames(names: string[]) { return 'name\n' + names.map(n => '"' + n.replace(/"/g, '""') + '"').join('\n') + '\n'; }
function downloadUrl(runId: string, kind: string) { return BACKEND ? `${BACKEND}/repository/export/${encodeURIComponent(runId)}/${kind}` : '#'; }

function statusText(data: any) { return String(data?.run_status || data?.process_state || data?.stage || '').toLowerCase(); }
function isFailureStatus(data: any) { return ['error','failed','cancelled','canceled'].includes(statusText(data)); }
function isTerminalStatus(data: any) { return ['complete','completed','done','finished','success','succeeded','partial'].includes(statusText(data)); }
function repositoryResultsReady(data: any) {
  const stage = String(data?.stage || '').toLowerCase();
  const rows = Array.isArray(data?.rows) ? data.rows : [];
  const donorRows = Array.isArray(data?.donor_rows) ? data.donor_rows : [];
  const downloads = data?.downloads || {};
  return stage === 'results_ready' || stage === 'partial_results_ready' || rows.length > 0 || donorRows.length > 0 || !!downloads.repository || !!downloads.audit;
}
function statusBadgeClass(status: string) { const s = String(status || '').toLowerCase(); if (s.includes('ready') || s.includes('complete')) return 'badge good'; if (s.includes('fail') || s.includes('error') || s.includes('dropped') || s.includes('no_')) return 'badge bad'; return 'badge'; }
function fitClass(value: unknown) { const s = String(value || '').toLowerCase(); if (s.includes('high')) return 'fit-high'; if (s.includes('medium') || s.includes('med')) return 'fit-medium'; if (s.includes('low')) return 'fit-low'; return 'fit-unknown'; }
function cleanSignal(match: any, confidence: any, note?: any) { const parts = [match, confidence && `confidence=${confidence}`].filter(Boolean); return parts.length ? parts.join('; ') : (note || 'Reviewable child-focused lead'); }
async function countCsvRows(file: File) {
  const text = await file.text();
  const lines = text.split(/\r?\n/).map(x => x.trim()).filter(Boolean);
  if (!lines.length) return 0;
  const first = lines[0].toLowerCase();
  return first.includes('name') || first.includes('ngo') || first.includes('organisation') || first.includes('organization') ? Math.max(0, lines.length - 1) : lines.length;
}

function ExternalLink({ value, children, className }: { value: unknown; children: ReactNode; className?: string }) {
  const url = safeExternalUrl(value);
  if (!url) return <>—</>;
  return <a className={className} href={url} target="_blank" rel="noopener noreferrer">{children}</a>;
}

function Metric({ label, value }: { label: string; value: any }) {
  return <div className="metric"><div className="v">{value ?? '—'}</div><div className="k">{label}</div></div>;
}

function DetailRow({ label, value, children }: { label: string; value?: ReactNode; children?: ReactNode }) {
  const content = children ?? value;
  if (content === undefined || content === null || content === '') return null;
  return <div className="detailrow"><div className="detail-label">{label}</div><div className="detail-value">{content}</div></div>;
}

function ResultCard({ row }: { row: AnyRow }) {
  const name = rowName(row) || 'Unnamed NGO';
  const summary = rowStory(row) || rowServes(row) || 'Profile generated from the repository scan.';
  const digital = rowDigital(row) || '—';
  const location = rowLocation(row) || '—';
  const serves = rowServes(row) || '—';
  const website = rowWebsite(row);
  const match = rowMatch(row);
  const confidence = rowConfidence(row);
  const note = rowNote(row);
  return <article className="entitycard resultcard">
    <div className="entity-top">
      <div>
        <div className="entity-kicker">Repository result</div>
        <h3>{name}</h3>
      </div>
      <div className="entity-badges">
        {digital && digital !== '—' && <span className={`chip fit-chip ${fitClass(digital)}`}>{digital}</span>}
        {confidence && <span className={`chip fit-chip ${fitClass(confidence)}`}>Conf: {confidence}</span>}
      </div>
    </div>
    <p className="entity-summary">{summary}</p>
    <div className="detailgrid">
      <DetailRow label="Serves" value={serves} />
      <DetailRow label="Location" value={location} />
      <DetailRow label="Website">
        <ExternalLink className="website-button" value={website}>{website ? 'Open website ↗' : '—'}</ExternalLink>
      </DetailRow>
      <DetailRow label="Why shortlisted" value={cleanSignal(match, confidence, note)} />
    </div>
    {note && <div className="card-note"><span>Notes</span><p>{note}</p></div>}
  </article>;
}

function DonorCard({ row }: { row: AnyRow }) {
  const name = field(row,'Lead Name','lead_name','Donor Name','donor_name') || 'Unnamed lead';
  const why = field(row,'Why This Lead Matters','why_this_lead_matters','Why', 'why') || 'Potential funding lead extracted from NGO partner mentions.';
  const type = field(row,'Lead Type','lead_type','Type');
  const priority = field(row,'Priority','priority');
  const path = field(row,'Recommended Contact Path','recommended_contact_path','Contact Path');
  const source = field(row,'Mentioned By','mentioned_by','Found In','found_in','Source NGO');
  return <article className="entitycard donorcard">
    <div className="entity-top">
      <div>
        <div className="entity-kicker">Donor-lite lead</div>
        <h3>{name}</h3>
      </div>
      <div className="entity-badges">
        {priority && <span className={`chip fit-chip ${fitClass(priority)}`}>{priority}</span>}
        {type && <span className="chip">{type}</span>}
      </div>
    </div>
    <p className="entity-summary">{why}</p>
    <div className="detailgrid">
      <DetailRow label="Found in" value={source || 'Repository mentions'} />
      <DetailRow label="Next step" value={path || 'Review official CSR/foundation page and identify the right contact.'} />
    </div>
  </article>;
}

export default function RepositoryPage() {
  const [mode, setMode] = useState<'rapid'|'bulk'>('rapid');
  const [namesText, setNamesText] = useState('');
  const [rapidCSVFile, setRapidCSVFile] = useState<File|null>(null);
  const [bulkCSVFile, setBulkCSVFile] = useState<File|null>(null);
  const [runId, setRunId] = useState<string|null>(null);
  const [polling, setPolling] = useState(false);
  const [status, setStatus] = useState<any>(null);
  const [results, setResults] = useState<any>(null);
  const [error, setError] = useState('');
  const [starting, setStarting] = useState(false);
  const rapidRef = useRef<HTMLInputElement>(null);
  const bulkRef = useRef<HTMLInputElement>(null);
  const timerRef = useRef<any>(null);
  const finalRetryRef = useRef(0);

  const names = parseNames(namesText);

  async function startRun(){
    setError('');
    if(!BACKEND){ setError(BACKEND_CONFIG_ERROR); return; } setResults(null); setStatus(null); finalRetryRef.current = 0;
    let file: File | null = null;
    if(mode === 'rapid'){
      if(rapidCSVFile) {
        const count = await countCsvRows(rapidCSVFile);
        if(count > RAPID_MAX){ setError(`Rapid Mode allows up to ${RAPID_MAX} NGOs. Your CSV appears to have ${count}.`); return; }
        file = rapidCSVFile;
      } else {
        if(!names.length){ setError('Paste names or upload a small CSV first.'); return; }
        if(names.length > RAPID_MAX){ setError(`Rapid Mode allows up to ${RAPID_MAX} NGOs. You pasted ${names.length}.`); return; }
        file = new File([csvFromNames(names)], 'rapid_ngo_names.csv', { type:'text/csv' });
      }
    } else {
      if(!bulkCSVFile){ setError('Upload a CSV first.'); return; }
      const count = await countCsvRows(bulkCSVFile);
      if(count > BULK_MAX){ setError(`Bulk Mode allows up to ${BULK_MAX} NGOs per run. Your CSV appears to have ${count}. Split it into smaller files.`); return; }
      file = bulkCSVFile;
    }
    const fd = new FormData(); fd.append('file', file);
    setStarting(true);
    const r = await safeJSON(`${BACKEND}/repository/start?mode=${mode}`, { method:'POST', body:fd });
    setStarting(false);
    if(!r.ok || !r.data){ setError(r.error || 'Could not start the run.'); return; }
    const id = r.data.run_id || r.data.runId || r.data?.data?.run_id;
    if(!id){ setError('The server did not return a run id.'); return; }
    setRunId(id); setPolling(true);
  }

  async function cancelRun(){
    if(!BACKEND){ setError(BACKEND_CONFIG_ERROR); return; }
    if(!runId) return;
    await safeJSON(`${BACKEND}/repository/cancel/${encodeURIComponent(runId)}`, { method:'POST' });
    setPolling(false);
    if(timerRef.current) clearTimeout(timerRef.current);
  }

  async function resumeRun(){
    if(!BACKEND){ setError(BACKEND_CONFIG_ERROR); return; }
    if(!runId) return;
    setError('');
    const r = await safeJSON(`${BACKEND}/repository/resume/${encodeURIComponent(runId)}`, { method:'POST' });
    if(!r.ok){ setError(r.error || 'Could not resume the run.'); return; }
    setPolling(true);
  }

  useEffect(() => {
    if(!polling || !runId) return;
    let stopped = false;
    async function tick(){
      if(stopped || !runId) return;
      const s = await safeJSON(`${BACKEND}/repository/status/${encodeURIComponent(runId)}`);
      if(s.ok && s.data) setStatus(s.data); else if(s.error) setError(s.error);
      const rr = await safeJSON(`${BACKEND}/repository/results/${encodeURIComponent(runId)}?limit=50`);
      if(rr.ok && rr.data) {
        setResults(rr.data);
        if(repositoryResultsReady(rr.data)) { setPolling(false); finalRetryRef.current = 0; return; }
      }
      if(isFailureStatus(s.data)) { setPolling(false); finalRetryRef.current = 0; return; }
      if(isTerminalStatus(s.data)) {
        finalRetryRef.current += 1;
        if(finalRetryRef.current >= 5) {
          setPolling(false);
          setError('Run finished, but final results were not ready yet. Refresh this page or use the download buttons once available.');
          return;
        }
      } else {
        finalRetryRef.current = 0;
      }
      timerRef.current = setTimeout(tick, POLL_MS);
    }
    tick();
    return () => { stopped = true; if(timerRef.current) clearTimeout(timerRef.current); };
  }, [polling, runId]);

  const liveRows: AnyRow[] = results?.live_rows || results?.audit_rows || [];
  const rows: AnyRow[] = results?.rows || [];
  const donorRows: AnyRow[] = results?.donor_rows || [];
  const downloads = results?.downloads || status?.downloads || {};
  const current = status?.current_search || status?.current_url || status?.current_item || status?.stage || 'Waiting to start';

  return <>
    <Header active="repository" />
    <main className="wrap repository-page">
      <section className="hero"><div className="hero-card"><div className="eyebrow">NGO Discovery Module</div><h1><span className="title-line">Find Great</span><span className="title-line red">Partners</span></h1><p className="lead">Input NGO names. This website finds owned websites, filters out non-matches, and creates a review-ready shortlist of child-focused organisations worth looking at.</p></div></section>
      <section className="section">
        <div className="modegrid">
          <button type="button" className={mode==='rapid'?'modecard active':'modecard'} onClick={()=>setMode('rapid')}><div className="tick"/><div className="mt">Rapid Mode</div><div className="ms">For quick checks and demos</div><span className="ml">Up to 20 NGOs</span></button>
          <button type="button" className={mode==='bulk'?'modecard active':'modecard'} onClick={()=>setMode('bulk')}><div className="tick"/><div className="mt">Bulk Mode</div><div className="ms">For large CSV scans</div><span className="ml">Up to 10,000 NGOs per run</span></button>
        </div>
        <div className="panel inputwrap">
          {mode === 'rapid' && <div>
            <div className="field"><label>Paste NGO names — one per line</label><textarea value={namesText} onChange={e=>setNamesText(e.target.value)} placeholder={'Shanti Bhavan\nMahesh Foundation\nAkshaya Patra Foundation'} /><div className="hint" style={{color:names.length>RAPID_MAX?'var(--red)':'var(--muted)'}}>{names.length} name{names.length===1?'':'s'} · up to {RAPID_MAX}</div></div>
            <div className="field"><label>…or upload a small CSV (column: name)</label><div className="filerow"><button type="button" className="filebtn" onClick={()=>rapidRef.current?.click()}>Choose CSV</button><span className="filename">{rapidCSVFile?.name || 'no file chosen'}</span><input ref={rapidRef} type="file" accept=".csv" hidden onChange={e=>setRapidCSVFile(e.target.files?.[0] || null)} /></div></div>
          </div>}
          {mode === 'bulk' && <div><div className="field"><label>Upload CSV — column <b>name</b> required (state, district optional)</label><div className="filerow"><button type="button" className="filebtn" onClick={()=>bulkRef.current?.click()}>Choose CSV</button><span className="filename">{bulkCSVFile?.name || 'no file chosen'}</span><input ref={bulkRef} type="file" accept=".csv" hidden onChange={e=>setBulkCSVFile(e.target.files?.[0] || null)} /></div><div className="hint">Up to 10,000 NGOs per run. Output is shortlist-first; rejected rows and global scan history stay downloadable for audit.</div></div></div>}
          <div className="runrow"><button className="btn red" disabled={starting || polling} onClick={startRun}>{starting ? 'Starting…' : mode === 'rapid' ? 'Run Rapid Scan' : 'Run Bulk Scan'}</button>{runId && polling && <button className="stopbtn" onClick={cancelRun}>Stop run safely</button>}{runId && !polling && isFailureStatus(status) && <button className="stopbtn" onClick={resumeRun}>Resume from checkpoint</button>}</div>
          {error && <div className="errbox show">{error}</div>}{(status?.warning || results?.warning) && <div className="warnbox show">{status?.warning || results?.warning}</div>}
        </div>
        <div className={status || polling ? 'statuspanel show' : 'statuspanel'}><div className="statline"><span className="pulse"/><span className="stage-txt">{status?.stage || (polling ? 'Starting…' : 'Waiting')}</span></div><div className="current-txt">{current}</div><div className="metrics"><Metric label="Mode" value={status?.mode || mode}/><Metric label="Processed" value={status?.processed ?? 0}/><Metric label="Total" value={status?.total ?? status?.row_count_uploaded ?? '—'}/><Metric label="Shortlisted" value={status?.shortlisted ?? '—'}/><Metric label="Maybe" value={status?.maybe ?? '—'}/><Metric label="Rejected" value={status?.rejected ?? '—'}/><Metric label="Errors" value={status?.errors ?? status?.fetch_failed ?? '—'}/></div></div>
        <div className={(liveRows.length ? 'tablewrap show' : 'tablewrap')}><div className="tablehead"><span className="tt">Live progress</span><span className="tt">{liveRows.length} rows</span></div><div className="scroll"><table><thead><tr><th>NGO Name</th><th>Status</th><th>Website</th><th>Note</th></tr></thead><tbody>{liveRows.map((r,i)=><tr key={i}><td>{rowName(r)}</td><td><span className={statusBadgeClass(rowStatus(r))}>{rowStatus(r) || '—'}</span></td><td><ExternalLink value={rowWebsite(r)}>open</ExternalLink></td><td>{rowNote(r)}</td></tr>)}</tbody></table></div></div>
        {runId && <div className="downloads"><a className={downloads.repository?'download ready':'download'} href={downloadUrl(runId,'repository')}>Shortlist CSV</a><a className={downloads['donor-lite']?'download ready':'download'} href={downloadUrl(runId,'donor-lite')}>Donor-lite CSV</a><a className={downloads.audit?'download ready':'download'} href={downloadUrl(runId,'audit')}>Audit CSV</a><a className={downloads.rejected?'download ready':'download'} href={downloadUrl(runId,'rejected')}>Rejected Audit CSV</a><a className={downloads.history?'download ready':'download'} href={downloadUrl(runId,'history')}>Scan History CSV</a><a className={downloads.errors?'download ready':'download'} href={downloadUrl(runId,'errors')}>Error Log</a></div>}
        {!!rows.length && <div><p className="blockhdr">Shortlist output</p><div className="muted-note">Only reviewable Yes/Maybe rows are shown here. Clear No rows are filtered out and kept in the Rejected Audit CSV.</div>{mode==='rapid' && <div className="resultgrid">{rows.slice(0,20).map((r,i)=><ResultCard row={r} key={i} />)}</div>}<div className="tablewrap show" style={{marginTop:18}}><div className="tablehead"><span className="tt">Shortlist preview</span><span className="tt">{rows.length} rows</span></div><div className="scroll"><table><thead><tr><th>NGO Name</th><th>Location</th><th>Serves</th><th>Digital</th><th>Website</th></tr></thead><tbody>{rows.slice(0,50).map((r,i)=><tr key={i}><td>{field(r,'NGO Name')}</td><td>{field(r,'Location')}</td><td>{field(r,'Serves')}</td><td>{field(r,'Digital Presence')}</td><td><ExternalLink value={field(r,'Website')}>open</ExternalLink></td></tr>)}</tbody></table></div></div></div>}
        {!!donorRows.length && <div><p className="blockhdr">Donor-lite — funders found in these NGOs</p><div className="muted-note">Derived from partners named on the NGO sites. A starting list for the partnerships team, not a complete funder map.</div><div className="donorgrid">{donorRows.slice(0,20).map((r,i)=><DonorCard row={r} key={i} />)}</div></div>}
        {!status && !results && <div className="empty" style={{marginTop:18}}>Run a rapid scan or upload a bulk CSV to start.</div>}
      </section>
      <footer className="foot"><span>For internal use only</span></footer>
    </main>
  </>;
}
