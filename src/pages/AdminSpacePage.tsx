import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  Download,
  Globe,
  Layers,
  ShieldAlert,
  ShieldCheck,
  Users,
  Banknote,
  ClipboardList,
  RefreshCw,
  Terminal,
  Lock,
} from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import {
  formatDateTimeCI,
  formatXOF,
  INTERVENTION_STATUS_LABELS,
  PRO_STATUS_LABELS,
} from '../utils/format';
import { SearchGoogleMap } from '../components/maps/AbidjanMap';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

type AdminTab =
  | 'kpis'
  | 'pros'
  | 'clients'
  | 'categories'
  | 'geography'
  | 'interventions'
  | 'boosts'
  | 'moderation'
  | 'roles';

export const AdminSpacePage: React.FC = () => {
  const {
    users,
    currentUserId,
    setCurrentUser,
    professionals,
    categories,
    cities,
    communes,
    interventions,
    boostPlans,
    boostOrders,
    platformCashRecords,
    complaints,
    reviews,
    auditLogs,
    claimedAdminPasswordHash,
    claimFirstRunAdmin,
    verifyProfessionalByAdmin,
    toggleClientSuspension,
    addCategory,
    toggleCategoryActive,
    addCityWithCommune,
    recordBoostCashByAgent,
    activateBoostByAdmin,
    updateBoostPlan,
    resolveComplaint,
    flagReview,
    assignUserRole,
    resetDemoWorkspace,
  } = useAppStore();

  const currentUser = users.find((u) => u.id === currentUserId);
  const isStaff = Boolean(
    currentUser?.roles.some((r) => ['SUPER_ADMIN', 'ADMIN', 'MODERATOR', 'CASHIER'].includes(r))
  );

  // Authentification console webmaster
  const [webmasterEmail, setWebmasterEmail] = useState('');
  const [webmasterSecret, setWebmasterSecret] = useState('');
  const [authError, setAuthError] = useState('');

  const [tab, setTab] = useState<AdminTab>('kpis');
  const [reasonDrafts, setReasonDrafts] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState('');

  // Catégorie CRUD
  const [newCatName, setNewCatName] = useState('');
  const [newCatDesc, setNewCatDesc] = useState('');
  const [newCatSubs, setNewCatSubs] = useState('');

  // Expansion géographique CI
  const [newCityName, setNewCityName] = useState('');
  const [newCommuneName, setNewCommuneName] = useState('');
  const [newNbName, setNewNbName] = useState('');
  const [newCityLat, setNewCityLat] = useState(4.7485);
  const [newCityLng, setNewCityLng] = useState(-6.6363);

  const adminName = currentUser ? `${currentUser.firstName} ${currentUser.lastName}` : 'Webmaster';

  const platformCashTotal = useMemo(
    () => platformCashRecords.reduce((acc, r) => acc + r.amountXof, 0),
    [platformCashRecords]
  );
  const clientToProCashTotal = useMemo(
    () =>
      interventions
        .filter((i) => i.cashPayment?.status === 'CONFIRMED_BY_CLIENT')
        .reduce((acc, i) => acc + (i.cashPayment?.reportedAmountXof || 0), 0),
    [interventions]
  );

  const categoryNames = useMemo(
    () => Object.fromEntries(categories.map((c) => [c.id, c.name])),
    [categories]
  );

  const communeCounts = useMemo(() => {
    const map: Record<string, number> = {};
    communes.forEach((c) => {
      map[c.name] = professionals.filter((p) => p.communeId === c.id).length;
    });
    return Object.entries(map)
      .filter(([, count]) => count > 0)
      .slice(0, 6);
  }, [communes, professionals]);

  const handleWebmasterLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');

    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.auth.signInWithPassword({
        email: webmasterEmail.trim(),
        password: webmasterSecret,
      });
      if (error) {
        setAuthError(`Authentification Webmaster refusée : ${error.message}`);
        return;
      }
      setCurrentUser('user-admin-demo');
      return;
    }

    if (!webmasterEmail.includes('@') || webmasterSecret.length < 8) {
      setAuthError('Saisissez un e-mail webmaster valide et un secret d’au moins 8 caractères.');
      return;
    }

    if (!claimedAdminPasswordHash) {
      claimFirstRunAdmin(webmasterEmail.trim());
    }
    setCurrentUser('user-admin-demo');
  };

  const handleExportCsv = () => {
    const header = ['Reference', 'Client', 'Statut', 'Adresse', 'Montant_FCFA', 'Date'];
    const rows = interventions.map((i) => [
      i.referenceCode,
      i.clientName,
      i.status,
      `"${i.addressText.replace(/"/g, '""')}"`,
      String(i.finalAmountXof || 0),
      i.createdAt,
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'ivoirepro-interventions.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!isStaff) {
    return (
      <div className="mx-auto max-w-lg px-4 py-14 sm:px-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2.5 text-amber-700 dark:text-amber-400">
            <Terminal className="h-5 w-5" />
            <span className="font-mono text-xs font-semibold uppercase tracking-wider">
              Console Webmaster · Zone privée
            </span>
          </div>
          <h1 className="mt-2 font-display text-2xl font-bold text-slate-900 dark:text-white">
            Accès SuperAdmin restreint
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            Cet espace n&apos;est pas visible dans la navigation publique et reste strictement réservé au webmaster de la plateforme. Authentifiez-vous ci-dessous ou via la console développeur (<code className="font-mono">ivoireproConsole.authorize(email, secret)</code>).
          </p>

          {authError && (
            <div className="mt-4 rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-xs text-rose-800 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-200">
              {authError}
            </div>
          )}

          <form onSubmit={handleWebmasterLogin} className="mt-5 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Identifiant e-mail Webmaster
              </label>
              <input
                type="email"
                required
                value={webmasterEmail}
                onChange={(e) => setWebmasterEmail(e.target.value)}
                placeholder="webmaster@domaine.ci"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {claimedAdminPasswordHash || isSupabaseConfigured
                  ? 'Mot de passe / Secret console'
                  : 'Définir le secret Webmaster initial (min. 8 car.)'}
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={webmasterSecret}
                onChange={(e) => setWebmasterSecret(e.target.value)}
                placeholder="••••••••"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <button
              type="submit"
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-xs font-bold text-white hover:bg-slate-800 dark:bg-teal-600 dark:hover:bg-teal-500"
            >
              <Lock className="h-3.5 w-3.5" />
              <span>Ouvrir la console Webmaster</span>
            </button>
          </form>
        </div>
      </div>
    );
  }

  const tabs: Array<{ id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'kpis', label: 'Tableau de bord', icon: BarChart3 },
    { id: 'pros', label: `Validation Pros (${professionals.filter((p) => p.verificationStatus === 'PENDING_REVIEW').length})`, icon: ShieldCheck },
    { id: 'clients', label: 'Clients', icon: Users },
    { id: 'categories', label: 'Catégories & Métiers', icon: Layers },
    { id: 'geography', label: 'Expansion Géographique', icon: Globe },
    { id: 'interventions', label: 'Interventions & Carte', icon: ClipboardList },
    { id: 'boosts', label: 'Boosts & Caisse Espèces', icon: Banknote },
    { id: 'moderation', label: 'Réclamations & Avis', icon: ShieldAlert },
    { id: 'roles', label: 'Rôles & Audit', icon: Users },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-5 dark:border-slate-800">
        <div>
          <div className="font-mono text-xs font-semibold uppercase tracking-wider text-teal-700 dark:text-teal-400">
            Console Webmaster privée · RBAC actif
          </div>
          <h1 className="mt-1 font-display text-2xl font-extrabold text-slate-900 dark:text-white">
            Administration IvoirePro Services
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setCurrentUser('user-client-demo')}
            className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
          >
            Verrouiller console
          </button>
          <button
            type="button"
            onClick={() => {
              resetDemoWorkspace();
              setFeedback('Espace de démonstration réinitialisé aux valeurs initiales.');
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Réinitialiser démo</span>
          </button>
        </div>
      </div>

      {feedback && (
        <div className="mb-6 rounded-xl border border-teal-300 bg-teal-50 px-4 py-3 text-xs font-medium text-teal-900 dark:border-teal-800 dark:bg-teal-950/60 dark:text-teal-200">
          {feedback}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <aside className="space-y-1 rounded-2xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900 lg:col-span-3 lg:self-start">
          {tabs.map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`flex w-full items-center gap-2.5 rounded-lg px-3.5 py-2.5 text-left text-xs font-semibold ${
                  tab === t.id
                    ? 'bg-slate-900 text-white dark:bg-teal-600'
                    : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </aside>

        <div className="space-y-6 lg:col-span-9">
          {tab === 'kpis' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                  <div className="text-xs text-slate-400">Pros validés</div>
                  <div className="mt-1 font-display text-2xl font-extrabold tabular-nums">
                    {professionals.filter((p) => p.verificationStatus === 'APPROVED').length}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                  <div className="text-xs text-slate-400">Interventions</div>
                  <div className="mt-1 font-display text-2xl font-extrabold tabular-nums">{interventions.length}</div>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                  <div className="text-xs text-slate-400">Caisse Boosts (Plateforme)</div>
                  <div className="mt-1 font-display text-lg font-extrabold tabular-nums text-amber-600">
                    {formatXOF(platformCashTotal)}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                  <div className="text-xs text-slate-400">Volume Espèces Client→Pro</div>
                  <div className="mt-1 font-display text-lg font-extrabold tabular-nums text-teal-700 dark:text-teal-400">
                    {formatXOF(clientToProCashTotal)}
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
                <h2 className="font-display text-base font-bold">Couverture professionnels par commune</h2>
                <div className="mt-4 space-y-3">
                  {communeCounts.map(([name, count]) => (
                    <div key={name} className="space-y-1 text-xs">
                      <div className="flex justify-between">
                        <span className="font-medium">{name}</span>
                        <span className="tabular-nums font-semibold">{count} pro(s)</span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded bg-slate-100 dark:bg-slate-800">
                        <div
                          className="h-full bg-teal-700 dark:bg-teal-500"
                          style={{ width: `${Math.min(100, count * 25)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'pros' && (
            <div className="space-y-4">
              <h2 className="font-display text-lg font-bold">Validation & cycle de vie des professionnels</h2>
              {professionals.map((pro) => (
                <div key={pro.id} className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <div className="text-xs text-slate-500">
                        {categoryNames[pro.primaryCategoryId]} · {pro.phoneE164} · Pièce : {pro.documentReference || '—'}
                        {pro.isDemoData && ' · Profil de démonstration'}
                      </div>
                      <h3 className="mt-1 font-display text-base font-bold">{pro.businessName}</h3>
                      <div className="text-xs font-semibold text-teal-700 dark:text-teal-400">
                        Statut : {PRO_STATUS_LABELS[pro.verificationStatus]} {pro.isSponsored ? '· Boost actif' : ''}
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {pro.verificationStatus !== 'APPROVED' && (
                        <button
                          type="button"
                          onClick={() => {
                            verifyProfessionalByAdmin(pro.id, 'APPROVE', reasonDrafts[pro.id] || 'Dossier conforme', adminName);
                            setFeedback(`${pro.businessName} approuvé et publié dans la recherche.`);
                          }}
                          className="rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white"
                        >
                          Approuver
                        </button>
                      )}
                      {pro.verificationStatus === 'PENDING_REVIEW' && (
                        <>
                          <button
                            type="button"
                            onClick={() => verifyProfessionalByAdmin(pro.id, 'REQUEST_INFO', reasonDrafts[pro.id] || 'Merci de préciser votre attestation.', adminName)}
                            className="rounded-lg border border-amber-400 px-3 py-2 text-xs font-semibold text-amber-700"
                          >
                            Demander complément
                          </button>
                          <button
                            type="button"
                            onClick={() => verifyProfessionalByAdmin(pro.id, 'REJECT', reasonDrafts[pro.id] || 'Pièces insuffisantes', adminName)}
                            className="rounded-lg border border-rose-300 px-3 py-2 text-xs font-semibold text-rose-700"
                          >
                            Rejeter
                          </button>
                        </>
                      )}
                      {pro.verificationStatus === 'APPROVED' && (
                        <button
                          type="button"
                          onClick={() => {
                            verifyProfessionalByAdmin(pro.id, 'SUSPEND', reasonDrafts[pro.id] || 'Suspension administrative', adminName);
                            setFeedback(`${pro.businessName} suspendu : retiré de la recherche publique et boost désactivé.`);
                          }}
                          className="rounded-lg bg-rose-700 px-3.5 py-2 text-xs font-semibold text-white"
                        >
                          Suspendre
                        </button>
                      )}
                      {pro.verificationStatus === 'SUSPENDED' && (
                        <button
                          type="button"
                          onClick={() => verifyProfessionalByAdmin(pro.id, 'REACTIVATE', 'Compte réactivé', adminName)}
                          className="rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white"
                        >
                          Réactiver
                        </button>
                      )}
                    </div>
                  </div>
                  <input
                    type="text"
                    value={reasonDrafts[pro.id] || ''}
                    onChange={(e) => setReasonDrafts({ ...reasonDrafts, [pro.id]: e.target.value })}
                    placeholder="Motif de décision (audit & notification)..."
                    className="mt-3 w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs dark:border-slate-800 dark:bg-slate-950"
                  />
                </div>
              ))}
            </div>
          )}

          {tab === 'clients' && (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="font-display text-lg font-bold">Comptes clients & utilisateurs</h2>
              <div className="mt-4 space-y-3 text-xs">
                {users.map((u) => (
                  <div key={u.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3 dark:border-slate-800">
                    <div>
                      <div className="font-semibold text-slate-900 dark:text-white">{u.firstName} {u.lastName}</div>
                      <div className="text-slate-500">{u.phoneE164} · Rôles : {u.roles.join(', ')} · {u.isSuspended ? 'Suspendu' : 'Actif'}</div>
                    </div>
                    {!u.roles.includes('SUPER_ADMIN') && (
                      <button
                        type="button"
                        onClick={() => toggleClientSuspension(u.id, !u.isSuspended, 'Décision modération', adminName)}
                        className={`rounded-lg px-3 py-1.5 font-semibold ${u.isSuspended ? 'bg-teal-700 text-white' : 'border border-rose-300 text-rose-700'}`}
                      >
                        {u.isSuspended ? 'Réactiver' : 'Suspendre'}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'categories' && (
            <div className="space-y-5">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                <h2 className="font-display text-base font-bold">Créer une nouvelle catégorie métier</h2>
                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs">
                  <input value={newCatName} onChange={(e) => setNewCatName(e.target.value)} placeholder="Nom (ex: Domotique)" className="rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" />
                  <input value={newCatDesc} onChange={(e) => setNewCatDesc(e.target.value)} placeholder="Description" className="rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" />
                  <input value={newCatSubs} onChange={(e) => setNewCatSubs(e.target.value)} placeholder="Sous-catégories (virgule)" className="rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (!newCatName.trim()) return;
                    addCategory({
                      name: newCatName.trim(),
                      description: newCatDesc.trim() || 'Prestations spécialisées',
                      iconName: 'Wrench',
                      subcategories: newCatSubs.split(',').map((s) => s.trim()).filter(Boolean),
                    });
                    setNewCatName('');
                    setNewCatDesc('');
                    setNewCatSubs('');
                  }}
                  className="mt-3 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white"
                >
                  Ajouter au catalogue
                </button>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {categories.map((c) => (
                  <div key={c.id} className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4 text-xs dark:border-slate-800 dark:bg-slate-900">
                    <div>
                      <div className="font-bold">{c.name}</div>
                      <div className="text-slate-500">{c.subcategories.join(' · ')}</div>
                    </div>
                    <button type="button" onClick={() => toggleCategoryActive(c.id)} className="rounded border border-slate-300 px-2.5 py-1 dark:border-slate-700">
                      {c.isActive ? 'Actif' : 'Inactif'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'geography' && (
            <div className="space-y-5">
              <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
                <h2 className="font-display text-base font-bold">Expansion nationale Côte d&apos;Ivoire</h2>
                <p className="mt-1 text-xs text-slate-500">
                  Ajoutez une nouvelle ville, commune et quartier (ex : San-Pédro, Korhogo, Grand-Bassam) : ils apparaissent instantanément dans les filtres et formulaires.
                </p>
                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs">
                  <input value={newCityName} onChange={(e) => setNewCityName(e.target.value)} placeholder="Ville (ex: San-Pédro)" className="rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" />
                  <input value={newCommuneName} onChange={(e) => setNewCommuneName(e.target.value)} placeholder="Commune / Secteur" className="rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" />
                  <input value={newNbName} onChange={(e) => setNewNbName(e.target.value)} placeholder="Quartier (optionnel)" className="rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" />
                  <input type="number" step="0.0001" value={newCityLat} onChange={(e) => setNewCityLat(Number(e.target.value))} placeholder="Latitude" className="rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" />
                  <input type="number" step="0.0001" value={newCityLng} onChange={(e) => setNewCityLng(Number(e.target.value))} placeholder="Longitude" className="rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (!newCityName.trim() || !newCommuneName.trim()) return;
                    addCityWithCommune({
                      cityName: newCityName.trim(),
                      communeName: newCommuneName.trim(),
                      neighborhoodName: newNbName.trim() || undefined,
                      lat: newCityLat,
                      lng: newCityLng,
                    });
                    setFeedback(`${newCityName.trim()} (${newCommuneName.trim()}) ajoutée aux zones actives.`);
                    setNewCityName('');
                    setNewCommuneName('');
                    setNewNbName('');
                  }}
                  className="mt-4 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white"
                >
                  Déployer cette zone
                </button>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                <h3 className="font-display text-sm font-bold">Villes & Communes actives ({cities.length} villes · {communes.length} communes)</h3>
                <div className="mt-3 flex flex-wrap gap-2 text-xs">
                  {communes.map((c) => (
                    <span key={c.id} className="rounded border border-slate-200 px-2.5 py-1 dark:border-slate-800">{c.name}</span>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'interventions' && (
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-bold">Supervision globale des interventions</h2>
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Exporter CSV</span>
                </button>
              </div>

              <SearchGoogleMap
                center={{ lat: 5.36, lng: -4.0083 }}
                professionals={professionals.filter((p) => p.verificationStatus === 'APPROVED')}
                categoryNames={categoryNames}
                onSelectPro={() => undefined}
                heightClass="h-72"
              />

              <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-950">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Réf.</th>
                      <th className="px-4 py-3 font-semibold">Client</th>
                      <th className="px-4 py-3 font-semibold">Objet</th>
                      <th className="px-4 py-3 font-semibold">Statut</th>
                      <th className="px-4 py-3 font-semibold">Montant</th>
                    </tr>
                  </thead>
                  <tbody>
                    {interventions.map((i) => (
                      <tr key={i.id} className="border-b border-slate-100 last:border-0 dark:border-slate-800">
                        <td className="px-4 py-3 font-mono font-semibold">{i.referenceCode}</td>
                        <td className="px-4 py-3">{i.clientName}</td>
                        <td className="px-4 py-3">{i.title}</td>
                        <td className="px-4 py-3 font-medium text-teal-700 dark:text-teal-400">
                          {INTERVENTION_STATUS_LABELS[i.status] || i.status}
                        </td>
                        <td className="px-4 py-3 font-mono tabular-nums">{formatXOF(i.finalAmountXof)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'boosts' && (
            <div className="space-y-6">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                <h2 className="font-display text-base font-bold">Formules Boost configurables</h2>
                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs">
                  {boostPlans.map((pl) => (
                    <div key={pl.id} className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
                      <div className="font-bold">{pl.name}</div>
                      <div className="mt-2 flex items-center gap-2">
                        <input
                          type="number"
                          value={pl.priceXof}
                          onChange={(e) => updateBoostPlan(pl.id, { priceXof: Number(e.target.value) })}
                          className="w-28 rounded border border-slate-300 px-2 py-1 font-mono dark:border-slate-700 dark:bg-slate-950"
                        />
                        <span>FCFA / {pl.durationDays}j</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                <h2 className="font-display text-base font-bold">Commandes Boost & Validation caisse espèces</h2>
                <div className="mt-4 space-y-3 text-xs">
                  {boostOrders.map((order) => {
                    const pro = professionals.find((p) => p.id === order.professionalId);
                    return (
                      <div key={order.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-3 dark:border-slate-800">
                        <div>
                          <div className="font-semibold">
                            <span className="font-mono">{order.orderReference}</span> · {pro?.businessName} · {order.planName}
                          </div>
                          <div className="text-slate-500 tabular-nums">
                            {formatXOF(order.priceXofSnapshot)} · Statut : {order.status}
                          </div>
                        </div>
                        <div className="flex gap-2">
                          {order.status === 'PENDING_PAYMENT' && (
                            <button
                              type="button"
                              onClick={() => recordBoostCashByAgent(order.id, adminName)}
                              className="rounded-lg border border-amber-500 px-3 py-1.5 font-semibold text-amber-700"
                            >
                              Enregistrer encaissement espèces
                            </button>
                          )}
                          {(order.status === 'CASH_RECORDED' || order.status === 'VERIFIED') && (
                            <button
                              type="button"
                              onClick={() => {
                                const res = activateBoostByAdmin(order.id, adminName);
                                setFeedback(res.ok ? `Boost ${order.orderReference} activé.` : res.error || '');
                              }}
                              className="rounded-lg bg-teal-700 px-3 py-1.5 font-semibold text-white"
                            >
                              Valider caisse & Activer Boost
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                <h2 className="font-display text-base font-bold">
                  Journal caisse plateforme indépendant (platform_cash_records)
                </h2>
                <div className="mt-3 space-y-2 text-xs">
                  {platformCashRecords.map((rec) => (
                    <div key={rec.id} className="flex items-center justify-between border-b border-slate-100 py-2 dark:border-slate-800">
                      <div>
                        <span className="font-mono font-semibold">{rec.referenceNumber}</span> · {rec.professionalName} · Agent : {rec.collectedByAgentName}
                      </div>
                      <div className="font-mono font-bold tabular-nums">{formatXOF(rec.amountXof)}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'moderation' && (
            <div className="space-y-6">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                <h2 className="font-display text-base font-bold">Réclamations clients / pros</h2>
                <div className="mt-3 space-y-3 text-xs">
                  {complaints.map((c) => (
                    <div key={c.id} className="flex items-start justify-between gap-4 border-b border-slate-100 pb-3 dark:border-slate-800">
                      <div>
                        <div className="font-semibold">{c.referenceCode} · {c.subject}</div>
                        <div className="text-slate-500">Par {c.openedByName} · {c.description}</div>
                      </div>
                      {c.status !== 'RESOLVED' ? (
                        <button type="button" onClick={() => resolveComplaint(c.id)} className="rounded bg-teal-700 px-3 py-1.5 font-semibold text-white">
                          Résoudre
                        </button>
                      ) : (
                        <span className="font-semibold text-teal-700">Résolue</span>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                <h2 className="font-display text-base font-bold">Modération des avis</h2>
                <div className="mt-3 space-y-3 text-xs">
                  {reviews.map((r) => (
                    <div key={r.id} className="flex items-start justify-between gap-4 border-b border-slate-100 pb-3 dark:border-slate-800">
                      <div>
                        <div className="font-semibold">{r.clientName} ({r.rating}/5)</div>
                        <div className="text-slate-600 dark:text-slate-400">{r.comment}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => flagReview(r.id)}
                        disabled={r.isFlagged}
                        className="rounded border border-rose-300 px-3 py-1 font-semibold text-rose-700 disabled:opacity-50"
                      >
                        {r.isFlagged ? 'Masqué' : 'Masquer avis'}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'roles' && (
            <div className="space-y-6">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                <h2 className="font-display text-base font-bold">Gestion des rôles RBAC</h2>
                <div className="mt-3 space-y-2 text-xs">
                  {users.slice(0, 6).map((u) => (
                    <div key={u.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 py-2 dark:border-slate-800">
                      <div>
                        <strong>{u.firstName} {u.lastName}</strong> · Rôles : {u.roles.join(', ')}
                      </div>
                      <div className="flex gap-1.5">
                        {(['ADMIN', 'MODERATOR', 'CASHIER'] as const).map((r) => (
                          <button
                            key={r}
                            type="button"
                            onClick={() => assignUserRole(u.id, r, adminName)}
                            className="rounded border border-slate-300 px-2 py-1 hover:bg-slate-50 dark:border-slate-700"
                          >
                            + {r}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                <h2 className="font-display text-base font-bold">Journal d&apos;audit immuable</h2>
                <div className="mt-3 space-y-2 text-xs">
                  {auditLogs.map((log) => (
                    <div key={log.id} className="flex items-start justify-between gap-4 border-b border-slate-100 py-2 dark:border-slate-800">
                      <div>
                        <span className="font-mono font-semibold text-teal-700 dark:text-teal-400">{log.action}</span> · {log.entityId} · {log.details}
                        <div className="text-slate-400">Par {log.actorName} ({log.actorRole})</div>
                      </div>
                      <span className="shrink-0 font-mono text-slate-400">{formatDateTimeCI(log.createdAt)}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
