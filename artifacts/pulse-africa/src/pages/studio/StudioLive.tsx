import React, { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useGetStudioLive, useUpdateStudioLive } from '@workspace/api-client-react';
import { Activity, Eye, Mic2, Radio, Square, Users, VideoOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { StudioPageHeader, MetricCard, StatusBadge } from '@/components/studio/StudioPrimitives';
import SafeImage from '@/components/content/SafeImage';

export default function StudioLive() {
  const queryClient = useQueryClient();
  const liveQuery = useGetStudioLive();
  const live = liveQuery.data;
  const [selectedShowId, setSelectedShowId] = useState('');
  const updateLive = useUpdateStudioLive({
    mutation: {
      onSuccess: async () => {
        await queryClient.invalidateQueries({ queryKey: liveQuery.queryKey });
        await queryClient.invalidateQueries({ queryKey: ['/api/content/shows'] });
      },
    },
  });

  useEffect(() => {
    if (!live) return;
    setSelectedShowId(live.currentShow?.id ?? live.upcoming[0]?.id ?? '');
  }, [live]);

  if (liveQuery.isLoading) return <div className="rounded-xl border border-border bg-card p-12 text-center text-muted-foreground">Chargement de la régie...</div>;
  if (liveQuery.isError || !live) return <div className="rounded-xl border border-destructive/40 bg-card p-12 text-center text-destructive">La régie Live est indisponible.</div>;

  const currentShow = live.currentShow;
  const shows = [...(currentShow ? [currentShow] : []), ...live.upcoming];
  const toggleLive = () => updateLive.mutate({
    data: live.isLive ? { isLive: false } : { isLive: true, showId: selectedShowId || null },
  });

  return (
    <div className="space-y-6">
      <StudioPageHeader title="Live" description="Gérez le statut d’antenne et la programmation éditoriale." action={<Button disabled={updateLive.isPending || (!live.isLive && !selectedShowId)} className={live.isLive ? 'bg-primary hover:bg-primary/90' : 'bg-emerald-600 hover:bg-emerald-500'} onClick={toggleLive}>{live.isLive ? <><Square size={15} className="mr-2" /> Arrêter l’antenne</> : <><Radio size={15} className="mr-2" /> Marquer en direct</>}</Button>} />
      <div className="rounded-lg border border-gold/30 bg-gold/5 p-4 text-sm text-muted-foreground">Ce contrôle persiste le statut éditorial « en direct ». Le flux vidéo, le nombre de spectateurs et le chat temps réel ne sont pas connectés.</div>
      <div className="grid gap-4 md:grid-cols-3">
        <MetricCard label="Statut d’antenne" value={live.isLive ? 'En direct' : 'Hors antenne'} detail="État éditorial enregistré" icon={Activity} tone={live.isLive ? 'red' : 'default'} />
        <MetricCard label="Spectateurs" value="—" detail="Aucun flux connecté" icon={Users} tone="gold" />
        <MetricCard label="Qualité du signal" value="—" detail="Source média non configurée" icon={Eye} tone="green" />
      </div>
      <div className="grid gap-6 lg:grid-cols-[1.4fr_0.6fr]">
        <Card className="overflow-hidden border-border bg-card">
          <div className="relative flex aspect-video items-center justify-center bg-zinc-950">
            {currentShow ? <><SafeImage src={currentShow.coverUrl} alt={currentShow.title} className="absolute inset-0 h-full w-full object-cover opacity-35" /><div className="relative z-10 flex flex-col items-center gap-3 text-center"><div className="rounded-full border border-white/15 bg-black/50 p-4"><VideoOff size={30} className="text-white/80" /></div><p className="font-semibold text-white">Aucun flux vidéo connecté</p><p className="text-sm text-white/60">{currentShow.title}</p></div></> : <div className="text-center text-muted-foreground"><VideoOff size={32} className="mx-auto mb-3" /><p>Aucune émission n’est actuellement à l’antenne.</p></div>}
            <div className="absolute left-5 top-5">{live.isLive ? <StatusBadge status="Statut en direct" /> : <StatusBadge status="Hors antenne" />}</div>
          </div>
          <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div><p className="font-bold">{currentShow?.title ?? 'Aucune émission active'}</p><p className="mt-1 text-sm text-muted-foreground">{currentShow ? `Présenté par ${currentShow.host} · ${currentShow.schedule}` : 'Sélectionnez un rendez-vous à programmer ci-contre.'}</p></div>
            <div className="flex min-w-56 items-center gap-2"><select aria-label="Émission à mettre à l’antenne" value={selectedShowId} onChange={(event) => setSelectedShowId(event.target.value)} className="h-10 min-w-0 flex-1 rounded-md border border-input bg-background px-3 text-sm"><option value="">Choisir une émission</option>{shows.map((show) => <option key={show.id} value={show.id}>{show.title}</option>)}</select><Mic2 size={17} className="text-muted-foreground" /></div>
          </CardContent>
        </Card>
        <Card className="border-border bg-card">
          <CardHeader><CardTitle>Prochaines antennes</CardTitle></CardHeader>
          <CardContent className="space-y-5">
            {live.upcoming.length ? live.upcoming.map((show) => (
              <div key={show.id} className="flex items-start justify-between gap-3 border-b border-border/70 pb-4 last:border-0 last:pb-0">
                <div><p className="font-semibold">{show.title}</p><p className="mt-1 text-xs text-muted-foreground">{show.host} · {show.schedule}</p></div><StatusBadge status="Programmé" />
              </div>
            )) : <p className="py-5 text-sm text-muted-foreground">Aucune émission programmée.</p>}
          </CardContent>
        </Card>
      </div>
      {updateLive.isError && <p className="text-sm text-destructive">Le statut de l’antenne n’a pas pu être enregistré.</p>}
    </div>
  );
}
