import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useLocation } from 'react-router-dom';
import { ArrowUpRight, X } from 'lucide-react';
import ThemeToggle from './ThemeToggle';

const LINKS = [
  { to: '/', label: 'Home' },
  { to: '/about', label: 'About' },
  { to: '/leadership', label: 'Leadership' },
  { to: '/events', label: 'Events' },
  { to: '/bulletin', label: 'Bulletin' },
  { to: '/resources', label: 'Resources' },
  { to: '/gallery', label: 'Gallery' },
  { to: '/news', label: 'News' },
  { to: '/campaigns', label: 'Campaigns' },
  { to: '/acknowledgement', label: 'Acknowledgement' },
  { to: '/contact', label: 'Contact' },
];

// Desktop shows five main links in the pill; the rest sit under "More".
const MAIN = ['/about', '/leadership', '/events', '/news', '/gallery'];
const MORE = LINKS.filter(l => l.to !== '/' && !MAIN.includes(l.to));

export default function Nav({ session }) {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const moreRef = useRef(null);
  const { pathname: rawPath } = useLocation();
  // Pre-rendered pages are served with a trailing slash (/leadership/), so compare without it.
  const pathname = rawPath.length > 1 ? rawPath.replace(/\/+$/, '') : rawPath;

  useEffect(() => { setMounted(true); }, []);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => { setOpen(false); setMoreOpen(false); }, [pathname]);

  useEffect(() => {
    if (!moreOpen) return;
    const onDown = e => { if (moreRef.current && !moreRef.current.contains(e.target)) setMoreOpen(false); };
    const onKey = e => { if (e.key === 'Escape') setMoreOpen(false); };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('pointerdown', onDown); document.removeEventListener('keydown', onKey); };
  }, [moreOpen]);

  const moreActive = MORE.some(l => l.to === pathname);

  const burgerRef = useRef(null);
  const closeRef = useRef(null);
  const drawerRef = useRef(null);
  const swipe = useRef({ x0: null, dx: 0 });

  // While the drawer is open: lock page scroll (also stops Lenis smooth-scrolling the
  // page underneath), close on Escape, and move focus into the drawer and back out.
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = e => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('keydown', onKey);
    const t = setTimeout(() => closeRef.current?.focus({ preventScroll: true }), 60);
    const burger = burgerRef.current;
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener('keydown', onKey);
      clearTimeout(t);
      burger?.focus({ preventScroll: true });
    };
  }, [open]);

  // Swipe the drawer left to close it, like the admin menu.
  const onTouchStart = e => { swipe.current = { x0: e.touches[0].clientX, dx: 0 }; drawerRef.current.style.transition = 'none'; };
  const onTouchMove = e => {
    const sw = swipe.current; if (sw.x0 == null) return;
    sw.dx = Math.min(0, e.touches[0].clientX - sw.x0);
    drawerRef.current.style.transform = `translateX(${sw.dx}px)`;
  };
  const onTouchEnd = () => {
    const sw = swipe.current; if (sw.x0 == null) return;
    drawerRef.current.style.transition = ''; drawerRef.current.style.transform = '';
    if (sw.dx < -70) setOpen(false);
    swipe.current = { x0: null, dx: 0 };
  };

  const dot = <span className="pill-btn-dot" aria-hidden="true"><ArrowUpRight size={16} strokeWidth={2} /></span>;

  const menu = (
    <>
      <div className={`m-scrim${open ? ' open' : ''}`} onClick={() => setOpen(false)} aria-hidden="true" />
      <aside
        ref={drawerRef}
        id="site-drawer"
        className={`m-drawer${open ? ' open' : ''}`}
        aria-label="Menu"
        aria-hidden={!open}
        inert={!open}
        onTouchStart={onTouchStart} onTouchMove={onTouchMove} onTouchEnd={onTouchEnd}
      >
        <div className="m-drawer-h">
          <img src="/logo.jpg" alt="" width="40" height="40" />
          <div><div className="n">NiMSA SE</div><div className="s">South East Region</div></div>
          <button ref={closeRef} type="button" className="m-drawer-x" aria-label="Close menu" onClick={() => setOpen(false)}>
            <X size={20} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>
        {session?.user && (
          <div className="m-drawer-user" style={{ '--d': 0 }}>
            <div className="mobile-menu-avatar">{session.user.name?.charAt(0)}</div>
            <div className="m-who">
              <div className="nm">{session.user.name}</div>
              <div className="em">{session.user.email}</div>
            </div>
            {session.isAdmin && <span className="admin-badge">Admin</span>}
          </div>
        )}
        <nav className="m-drawer-nav">
          {LINKS.map((l, i) => (
            <Link key={l.to} to={l.to} style={{ '--d': i + 1 }} aria-current={pathname === l.to ? 'page' : undefined}>{l.label}</Link>
          ))}
        </nav>
        <div className="m-drawer-f" style={{ '--d': LINKS.length + 1 }}>
          {session?.user ? (
            <>
              {session.isAdmin && <a href="/admin" className="pill-btn pill-btn--lime pill-btn--block">Admin dashboard{dot}</a>}
              <a href="/auth/change-password" className="m-drawer-link">Change password</a>
              <a href="/auth/logout" className="m-drawer-link danger">Log out</a>
            </>
          ) : (
            <>
              <Link to="/join" className="pill-btn pill-btn--lime pill-btn--block">Join NiMSA SE{dot}</Link>
              <a href="/auth/login" className="m-drawer-link">Member log in</a>
            </>
          )}
        </div>
      </aside>
    </>
  );

  return (
    <nav className={`nav${scrolled ? ' scrolled' : ''}`}>
      <div className="nav-inner">
        <Link to="/" className="nav-logo">
          <img src="/logo.jpg" alt="NiMSA South East Region" width="44" height="44" />
          <span className="nav-logo-text">
            <span className="nav-logo-name">NiMSA</span>
            <span className="nav-logo-sub">South East Region</span>
          </span>
        </Link>
        <ul className="nav-links">
          {LINKS.filter(l => MAIN.includes(l.to)).map(l => (
            <li key={l.to}><Link to={l.to} className={pathname === l.to ? 'active' : ''}>{l.label}</Link></li>
          ))}
          <li className="nav-more" ref={moreRef}>
            <button type="button" className={moreActive ? 'active' : ''} aria-expanded={moreOpen} aria-haspopup="true" onClick={() => setMoreOpen(o => !o)}>
              More
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
            </button>
            {moreOpen && (
              <div className="nav-more-menu">
                {MORE.map(l => <Link key={l.to} to={l.to} className={pathname === l.to ? 'active' : ''}>{l.label === 'Bulletin' ? 'The Pulse (bulletin)' : l.label}</Link>)}
              </div>
            )}
          </li>
        </ul>
        <div className="nav-actions">
          {session?.user ? (
            <>
              <span className="nav-user">
                <svg width="15" height="15" fill="currentColor" viewBox="0 0 24 24"><path d="M12 12c2.7 0 4.8-2.1 4.8-4.8S14.7 2.4 12 2.4 7.2 4.5 7.2 7.2 9.3 12 12 12zm0 2.4c-3.2 0-9.6 1.6-9.6 4.8v2.4h19.2v-2.4c0-3.2-6.4-4.8-9.6-4.8z"/></svg>
                {session.user.name?.split(' ')[0]}
                {session.isAdmin && <span className="admin-badge">Admin</span>}
              </span>
              {session.isAdmin && <a href="/admin" className="pill-btn pill-btn--sm pill-btn--plain pill-btn--lime">Dashboard</a>}
              <a href="/auth/logout" className="pill-btn pill-btn--sm pill-btn--plain pill-btn--outline pill-btn--on-dark">Logout</a>
              <button type="button" className="nav-avatar" aria-label="Account and menu" aria-controls="site-drawer" onClick={() => setOpen(true)}>{session.user.name?.charAt(0)}</button>
            </>
          ) : (
            <>
              <a href="/auth/login" className="nav-login">Log in</a>
              <Link to="/join" className="pill-btn pill-btn--lime pill-btn--sm">Join<span className="pill-btn-dot" aria-hidden="true"><ArrowUpRight size={14} strokeWidth={2} /></span></Link>
            </>
          )}
        </div>
        <ThemeToggle />
        <button ref={burgerRef} type="button" className={`nav-hamburger${open ? ' open' : ''}`} aria-label={open ? 'Close menu' : 'Open menu'} aria-controls="site-drawer" aria-expanded={open} onClick={() => setOpen(o => !o)}>
          <span /><span /><span />
        </button>
      </div>
      {/* Rendered via portal directly on <body> so it can never be affected by the
          nav's own backdrop-filter/stacking context or get clipped by an ancestor.
          It stays mounted so it can slide in and out. */}
      {mounted && createPortal(menu, document.body)}
    </nav>
  );
}
