import React, { useState } from 'react';
import { Link } from 'wouter';
import { useQueryClient } from '@tanstack/react-query';
import { useInviteStudioUser, useListStudioUsers, useUpdateStudioUser } from '@workspace/api-client-react';
import { Plus, Search, UserCheck, Users, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { MetricCard, StudioPageHeader, StudioTable, StatusBadge } from '@/components/studio/StudioPrimitives';

type StudioRole = 'Administrateur' | 'Éditeur' | 'Journaliste' | 'Modérateur';
type EditableStatus = 'Actif' | 'Suspendu';

export default function StudioUtilisateurs() {
  const queryClient = useQueryClient();
  const usersQuery = useListStudioUsers();
  const users = usersQuery.data ?? [];
  const [search, setSearch] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<StudioRole>('Journaliste');
  const visibleUsers = users.filter((user) => `${user.name} ${user.email} ${user.role} ${user.status}`.toLowerCase().includes(search.toLowerCase()));
  const refresh = () => queryClient.invalidateQueries({ queryKey: usersQuery.queryKey });
  const invite = useInviteStudioUser({ mutation: { onSuccess: async () => { setName(''); setEmail(''); setRole('Journaliste'); setDialogOpen(false); await refresh(); } } });
  const updateUser = useUpdateStudioUser({ mutation: { onSuccess: refresh } });
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    invite.mutate({ data: { name, email, role } });
  };
  const activeCount = users.filter((user) => user.status === 'Actif').length;
  const changeStatus = (id: string, currentStatus: string) => {
    const nextStatus: EditableStatus = currentStatus === 'Suspendu' ? 'Actif' : 'Suspendu';
    if (nextStatus === 'Suspendu' && !window.confirm('Suspendre cet accès Studio ? La personne sera déconnectée du Studio.')) return;
    updateUser.mutate({ id, data: { status: nextStatus } });
  };

  return (
    <div className="space-y-6">
      <StudioPageHeader title="Utilisateurs" description="Gérez les invitations et les rôles stockés dans l’annuaire Studio." action={<Button onClick={() => setDialogOpen(true)} className="bg-primary hover:bg-primary/90"><Plus size={15} className="mr-2" /> Ajouter un accès</Button>} />
      <div className="rounded-lg border border-primary/30 bg-primary/5 p-4 text-sm text-muted-foreground">Les invitations sont envoyées par Clerk. Un compte ne reçoit l’accès qu’après connexion avec l’adresse vérifiée et l’attribution d’un rôle Studio actif.</div>
      {usersQuery.isLoading && <div className="rounded-xl border border-border bg-card p-10 text-center text-muted-foreground">Chargement des utilisateurs...</div>}
      {usersQuery.isError && <div className="rounded-xl border border-destructive/40 bg-card p-10 text-center text-destructive">Impossible de charger les utilisateurs.</div>}
      {!usersQuery.isLoading && !usersQuery.isError && <>
        <div className="grid gap-4 md:grid-cols-3">
          <MetricCard label="Comptes enregistrés" value={String(users.length)} detail="Annuaire persistant Studio" icon={Users} tone="red" />
          <MetricCard label="Actifs" value={String(activeCount)} detail="Statut enregistré" icon={UserCheck} tone="green" />
          <MetricCard label="Invitations en attente" value={String(users.filter((user) => user.status === 'Invitation en attente').length)} detail="À finaliser après connexion e-mail" icon={Plus} tone="gold" />
        </div>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full max-w-md"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" /><Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Rechercher un utilisateur..." className="bg-card pl-9" /></div>
          <Link href="/studio/securite" className="inline-flex items-center gap-2 text-sm text-primary hover:underline"><ShieldCheck size={16} /> Voir le statut de sécurité</Link>
        </div>
        {visibleUsers.length === 0 ? <div className="rounded-xl border border-dashed border-border bg-card p-10 text-center text-muted-foreground">Aucun utilisateur ne correspond à cette recherche.</div> :
          <StudioTable headers={['Utilisateur', 'Rôle', 'Statut', 'Inscription', 'Accès']}>
            {visibleUsers.map((user) => (
              <tr key={user.id} className="hover:bg-muted/20">
                <td className="px-5 py-4"><div className="flex items-center gap-3"><div className="flex h-9 w-9 items-center justify-center rounded-full bg-primary/15 text-sm font-bold text-primary">{user.name.split(' ').map((part) => part[0]).join('').slice(0, 2)}</div><div><p className="font-semibold">{user.name}</p><p className="text-xs text-muted-foreground">{user.email}</p></div></div></td>
                <td className="px-5 py-4 text-muted-foreground">{user.role}</td>
                <td className="px-5 py-4"><StatusBadge status={user.status} /></td>
                <td className="px-5 py-4 text-muted-foreground">{new Date(user.joined).toLocaleDateString('fr-FR')}</td>
                <td className="px-5 py-4 text-right"><Button size="sm" variant="outline" className="border-border" disabled={updateUser.isPending || user.status === 'Invitation en attente'} onClick={() => changeStatus(user.id, user.status === 'Suspendu' ? 'Actif' : 'Suspendu')}>{user.status === 'Suspendu' ? 'Réactiver' : user.status === 'Invitation en attente' ? 'Invitation' : 'Suspendre'}</Button></td>
              </tr>
            ))}
          </StudioTable>
        }
        {invite.isError && <p className="text-sm text-destructive">Impossible d’enregistrer l’invitation. L’adresse existe peut-être déjà.</p>}
        {updateUser.isError && <p className="text-sm text-destructive">Impossible de mettre à jour cet accès.</p>}
      </>}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="border-border bg-card sm:max-w-lg">
          <DialogHeader><DialogTitle>Ajouter un accès Studio</DialogTitle><DialogDescription>Clerk enverra une invitation à cette adresse. Les droits sont appliqués côté serveur après la vérification du compte.</DialogDescription></DialogHeader>
          <form onSubmit={submit} className="space-y-4">
            <label className="block space-y-2 text-sm font-medium">Nom complet<Input value={name} onChange={(event) => setName(event.target.value)} required minLength={2} className="bg-background" /></label>
            <label className="block space-y-2 text-sm font-medium">Adresse e-mail<Input type="email" value={email} onChange={(event) => setEmail(event.target.value)} required className="bg-background" /></label>
            <label className="block space-y-2 text-sm font-medium">Rôle<select value={role} onChange={(event) => setRole(event.target.value as StudioRole)} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"><option>Journaliste</option><option>Éditeur</option><option>Modérateur</option><option>Administrateur</option></select></label>
            {invite.isError && <p className="text-sm text-destructive">L’invitation n’a pas pu être enregistrée.</p>}
            <DialogFooter><Button type="button" variant="outline" className="border-border" onClick={() => setDialogOpen(false)}>Annuler</Button><Button type="submit" disabled={invite.isPending} className="bg-primary hover:bg-primary/90">{invite.isPending ? 'Enregistrement...' : 'Enregistrer l’accès'}</Button></DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
