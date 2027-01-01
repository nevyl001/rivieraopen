"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { mexicoYear } from "@/lib/mexicoYear";
import { Instagram, Facebook, Mail, Phone, MapPin } from "lucide-react";
import { TikTokIcon } from "@/components/ui/TikTokIcon";
import { WhatsAppIcon } from "@/components/ui/WhatsAppIcon";
import { useTranslation } from "@/lib/hooks/useTranslation";
import { LanguageToggle } from "@/components/ui/LanguageToggle";
import {
  CONTACT_EMAIL,
  CONTACT_PHONE_DISPLAY,
  CONTACT_PHONE_TEL,
  CONTACT_WHATSAPP_URL,
} from "@/lib/constants/contact";

function subscribeToYearChange(refresh: () => void) {
  window.addEventListener("pageshow", refresh);
  document.addEventListener("visibilitychange", refresh);
  return () => {
    window.removeEventListener("pageshow", refresh);
    document.removeEventListener("visibilitychange", refresh);
  };
}

export function Footer({ serverYear }: { serverYear: string }) {
  const { t } = useTranslation("common");
  // La página en caché puede haberse generado antes de Año Nuevo.
  // Hidratar con el valor del HTML y actualizarlo después según la hora de México.
  const currentYear = useSyncExternalStore(subscribeToYearChange, mexicoYear, () => serverYear);

  return (
    <footer className="bg-background text-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
          {/* About Section */}
          <div>
            <h3 className="font-heading text-xl font-semibold mb-4">
              {t("footer.about.title")}
            </h3>
            <p className="text-gray-300 text-sm leading-relaxed">
              {t("footer.about.description")}
            </p>
          </div>

          {/* Quick Links */}
          <div>
            <h3 className="font-heading text-xl font-semibold mb-4">
              {t("footer.quickLinks.title")}
            </h3>
            <ul className="space-y-2">
              <li>
                <Link
                  href="/tournaments"
                  className="text-gray-300 hover:opacity-70 transition-opacity text-sm"
                >
                  {t("navigation.tournaments")}
                </Link>
              </li>
              <li>
                <Link
                  href="/rankings"
                  className="text-gray-300 hover:opacity-70 transition-opacity text-sm"
                >
                  {t("navigation.rankings")}
                </Link>
              </li>
              <li>
                <Link
                  href="/gallery"
                  className="text-gray-300 hover:opacity-70 transition-opacity text-sm"
                >
                  {t("navigation.gallery")}
                </Link>
              </li>
            </ul>
          </div>

          {/* Contact Information */}
          <div>
            <h3 className="font-heading text-xl font-semibold mb-4">
              {t("footer.contact.title")}
            </h3>
            <ul className="space-y-3">
              <li className="flex items-start gap-2 text-gray-300 text-sm">
                <Mail size={16} className="mt-0.5 shrink-0" />
                <a
                  href={`mailto:${CONTACT_EMAIL}`}
                  className="hover:opacity-70 transition-opacity"
                >
                  {CONTACT_EMAIL}
                </a>
              </li>
              <li className="flex items-start gap-2 text-gray-300 text-sm">
                <Phone size={16} className="mt-0.5 shrink-0" />
                <a
                  href={`tel:${CONTACT_PHONE_TEL}`}
                  className="hover:opacity-70 transition-opacity"
                >
                  {CONTACT_PHONE_DISPLAY}
                </a>
              </li>
              <li className="flex items-start gap-2 text-gray-300 text-sm">
                <WhatsAppIcon size={16} className="mt-0.5 shrink-0" />
                <a
                  href={CONTACT_WHATSAPP_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:opacity-70 transition-opacity"
                >
                  WhatsApp
                </a>
              </li>
              <li className="flex items-start gap-2 text-gray-300 text-sm">
                <MapPin size={16} className="mt-0.5 shrink-0" />
                <span>Ciudad de México, CDMX</span>
              </li>
            </ul>
          </div>

          {/* Social Media */}
          <div>
            <h3 className="font-heading text-xl font-semibold mb-4">
              {t("footer.social.title")}
            </h3>
            <p className="text-gray-300 text-sm mb-4">
              {t("footer.social.description")}
            </p>
            <div className="flex items-center gap-4">
              <a
                href="https://instagram.com/rivieraopen"
                target="_blank"
                rel="noopener noreferrer"
                className="text-gray-300 hover:opacity-70 transition-opacity"
                aria-label={t("aria.instagram")}
              >
                <Instagram size={24} />
              </a>
              <a
                href="https://www.facebook.com/profile.php?id=61585620090741"
                target="_blank"
                rel="noopener noreferrer"
                className="text-gray-300 hover:opacity-70 transition-opacity"
                aria-label={t("aria.facebook")}
              >
                <Facebook size={24} />
              </a>
              <a
                href="https://tiktok.com/@rivieraopen"
                target="_blank"
                rel="noopener noreferrer"
                className="text-gray-300 hover:opacity-70 transition-opacity"
                aria-label="TikTok"
              >
                <TikTokIcon size={24} />
              </a>
            </div>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="mt-12 pt-8 border-t border-primary-light">
          <div className="flex flex-col md:flex-row justify-between items-center gap-4">
            <p className="text-gray-400 text-sm">
              © {currentYear} Riviera Open. {t("footer.copyright")}
            </p>
            <div className="flex items-center gap-6">
              <LanguageToggle variant="footer" />
              <Link
                href="/privacy"
                className="text-gray-400 hover:opacity-70 transition-opacity text-sm"
              >
                {t("footer.privacyPolicy")}
              </Link>
              <Link
                href="/terms"
                className="text-gray-400 hover:opacity-70 transition-opacity text-sm"
              >
                {t("footer.termsOfService")}
              </Link>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
