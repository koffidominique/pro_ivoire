import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Mail, Lock, User, Phone, ArrowRight, ShieldCheck, LogIn, UserPlus } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAppStore } from '../store/useAppStore';
import { isValidPhoneCI, normalizePhoneCI } from '../utils/format';

export const AuthPage: React.FC = () => {
  const navigate = useNavigate();

  const [isLogin, setIsLogin] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });

  // Champs de formulaire
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('+225');

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setMessage({ type: '', text: '' });

    if (!supabase) {
      // Fallback local UI si Supabase n'est pas configuré
      const user = useAppStore.getState().users.find((u) => u.email === email);
      if (user) {
        useAppStore.getState().setCurrentUser(user.id);
        navigate('/');
      } else {
        setMessage({ type: 'error', text: 'Identifiants invalides.' });
        setIsLoading(false);
      }
      return;
    }

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    setIsLoading(false);

    if (error) {
      setMessage({ type: 'error', text: `Erreur de connexion : ${error.message}` });
    } else {
      // Synchro locale Zustand
      const existingUser = useAppStore.getState().users.find((u) => u.email === email);
      if (existingUser) {
        useAppStore.getState().setCurrentUser(existingUser.id);
      } else if (data.user) {
        const newUser = useAppStore.getState().registerClient({
          firstName: data.user.user_metadata?.first_name || 'Client',
          lastName: data.user.user_metadata?.last_name || '',
          phoneE164: data.user.user_metadata?.phone || '+22500000000',
          email: email,
        });
        useAppStore.getState().setCurrentUser(newUser.id);
      }
      navigate('/');
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setMessage({ type: '', text: '' });

    const normalizedPhone = normalizePhoneCI(phone);
    if (!isValidPhoneCI(normalizedPhone)) {
      setMessage({ type: 'error', text: 'Numéro de téléphone ivoirien invalide (+225).' });
      setIsLoading(false);
      return;
    }

    if (!supabase) {
      // Fallback local UI
      const newUser = useAppStore.getState().registerClient({
        firstName: firstName,
        lastName: lastName,
        phoneE164: normalizedPhone,
        email: email,
      });
      useAppStore.getState().setCurrentUser(newUser.id);
      navigate('/');
      return;
    }

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          first_name: firstName,
          last_name: lastName,
          phone: normalizedPhone,
        },
      },
    });

    setIsLoading(false);

    if (error) {
      setMessage({ type: 'error', text: `Erreur d'inscription : ${error.message}` });
    } else {
      // Synchro locale Zustand
      const newUser = useAppStore.getState().registerClient({
        firstName: firstName,
        lastName: lastName,
        phoneE164: normalizedPhone,
        email: email,
      });
      useAppStore.getState().setCurrentUser(newUser.id);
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
            {isLogin ? 'Bon retour !' : 'Rejoignez IvoirePro'}
          </h2>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
            {isLogin 
              ? 'Connectez-vous pour accéder à vos services et demandes.'
              : 'Créez un compte pour trouver des professionnels de confiance.'}
          </p>
        </div>

        {/* Tabs */}
        <div className="flex rounded-xl bg-slate-200/50 p-1 dark:bg-slate-800/50">
          <button
            onClick={() => { setIsLogin(true); setMessage({type:'', text:''}); }}
            className={`flex flex-1 items-center justify-center gap-2 rounded-lg py-2.5 text-sm font-semibold transition-all ${
              isLogin
                ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            <LogIn className="h-4 w-4" />
            Connexion
          </button>
          <button
            onClick={() => { setIsLogin(false); setMessage({type:'', text:''}); }}
            className={`flex flex-1 items-center justify-center gap-2 rounded-lg py-2.5 text-sm font-semibold transition-all ${
              !isLogin
                ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            <UserPlus className="h-4 w-4" />
            Inscription
          </button>
        </div>

        {/* Message d'alerte */}
        {message.text && (
          <div className={`rounded-xl border p-4 text-sm font-medium shadow-sm ${
            message.type === 'error' 
              ? 'border-red-200 bg-red-50 text-red-900 dark:border-red-900/50 dark:bg-red-900/20 dark:text-red-200'
              : 'border-teal-200 bg-teal-50 text-teal-900 dark:border-teal-900/50 dark:bg-teal-900/20 dark:text-teal-200'
          }`}>
            {message.text}
          </div>
        )}

        {/* Carte Formulaire */}
        <div className="overflow-hidden rounded-3xl bg-white shadow-xl shadow-slate-200/50 ring-1 ring-slate-200 dark:bg-slate-900 dark:shadow-none dark:ring-slate-800">
          <div className="p-8">
            
            {/* FORMULAIRE CONNEXION */}
            {isLogin ? (
              <form onSubmit={handleLogin} className="space-y-5">
                <div>
                  <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                    Adresse Email
                  </label>
                  <div className="relative mt-2 rounded-xl shadow-sm">
                    <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4">
                      <Mail className="h-5 w-5 text-slate-400" />
                    </div>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="block w-full rounded-xl border-0 py-3.5 pl-12 pr-4 text-slate-900 ring-1 ring-inset ring-slate-300 placeholder:text-slate-400 focus:ring-2 focus:ring-inset focus:ring-teal-600 sm:text-sm sm:leading-6 dark:bg-slate-800 dark:text-white dark:ring-slate-700 dark:focus:ring-teal-500"
                      placeholder="vous@exemple.com"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                    Mot de passe
                  </label>
                  <div className="relative mt-2 rounded-xl shadow-sm">
                    <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4">
                      <Lock className="h-5 w-5 text-slate-400" />
                    </div>
                    <input
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="block w-full rounded-xl border-0 py-3.5 pl-12 pr-4 text-slate-900 ring-1 ring-inset ring-slate-300 placeholder:text-slate-400 focus:ring-2 focus:ring-inset focus:ring-teal-600 sm:text-sm sm:leading-6 dark:bg-slate-800 dark:text-white dark:ring-slate-700 dark:focus:ring-teal-500"
                      placeholder="••••••••"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isLoading}
                  className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-teal-600 px-4 py-3.5 text-sm font-bold text-white shadow-sm hover:bg-teal-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 disabled:opacity-70 transition-all"
                >
                  {isLoading ? 'Connexion en cours...' : 'Se connecter'}
                  {!isLoading && <ArrowRight className="h-4 w-4" />}
                </button>
              </form>
            ) : (
            
            /* FORMULAIRE INSCRIPTION */
              <form onSubmit={handleRegister} className="space-y-5">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                      Prénom
                    </label>
                    <div className="relative mt-2 rounded-xl shadow-sm">
                      <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
                        <User className="h-4 w-4 text-slate-400" />
                      </div>
                      <input
                        type="text"
                        required
                        value={firstName}
                        onChange={(e) => setFirstName(e.target.value)}
                        className="block w-full rounded-xl border-0 py-3 pl-10 pr-3 text-slate-900 ring-1 ring-inset ring-slate-300 placeholder:text-slate-400 focus:ring-2 focus:ring-inset focus:ring-teal-600 sm:text-sm dark:bg-slate-800 dark:text-white dark:ring-slate-700 dark:focus:ring-teal-500"
                        placeholder="Koffi"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                      Nom
                    </label>
                    <input
                      type="text"
                      required
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      className="mt-2 block w-full rounded-xl border-0 py-3 px-4 text-slate-900 ring-1 ring-inset ring-slate-300 placeholder:text-slate-400 focus:ring-2 focus:ring-inset focus:ring-teal-600 sm:text-sm dark:bg-slate-800 dark:text-white dark:ring-slate-700 dark:focus:ring-teal-500"
                      placeholder="Touré"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                    Adresse Email
                  </label>
                  <div className="relative mt-2 rounded-xl shadow-sm">
                    <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4">
                      <Mail className="h-5 w-5 text-slate-400" />
                    </div>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="block w-full rounded-xl border-0 py-3.5 pl-12 pr-4 text-slate-900 ring-1 ring-inset ring-slate-300 placeholder:text-slate-400 focus:ring-2 focus:ring-inset focus:ring-teal-600 sm:text-sm dark:bg-slate-800 dark:text-white dark:ring-slate-700 dark:focus:ring-teal-500"
                      placeholder="vous@exemple.com"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                    Téléphone (+225)
                  </label>
                  <div className="relative mt-2 rounded-xl shadow-sm">
                    <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4">
                      <Phone className="h-5 w-5 text-slate-400" />
                    </div>
                    <input
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="block w-full rounded-xl border-0 py-3.5 pl-12 pr-4 text-slate-900 ring-1 ring-inset ring-slate-300 placeholder:text-slate-400 focus:ring-2 focus:ring-inset focus:ring-teal-600 sm:text-sm dark:bg-slate-800 dark:text-white dark:ring-slate-700 dark:focus:ring-teal-500"
                      placeholder="+225 07 08 12 34 56"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                    Mot de passe
                  </label>
                  <div className="relative mt-2 rounded-xl shadow-sm">
                    <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4">
                      <Lock className="h-5 w-5 text-slate-400" />
                    </div>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="block w-full rounded-xl border-0 py-3.5 pl-12 pr-4 text-slate-900 ring-1 ring-inset ring-slate-300 placeholder:text-slate-400 focus:ring-2 focus:ring-inset focus:ring-teal-600 sm:text-sm dark:bg-slate-800 dark:text-white dark:ring-slate-700 dark:focus:ring-teal-500"
                      placeholder="Min. 6 caractères"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isLoading}
                  className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-3.5 text-sm font-bold text-white shadow-sm hover:bg-slate-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 disabled:bg-slate-300 disabled:text-slate-500 transition-all dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100 dark:disabled:bg-slate-800"
                >
                  {isLoading ? 'Création en cours...' : 'Créer mon compte'}
                </button>
              </form>
            )}
          </div>
          
          {/* Footer Card */}
          <div className="border-t border-slate-100 bg-slate-50/50 px-8 py-5 dark:border-slate-800/50 dark:bg-slate-800/20 text-center">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              En continuant, vous acceptez nos{' '}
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
