import { siFacebook, siInstagram, siX, siSnapchat, siWhatsapp } from 'simple-icons';

// Official brand marks from Simple Icons (CC0), so social icons are accurate rather
// than hand-drawn. Import only the ones used, so the bundle stays small.
const ICONS = { facebook: siFacebook, instagram: siInstagram, x: siX, snapchat: siSnapchat, whatsapp: siWhatsapp };

export default function BrandIcon({ name, size = 18, className }) {
  const icon = ICONS[name];
  if (!icon) return null;
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path d={icon.path} />
    </svg>
  );
}
