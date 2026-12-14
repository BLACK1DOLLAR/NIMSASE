import Magnetic from './Magnetic';
import BrandIcon from './BrandIcon';
import { motion } from 'framer-motion';

export default function WhatsAppFab({ number = '2348000000000' }) {
  return (
    <Magnetic as={motion.a} href={`https://wa.me/${number}`} target="_blank" rel="noopener" className="whatsapp-fab" aria-label="Chat on WhatsApp" strength={0.25}>
      <BrandIcon name="whatsapp" size={22} />
      <span className="fab-label">Chat with us</span>
    </Magnetic>
  );
}
