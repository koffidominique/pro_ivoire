import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Phone, ArrowRight, ShieldCheck, Zap } from 'lucide-react';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { isValidPhoneCI, normalizePhoneCI } from '../utils/format';

export const AuthPage: React.FC = () => {
  const navigate = useNavigate();

  const [phone, setPhone] = useState('+22507');
  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [message, setMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleSupabaseOtpSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = normalizePhoneCI(phone);
    if (!isValidPhoneCI(normalized)) {
      setMessage('Numéro ivoirien invalide. Format attendu : +225 suivi de 8 à 10 chiffres.');
      return;
    }
    if (!supabase) {
      setMessage('Le service d’authentification est momentanément indisponible.');
      return;
    }

    setIsLoading(true);
    setMessage('');
    
    const { error } = await supabase.auth.signInWithOtp({ phone: normalized });
    setIsLoading(false);

    if (error) {
      setMessage(`Erreur d'envoi du SMS : ${error.message}`);
    } else {
      setOtpSent(true);
      setMessage(`Code de sécurité envoyé par SMS au ${normalized}.`);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) return;

    setIsLoading(true);
    setMessage('');

    const { error } = await supabase.auth.verifyOtp({
      phone: normalizePhoneCI(phone),
      token: otpCode.trim(),
      type: 'sms',
    });

    setIsLoading(false);

    if (error) {
      setMessage(`Code invalide ou expiré. Veuillez réessayer.`);
    } else {
      // Pour la démo, si l'authentification réussit on va chercher ou créer le user dans le store local
      const existingUser = useAppStore.getState().users.find((u) => u.phoneE164 === normalizePhoneCI(phone));
      if (existingUser) {
        useAppStore.getState().setCurrentUser(existingUser.id);
      } else {
        const newUser = useAppStore.getState().registerClient({
          firstName: 'Nouveau',
          lastName: 'Client',
          phoneE164: normalizePhoneCI(phone)
        });
        useAppStore.getState().setCurrentUser(newUser.id);
      }
      
      // Redirection après succès
      navigate('/');
    }
  };

  return (
    <div className="flex min-h-[85vh] items-center justify-center bg-slate-50 px-4 py-12 dark:bg-slate-950 sm:px-6 lg:px-8">
      <div className="w-full max-w-md space-y-8">
        
        {/* En-tête */}
        <div className="text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-teal-600 shadow-lg shadow-teal-500/30">
            <ShieldCheck className="h-8 w-8 text-white" />
          </div>
          <h2 className="mt-6 font-display text-3xl font-extrabold text-slate-900 dark:text-white">
            Bienvenue sur IvoirePro
          </h2>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
            Connectez-vous ou créez votre compte en un instant avec votre numéro de téléphone.
          </p>
        </div>

        {/* Message d'alerte */}
        {message && (
          <div className="rounded-xl border border-teal-200 bg-teal-50 p-4 text-sm font-medium text-teal-900 shadow-sm dark:border-teal-900/50 dark:bg-teal-900/20 dark:text-teal-200">
            {message}
          </div>
        )}

        {/* Carte Formulaire */}
        <div className="overflow-hidden rounded-3xl bg-white shadow-xl shadow-slate-200/50 ring-1 ring-slate-200 dark:bg-slate-900 dark:shadow-none dark:ring-slate-800">
          <div className="p-8">
            {!otpSent ? (
              <form onSubmit={handleSupabaseOtpSend} className="space-y-6">
                <div>
                  <label htmlFor="phone" className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                    Numéro de téléphone
                  </label>
                  <div className="relative mt-2 rounded-xl shadow-sm">
                    <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4">
                      <Phone className="h-5 w-5 text-slate-400" />
                    </div>
                    <input
                      type="tel"
                      name="phone"
                      id="phone"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="block w-full rounded-xl border-0 py-3.5 pl-12 pr-4 text-slate-900 ring-1 ring-inset ring-slate-300 placeholder:text-slate-400 focus:ring-2 focus:ring-inset focus:ring-teal-600 sm:text-sm sm:leading-6 dark:bg-slate-800 dark:text-white dark:ring-slate-700 dark:focus:ring-teal-500"
                      placeholder="+225 07 08 12 34 56"
                    />
                  </div>
                  <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                    Format requis : +225 suivi de vos 10 chiffres (ex: +2250700112233).
                  </p>
                </div>

                <button
                  type="submit"
                  disabled={isLoading}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-teal-600 px-4 py-3.5 text-sm font-bold text-white shadow-sm hover:bg-teal-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 disabled:opacity-70 transition-all"
                >
                  {isLoading ? 'Envoi en cours...' : 'Recevoir le code SMS'}
                  {!isLoading && <ArrowRight className="h-4 w-4" />}
                </button>
              </form>
            ) : (
              <form onSubmit={handleVerifyOtp} className="space-y-6">
                <div>
                  <label htmlFor="otp" className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                    Code de vérification (6 chiffres)
                  </label>
                  <div className="relative mt-2 rounded-xl shadow-sm">
                    <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4">
                      <Zap className="h-5 w-5 text-slate-400" />
                    </div>
                    <input
                      type="text"
                      name="otp"
                      id="otp"
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      className="block w-full rounded-xl border-0 py-3.5 pl-12 pr-4 text-center text-2xl tracking-[0.5em] text-slate-900 ring-1 ring-inset ring-slate-300 placeholder:text-slate-300 focus:ring-2 focus:ring-inset focus:ring-teal-600 dark:bg-slate-800 dark:text-white dark:ring-slate-700 dark:focus:ring-teal-500"
                      placeholder="------"
                      maxLength={6}
                      autoComplete="one-time-code"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isLoading || otpCode.length !== 6}
                  className="flex w-full items-center justify-center rounded-xl bg-slate-900 px-4 py-3.5 text-sm font-bold text-white shadow-sm hover:bg-slate-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 disabled:bg-slate-300 disabled:text-slate-500 transition-all dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100 dark:disabled:bg-slate-800"
                >
                  {isLoading ? 'Vérification...' : 'Confirmer et me connecter'}
                </button>

                <div className="text-center">
                  <button
                    type="button"
                    onClick={() => {
                      setOtpSent(false);
                      setOtpCode('');
                      setMessage('');
                    }}
                    className="text-sm font-medium text-teal-600 hover:text-teal-500 dark:text-teal-400"
                  >
                    Modifier le numéro de téléphone
                  </button>
                </div>
              </form>
            )}
          </div>
          
          {/* Footer Card */}
          <div className="border-t border-slate-100 bg-slate-50/50 px-8 py-5 dark:border-slate-800/50 dark:bg-slate-800/20 text-center">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              En vous connectant, vous acceptez nos{' '}
              <Link to="/legal/cgu" className="font-semibold text-slate-900 hover:underline dark:text-white">
                Conditions d'utilisation
              </Link>{' '}
              et notre{' '}
              <Link to="/legal/confidentialite" className="font-semibold text-slate-900 hover:underline dark:text-white">
                Politique de confidentialité
              </Link>.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

