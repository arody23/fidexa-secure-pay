import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { AlertCircle, CheckCircle2, Clock, ArrowRight, ArrowLeft, Trash2, SwitchCamera } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { supabase } from '@/integrations/supabase/client';
import { useKYCUpload, useCamera } from '@/hooks/useKYC';
import { cn } from '@/lib/utils';

type DocumentType = 'selfie' | 'cni' | 'passport' | 'permis' | 'electoral_card';
type DocumentSide = 'recto' | 'verso' | 'single';
type KYCStep = 'selfie' | 'select-doc' | 'capture-doc' | 'review';

interface UploadedFile {
  name: string;
  path: string;
  type: DocumentType;
  side: DocumentSide;
  preview: string;
  timestamp: number;
}

const iconClass = 'h-8 w-8';
const DocumentIcons = {
  selfie: (
    <svg className={iconClass} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
      <circle cx="12" cy="7" r="4" />
    </svg>
  ),
  cni: (
    <svg className={iconClass} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
      <rect x="2" y="5" width="20" height="14" rx="2" />
      <circle cx="7" cy="10" r="2" />
      <line x1="11" y1="9" x2="19" y2="9" />
      <line x1="11" y1="12" x2="19" y2="12" />
      <line x1="5" y1="15" x2="19" y2="15" />
    </svg>
  ),
  passport: (
    <svg className={iconClass} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
      <path d="M6 4h12c1 0 2 1 2 2v12c0 1-1 2-2 2H6c-1 0-2-1-2-2V6c0-1 1-2 2-2z" />
      <circle cx="12" cy="10" r="3" />
      <path d="M8 16c2-1 4-1 4-1s2 0 4 1" />
    </svg>
  ),
  permis: (
    <svg className={iconClass} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
      <rect x="2" y="4" width="20" height="16" rx="2" />
      <circle cx="8" cy="11" r="2" />
      <line x1="12" y1="9" x2="20" y2="9" />
      <line x1="12" y1="12" x2="20" y2="12" />
      <line x1="12" y1="15" x2="20" y2="15" />
    </svg>
  ),
  electoral: (
    <svg className={iconClass} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <path d="M9 12l2 2 4-4" strokeLinecap="round" strokeLinejoin="round" />
      <line x1="3" y1="8" x2="21" y2="8" />
    </svg>
  ),
};

const DOCUMENT_TYPES = {
  selfie: {
    label: 'Selfie',
    icon: DocumentIcons.selfie,
    sides: ['single'] as const,
    tips: 'Photo claire de votre visage, éclairage naturel',
    description: 'Vérification de votre identité',
  },
  cni: {
    label: 'Carte d\'Identité',
    icon: DocumentIcons.cni,
    sides: ['recto', 'verso'] as const,
    tips: 'Recto et verso lisibles, pas de reflets',
    description: 'CNI ou équivalent',
  },
  passport: {
    label: 'Passeport',
    icon: DocumentIcons.passport,
    sides: ['recto', 'verso'] as const,
    tips: 'Pages clairement visibles',
    description: 'Passeport en cours de validité',
  },
  permis: {
    label: 'Permis de Conduire',
    icon: DocumentIcons.permis,
    sides: ['recto', 'verso'] as const,
    tips: 'Document lisible sans ombres',
    description: 'Permis valide',
  },
  electoral_card: {
    label: 'Carte d\'Électeur',
    icon: DocumentIcons.electoral,
    sides: ['recto', 'verso'] as const,
    tips: 'Document complet et visible',
    description: 'Carte d\'électeur',
  },
};


const StepIndicator = ({ steps, currentStep }: { steps: KYCStep[]; currentStep: KYCStep }) => {
  const stepLabels: Record<KYCStep, string> = {
    selfie: 'Selfie',
    'select-doc': 'Document',
    'capture-doc': 'Capture',
    review: 'Revue',
  };
  const currentIndex = steps.indexOf(currentStep);

  return (
    <div className="flex items-center gap-1 overflow-x-auto rounded-2xl border border-[#e2eaf3] bg-white p-3 shadow-[0_1px_2px_rgba(11,59,120,0.04)]">
      {steps.map((step, idx) => (
        <div key={step} className="relative flex min-w-0 flex-1 items-center">
          <div
            className={cn(
              'z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold',
              idx <= currentIndex ? 'bg-[#0b3b78] text-white' : 'bg-[#eef3f9] text-[#8a9bb0]'
            )}
          >
            {idx < currentIndex ? '✓' : idx + 1}
          </div>
          <span
            className={cn(
              'ml-1.5 hidden truncate text-xs font-medium sm:inline',
              idx <= currentIndex ? 'text-[#0b2f63]' : 'text-[#8a9bb0]'
            )}
          >
            {stepLabels[step]}
          </span>
          {idx < steps.length - 1 && (
            <div
              className={cn(
                'mx-1.5 h-px min-w-[8px] flex-1',
                idx < currentIndex ? 'bg-[#0b3b78]' : 'bg-[#e2eaf3]'
              )}
            />
          )}
        </div>
      ))}
    </div>
  );
};

export default function KYC() {
  const navigate = useNavigate();
  const [userId, setUserId] = useState<string | null>(null);
  const [kycStatus, setKycStatus] = useState<'pending' | 'verified' | 'rejected' | null>(null);
  const [currentStep, setCurrentStep] = useState<KYCStep>('selfie');
  const [selectedType, setSelectedType] = useState<DocumentType | null>(null);
  const [currentSide, setCurrentSide] = useState<DocumentSide>('recto');
  const [uploadedFiles, setUploadedFiles] = useState<UploadedFile[]>([]);
  const [showCamera, setShowCamera] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { uploadFile, deleteFile } = useKYCUpload();
  const {
    videoRef,
    canvasRef,
    startCamera,
    stopCamera,
    switchCamera,
    capturePhoto,
    cameraError,
    facingMode,
  } = useCamera();

  useEffect(() => {
    loadKycStatus();
  }, []);

  useEffect(() => {
    if (!showCamera) return;
    let cancelled = false;
    const facing = currentStep === 'selfie' ? 'user' : 'environment';
    (async () => {
      try {
        await startCamera(facing);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Erreur caméra');
          setShowCamera(false);
        }
      }
    })();
    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [showCamera, currentStep]);

  const loadKycStatus = async () => {
    try {
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError || !user) {
        navigate('/auth/signin');
        return;
      }

      setUserId(user.id);

      const { data, error: fetchError } = await supabase
        .from('users')
        .select('kyc_status, kyc_document_url')
        .eq('id', user.id)
        .single();

      if (fetchError) throw fetchError;

      // Only set status if it's not null
      const typedData = data as any;
      if (typedData?.kyc_status) {
        setKycStatus(typedData.kyc_status);
      } else {
        setKycStatus(null);
      }

      if (typedData?.kyc_document_url && typeof typedData.kyc_document_url === 'object') {
        const files = Object.values(typedData.kyc_document_url).flat() as UploadedFile[];
        setUploadedFiles(files);
      }
    } catch (err) {
      console.error('Error loading KYC status:', err);
      setError('Erreur au chargement du statut KYC');
    }
  };

  const handleStartCamera = () => {
    setError('');
    setShowCamera(true);
  };

  const handleCapture = async (isFromCamera: boolean, file?: File) => {
    try {
      if (!selectedType && currentStep !== 'selfie') {
        setError('Veuillez sélectionner un type de document');
        return;
      }
      if (!userId) return;

      let blob: Blob | null = null;

      if (isFromCamera) {
        blob = await capturePhoto();
      } else if (file) {
        if (!file.type.startsWith('image/')) {
          setError('Format non supporté.');
          return;
        }
        if (file.size > 8 * 1024 * 1024) {
          setError('Image trop volumineuse.');
          return;
        }
        blob = file;
      }

      if (!blob) {
        setError("Impossible d'obtenir l'image");
        return;
      }

      setUploading(true);
      setError('');

      const docType = currentStep === 'selfie' ? 'selfie' : selectedType!;
      const side = currentStep === 'selfie' ? 'single' : currentSide;

      const uploaded = await uploadFile(blob, docType, side as DocumentSide, userId);
      if (!uploaded) {
        setError('Échec de l\'envoi du fichier. Réessayez ou importez une autre photo.');
        return;
      }
      const { url, filePath } = uploaded;

      const newFile: UploadedFile = {
        name: `${docType}_${side}`,
        path: filePath,
        type: docType,
        side: side as DocumentSide,
        preview: url,
        timestamp: Date.now(),
      };

      setUploadedFiles(prev => [...prev, newFile]);

      if (currentStep === 'selfie') {
        setSuccess('Selfie capturé avec succès');
        setTimeout(() => {
          setCurrentStep('select-doc');
          setSuccess('');
        }, 1500);
      } else if (currentSide === 'recto' && currentStep === 'capture-doc') {
        const docConfig = DOCUMENT_TYPES[selectedType!];
        const docSides = docConfig.sides as readonly string[];
        if (docSides.includes('verso')) {
          setCurrentSide('verso');
          setSuccess('Recto capturé, veuillez capturer le verso');
        } else {
          setSuccess('Document capturé');
          setTimeout(() => {
            setCurrentStep('review');
            setSuccess('');
          }, 1500);
        }
      } else {
        setSuccess('Document capturé avec succès');
        setTimeout(() => {
          setCurrentStep('review');
          setSuccess('');
        }, 1500);
      }

      stopCamera();
      setShowCamera(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors de la capture');
    } finally {
      setUploading(false);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void handleCapture(false, file);
    }
    e.target.value = '';
  };

  const handleDeleteFile = async (filePath: string) => {
    try {
      if (!userId) return;
      
      // Extract document type and filename from path
      const parts = filePath.split('/');
      const documentType = parts[parts.length - 2] || 'selfie';
      const fileName = parts[parts.length - 1] || '';
      
      await deleteFile(userId, documentType, fileName);
      setUploadedFiles(prev => prev.filter(f => f.path !== filePath));
      setSuccess('Fichier supprimé');
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors de la suppression');
    }
  };

  const handleSubmitForVerification = async () => {
    try {
      if (!userId || uploadedFiles.length === 0) {
        setError('Veuillez télécharger au moins un document');
        return;
      }

      setSubmitting(true);
      setError('');

      // Prepare documents data
      const documentData = uploadedFiles.reduce((acc: any, file) => {
        if (!acc[file.type]) {
          acc[file.type] = [];
        }
        acc[file.type].push(file);
        return acc;
      }, {});

      // Update user with kyc_status and documents (cast to any to bypass type checking)
      const updateData: any = {
        kyc_status: 'pending',
        kyc_document_url: documentData,
      };

      const { error: updateError } = await supabase
        .from('users')
        .update(updateData)
        .eq('id', userId);

      if (updateError) throw updateError;

      setKycStatus('pending');
      setSuccess('Dossier soumis pour vérification. Un administrateur l\'examinera sous peu.');
      
      // Reset the form after 2 seconds
      setTimeout(() => {
        setSuccess('');
        setCurrentStep('selfie');
        setSelectedType(null);
        setCurrentSide('recto');
      }, 2000);
    } catch (err) {
      console.error('Submit error:', err);
      setError(err instanceof Error ? err.message : 'Erreur lors de la soumission');
    } finally {
      setSubmitting(false);
    }
  };

  if (!userId) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-[#dbe6f2] border-t-[#0b3b78]" />
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-2xl space-y-4 overflow-x-hidden">
      <div>
        <p className="text-xs font-medium uppercase tracking-wider text-[#8a9bb0]">Compte</p>
        <h1 className="text-xl font-semibold tracking-tight text-[#0b2f63] sm:text-2xl">
          Vérification d&apos;identité
        </h1>
        <p className="mt-1 text-sm text-[#5c7188]">Complétez votre KYC en quelques étapes</p>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {success && (
        <div className="flex items-center gap-2 rounded-2xl border border-[#e2eaf3] bg-white px-4 py-3 text-sm text-[#0b2f63] shadow-[0_1px_2px_rgba(11,59,120,0.04)]">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#178c52]" />
          {success}
        </div>
      )}

      {kycStatus === 'pending' && (
        <section className="overflow-hidden rounded-2xl border border-[#e2eaf3] bg-white shadow-[0_1px_2px_rgba(11,59,120,0.04)]">
          <div className="border-b border-[#eef3f9] px-4 py-3">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-[#0b2f63]">
              <Clock className="h-4 w-4 text-[#0b3b78]" />
              Vérification en attente
            </h2>
          </div>
          <div className="space-y-4 px-4 py-4">
            <p className="text-sm leading-relaxed text-[#5c7188]">
              Votre dossier est en cours d&apos;examen. Vous serez notifié sous 24–48 h.
            </p>
            <Button
              onClick={() => navigate('/dashboard/profile')}
              variant="outline"
              className="w-full border-[#dbe6f2]"
            >
              Retour au profil
            </Button>
          </div>
        </section>
      )}

      {kycStatus === 'verified' && (
        <section className="overflow-hidden rounded-2xl border border-[#e2eaf3] bg-white shadow-[0_1px_2px_rgba(11,59,120,0.04)]">
          <div className="border-b border-[#eef3f9] px-4 py-3">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-[#0b2f63]">
              <CheckCircle2 className="h-4 w-4 text-[#178c52]" />
              Profil vérifié
            </h2>
          </div>
          <div className="space-y-4 px-4 py-4">
            <p className="text-sm leading-relaxed text-[#5c7188]">
              Votre identité est confirmée. Tous les services FidexaPay sont disponibles.
            </p>
            <Button
              onClick={() => navigate('/dashboard/profile')}
              variant="outline"
              className="w-full border-[#dbe6f2]"
            >
              Retour au profil
            </Button>
          </div>
        </section>
      )}

        {/* Show form only if KYC not submitted or rejected */}
        {(kycStatus === null || kycStatus === 'rejected') && (
          <>
            {/* Step Indicator */}
            <StepIndicator steps={['selfie', 'select-doc', 'capture-doc', 'review']} currentStep={currentStep} />

            {/* Step Content */}
            <AnimatePresence mode="wait">
              {/* STEP 1: SELFIE */}
              {currentStep === 'selfie' && (
            <motion.div
              key="selfie"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.3 }}
            >
              <section className="overflow-hidden rounded-2xl border border-[#e2eaf3] bg-white shadow-[0_1px_2px_rgba(11,59,120,0.04)]">
                <div className="border-b border-[#eef3f9] px-4 py-3">
                  <h2 className="text-sm font-semibold text-[#0b2f63]">Prenez un selfie</h2>
                  <p className="mt-0.5 text-xs text-[#7a8fa6]">Photo claire du visage pour confirmer votre identité</p>
                </div>
                <div className="space-y-3 px-4 py-4">
                  {!showCamera ? (
                    <>
                      <div className="space-y-3 rounded-2xl border border-[#eef3f9] bg-[#f7fafc] px-4 py-8 text-center">
                        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#eef4ff] text-[#0b3b78]">
                          {DocumentIcons.selfie}
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-[#0b2f63]">Prêt à commencer ?</p>
                          <p className="mt-1 text-xs text-[#7a8fa6]">Caméra ou import photo</p>
                        </div>
                      </div>
                      {cameraError && <p className="text-sm text-destructive">{cameraError}</p>}
                      <Button onClick={handleStartCamera} className="h-11 w-full bg-[#0b3b78] hover:bg-[#0a3266]">
                        Ouvrir la caméra
                      </Button>
                      <Button
                        onClick={() => fileInputRef.current?.click()}
                        variant="outline"
                        className="h-11 w-full border-[#dbe6f2]"
                      >
                        Importer une photo
                      </Button>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        capture="user"
                        onChange={handleFileSelect}
                        className="hidden"
                      />
                    </>
                  ) : (
                    <>
                      <div className="relative overflow-hidden rounded-2xl bg-black" style={{ aspectRatio: '3/4' }}>
                        <video ref={videoRef} autoPlay playsInline muted className="h-full w-full object-cover" />
                        <div className="pointer-events-none absolute inset-0 rounded-2xl ring-2 ring-inset ring-[#0b3b78]/70" />
                        <Button
                          type="button"
                          size="icon"
                          variant="secondary"
                          className="absolute right-3 top-3 h-10 w-10 rounded-full bg-black/55 text-white hover:bg-black/70"
                          onClick={() =>
                            void switchCamera().catch((err) =>
                              setError(err instanceof Error ? err.message : 'Caméra')
                            )
                          }
                          aria-label={facingMode === 'user' ? 'Caméra arrière' : 'Caméra avant'}
                        >
                          <SwitchCamera className="h-5 w-5" />
                        </Button>
                      </div>
                      <canvas ref={canvasRef} className="hidden" />
                      <div className="flex gap-3">
                        <Button
                          onClick={() => handleCapture(true)}
                          disabled={uploading}
                          className="h-11 flex-1 bg-[#0b3b78] hover:bg-[#0a3266]"
                        >
                          {uploading ? 'Envoi…' : 'Capturer'}
                        </Button>
                        <Button
                          onClick={() => {
                            stopCamera();
                            setShowCamera(false);
                          }}
                          variant="outline"
                          className="h-11 flex-1 border-[#dbe6f2]"
                        >
                          Annuler
                        </Button>
                      </div>
                    </>
                  )}
                </div>
              </section>

              {uploadedFiles.some((f) => f.type === 'selfie') && (
                <Button
                  onClick={() => setCurrentStep('select-doc')}
                  className="h-11 w-full bg-[#0b3b78] hover:bg-[#0a3266]"
                >
                  Continuer <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              )}
            </motion.div>
          )}

          {/* STEP 2: SELECT DOCUMENT TYPE */}
          {currentStep === 'select-doc' && (
            <motion.div
              key="select-doc"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.3 }}
            >
              <section className="overflow-hidden rounded-2xl border border-[#e2eaf3] bg-white shadow-[0_1px_2px_rgba(11,59,120,0.04)]">
                <div className="border-b border-[#eef3f9] px-4 py-3">
                  <h2 className="text-sm font-semibold text-[#0b2f63]">Choisir un document</h2>
                  <p className="mt-0.5 text-xs text-[#7a8fa6]">Sélectionnez votre pièce d&apos;identité</p>
                </div>
                <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2">
                  {Object.entries(DOCUMENT_TYPES)
                    .filter(([key]) => key !== 'selfie')
                    .map(([key, doc]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => {
                          setSelectedType(key as DocumentType);
                          setCurrentStep('capture-doc');
                          setCurrentSide(doc.sides[0]);
                        }}
                        className={cn(
                          'rounded-2xl border p-4 text-left transition',
                          selectedType === key
                            ? 'border-[#0b3b78] bg-[#eef4ff]'
                            : 'border-[#e2eaf3] bg-white hover:border-[#b7c9de]'
                        )}
                      >
                        <div className="mb-2 text-[#0b3b78]">{doc.icon}</div>
                        <p className="text-sm font-semibold text-[#0b2f63]">{doc.label}</p>
                        <p className="mt-1 text-xs text-[#7a8fa6]">{doc.description}</p>
                      </button>
                    ))}
                </div>
              </section>

              <Button
                onClick={() => setCurrentStep('selfie')}
                variant="outline"
                className="h-11 w-full border-[#dbe6f2]"
              >
                <ArrowLeft className="mr-2 h-4 w-4" /> Retour
              </Button>
            </motion.div>
          )}

          {/* STEP 3: CAPTURE DOCUMENT */}
          {currentStep === 'capture-doc' && selectedType && (
            <motion.div
              key="capture-doc"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.3 }}
            >
              <section className="overflow-hidden rounded-2xl border border-[#e2eaf3] bg-white shadow-[0_1px_2px_rgba(11,59,120,0.04)]">
                <div className="flex items-start justify-between gap-3 border-b border-[#eef3f9] px-4 py-3">
                  <div>
                    <h2 className="text-sm font-semibold text-[#0b2f63]">
                      {DOCUMENT_TYPES[selectedType].label}
                    </h2>
                    <p className="mt-0.5 text-xs text-[#7a8fa6]">{DOCUMENT_TYPES[selectedType].tips}</p>
                  </div>
                  {DOCUMENT_TYPES[selectedType].sides.length > 1 && (
                    <span className="rounded-lg bg-[#eef4ff] px-2.5 py-1 text-xs font-semibold text-[#0b3b78]">
                      {currentSide === 'recto' ? 'Recto' : 'Verso'}
                    </span>
                  )}
                </div>
                <div className="space-y-3 px-4 py-4">
                  {!showCamera ? (
                    <>
                      <div className="space-y-3 rounded-2xl border border-[#eef3f9] bg-[#f7fafc] px-4 py-8 text-center">
                        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#eef4ff] text-[#0b3b78]">
                          {DOCUMENT_TYPES[selectedType].icon}
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-[#0b2f63]">
                            Capturer le {currentSide === 'recto' ? 'recto' : 'verso'}
                          </p>
                          <p className="mt-1 text-xs text-[#7a8fa6]">Document bien éclairé et lisible</p>
                        </div>
                      </div>
                      <Button onClick={handleStartCamera} className="h-11 w-full bg-[#0b3b78] hover:bg-[#0a3266]">
                        Ouvrir la caméra
                      </Button>
                      <Button
                        onClick={() => fileInputRef.current?.click()}
                        variant="outline"
                        className="h-11 w-full border-[#dbe6f2]"
                      >
                        Importer une photo
                      </Button>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        capture="environment"
                        onChange={handleFileSelect}
                        className="hidden"
                      />
                    </>
                  ) : (
                    <>
                      <div className="relative overflow-hidden rounded-2xl bg-black" style={{ aspectRatio: '16/9' }}>
                        <video ref={videoRef} autoPlay playsInline muted className="h-full w-full object-cover" />
                        <div className="pointer-events-none absolute inset-0 rounded-2xl ring-2 ring-inset ring-[#0b3b78]/70" />
                        <Button
                          type="button"
                          size="icon"
                          variant="secondary"
                          className="absolute right-3 top-3 h-10 w-10 rounded-full bg-black/55 text-white hover:bg-black/70"
                          onClick={() =>
                            void switchCamera().catch((err) =>
                              setError(err instanceof Error ? err.message : 'Caméra')
                            )
                          }
                          aria-label={facingMode === 'user' ? 'Caméra arrière' : 'Caméra avant'}
                        >
                          <SwitchCamera className="h-5 w-5" />
                        </Button>
                      </div>
                      <canvas ref={canvasRef} className="hidden" />
                      <div className="flex gap-3">
                        <Button
                          onClick={() => handleCapture(true)}
                          disabled={uploading}
                          className="h-11 flex-1 bg-[#0b3b78] hover:bg-[#0a3266]"
                        >
                          {uploading ? 'Envoi…' : 'Capturer'}
                        </Button>
                        <Button
                          onClick={() => {
                            stopCamera();
                            setShowCamera(false);
                          }}
                          variant="outline"
                          className="h-11 flex-1 border-[#dbe6f2]"
                        >
                          Annuler
                        </Button>
                      </div>
                    </>
                  )}
                </div>
              </section>
            </motion.div>
          )}

          {/* STEP 4: REVIEW */}
          {currentStep === 'review' && (
            <motion.div
              key="review"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.3 }}
            >
              <section className="overflow-hidden rounded-2xl border border-[#e2eaf3] bg-white shadow-[0_1px_2px_rgba(11,59,120,0.04)]">
                <div className="border-b border-[#eef3f9] px-4 py-3">
                  <h2 className="text-sm font-semibold text-[#0b2f63]">Revue des documents</h2>
                  <p className="mt-0.5 text-xs text-[#7a8fa6]">Vérifiez avant de soumettre</p>
                </div>
                <div className="space-y-4 px-4 py-4">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {uploadedFiles.map((file, idx) => (
                      <div
                        key={idx}
                        className="group relative overflow-hidden rounded-2xl border border-[#e2eaf3] bg-white"
                      >
                        <img
                          src={file.preview}
                          alt={file.name}
                          className="h-44 w-full object-cover"
                        />
                        <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-[#0b2f63]/80 px-3 py-2 text-xs text-white">
                          <span>
                            {file.type === 'selfie' ? 'Selfie' : `${file.type} · ${file.side}`}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleDeleteFile(file.path)}
                            className="rounded-full bg-white/15 p-1.5 hover:bg-white/25"
                            aria-label="Supprimer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="space-y-2 rounded-2xl border border-[#eef3f9] bg-[#f7fafc] px-4 py-3">
                    <p className="text-sm font-semibold text-[#0b2f63]">Avant de soumettre</p>
                    <ul className="space-y-1.5 text-xs text-[#5c7188]">
                      <li>{uploadedFiles.some((f) => f.type === 'selfie') ? '✓' : '○'} Selfie clair</li>
                      <li>{uploadedFiles.length >= 2 ? '✓' : '○'} Documents complets</li>
                      <li>✓ Pas de reflets ni ombres fortes</li>
                    </ul>
                  </div>

                  <Button
                    onClick={handleSubmitForVerification}
                    disabled={uploadedFiles.length === 0 || submitting}
                    className="h-11 w-full bg-[#0b3b78] hover:bg-[#0a3266]"
                  >
                    {submitting ? 'Envoi…' : 'Soumettre pour vérification'}
                  </Button>
                  <Button
                    onClick={() => setCurrentStep('select-doc')}
                    variant="outline"
                    className="h-11 w-full border-[#dbe6f2]"
                  >
                    <ArrowLeft className="mr-2 h-4 w-4" /> Ajouter un document
                  </Button>
                </div>
              </section>
            </motion.div>
          )}
            </AnimatePresence>
          </>
        )}
    </div>
  );
}
