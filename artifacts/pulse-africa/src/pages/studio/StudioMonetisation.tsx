import React from 'react';
import { Check, CreditCard, DollarSign, Percent, Users } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useGetStudioMonetization } from '@workspace/api-client-react';
import { MetricCard, StudioPageHeader } from '@/components/studio/StudioPrimitives';

export default function StudioMonetisation() {
  const monetizationQuery = useGetStudioMonetization();
  const monetization = monetizationQuery.data;

  if (monetizationQuery.isLoading) return <div className="rounded-xl border border-border bg-card p-12 text-center text-muted-foreground">Chargement de la monétisation...</div>;
  if (monetizationQuery.isError || !monetization) return <div className="rounded-xl border border-destructive/40 bg-card p-12 text-center text-destructive">Les offres ne sont pas disponibles.</div>;

  return (
    <div className="space-y-6">
      <StudioPageHeader title="Monétisation" description="Consultez les offres enregistrées et le statut de l’intégration de paiement." />
      <div className="rounded-lg border border-gold/30 bg-gold/5 p-4 text-sm text-muted-foreground">Les offres ci-dessous sont persistées. Aucun fournisseur de paiement ni registre d’abonnements n’est connecté : les revenus, abonnés et conversions ne sont donc pas comptabilisés.</div>
      <div className="grid gap-4 md:grid-cols-3">
        <MetricCard label="Revenus récurrents" value="—" detail="En attente d’une intégration paiement" icon={DollarSign} tone="gold" />
        <MetricCard label="Abonnés Premium" value="—" detail="Aucun abonnement synchronisé" icon={Users} tone="red" />
        <MetricCard label="Taux de conversion" value="—" detail="Aucune donnée de souscription" icon={Percent} tone="green" />
      </div>
      {monetization.plans.length === 0 ? <div className="rounded-xl border border-dashed border-border bg-card p-10 text-center text-muted-foreground">Aucune offre configurée.</div> :
        <div className="grid gap-5 lg:grid-cols-3">
          {monetization.plans.map((plan) => (
            <Card key={plan.id} className={`border-border bg-card ${plan.name.toLowerCase() === 'premium' ? 'border-primary/70 shadow-lg shadow-primary/10' : ''}`}>
              <CardHeader>
                <div className="flex items-center justify-between"><CardTitle>{plan.name}</CardTitle><span className={`rounded-full px-2 py-1 text-[10px] font-bold uppercase ${plan.isActive ? 'bg-emerald-500/10 text-emerald-400' : 'bg-muted text-muted-foreground'}`}>{plan.isActive ? 'Active' : 'Inactive'}</span></div>
                <p className="text-3xl font-black">{new Intl.NumberFormat('fr-FR', { style: 'currency', currency: plan.currency }).format(plan.priceCents / 100)}<span className="text-sm font-normal text-muted-foreground"> / mois</span></p>
                <p className="text-sm text-muted-foreground">{plan.description}</p>
              </CardHeader>
              <CardContent className="space-y-3"><div className="space-y-2">{plan.features.map((feature) => <p key={feature} className="flex items-center gap-2 text-sm"><Check size={15} className="text-emerald-400" /> {feature}</p>)}</div><div className="mt-3 flex items-center gap-2 border-t border-border pt-4 text-xs text-muted-foreground"><CreditCard size={14} /> Prix catalogue enregistré · paiement non activé</div></CardContent>
            </Card>
          ))}
        </div>
      }
    </div>
  );
}
