import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Phone, UserCheck } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { isValidPhoneCI, normalizePhoneCI } from '../utils/format';

export const AuthPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    users,
    currentUserId,
    setCurrentUser,
    registerClient,
  } = useAppStore();

  const [phone, setPhone] = useState('+22507');
  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [message, setMessage] = useState('');

  const currentUser = users.find((u) => u.id === currentUserId);

  // Ne jamais exposer les comptes SuperAdmin / Admin dans le sélecteur public
  const publicDemoUsers = users.filter(
    (u) => !u.roles.some((r) => ['SUPER_ADMIN', 'ADMIN', 'MODERATOR', 'CASHIER'].includes(r))
  );

  const handleSupabaseOtpSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = normalizePhoneCI(phone);
    if (!isValidPhoneCI(normalized)) {
      setMessage('Numéro ivoirien invalide. Format attendu : +225 suivi de 8 à 10 chiffres.');
      return;
    }
    if (!supabase) {
      setMessage('Supabase Auth non configuré dans cet aperçu : utilisez l’inscription directe ou les profils Client/Pro ci-dessous.');
      return;
    }
    const { error } = await supabase.auth.signInWithOtp({ phone: normalized });
    if (error) {
      setMessage(`Erreur OTP Supabase : ${error.message}`);
    } else {
      setOtpSent(true);
      setMessage(`Code OTP envoyé par SMS au ${normalized}.`);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    const { error } = await supabase.auth.verifyOtp({
      phone: normalizePhoneCI(phone),
      token: otpCode.trim(),
      type: 'sms',
    });
    if (error) {
      setMessage(`Code invalide : ${error.message}`);
    } else {
      setMessage('Connexion vérifiée.');
      navigate('/');
    }
  };

  const handleQuickClientCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = normalizePhoneCI(phone);
    if (!isValidPhoneCI(normalized)) {
      setMessage('Numéro +225 invalide.');
      return;
    }
    if (!firstName.trim() || !lastName.trim()) {
      setMessage('Renseignez votre prénom et votre nom.');
      return;
    }
    registerClient({
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      phoneE164: normalized,
    });
    setMessage('Compte client créé dans l’espace actif.');
    navigate('/');
  };

  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
      <div className="border-b border-slate-200 pb-5 dark:border-slate-800">
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
          Connexion Client & Professionnel
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Authentification par numéro +225 via Supabase Auth, ou bascule entre les comptes Client et Artisan de démonstration.
        </p>
      </div>

      {message && (
        <div className="rounded-xl border border-teal-300 bg-teal-50 px-4 py-3 text-xs font-medium text-teal-900 dark:border-teal-800 dark:bg-teal-950/60 dark:text-teal-200">
          {message}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Authentification +225 */}
        <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2">
            <Phone className="h-5 w-5 text-teal-700" />
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              {isSupabaseConfigured ? 'Connexion OTP Côte d’Ivoire (+225)' : 'Créer un compte client (+225)'}
            </h2>
          </div>

          {!isSupabaseConfigured && (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Supabase Auth n&apos;étant pas connecté dans cet aperçu, aucun SMS factice n&apos;est simulé. Créez un profil client local ou sélectionnez un compte Client / Artisan ci-contre.
            </p>
          )}

          {isSupabaseConfigured ? (
            !otpSent ? (
              <form onSubmit={handleSupabaseOtpSend} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">Téléphone (+225)</label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+2250708123456"
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <button type="submit" className="w-full rounded-lg bg-teal-700 px-4 py-2.5 text-xs font-bold text-white hover:bg-teal-800">
                  Recevoir un code SMS
                </button>
              </form>
            ) : (
              <form onSubmit={handleVerifyOtp} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">Code reçu par SMS</label>
                  <input
                    type="text"
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value)}
                    placeholder="123456"
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <button type="submit" className="w-full rounded-lg bg-teal-700 px-4 py-2.5 text-xs font-bold text-white hover:bg-teal-800">
                  Valider le code
                </button>
              </form>
            )
          ) : (
            <form onSubmit={handleQuickClientCreate} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">Prénom</label>
                  <input
                    type="text"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    placeholder="Koffi"
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">Nom</label>
                  <input
                    type="text"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    placeholder="Touré"
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">Téléphone (+225)</label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <button type="submit" className="w-full rounded-lg bg-teal-700 px-4 py-2.5 text-xs font-bold text-white hover:bg-teal-800">
                Créer mon compte client
              </button>
            </form>
          )}
        </section>

        {/* Sélecteur de profils Client / Artisan uniquement */}
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2">
            <UserCheck className="h-5 w-5 text-teal-700" />
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Comptes Client & Artisan (Aperçu)
            </h2>
          </div>
          <p className="text-xs text-slate-500">
            Session actuelle : <strong className="text-slate-900 dark:text-white">{currentUser ? `${currentUser.firstName} ${currentUser.lastName}` : 'Visiteur'}</strong>
          </p>

          <div className="space-y-2">
            {publicDemoUsers.slice(0, 6).map((u) => {
              const active = u.id === currentUserId;
              return (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => {
                    setCurrentUser(u.id);
                    setMessage(`Connecté en tant que ${u.firstName} ${u.lastName}`);
                  }}
                  className={`flex w-full items-center justify-between rounded-xl border p-3 text-left text-xs transition-colors ${
                    active
                      ? 'border-teal-700 bg-teal-50 dark:border-teal-500 dark:bg-teal-950/50'
                      : 'border-slate-200 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/50'
                  }`}
                >
                  <div>
                    <div className="font-semibold text-slate-900 dark:text-white">
                      {u.firstName} {u.lastName}
                    </div>
                    <div className="text-slate-500">
                      {u.phoneE164} · {u.roles.includes('PROFESSIONAL') ? 'Artisan / Professionnel' : 'Client'}
                    </div>
                  </div>
                  <span className="font-semibold text-teal-700 dark:text-teal-400">
                    {active ? 'Actif' : 'Basculer'}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
};
