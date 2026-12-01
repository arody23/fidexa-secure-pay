import { ArrowRight, Link2, ShieldCheck, Smartphone } from 'lucide-react';
import { motion } from 'framer-motion';

/** Parcours textuel — sans captures générées */
const CLIENT_FLOW = [
  {
    title: 'Ouvre votre lien',
    text: 'Aucun compte à créer. Le client voit le montant et la mission.',
  },
  {
    title: 'Paie en Mobile Money',
    text: 'USSD sur son téléphone. Les fonds partent en escrow tout de suite.',
  },
  {
    title: 'Suit et valide',
    text: 'Code WhatsApp pour le suivi. Il confirme la livraison — vous êtes payé.',
  },
] as const;

export function LandingProductJourneySection() {
  return (
    <section id="product-journey" className="relative z-10 -mt-10 overflow-x-clip bg-[#F5F7FA] py-14 sm:-mt-14 sm:py-20 lg:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="mx-auto max-w-3xl text-center">
          <h2 className="text-3xl font-semibold tracking-tight text-[#0b2f63] sm:text-5xl">
            FidexaPay protège chaque mission, du devis au paiement.
          </h2>
          <p className="mt-5 text-base leading-relaxed text-[#526d87] sm:text-lg">
            Créez un lien, faites payer votre client en Mobile Money, et ne libérez les fonds
            qu&apos;une fois le travail validé.
          </p>
        </div>

        <div className="mt-10 flex gap-4 overflow-x-auto pb-2 sm:mt-14 sm:justify-center sm:gap-6">
          {[
            { src: '/assets/landing/mockups/dashboard.png', alt: 'Tableau de bord FidexaPay' },
            { src: '/assets/landing/mockups/create-link.png', alt: 'Création d’un lien de paiement' },
            { src: '/assets/landing/mockups/withdrawals.png', alt: 'Retraits Mobile Money' },
            { src: '/assets/landing/mockups/profile.png', alt: 'Profil prestataire' },
          ].map((shot) => (
            <img
              key={shot.src}
              src={shot.src}
              alt={shot.alt}
              className="h-[420px] w-auto shrink-0 sm:h-[520px]"
              loading="lazy"
            />
          ))}
        </div>

        <div className="relative mt-16 overflow-hidden rounded-[2rem] border border-[#d5e4f4] bg-white sm:mt-20">
          <div className="pointer-events-none absolute -right-20 -top-16 h-56 w-56 rounded-full bg-[#2bb673]/20 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-20 -left-16 h-48 w-48 rounded-full bg-[#0b3b78]/10 blur-3xl" />
          <div className="relative grid gap-8 px-6 py-10 sm:px-10 sm:py-14 lg:grid-cols-[1.15fr_.85fr] lg:items-center">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#178c52]">
                Côté client
              </p>
              <h3 className="mt-3 text-2xl font-semibold tracking-tight text-[#0b2f63] sm:text-3xl">
                Pas de compte à créer. Juste votre lien.
              </h3>
              <p className="mt-4 max-w-xl text-sm leading-relaxed text-[#617a93] sm:text-base">
                Votre client ouvre le lien, paie en Mobile Money, puis suit la mission.
                Aucune inscription, aucun mot de passe. La friction reste chez vous, pas chez lui.
              </p>
              <div className="mt-7 grid gap-3 sm:grid-cols-2">
                <div className="rounded-2xl bg-[#f4f8fd] px-4 py-4">
                  <p className="text-sm font-semibold text-[#0b2f63]">Vous</p>
                  <p className="mt-1 text-xs leading-relaxed text-[#617a93]">
                    Compte prestataire, liens, retraits, litiges.
                  </p>
                </div>
                <div className="rounded-2xl bg-[#eef9f3] px-4 py-4 ring-1 ring-[#2bb673]/25">
                  <p className="text-sm font-semibold text-[#0b2f63]">Votre client</p>
                  <p className="mt-1 text-xs leading-relaxed text-[#617a93]">
                    Un lien. Un paiement. Un suivi.
                  </p>
                </div>
              </div>
            </div>
            <ol className="relative space-y-3">
              {[
                { icon: Link2, label: 'Ouvre le lien', detail: 'Montant et mission, tout de suite' },
                { icon: Smartphone, label: 'Paie en Mobile Money', detail: 'Les fonds partent en escrow' },
                { icon: ShieldCheck, label: 'Valide la livraison', detail: 'Vous êtes payé' },
              ].map((item, i) => (
                <motion.li
                  key={item.label}
                  initial={{ opacity: 0, x: 16 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true, margin: '-40px' }}
                  transition={{ duration: 0.45, delay: i * 0.12, ease: [0.22, 1, 0.36, 1] }}
                  className="flex items-center gap-3 rounded-2xl border border-[#e4eef8] bg-[#f8fbfe] px-4 py-3"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0b3b78] text-white">
                    <item.icon className="h-4 w-4" />
                  </span>
                  <span>
                    <span className="block text-sm font-semibold text-[#0b2f63]">{item.label}</span>
                    <span className="block text-xs text-[#617a93]">{item.detail}</span>
                  </span>
                </motion.li>
              ))}
            </ol>
          </div>
        </div>

        <div className="mt-14 sm:mt-20">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-sm font-semibold text-[#0b2f63]">Votre client paie. Vous êtes couvert.</p>
            <p className="mt-2 text-sm leading-relaxed text-[#617a93]">
              Trois gestes côté client — sans inscription, jusqu&apos;à la validation de livraison.
            </p>
          </div>
          <div className="mx-auto mt-8 grid max-w-4xl gap-3 sm:mt-10 sm:grid-cols-3 sm:gap-4">
            {CLIENT_FLOW.map((step, i) => (
              <motion.article
                key={step.title}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-40px' }}
                transition={{ duration: 0.45, delay: i * 0.08, ease: [0.22, 1, 0.36, 1] }}
                className="rounded-2xl border border-[#d5e4f4] bg-white p-5 shadow-[0_8px_30px_rgba(11,47,99,.04)]"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#0b3b78] text-sm font-semibold text-white">
                  {i + 1}
                </span>
                <h3 className="mt-4 text-base font-semibold text-[#0b2f63]">{step.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#617a93]">{step.text}</p>
              </motion.article>
            ))}
          </div>
        </div>

        <div className="mx-auto mt-12 flex max-w-2xl flex-col items-center rounded-2xl bg-[#0b3b78] px-5 py-8 text-center text-white sm:mt-16 sm:px-10">
          <p className="text-xl font-semibold sm:text-2xl">Vous créez le lien. Votre client suit le parcours.</p>
          <a
            href="/auth/signup"
            className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#2bb673] px-5 py-3 text-sm font-semibold text-white"
          >
            Créer mon compte prestataire <ArrowRight className="h-4 w-4" />
          </a>
        </div>
      </div>
    </section>
  );
}
