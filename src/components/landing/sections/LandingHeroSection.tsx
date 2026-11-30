import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import Logo from '@/components/Logo';
import { COVERED_COUNTRIES } from '@/components/brand/AfricaCoverageMap';

const ease = [0.32, 0.72, 0, 1] as const;

type Props = {
  user: boolean;
  onOpenMenu: () => void;
};

/** Ref: landing-01-hero.png */
export function LandingHeroSection({ user, onOpenMenu }: Props) {
  return (
    <section className="relative isolate min-h-[100dvh] overflow-hidden bg-[#071a35] text-white">
      <img
        src="/assets/landing/stock/hero-lagos.jpg"
        alt=""
        className="absolute inset-0 z-0 h-full w-full scale-110 object-cover object-[center_20%] blur-[3px]"
      />
      <div className="pointer-events-none absolute inset-0 z-[1] bg-gradient-to-b from-[#061a38]/55 via-[#061a38]/45 to-[#061a38]/70" />
      <div className="pointer-events-none absolute inset-0 z-[1] hidden bg-[#061a38]/20 sm:block" />

      <header className="relative z-10 mx-3 mt-3 flex h-14 max-w-7xl items-center justify-between rounded-2xl bg-white px-3 text-[#0b2f63] shadow-[0_10px_30px_rgba(0,0,0,.14)] sm:mx-4 sm:mt-4 sm:px-5 lg:mx-auto lg:h-16">
        <Logo size="sm" />
        <nav className="hidden items-center gap-7 text-xs font-medium text-[#526d87] lg:flex">
          <a href="#escrow" className="transition hover:text-[#0b3b78]">Comment ça marche</a>
          <a href="#payments" className="transition hover:text-[#0b3b78]">Mobile Money</a>
          <a href="#use-cases" className="transition hover:text-[#0b3b78]">Cas d&apos;usage</a>
          <a href="#coverage" className="transition hover:text-[#0b3b78]">Pays couverts</a>
        </nav>
        <div className="flex items-center gap-3 sm:gap-4">
          {user ? (
            <Button size="sm" className="bg-[#0b3b78] text-white hover:bg-[#082e60]" asChild>
              <Link to="/dashboard">Mon espace</Link>
            </Button>
          ) : (
            <>
              <Link
                to="/auth/signin"
                className="hidden text-sm font-medium text-[#526d87] transition hover:text-[#0b3b78] sm:inline"
              >
                Connexion
              </Link>
              <Button size="sm" className="hidden bg-[#0b3b78] text-white hover:bg-[#082e60] sm:inline-flex" asChild>
                <Link to="/auth/signup">Compte prestataire</Link>
              </Button>
            </>
          )}
          <button
            type="button"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-[#0b3b78] hover:bg-[#f1f6fc] sm:hidden"
            aria-label="Menu"
            onClick={onOpenMenu}
          >
            <span className="sr-only">Menu</span>
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M4 7h16M4 12h16M4 17h16" />
            </svg>
          </button>
        </div>
      </header>

      <div className="relative z-10 mx-auto flex min-h-[calc(100dvh-5rem)] max-w-6xl flex-col px-4 pb-8 pt-4 text-center sm:px-6 sm:pb-10 sm:pt-6 lg:min-h-[calc(100dvh-6rem)]">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease }}
          className="flex w-full max-w-5xl flex-1 flex-col items-center justify-center self-center"
        >
          <h1 className="max-w-5xl text-[clamp(2.05rem,8.6vw,5.75rem)] font-semibold leading-[1.02] tracking-[-0.04em] sm:leading-[.98] sm:tracking-[-0.055em]">
            Payez et livrez en toute sérénité.
          </h1>
          <p className="mt-4 max-w-xl text-base leading-relaxed text-white/85 sm:mt-6 sm:max-w-2xl sm:text-xl">
            FidexaPay sécurise la collaboration entre prestataires et clients : le paiement
            est placé en escrow jusqu&apos;à validation de la livraison.
          </p>
          <div className="mt-8 flex w-full max-w-md flex-row items-stretch gap-2 sm:mt-11 sm:max-w-none sm:justify-center sm:gap-3">
            <Button
              className="h-11 min-w-0 flex-1 rounded-xl bg-[#2bb673] px-3 text-xs font-semibold leading-tight text-white shadow-[0_8px_20px_rgba(43,182,115,.28)] hover:bg-[#24a367] sm:h-12 sm:flex-none sm:px-6 sm:text-sm"
              asChild
            >
              <Link to="/auth/signup">
                Créer mon compte
                <ArrowRight className="h-3.5 w-3.5 shrink-0" />
              </Link>
            </Button>
            <Button
              variant="outline"
              className="h-11 min-w-0 flex-1 rounded-xl border-white/55 bg-white/10 px-3 text-xs font-semibold leading-tight text-white backdrop-blur-sm hover:bg-white hover:text-[#0b2f63] sm:h-12 sm:flex-none sm:px-6 sm:text-sm"
              asChild
            >
              <a href="#escrow">Voir le fonctionnement</a>
            </Button>
          </div>
          <a
            href="/downloads/FidexaPay.apk"
            download="FidexaPay.apk"
            className="mt-7 inline-flex transition hover:scale-[1.02] sm:mt-8"
          >
            <img
              src="/assets/landing/android-download-badge.png"
              alt="Télécharger FidexaPay pour Android"
              className="h-[60px] w-auto drop-shadow-[0_10px_24px_rgba(0,0,0,0.28)] sm:h-[72px]"
            />
          </a>
        </motion.div>
        <div className="flex flex-wrap items-center justify-center gap-2 pb-2 pt-6 text-sm text-white/75">
          <span>Disponible dans</span>
          <div className="flex -space-x-1.5" aria-label="Pays actuellement couverts">
            {COVERED_COUNTRIES.map((country) => (
              <span
                key={country.id}
                className="flex h-7 w-7 items-center justify-center overflow-hidden rounded-full border border-white/50 bg-white"
                title={country.name}
              >
                <img src={country.flagSrc} alt="" className="h-full w-full object-cover" />
              </span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
