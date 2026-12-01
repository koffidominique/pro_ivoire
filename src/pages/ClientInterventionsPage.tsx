import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Plus, Navigation } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { formatDateTimeCI, formatXOF, INTERVENTION_STATUS_LABELS } from '../utils/format';

export const ClientInterventionsPage: React.FC = () => {
  const { interventions, professionals, categories, communes, currentUserId } = useAppStore();
  const [filter, setFilter] = useState<'all' | 'active' | 'closed'>('all');

  const clientInterventions = useMemo(() => {
    const mine = interventions.filter((i) => !currentUserId || i.clientId === currentUserId || i.isDemoData);
    return mine.filter((i) => {
      if (filter === 'active') return !['CLOSED', 'CANCELLED', 'DECLINED'].includes(i.status);
      if (filter === 'closed') return ['CLOSED', 'CANCELLED', 'DECLINED'].includes(i.status);
      return true;
    });
  }, [interventions, currentUserId, filter]);

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-5 dark:border-slate-800">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Mes demandes & interventions
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Suivez l&apos;arrivée de votre technicien en direct, validez vos devis et confirmez vos paiements en espèces.
          </p>
        </div>

        <Link
          to="/demander"
          className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-teal-800"
        >
          <Plus className="h-4 w-4" />
          <span>Nouvelle demande</span>
        </Link>
      </div>

      <div className="flex gap-2">
        {[
          { key: 'all', label: 'Toutes' },
          { key: 'active', label: 'En cours' },
          { key: 'closed', label: 'Clôturées' },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setFilter(tab.key as 'all' | 'active' | 'closed')}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold ${
              filter === tab.key
                ? 'bg-slate-900 text-white dark:bg-teal-600'
                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="space-y-4">
        {clientInterventions.map((item) => {
          const pro = professionals.find((p) => p.id === item.professionalId);
          const cat = categories.find((c) => c.id === item.categoryId);
          const commune = communes.find((c) => c.id === item.communeId);

          return (
            <Link
              key={item.id}
              to={`/interventions/${item.id}`}
              className="block rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-teal-600 dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">{item.referenceCode}</span>
                    <span aria-hidden="true">·</span>
                    <span>{cat?.name}</span>
                    <span aria-hidden="true">·</span>
                    <span>{commune?.name}</span>
                    {item.isDemoData && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>Dossier de démonstration</span>
                      </>
                    )}
                  </div>
                  <h2 className="mt-1 font-display text-base font-bold text-slate-900 dark:text-white">
                    {item.title}
                  </h2>
                  <div className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                    {pro ? `Professionnel : ${pro.businessName}` : 'En attente d’attribution'} · Créée le {formatDateTimeCI(item.createdAt)}
                  </div>
                </div>

                <div className="flex items-center gap-4">
                  <div className="text-right">
                    <div className="text-xs font-bold text-teal-700 dark:text-teal-400">
                      {INTERVENTION_STATUS_LABELS[item.status] || item.status}
                    </div>
                    {item.status === 'EN_ROUTE' && (
                      <div className="mt-0.5 flex items-center justify-end gap-1 text-[11px] font-medium text-amber-600">
                        <Navigation className="h-3 w-3" />
                        <span>Suivi GPS actif</span>
                      </div>
                    )}
                    {item.finalAmountXof !== undefined && (
                      <div className="mt-0.5 font-display text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                        {formatXOF(item.finalAmountXof)}
                      </div>
                    )}
                  </div>
                  <ArrowRight className="h-4 w-4 text-slate-400" />
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
};
