import { useRef } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { ArrowUpRight, ArrowDown, ArrowLeft, ArrowRight } from 'lucide-react';
import useLiveData from '../lib/useLiveData';
import ZoomHero from '../components/ZoomHero';
import Reveal from '../components/Reveal';
import '../styles/home.css';

const FALLBACK_SCHOOLS = ['UNMSA', 'NAUMSA', 'ABSUMSA', 'ESUMSA', 'IMSUMSA', 'EBSUMSA', 'GOUMSA', 'GUMSA', 'MAUMSA', 'COOUMSA'];

const fmtDate = d => {
  const t = new Date(d);
  return Number.isNaN(t.getTime()) ? d : t.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
};

function Arrow() {
  return <span className="pill-btn-dot" aria-hidden="true"><ArrowUpRight size={16} strokeWidth={2} /></span>;
}

export default function Home() {
  const data = useLiveData('/home');
  const { institutions = [] } = useOutletContext() || {};
  const rowRef = useRef(null);

  const settings = data?.settings || {};
  const upcoming = data?.upcomingEvents || [];
  const recent = data?.recentEvents || [];
  const news = data?.latestNews || [];
  const bulletin = data?.latestBulletin;
  const heroImages = settings.heroImage ? [settings.heroImage] : [];
  const schoolCount = data?.institutionsCount || institutions.length || 13;
  const schools = institutions.length ? institutions.map(s => s.acronym).filter(Boolean) : FALLBACK_SCHOOLS;
  const next = upcoming[0];

  // "What's new": upcoming events first, then the latest news; past events fill in when
  // there is little else, so the row is never empty while there is any content at all.
  const items = [
    ...upcoming.map(e => ({ kind: 'Event', id: e._id, title: e.title, date: e.date, image: e.image, to: '/events', text: e.description })),
    ...news.map(n => ({ kind: 'News', id: n._id, title: n.title, date: n.date, image: n.image, to: '/news', text: n.excerpt })),
  ];
  if (items.length < 3) items.push(...recent.map(e => ({ kind: 'Event', id: e._id, title: e.title, date: e.date, image: e.image, to: '/events', text: e.description })));
  const feed = items.slice(0, 8);

  const scrollRow = dir => {
    const el = rowRef.current;
    if (el) el.scrollBy({ left: dir * el.clientWidth * 0.8, behavior: 'smooth' });
  };

  return (
    <>
      <Helmet>
        <title>Home — NiMSA South East Region</title>
      </Helmet>

      {/* HERO */}
      <ZoomHero images={heroImages} className={`zoom-hero home-hero${heroImages.length ? ' has-photo' : ''}`}>
        <div className="hh-grid">
          <div className="hh-main">
            <Reveal as="div" className="hh-kicker">NiMSA South East Region</Reveal>
            <Reveal delay={0.08}>
              <h1 className="hh-title">Ever solid<br /><span>region.</span></h1>
            </Reveal>
            <Reveal delay={0.16} className="hh-values">
              <span>Advocacy</span><i aria-hidden="true">+</i><span>Outreach</span><i aria-hidden="true">+</i><span>Excellence</span>
            </Reveal>
          </div>
          <Reveal delay={0.24} className="hh-side">
            {settings.watermarkImage ? (
              <figure className="hh-arch">
                <img src={settings.watermarkImage} alt={settings.watermarkText || 'Face of NiMSA SE'} />
                {settings.watermarkText && <figcaption>{settings.watermarkText}</figcaption>}
              </figure>
            ) : next ? (
              <Link to="/events" className="hh-next">
                <span className="hh-next-label">Next up</span>
                <span className="hh-next-title">{next.title}</span>
                <span className="hh-next-meta">{fmtDate(next.date)}{next.location ? ` · ${next.location}` : ''}</span>
              </Link>
            ) : null}
            <p className="hh-lead">Over 3,500 medical students across {schoolCount} schools in Abia, Anambra, Ebonyi, Enugu and Imo, one voice since 1968.</p>
            <div className="hh-ctas">
              <Link to="/join" className="pill-btn pill-btn--hero">Join NiMSA SE<Arrow /></Link>
              <Link to="/about" className="hh-link">Learn more</Link>
            </div>
          </Reveal>
        </div>
        <div className="hh-strip" aria-label="Member schools">
          <div className="hh-strip-track">
            {[...schools, ...schools].map((s, i) => <span key={`${s}-${i}`} aria-hidden={i >= schools.length || undefined}>{s}</span>)}
          </div>
        </div>
      </ZoomHero>

      {/* WHO WE ARE */}
      <section className="home-sec">
        <div className="container">
          <div className="who">
            <Reveal className="who-text">
              <div className="h-label">About</div>
              <h2>Who we are</h2>
              <p className="who-intro">
                The South East arm of the Nigerian Medical Students' Association, founded in 1968 and a full member of IFMSA. We unite {schoolCount} member associations under one Regional Executive Council.
              </p>
              <div className="who-box">
                <div className="who-box-title">What we do</div>
                <ul>
                  <li><b>Student advocacy</b><span>A clear voice for medical students on training, welfare and safety.</span></li>
                  <li><b>Community outreach</b><span>Health campaigns and screenings across the five states.</span></li>
                  <li><b>Global exchange</b><span>Access to IFMSA exchanges, research and leadership programmes.</span></li>
                  <li><b>Peer support</b><span>Conventions, webinars and resources shared across schools.</span></li>
                </ul>
              </div>
              <details className="who-q">
                <summary>Why join NiMSA SE?</summary>
                <p>Membership connects you with students from every medical school in the region, opens IFMSA exchange and training programmes, and gives you a say in the issues that shape your training.</p>
              </details>
              <details className="who-q">
                <summary>How do I join?</summary>
                <p>Register through your school's medical students' association, then complete the short form on our <Link to="/join">Join page</Link>.</p>
              </details>
            </Reveal>
            <Reveal delay={0.12} className={`who-photo${data?.aboutPhoto ? '' : ' empty'}`}>
              {data?.aboutPhoto
                ? <img src={data.aboutPhoto} alt="NiMSA South East members" loading="lazy" decoding="async" />
                : (
                  <div className="who-photo-fallback">
                    <img src="/logo.jpg" alt="" width="120" height="120" />
                    <span>Ever Solid Region</span>
                  </div>
                )}
            </Reveal>
          </div>
        </div>
      </section>

      {/* THE PULSE + NUMBERS */}
      <section className="home-sec tight">
        <div className="container">
          <div className={`pulse${bulletin ? '' : ' no-issue'}`}>
            {bulletin && (
              <Reveal className="pulse-text">
                <div className="h-label">The Pulse</div>
                <h2>Read the latest issue</h2>
                <p><b>{bulletin.title}</b>{bulletin.summary ? ` — ${bulletin.summary}` : ''}</p>
                <div className="pulse-ctas">
                  <a href={bulletin.pdfUrl} target="_blank" rel="noopener" className="pill-btn pill-btn--orange">Download PDF<span className="pill-btn-dot" aria-hidden="true"><ArrowDown size={16} strokeWidth={2} /></span></a>
                  <Link to="/bulletin" className="h-more">All issues</Link>
                </div>
              </Reveal>
            )}
            {bulletin && (
              <Reveal delay={0.1} className="pulse-cover">
                <div className="pulse-sheet">
                  <div className="pulse-sheet-name">The Pulse</div>
                  {bulletin.coverImage
                    ? <img src={bulletin.coverImage} alt={`${bulletin.title} cover`} loading="lazy" decoding="async" />
                    : <div className="pulse-sheet-art"><img src="/logo.jpg" alt="" width="64" height="64" /></div>}
                  <div className="pulse-sheet-meta">{bulletin.issue || 'Monthly bulletin'} · {bulletin.month} {bulletin.year}</div>
                </div>
              </Reveal>
            )}
            <Reveal delay={0.15} className="pulse-stats">
              <div className="ps-main">
                <div className="ps-faces" aria-hidden="true"><span /><span /><span /></div>
                <div>
                  <div className="ps-num">3,500+</div>
                  <div className="ps-cap">medical students across the region</div>
                </div>
              </div>
              <div className="ps-row">
                <div><b>{schoolCount}</b><span>Member schools</span></div>
                <div><b>5</b><span>States</span></div>
                <div><b>1968</b><span>Founded</span></div>
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      {/* WHAT'S NEW */}
      {feed.length > 0 && (
        <section className="home-sec">
          <div className="container">
            <div className="new-panel">
              <div className="new-head">
                <Reveal>
                  <div className="h-label">Latest</div>
                  <h2>What's new in the South East</h2>
                </Reveal>
                <div className="new-arrows">
                  <button type="button" aria-label="Scroll back" onClick={() => scrollRow(-1)}><ArrowLeft size={18} strokeWidth={2} aria-hidden="true" /></button>
                  <button type="button" aria-label="Scroll forward" onClick={() => scrollRow(1)}><ArrowRight size={18} strokeWidth={2} aria-hidden="true" /></button>
                </div>
              </div>
              <div className="new-row" ref={rowRef}>
                {feed.map(it => (
                  <Link key={`${it.kind}-${it.id}`} to={it.to} className="new-card">
                    <div className="new-meta"><span className={`new-tag ${it.kind === 'News' ? 'news' : ''}`}>{it.kind}</span><span>{fmtDate(it.date)}</span></div>
                    <div className="new-title">{it.title}</div>
                    {it.text && <p className="new-text">{it.text}</p>}
                    <span className="new-more">Read more ↗</span>
                    <div className={`new-img${it.image ? '' : ' empty'}`}>
                      {it.image ? <img src={it.image} alt="" loading="lazy" decoding="async" /> : <img src="/logo.jpg" alt="" className="new-img-logo" />}
                    </div>
                  </Link>
                ))}
              </div>
              <div className="new-foot">
                <Link to="/events" className="h-more">All events</Link>
                <Link to="/news" className="h-more">All news</Link>
              </div>
            </div>
          </div>
        </section>
      )}
    </>
  );
}
