import Link from 'next/link';

function RepositoryIcon(){return <svg viewBox="0 0 64 64" aria-hidden="true"><path d="M14 50V22h10v28M28 50V14h10v36M42 50V28h10v22"/><path className="accent" d="M18 28h2M18 34h2M18 40h2M32 20h2M32 26h2M32 32h2M46 34h2M46 40h2"/><circle cx="32" cy="32" r="25"/><path className="accent" d="M49 49l9 9"/></svg>}
function ProgressIcon(){return <svg viewBox="0 0 64 64" aria-hidden="true"><path d="M14 50V35h10v15M30 50V25h10v25M46 50V14h10v36"/><path className="accent" d="M12 28l15-15 12 9 14-18"/><path className="accent" d="M43 4h10v10"/></svg>}

export default function Home(){
  return <>
    <main className="home-page">
      <span className="intuse">For internal use only</span>
      <section className="home-hero" aria-label="DFP 2.0 intro">
        <div className="hero-copy">
          <div className="home-brand" aria-label="DFP 2.0"><div className="dfp">DFP</div><div className="version">2.0</div></div>
          <div className="red-line" />
          <h1>NGO Discovery Engine</h1>
        </div>
        <div className="map-wrap" aria-hidden="true">
          <img className="india-map-img" src="https://upload.wikimedia.org/wikipedia/commons/8/8e/Bharat_%28India%29_Map_with_Full_Kashmir_By_Devilal.svg" alt="Map of India" />
        </div>
        <div className="tagline">Finding partners<br/>who can <span>nourish</span><br/><span>India</span> better.</div>
      </section>
      <section className="modules" aria-label="DFP 2.0 actions">
        <Link className="module-button launch" href="/repository" aria-label="Launch Discovery module">
          <div className="module-icon"><RepositoryIcon /></div>
          <div><h2 className="module-title">Launch Discovery</h2><p className="module-desc">Scan NGO names, verify digital presence, build the review-ready repository, create donor-lite leads, and trace transformation stories from one discovery workspace.</p></div>
          <div className="module-arrow">→</div>
        </Link>
        <Link className="module-button progress" href="/progress" aria-label="Open DFP pilot progress tracker">
          <div className="module-icon"><ProgressIcon /></div>
          <div><h2 className="module-title">DFP Pilot Progress Tracker</h2><p className="module-desc">Track pilot progress across modules, owners, milestones, and outputs.</p></div>
          <div className="module-arrow">→</div>
        </Link>
      </section>
    </main>
  </>
}
