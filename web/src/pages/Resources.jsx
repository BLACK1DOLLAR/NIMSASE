import { Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { FileText, Stethoscope, Plane, GraduationCap, Microscope, ClipboardList, MessageCircle, ArrowUpRight } from 'lucide-react';
import useLiveData from '../lib/useLiveData';
import Reveal from '../components/Reveal';
import Magnetic from '../components/Magnetic';

export default function Resources() {
  const data = useLiveData('/resources');
  const settings = data?.settings || {};

  const resources = [
    { icon: FileText, title: 'Past Questions', desc: 'Curated past exam questions from all member schools — organised by year, course, and level.', count: '200+ files', link: settings.resPastQuestions || '#', color: 'var(--green-light)', iconColor: '#0F3B27' },
    { icon: Stethoscope, title: 'Clinical Guides', desc: 'Step-by-step clinical examination guides, OSCE prep materials, and bedside manuals for clinical-year students.', count: '45+ guides', link: settings.resClinicalGuides || '#', color: '#BFF2F0', iconColor: '#0E5552' },
    { icon: Plane, title: 'IFMSA Exchange', desc: 'Everything you need to apply for international medical exchanges — documents, deadlines, past participants\' experiences.', count: '12 resources', link: settings.resIFMSA || '#', color: '#FFE3D8', iconColor: '#B3401A' },
    { icon: GraduationCap, title: 'Scholarships', desc: 'Locally and internationally available scholarships for medical students.', count: '30+ listings', link: settings.resScholarships || '#', color: '#CFF1D2', iconColor: '#0F3B27' },
    { icon: Microscope, title: 'Research Hub', desc: 'Research templates, published works by NiMSA SE members, and guides on how to get started with medical research.', count: '60+ resources', link: settings.resResearch || '#', color: '#FFE3D8', iconColor: '#B3401A' },
    { icon: ClipboardList, title: 'NMA & MDCN Documents', desc: 'Official documents from the Nigerian Medical Association and the Medical and Dental Council of Nigeria.', count: '18 documents', link: settings.resNMAMDCN || '#', color: '#BFF2F0', iconColor: '#0E5552' },
  ];

  return (
    <>
      <Helmet><title>Resources — NiMSA South East Region</title></Helmet>
      <div className="page-hero">
        <div className="page-hero-content">
          <Reveal className="eyebrow">Resource Hub</Reveal>
          <Reveal delay={0.1}><h1>Academic Resources</h1></Reveal>
          <Reveal delay={0.2}><p>Past questions, clinical guides, scholarships, and more — everything a Southeast medical student needs, in one place.</p></Reveal>
        </div>
      </div>

      <section className="section">
        <div className="container">
          <div className="grid-3">
            {resources.map((r, i) => {
              const Icon = r.icon;
              return (
                <Reveal key={r.title} delay={i * 0.06} style={{ height: '100%' }}>
                  <a href={r.link} target="_blank" rel="noopener" className="card" style={{ padding: '2rem', textAlign: 'center', display: 'block', height: '100%', boxSizing: 'border-box' }}>
                    <div className="resource-tile" style={{ '--tile': r.color, width: 64, height: 64, color: r.iconColor, display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1rem' }}>
                      <Icon size={28} strokeWidth={1.75} aria-hidden="true" />
                    </div>
                    <h3 style={{ fontSize: '1rem', marginBottom: '0.5rem' }}>{r.title}</h3>
                    <p style={{ fontSize: '0.83rem', color: 'var(--text-muted)', marginBottom: '0.8rem' }}>{r.desc}</p>
                    <span className="badge badge-green">{r.count}</span>
                    <div style={{ marginTop: '1rem', color: 'var(--link)', fontSize: '0.82rem', fontWeight: 600 }}>View All →</div>
                  </a>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>

      <section className="section section-alt" style={{ textAlign: 'center' }}>
        <div className="container">
          <Reveal>
            <div className="eyebrow">Need Help?</div>
            <h2 style={{ margin: '0.8rem 0 1rem' }}>Can't Find What You Need?</h2>
            <p style={{ color: 'var(--text-muted)', maxWidth: 440, margin: '0 auto 2rem' }}>Reach out to the ICT Directorate or contact your school's chapter president.</p>
            <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center', flexWrap: 'wrap' }}>
              <Magnetic as="a" href={`https://wa.me/${settings.whatsappNumber || ''}`} target="_blank" rel="noopener" className="pill-btn pill-btn--lime pill-btn--lg">
                WhatsApp Us
                <span className="pill-btn-dot" aria-hidden="true"><MessageCircle size={16} strokeWidth={2} /></span>
              </Magnetic>
              <Magnetic as={Link} to="/contact" className="pill-btn pill-btn--outline pill-btn--lg">
                Contact Us
                <span className="pill-btn-dot" aria-hidden="true"><ArrowUpRight size={16} strokeWidth={2} /></span>
              </Magnetic>
            </div>
          </Reveal>
        </div>
      </section>
    </>
  );
}
