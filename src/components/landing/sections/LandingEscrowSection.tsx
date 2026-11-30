import { EscrowFlowDiagram } from '@/components/landing/EscrowFlowDiagram';
import { LandingSectionTitle } from '@/components/landing/LandingSectionTitle';
import { Reveal } from '@/components/landing/Reveal';

/** Ref: landing-03-escrow-steps.png */
export function LandingEscrowSection() {
  return (
    <section id="escrow" className="bg-white py-14 sm:py-20">
      <Reveal className="mx-auto max-w-6xl px-4 sm:px-6">
        <LandingSectionTitle className="mb-10 sm:mb-14">
          Comment fonctionne l&apos;escrow
        </LandingSectionTitle>
        <EscrowFlowDiagram />
      </Reveal>
    </section>
  );
}
