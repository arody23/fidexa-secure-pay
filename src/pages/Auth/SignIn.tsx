import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { AlertCircle, Eye, EyeOff, X } from 'lucide-react';
import Logo from '@/components/Logo';
import { getOAuthErrorMessage } from '@/lib/authErrors';
import { signInWithGoogle } from '@/lib/googleOAuth';
import { GoogleMark } from '@/components/auth/GoogleMark';

export default function SignIn() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [sheet, setSheet] = useState(() => searchParams.get('ouvrir') === '1');

  async function handleSignIn(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      if (!email.trim() || !password) {
        setError('Email et mot de passe requis');
        return;
      }

      const { data, error: signInError } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      });

      if (signInError) {
        setError(signInError.message || 'Erreur lors de la connexion');
        return;
      }

      if (!data?.user) {
        setError('Impossible de se connecter');
        return;
      }

      const { data: userProfile, error: profileError } = await supabase
        .from('users')
        .select('id, email, is_admin, full_name, role')
        .eq('id', data.user.id)
        .single();

      if (profileError?.code === 'PGRST116') {
        await supabase.from('users').insert([{
          id: data.user.id,
          email: data.user.email,
          full_name: '',
          role: 'provider',
          is_admin: false,
          verified: false,
        }]);
        navigate('/dashboard/profile');
        return;
      }

      if (profileError || !userProfile) {
        setError(profileError?.message || 'Impossible de lire le profil');
        return;
      }

      const isAdmin = userProfile.is_admin === true || userProfile.role === 'admin';
      if (isAdmin) navigate('/admin');
      else if (!userProfile.full_name?.trim()) navigate('/dashboard/profile');
      else navigate('/dashboard');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Une erreur est survenue');
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogleSignIn() {
    setError('');
    setLoading(true);
    try {
      await signInWithGoogle('signin');
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Erreur Google';
      setError(getOAuthErrorMessage(message));
    } finally {
      setLoading(false);
    }
  }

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

      {sheet && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 sm:items-center">
          <button type="button" className="absolute inset-0" aria-label="Fermer" onClick={() => setSheet(false)} />
          <div className="relative w-full max-w-md rounded-t-3xl bg-white px-5 pb-[max(1.25rem,var(--safe-bottom))] pt-4 text-[#0b1220] shadow-2xl sm:rounded-3xl sm:pb-5">
            <div className="mb-3 flex items-center justify-between">
              <p className="text-base font-semibold">Connexion</p>
              <button
                type="button"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[#f1f5f9]"
                aria-label="Fermer"
                onClick={() => setSheet(false)}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {error && (
              <div className="mb-3 flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
                <AlertCircle className="h-4 w-4 shrink-0" />
                {error}
              </div>
            )}
            <Button type="button" variant="outline" className="h-10 w-full gap-2 text-sm" disabled={loading} onClick={handleGoogleSignIn}>
              <GoogleMark className="h-4 w-4 shrink-0" />
              Continuer avec Google
            </Button>
            <div className="relative py-3">
              <div className="absolute inset-0 flex items-center"><span className="w-full border-t" /></div>
              <div className="relative flex justify-center text-[11px] uppercase">
                <span className="bg-white px-2 text-muted-foreground">ou</span>
              </div>
            </div>
            <form onSubmit={handleSignIn} className="space-y-3">
              <Input type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} required />
              <div className="relative">
                <Input
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Mot de passe"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              <div className="text-right">
                <Link to="/auth/forgot-password" className="text-sm text-primary hover:underline">
                  Mot de passe oublié ?
                </Link>
              </div>
              <Button type="submit" className="h-10 w-full rounded-full text-sm" disabled={loading}>
                {loading ? 'Connexion…' : 'Se connecter'}
              </Button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
