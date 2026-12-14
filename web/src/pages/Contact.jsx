import { Helmet } from 'react-helmet-async';
import { Mail, Send, ArrowUpRight, MonitorSmartphone } from 'lucide-react';
import BrandIcon from '../components/BrandIcon';
import useLiveData from '../lib/useLiveData';
import Reveal from '../components/Reveal';
import { ActionForm, ActionButton } from '../components/ActionForm';

const SOCIALS = [
  { key: 'facebook', icon: 'facebook', label: 'Facebook', setting: 'facebook' },
  { key: 'instagram', icon: 'instagram', label: 'Instagram', setting: 'instagram' },
  { key: 'x', icon: 'x', label: 'X', setting: 'twitter' },
  { key: 'snapchat', icon: 'snapchat', label: 'Snapchat', setting: 'snapchat' },
];

export default function Contact() {
  const data = useLiveData('/contact');
  const settings = data?.settings || {};
  const email = settings.email || 'nimsa.se@gmail.com';

  return (
    <>
      <Helmet><title>Contact — NiMSA South East Region</title></Helmet>
      <div className="page-hero">
        <div className="page-hero-content">
          <Reveal className="eyebrow">Get In Touch</Reveal>
          <Reveal delay={0.1}><h1>Contact NiMSA SE</h1></Reveal>
          <Reveal delay={0.2}><p>Have a question, partnership offer, or want to collaborate? We'd love to hear from you.</p></Reveal>
        </div>
      </div>

      <section className="section">
        <div className="container">
          <div className="grid-2" style={{ gap: '3rem', alignItems: 'start' }}>
            <Reveal>
              <h2 style={{ marginBottom: '1.5rem' }}>Send Us a Message</h2>
              <ActionForm action="https://formspree.io/f/xvzwjpqd" className="card" style={{ padding: '2rem' }}>
                <input type="hidden" name="form-type" value="Contact" />
                <div className="duo-grid">
                  <div className="form-group">
                    <label className="form-label">Your Name *</label>
                    <input type="text" name="name" className="form-control" placeholder="Full name" required />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Email Address *</label>
                    <input type="email" name="email" className="form-control" placeholder="your@email.com" required />
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label">Subject *</label>
                  <select name="subject" className="form-control" required defaultValue="">
                    <option value="">— Select a subject —</option>
                    <option>General Inquiry</option>
                    <option>Partnership / Sponsorship</option>
                    <option>Event Collaboration</option>
                    <option>Media / Press</option>
                    <option>Student Welfare</option>
                    <option>Career Opportunity Submission</option>
                    <option>Other</option>
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Message *</label>
                  <textarea name="message" className="form-control" placeholder="How can we help you?" required style={{ minHeight: 150 }} />
                </div>
                <ActionButton icon={Send} block successText="Message sent">Send message</ActionButton>
              </ActionForm>
            </Reveal>

            <Reveal delay={0.15}>
              <h2 style={{ marginBottom: '1.5rem' }}>Direct Contact</h2>
              <a className="contact-row" href={`mailto:${email}`}>
                <span className="contact-ic contact-ic--mail"><Mail size={22} strokeWidth={1.9} aria-hidden="true" /></span>
                <span className="contact-txt">
                  <span className="contact-label">Official email</span>
                  <span className="contact-value">{email}</span>
                </span>
                <ArrowUpRight className="contact-go" size={18} strokeWidth={2} aria-hidden="true" />
              </a>
              <a className="contact-row" href={`https://wa.me/${settings.whatsappNumber || ''}`} target="_blank" rel="noopener">
                <span className="contact-ic contact-ic--wa"><BrandIcon name="whatsapp" size={22} /></span>
                <span className="contact-txt">
                  <span className="contact-label">WhatsApp</span>
                  <span className="contact-value contact-value--wa">Chat with us on WhatsApp</span>
                </span>
                <ArrowUpRight className="contact-go" size={18} strokeWidth={2} aria-hidden="true" />
              </a>

              <h3 className="contact-sub">Follow us</h3>
              <div className="contact-social">
                {SOCIALS.map(sc => (
                  <a key={sc.key} href={settings[sc.setting] || '#'} target="_blank" rel="noopener" className={`social-btn social-btn--${sc.key}`}>
                    <BrandIcon name={sc.icon} size={18} />{sc.label}
                  </a>
                ))}
              </div>

              <div className="contact-ict">
                <span className="contact-ic contact-ic--ict"><MonitorSmartphone size={22} strokeWidth={1.9} aria-hidden="true" /></span>
                <div>
                  <h4>ICT Directorate</h4>
                  <p>For technical issues, website feedback, or digital partnership enquiries, contact the ICT Directorate directly.</p>
                  <a href="mailto:ict@nimsase.org" className="contact-ict-link"><Mail size={16} strokeWidth={2} aria-hidden="true" />ict@nimsase.org</a>
                </div>
              </div>
            </Reveal>
          </div>
        </div>
      </section>
    </>
  );
}
