import { KeyRound, LockKeyhole, ShieldCheck, Users } from 'lucide-react';
import { Link } from 'wouter';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { StudioPageHeader, StatusBadge } from '@/components/studio/StudioPrimitives';

const checks = [
  {
    label: 'Authentification et sessions',
    description: 'Connexion, vérification d’adresse et sessions persistantes gérées par Clerk.',
  },
  {
    label: 'Routes API Studio',
    description: 'Chaque endpoint Studio exige une identité Clerk et un compte Studio actif.',
  },
  {
    label: 'Rôles et actions',
    description: 'Les permissions sont vérifiées côté serveur pour les contenus, la modération et l’administration.',
  },
  {
    label: 'Mots de passe',
    description: 'Aucun mot de passe n’est stocké dans Pulse Africa. Clerk gère leur traitement et leur hachage.',
  },
];

const icons = [KeyRound, LockKeyhole, Users, ShieldCheck];

export default function StudioSecurite() {
  return (
    <div className="space-y-6">
      <StudioPageHeader
        title="Sécurité"
        description="État de protection du Studio, amorçage de l’administrateur et points à vérifier avant production."
      />

      <div role="status" className="flex gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-5">
        <ShieldCheck className="mt-0.5 shrink-0 text-emerald-400" size={21} />
        <div>
          <h2 className="font-bold text-emerald-300">Authentification et contrôles serveur actifs</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Une session valide ne suffit pas à ouvrir le Studio : un rôle actif est aussi requis. Les pages et API refusent les comptes sans autorisation.
          </p>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {checks.map((check, index) => {
          const Icon = icons[index];
          return (
            <Card key={check.label} className="border-border bg-card">
              <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0">
                <div className="flex items-center gap-3">
                  <div className="rounded-lg bg-primary/10 p-2 text-primary"><Icon size={18} /></div>
                  <CardTitle className="text-base">{check.label}</CardTitle>
                </div>
                <StatusBadge status="Actif" />
              </CardHeader>
              <CardContent><p className="text-sm text-muted-foreground">{check.description}</p></CardContent>
            </Card>
          );
        })}
      </div>

      <Card className="border-border bg-card">
        <CardHeader><CardTitle>Premier administrateur</CardTitle></CardHeader>
        <CardContent className="space-y-3 text-sm text-muted-foreground">
          <p>
            Créez et vérifiez le compte propriétaire dans l’écran Clerk, configurez l’adresse correspondante dans
            <span className="mx-1 font-mono text-foreground">STUDIO_BOOTSTRAP_ADMIN_EMAIL</span>,
            puis exécutez le script d’amorçage dans le bon environnement.
          </p>
          <pre className="overflow-x-auto rounded-lg border border-border bg-background p-3 text-xs text-foreground">
            pnpm --filter @workspace/api-server run studio:bootstrap-admin
          </pre>
          <p>La première attribution est à usage unique et n’est pas réappliquée si le rôle est ensuite retiré.</p>
        </CardContent>
      </Card>

      <Card className="border-border bg-card">
        <CardHeader><CardTitle>Vérifications restantes avant production</CardTitle></CardHeader>
        <CardContent className="space-y-3 text-sm text-muted-foreground">
          <p>• Définir l’adresse d’amorçage et exécuter le script avec les paramètres Clerk et PostgreSQL de production. Les comptes de développement ne sont pas transférés.</p>
          <p>• Vérifier la livraison des invitations et la vérification des adresses sur le domaine utilisé en production.</p>
          <p>• L’authentification multifacteur et la politique de session doivent être configurées dans les paramètres Clerk; elles ne sont pas forcées par ce code.</p>
          <p>• Un journal d’audit persistant des changements de rôles, modération et contenu reste à ajouter.</p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Button asChild variant="outline" className="border-border"><Link href="/studio/utilisateurs">Voir l’annuaire Studio</Link></Button>
            <Button asChild variant="outline" className="border-border"><Link href="/studio/parametres">Paramètres</Link></Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
