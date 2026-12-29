import Image from "next/image";
import "./ContactActions.css";

const WHATSAPP_NUMBER = "971563734084";

export default function ContactActions() {
  return (
    <nav className="store-contact-actions" aria-label="Contact us">
      <a
        className="store-contact-action is-whatsapp"
        href={`https://wa.me/${WHATSAPP_NUMBER}`}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Chat with us on WhatsApp"
        title="WhatsApp"
      >
        <Image src="/store/icons/whatsapp.svg" alt="" width={24} height={24} />
        <span className="store-contact-action-label">WhatsApp</span>
      </a>
    </nav>
  );
}
