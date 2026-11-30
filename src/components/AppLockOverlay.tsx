import { useEffect, useRef, useState } from 'react';
import { Fingerprint, LockKeyhole } from 'lucide-react';
import PinKeypad from '@/components/PinKeypad';
import { useAppSecurity } from '@/contexts/AppSecurityContext';

export default function AppLockOverlay() {
  const { locked, settings, biometry, unlockWithBiometry, unlockWithPin } = useAppSecurity();
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState<'biometry' | 'pin'>('biometry');
  const promptedRef = useRef(false);

  const canUseBiometry = settings.biometricUnlock && biometry?.isAvailable;
  const canUsePin = settings.pinEnabled;

  useEffect(() => {
    if (!locked) {
      setPin('');
      setError('');
      setBusy(false);
      promptedRef.current = false;
      setMode(canUseBiometry ? 'biometry' : 'pin');
      return;
    }
    setMode(canUseBiometry ? 'biometry' : 'pin');
  }, [locked, canUseBiometry]);

  useEffect(() => {
    if (!locked || !canUseBiometry || mode !== 'biometry' || promptedRef.current || busy) return;
    promptedRef.current = true;
    void handleBiometricUnlock();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- prompt once per lock session
  }, [locked, canUseBiometry, mode]);

  useEffect(() => {
    if (!locked || mode !== 'pin' || pin.length !== 6 || busy) return;
    void handlePinUnlock(pin);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pin, locked, mode]);

  if (!locked) return null;

  async function handleBiometricUnlock() {
    setBusy(true);
    setError('');
    const ok = await unlockWithBiometry();
    if (!ok) {
      setError('Authentification annulée ou refusée.');
      if (canUsePin) setMode('pin');
    }
    setBusy(false);
  }

  async function handlePinUnlock(value: string) {
    setBusy(true);
    setError('');
    const ok = await unlockWithPin(value);
    if (!ok) {
      setError('Code PIN incorrect.');
      setPin('');
    }
    setBusy(false);
  }

  return (
    <div className="fixed inset-0 z-[100] flex min-h-[100dvh] flex-col items-center bg-[#071a33] px-6 pt-[14vh]">
      <div className="w-full max-w-sm text-center text-white">
        <h2 className="text-2xl font-semibold tracking-tight">FidexaPay verrouillé</h2>
        <p className="mt-2 text-sm leading-relaxed text-white/70">
          Confirmez votre identité pour afficher vos informations financières.
        </p>

        {mode === 'biometry' && canUseBiometry && (
          <div className="mt-8 flex flex-col items-center gap-4">
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                promptedRef.current = false;
                void handleBiometricUnlock();
              }}
              className="flex h-24 w-24 items-center justify-center rounded-full bg-white/10 text-white ring-1 ring-white/15 transition active:scale-95"
              aria-label="Scanner l'empreinte"
            >
              <Fingerprint className={`h-12 w-12 ${busy ? 'animate-pulse' : ''}`} strokeWidth={1.5} />
            </button>
            <p className="text-sm text-white/80">
              {busy ? 'Scan en cours…' : 'Posez votre doigt sur le capteur'}
            </p>
            {canUsePin && (
              <button
                type="button"
                className="mt-1 text-sm font-medium text-white/70 underline-offset-4 hover:text-white hover:underline"
                onClick={() => {
                  setError('');
                  setMode('pin');
                }}
              >
                Utiliser le code PIN
              </button>
            )}
          </div>
        )}

        {mode === 'pin' && canUsePin && (
          <div className="mt-7 space-y-5">
            <div className="flex items-center justify-center gap-2 text-sm text-white/75">
              <LockKeyhole className="h-4 w-4" />
              Entrez votre code PIN
            </div>
            <PinKeypad value={pin} onChange={setPin} disabled={busy} variant="dark" />
            {canUseBiometry && (
              <button
                type="button"
                className="text-sm font-medium text-white/70 underline-offset-4 hover:text-white hover:underline"
                onClick={() => {
                  setError('');
                  setPin('');
                  setMode('biometry');
                  promptedRef.current = false;
                }}
              >
                Utiliser la biométrie
              </button>
            )}
          </div>
        )}

        {error && <p className="mt-5 text-sm font-medium text-rose-300">{error}</p>}
      </div>
    </div>
  );
}
