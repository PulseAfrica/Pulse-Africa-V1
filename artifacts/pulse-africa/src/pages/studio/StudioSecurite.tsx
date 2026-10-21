import React from 'react';
import { Link } from 'wouter';
import { AlertTriangle, KeyRound, LockKeyhole, ShieldAlert, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { StudioPageHeader, StatusBadge } from '@/components/studio/StudioPrimitives';

const checks = [
  { label: 'Authentification des comptes Studio', status: 'À configurer', description: 'Aucun fournisseur d’identité ni connexion d’équipe n’est branché.' },
  { label: 'Protection des routes /api/studio', status: 'Non protégées', description: 'Les opérations d’administration ne sont pas restreintes par une session.' },
  { label: 'Gestion des rôles', status: 'Fondation prête', description: 'Les rôles sont enregistrés, mais ne constituent pas encore une autorisation appliquée.' },
  { label: 'Gestion des secrets', status: 'Replit Secrets', description: 'La clé de session existante reste gérée par l’environnement.' },
];

export default function StudioSecurite() {
  return (
    <div className="space-y-6">
      <StudioPageHeader title="Sécurité" description="État de protection du Studio et prochaines étapes de mise en sécurité." />
      <div role="alert" className="flex gap-3 rounded-xl border border-destructive/40 bg-destructive/5 p-5">
        <AlertTriangle className="mt-0.5 shrink-0 text-destructive" size={20} />
        <div><h2 className="font-bold text-destructive">Studio non protégé par authentification</h2><p className="mt-1 text-sm text-muted-foreground">Les routes d’administration sont actuellement accessibles sans connexion d’équipe. Ne publiez pas cette version comme console privée avant d’avoir ajouté et vérifié l’authentification et les contrôles de rôle côté serveur.</p></div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {checks.map((check, index) => {
          const Icon = [KeyRound, LockKeyhole, Users, ShieldAlert][index];
          return <Card key={check.label} className="border-border bg-card"><CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0"><div className="flex items-center gap-3"><div className="rounded-lg bg-primary/10 p-2 text-primary"><Icon size={18} /></div><CardTitle className="text-base">{check.label}</CardTitle></div><StatusBadge status={check.status} /></CardHeader><CardContent><p className="text-sm text-muted-foreground">{check.description}</p></CardContent></Card>;
        })}
      </div>
      <Card className="border-border bg-card"><CardHeader><CardTitle>À traiter avant un déploiement privé</CardTitle></CardHeader><CardContent className="space-y-3 text-sm text-muted-foreground">
        <p>1. Connecter un fournisseur d’identité et protéger les pages Studio.</p>
        <p>2. Vérifier l’identité et les rôles sur chaque mutation `/api/studio` côté serveur.</p>
        <p>3. Ajouter une journalisation d’audit des changements de contenu, accès et modération.</p>
        <div className="flex flex-wrap gap-3 pt-2"><Button asChild variant="outline" className="border-border"><Link href="/studio/utilisateurs">Voir l’annuaire Studio</Link></Button><Button asChild variant="outline" className="border-border"><Link href="/studio/parametres">Paramètres</Link></Button></div>
      </CardContent></Card>
    </div>
  );
}
