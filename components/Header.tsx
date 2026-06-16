import Link from 'next/link';

export default function Header({ active }: { active?: 'repository' | 'story' }) {
  return (
    <header className="top">
      <div className="wrap topin">
        <Link href="/" className="brand" aria-label="DFP 2.0">
          <b>DFP</b><span className="dot">·</span><span className="v">2.0</span>
        </Link>
        <nav className="nav">
          <Link className={active === undefined ? 'pillnav active' : 'pillnav'} href="/">Home</Link>
          <Link className={active === 'repository' ? 'pillnav active' : 'pillnav'} href="/repository">NGO Discovery</Link>
          <Link className={active === 'story' ? 'pillnav active' : 'pillnav'} href="/story-discovery">Story Discovery</Link>
        </nav>
      </div>
    </header>
  );
}
