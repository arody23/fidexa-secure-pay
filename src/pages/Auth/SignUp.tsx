import { useMemo, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { AlertCircle, Eye, EyeOff } from 'lucide-react';
import AuthLayout from '@/components/layout/AuthLayout';
import { getOAuthErrorMessage } from '@/lib/authErrors';
import { signInWithGoogle } from '@/lib/googleOAuth';
import { GoogleMark } from '@/components/auth/GoogleMark';
import { DEFAULT_PLAN_ID, getCommissionRate } from '@/lib/plans';
import { SUPABASE_ANON_KEY, SUPABASE_URL } from '@/config';
import { COVERAGE_COUNTRIES } from '@/lib/kpayProviders';
import {
  WORLD_DIAL_CODES,
  composeE164,
  countryFlagSrc,
  getWorldDial,
  toNationalPhoneDigits,
} from '@/lib/worldDialCodes';
import { cn } from '@/lib/utils';

function FlagImg({ code, className }: { code: string; className?: string }) {
  return (
    <img
      src={countryFlagSrc(code)}
      alt=""
      width={20}
      height={14}
      className={className ?? 'h-3.5 w-5 shrink-0 rounded-[2px] object-cover'}
      loading="lazy"
    />
  );
}

type StrengthLevel = {
  score: 0 | 1 | 2 | 3 | 4;
  label: string;
  barClass: string;
  textClass: string;
};

function getPasswordStrength(password: string): StrengthLevel {
  if (!password) {
    return { score: 0, label: '', barClass: 'bg-muted', textClass: 'text-muted-foreground' };
  }
  let score = 0;
  if (password.length >= 6) score += 1;
  if (password.length >= 10) score += 1;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score += 1;
  if (/\d/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;
  const level = Math.min(4, score) as 0 | 1 | 2 | 3 | 4;
  if (level <= 1) {
    return { score: level || 1, label: 'Faible', barClass: 'bg-rose-500', textClass: 'text-rose-600' };
  }
  if (level === 2) {
    return { score: 2, label: 'Moyen', barClass: 'bg-amber-500', textClass: 'text-amber-600' };
  }
  if (level === 3) {
    return { score: 3, label: 'Fort', barClass: 'bg-emerald-500', textClass: 'text-emerald-600' };
  }
  return { score: 4, label: 'Très fort', barClass: 'bg-emerald-600', textClass: 'text-emerald-700' };
}

export default function SignUp() {
  const navigate = useNavigate();
  const [step, setStep] = useState<1 | 2>(1);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  /** Pays d’activité Fidexa (couverture uniquement). */
  const [businessCountry, setBusinessCountry] = useState('CD');
  /** Indicatif WhatsApp (tous pays). */
  const [dialCountry, setDialCountry] = useState('CD');
  const [phoneNational, setPhoneNational] = useState('');
  const [dialQuery, setDialQuery] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  /** Compte créé mais e-mail pas encore confirmé (OTP / lien Supabase). */
  const [awaitingEmail, setAwaitingEmail] = useState(false);

  const dial = useMemo(() => getWorldDial(dialCountry), [dialCountry]);
  const strength = useMemo(() => getPasswordStrength(password), [password]);
  const filteredDials = useMemo(() => {
    const q = dialQuery.trim().toLowerCase();
    if (!q) return WORLD_DIAL_CODES;
    return WORLD_DIAL_CODES.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q) ||
        c.dial.includes(q)
    );
  }, [dialQuery]);

  async function handleGoogleAuth() {
    setError('');
    setLoading(true);
    try {
      await signInWithGoogle('signup');
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Erreur Google';
      setError(getOAuthErrorMessage(message || 'Erreur lors de la connexion Google'));
    } finally {
      setLoading(false);
    }
  }

  async function handleSignUp(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      if (!fullName.trim()) {
        setError('Indiquez votre nom complet');
        setStep(1);
        return;
      }
      if (!email.trim()) {
        setError("L'adresse email est requise");
        setStep(1);
        return;
      }
      if (password.length < 6) {
        setError('Le mot de passe doit contenir au moins 6 caractères');
        return;
      }
      if (password !== confirmPassword) {
        setError('Les mots de passe ne correspondent pas');
        return;
      }
      if (strength.score < 2) {
        setError('Choisissez un mot de passe plus robuste (majuscule, chiffre…)');
        return;
      }
      const phone = composeE164(dial.dial, phoneNational);
      if (phone.replace(/\D/g, '').length < 9) {
        setError('Indiquez un numéro WhatsApp valide');
        return;
      }

      const emailNormalized = email.trim().toLowerCase();
      const { getOAuthRedirectTo } = await import('@/lib/native');
      const { data, error: signUpError } = await supabase.auth.signUp({
        email: emailNormalized,
        password,
        options: {
          emailRedirectTo: getOAuthRedirectTo('/dashboard'),
          data: {
            full_name: fullName.trim(),
            country: businessCountry,
            phone_number: phone,
            whatsapp_marketing_opt_in: true,
          },
        },
      });

      if (signUpError) {
        setError(signUpError.message || 'Erreur lors de la création du compte');
        return;
      }
      if (!data?.user) {
        setError('Impossible de créer le compte');
        return;
      }

      const { error: profileError } = await supabase.from('users').insert([
        {
          id: data.user.id,
          email: emailNormalized,
          full_name: fullName.trim(),
          role: 'provider',
          is_admin: false,
          verified: false,
          country: businessCountry,
          phone_number: phone,
          whatsapp_marketing_opt_in: true,
          subscription_type: DEFAULT_PLAN_ID,
          subscription_plan: DEFAULT_PLAN_ID,
          subscription_status: 'active',
          commission_rate: getCommissionRate(DEFAULT_PLAN_ID),
        },
      ]);

      if (profileError) {
        console.warn('Profil non créé:', profileError.message);
      }

      const session = data.session || (await supabase.auth.getSession()).data.session;
      const emailConfirmed = Boolean(
        data.user.email_confirmed_at || (data.user as { confirmed_at?: string }).confirmed_at
      );

      // Confirmations e-mail actives : pas de session → rester ici jusqu’au lien / OTP.
      if (!session || !emailConfirmed) {
        setAwaitingEmail(true);
        return;
      }

      if (session.access_token) {
        await fetch(`${SUPABASE_URL}/functions/v1/signup-welcome`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${session.access_token}`,
            apikey: SUPABASE_ANON_KEY ?? '',
          },
          body: JSON.stringify({
            phone,
            country: businessCountry,
            marketingOptIn: true,
            origin: (await import('@/lib/native')).getPublicWebOrigin(),
          }),
        }).catch(() => null);
      }

      navigate('/dashboard', { replace: true });
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Une erreur est survenue lors de l'inscription";
      setError(message);
    } finally {
      setLoading(false);
    }
  }

  if (awaitingEmail) {
    return (
      <AuthLayout>
        <Card className="border-border/50 bg-card/95 shadow-2xl backdrop-blur">
          <CardHeader className="space-y-1 text-center">
            <CardTitle className="text-2xl">Vérifiez votre e-mail</CardTitle>
            <p className="text-sm text-muted-foreground">
              Un code ou un lien de confirmation a été envoyé à{' '}
              <span className="font-medium text-foreground">{email.trim().toLowerCase()}</span>.
            </p>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Ouvrez le message FidexaPay, validez votre adresse, puis reconnectez-vous. Le compte
              n’est accessible qu’après cette confirmation.
            </p>
            <Button
              type="button"
              className="h-12 w-full"
              onClick={() => navigate('/auth/signin', { replace: true })}
            >
              Aller à la connexion
            </Button>
          </CardContent>
        </Card>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout>
      <Card className="border-border/50 bg-card/95 shadow-2xl backdrop-blur">
        <CardHeader className="space-y-1 text-center">
          <CardTitle className="text-2xl">Créer un compte</CardTitle>
          <p className="text-sm text-muted-foreground">Étape {step} sur 2</p>
        </CardHeader>

        <CardContent className="space-y-4">
          {error && (
            <div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
              <AlertCircle className="h-4 w-4 shrink-0" />
              {error}
            </div>
          )}
          <Button type="button" variant="outline" className="h-12 w-full gap-3 text-base" disabled={loading} onClick={handleGoogleAuth}>
            <GoogleMark className="h-5 w-5 shrink-0" />
            Continuer avec Google
          </Button>
          <div className="relative py-1">
            <div className="absolute inset-0 flex items-center">
              <span className="w-full border-t" />
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-card px-2 text-muted-foreground">ou</span>
            </div>
          </div>
          <form
            onSubmit={(e) => {
              if (step === 1) {
                e.preventDefault();
                if (!fullName.trim()) {
                  setError('Indiquez votre nom complet');
                  return;
                }
                if (!email.trim()) {
                  setError("L'adresse email est requise");
                  return;
                }
                setError('');
                setStep(2);
                return;
              }
              void handleSignUp(e);
            }}
            className="space-y-4"
          >
            {step === 1 ? (
              <>
                <div className="space-y-2">
                  <Label htmlFor="fullName">Nom complet</Label>
                  <Input
                    id="fullName"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Awa Kouassi"
                    autoComplete="name"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="email">Email</Label>
                  <Input
                    id="email"
                    type="email"
                    placeholder="vous@exemple.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    autoComplete="email"
                    required
                  />
                </div>
                <Button type="submit" className="w-full">
                  Continuer
                </Button>
              </>
            ) : null}
            {step === 2 ? (
              <>

            <div className="space-y-2">
              <Label htmlFor="password">Mot de passe</Label>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="pr-10"
                  autoComplete="new-password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                  aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {password ? (
                <div className="space-y-1.5 pt-0.5">
                  <div className="flex gap-1">
                    {[1, 2, 3, 4].map((step) => (
                      <div
                        key={step}
                        className={cn(
                          'h-1.5 flex-1 rounded-full transition-colors',
                          strength.score >= step ? strength.barClass : 'bg-muted'
                        )}
                      />
                    ))}
                  </div>
                  <p className={cn('text-xs font-medium', strength.textClass)}>
                    Sécurité : {strength.label}
                  </p>
                </div>
              ) : null}
            </div>

            <div className="space-y-2">
              <Label htmlFor="confirmPassword">Confirmer le mot de passe</Label>
              <div className="relative">
                <Input
                  id="confirmPassword"
                  type={showConfirm ? 'text' : 'password'}
                  placeholder="••••••••"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                  className="pr-10"
                  autoComplete="new-password"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                  aria-label={
                    showConfirm ? 'Masquer la confirmation' : 'Afficher la confirmation'
                  }
                >
                  {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {confirmPassword && password !== confirmPassword ? (
                <p className="text-xs text-rose-600">Les mots de passe ne correspondent pas</p>
              ) : null}
            </div>

            <div className="space-y-2">
              <Label>Pays</Label>
              <Select
                value={businessCountry}
                onValueChange={(v) => {
                  setBusinessCountry(v);
                  const covered = COVERAGE_COUNTRIES.find((c) => c.code === v);
                  if (covered) {
                    setDialCountry(v);
                    setPhoneNational((prev) =>
                      toNationalPhoneDigits(prev, covered.phonePrefix)
                    );
                  }
                }}
              >
                <SelectTrigger className="h-11">
                  <SelectValue placeholder="Choisir un pays" />
                </SelectTrigger>
                <SelectContent>
                  {COVERAGE_COUNTRIES.map((c) => (
                    <SelectItem key={c.code} value={c.code}>
                      <span className="inline-flex items-center gap-2">
                        <FlagImg code={c.code} />
                        {c.name}
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="phone">Numéro WhatsApp</Label>
              <div className="flex min-w-0 gap-2">
                <Select
                  value={dialCountry}
                  onValueChange={(v) => {
                    setDialCountry(v);
                    setPhoneNational((prev) =>
                      toNationalPhoneDigits(prev, getWorldDial(v).dial)
                    );
                  }}
                >
                  <SelectTrigger className="h-11 w-[5.75rem] shrink-0 px-2.5 [&>svg]:h-3.5 [&>svg]:w-3.5">
                    <span className="text-sm font-medium tabular-nums">{dial.dial}</span>
                  </SelectTrigger>
                  <SelectContent className="max-h-72 w-[min(100vw-2rem,20rem)]">
                    <div className="sticky top-0 z-10 bg-popover p-2">
                      <Input
                        value={dialQuery}
                        onChange={(e) => setDialQuery(e.target.value)}
                        placeholder="Rechercher…"
                        className="h-9"
                      />
                    </div>
                    {filteredDials.map((c) => (
                      <SelectItem key={c.code} value={c.code}>
                        <span className="inline-flex items-center gap-2">
                          <FlagImg code={c.code} />
                          {c.name} ({c.dial})
                        </span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Input
                  id="phone"
                  value={phoneNational}
                  onChange={(e) =>
                    setPhoneNational(toNationalPhoneDigits(e.target.value, dial.dial))
                  }
                  inputMode="tel"
                  className="h-11 min-w-0 flex-1"
                  required
                />
              </div>
            </div>

            <div className="flex gap-2">
              <Button type="button" variant="outline" className="w-28" onClick={() => setStep(1)}>
                Retour
              </Button>
              <Button type="submit" className="flex-1" disabled={loading}>
                {loading ? 'Création en cours...' : 'Créer un compte'}
              </Button>
            </div>
              </>
            ) : null}

            <div className="text-center text-sm">
              <span className="text-muted-foreground">Déjà un compte ? </span>
              <Link to="/auth/signin" className="font-medium text-primary hover:underline">
                Se connecter
              </Link>
            </div>
          </form>
        </CardContent>
      </Card>
    </AuthLayout>
  );
}
