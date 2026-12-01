-- Versions publiées de l'app native (Android / iOS).
-- L'app compare App.getInfo().build (versionCode) avec version_code.

CREATE TABLE IF NOT EXISTS public.app_releases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  platform text NOT NULL CHECK (platform IN ('android', 'ios')),
  version_code int NOT NULL CHECK (version_code > 0),
  version_name text NOT NULL,
  apk_url text NOT NULL,
  force_update boolean NOT NULL DEFAULT false,
  notes text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (platform, version_code)
);

CREATE INDEX IF NOT EXISTS idx_app_releases_platform_active
  ON public.app_releases (platform, is_active, version_code DESC);

ALTER TABLE public.app_releases ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS app_releases_public_select ON public.app_releases;
CREATE POLICY app_releases_public_select
  ON public.app_releases
  FOR SELECT
  TO anon, authenticated
  USING (is_active = true);

DROP POLICY IF EXISTS app_releases_admin_all ON public.app_releases;
CREATE POLICY app_releases_admin_all
  ON public.app_releases
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.users u
      WHERE u.id = auth.uid() AND (u.is_admin = true OR u.role = 'admin')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.users u
      WHERE u.id = auth.uid() AND (u.is_admin = true OR u.role = 'admin')
    )
  );

-- Version actuellement téléchargeable sur le site (APK versionCode=1 / 1.0).
INSERT INTO public.app_releases (
  platform, version_code, version_name, apk_url, force_update, notes, is_active
)
VALUES (
  'android',
  1,
  '1.0',
  'https://fidexa-secure-pay.vercel.app/downloads/FidexaPay.apk',
  false,
  'Version publiée sur le bouton téléchargement.',
  true
)
ON CONFLICT (platform, version_code) DO UPDATE SET
  version_name = EXCLUDED.version_name,
  apk_url = EXCLUDED.apk_url,
  notes = EXCLUDED.notes,
  is_active = true,
  updated_at = now();
