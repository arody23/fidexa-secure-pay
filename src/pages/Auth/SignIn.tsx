import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import Logo from '@/components/Logo';
import { SignInSheet } from '@/components/auth/SignInSheet';

export default function SignIn() {
  const [searchParams] = useSearchParams();
  const [sheet, setSheet] = useState(() => searchParams.get('ouvrir') === '1');

  return (
    <div className="relative min-h-[100dvh] overflow-hidden bg-[#071a35] text-white">
      <img
        src="/assets/landing/stock/hero-lagos.jpg"
        alt=""
        className="absolute inset-0 h-full w-full scale-105 object-cover object-[center_20%] blur-[1px]"
      />
      <div className="absolute inset-0 bg-gradient-to-b from-[#061a38]/55 via-[#061a38]/50 to-[#061a38]/80" />
      <div className="relative z-10 flex min-h-[100dvh] flex-col justify-between px-6 pb-[max(2rem,var(--safe-bottom))] pt-[max(2.5rem,var(--safe-top))]">
        <Logo size="md" variant="white" />
        <div className="mx-auto w-full max-w-sm pb-6">
          <h1 className="text-[2rem] font-semibold leading-[1.05] tracking-tight">
            Chaque mission protégée par l’escrow.
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-white/75">
            Le client paie. Les fonds restent bloqués jusqu’à la validation de la livraison. Vous encaissez ensuite.
          </p>
          <div className="mt-8 space-y-2.5">
            <button
              type="button"
              onClick={() => setSheet(true)}
              className="flex h-10 w-full items-center justify-center rounded-full bg-white text-sm font-semibold text-[#0b1220]"
            >
              Se connecter
            </button>
            <Link
              to="/auth/signup"
              className="flex h-10 w-full items-center justify-center rounded-full border border-white/40 text-sm font-semibold text-white"
            >
              S&apos;inscrire
            </Link>
          </div>
        </div>
      </div>

      <SignInSheet open={sheet} onClose={() => setSheet(false)} />
    </div>
  );
}
