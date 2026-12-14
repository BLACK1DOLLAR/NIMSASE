import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import BrandIcon from './BrandIcon';
import '../styles/footer.css';

export default function Footer({ settings = {}, session }) {
  const wa = settings.whatsappNumber || '2348000000000';
  const email = settings.email || 'nimsa.se@gmail.com';
  const year = new Date().getFullYear();

  return (
    <footer className="site-footer">
      <div className="container">
        <div className="sf-grid">
          <div className="sf-brand">
            <div className="sf-logo">
              <img src="/logo.jpg" alt="NiMSA SE" width="44" height="44" />
              <div>
                <div className="sf-name">NiMSA South East</div>
                <div className="sf-tag">Ever Solid Region</div>
              </div>
            </div>
            <p className="sf-about">
              Uniting medical students of Abia, Anambra, Ebonyi, Enugu and Imo states since 1968.
            </p>
            <Link to="/join" className="pill-btn pill-btn--lime">
              Join NiMSA SE
              <span className="pill-btn-dot" aria-hidden="true"><ArrowUpRight size={16} strokeWidth={2} /></span>
            </Link>
            <div className="sf-social">
              <a href={settings.facebook || '#'} className="sf-soc" aria-label="Facebook" target="_blank" rel="noopener">
                <BrandIcon name="facebook" size={16} />
              </a>
              <a href={settings.instagram || '#'} className="sf-soc" aria-label="Instagram" target="_blank" rel="noopener">
                <BrandIcon name="instagram" size={16} />
              </a>
              <a href={settings.twitter || '#'} className="sf-soc" aria-label="Twitter/X" target="_blank" rel="noopener">
                <BrandIcon name="x" size={16} />
              </a>
              <a href={settings.snapchat || '#'} className="sf-soc" aria-label="Snapchat" target="_blank" rel="noopener">
                <BrandIcon name="snapchat" size={16} />
              </a>
              <a href={`https://wa.me/${wa}`} className="sf-soc" aria-label="WhatsApp" target="_blank" rel="noopener">
                <BrandIcon name="whatsapp" size={16} />
              </a>
            </div>
          </div>
          <div>
            <h4 className="sf-head">Explore</h4>
            <ul className="sf-links">
              <li><Link to="/about">About</Link></li>
              <li><Link to="/leadership">Leadership</Link></li>
              <li><Link to="/events">Events</Link></li>
              <li><Link to="/gallery">Gallery</Link></li>
              <li><Link to="/campaigns">Campaigns</Link></li>
            </ul>
          </div>
          <div>
            <h4 className="sf-head">Read</h4>
            <ul className="sf-links">
              <li><Link to="/news">News</Link></li>
              <li><Link to="/bulletin">The Pulse</Link></li>
              <li><Link to="/resources">Resources</Link></li>
              <li><Link to="/acknowledgement">Acknowledgement</Link></li>
            </ul>
          </div>
          <div>
            <h4 className="sf-head">Contact</h4>
            <ul className="sf-links">
              <li><a href={`mailto:${email}`}>{email}</a></li>
              <li><a href={`https://wa.me/${wa}`} target="_blank" rel="noopener">WhatsApp us</a></li>
              <li><Link to="/contact">Contact page</Link></li>
              {!session?.user && <li><a href="/auth/login">Member login</a></li>}
            </ul>
          </div>
        </div>
        <div className="sf-bottom">
          <span>© {year} NiMSA South East Region · ICT Directorate</span>
          <span className="sf-motto">Ever Solid Region</span>
        </div>
      </div>
    </footer>
  );
}
