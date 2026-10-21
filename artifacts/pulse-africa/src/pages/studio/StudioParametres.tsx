import React, { useEffect, useState } from 'react';
import { Link } from 'wouter';
import { useQueryClient } from '@tanstack/react-query';
import { useGetStudioSettings, useUpdateStudioSettings } from '@workspace/api-client-react';
import type { StudioSettings } from '@workspace/api-client-react';
import { Check, Globe2, Mail, Save, Shield, SlidersHorizontal } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { StudioPageHeader } from '@/components/studio/StudioPrimitives';

export default function StudioParametres() {
  const queryClient = useQueryClient();
  const settingsQuery = useGetStudioSettings();
  const [form, setForm] = useState<StudioSettings>();
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (settingsQuery.data) setForm(settingsQuery.data);
  }, [settingsQuery.data]);

  const update = useUpdateStudioSettings({
    mutation: {
      onSuccess: async (settings) => {
        setForm(settings);
        setSaved(true);
        await queryClient.invalidateQueries({ queryKey: settingsQuery.queryKey });
        window.setTimeout(() => setSaved(false), 2200);
      },
    },
  });

  const save = (event: React.FormEvent) => {
    event.preventDefault();
    if (form) update.mutate({ data: form });
  };
  const setField = <K extends keyof StudioSettings>(key: K, value: StudioSettings[K]) => {
    setForm((current) => current ? { ...current, [key]: value } : current);
  };

  if (settingsQuery.isLoading) return <div className="rounded-xl border border-border bg-card p-12 text-center text-muted-foreground">Chargement des paramètres...</div>;
  if (settingsQuery.isError || !form) return <div className="rounded-xl border border-destructive/40 bg-card p-12 text-center text-destructive">Les paramètres ne sont pas disponibles.</div>;

  return (
    <div className="space-y-6">
      <StudioPageHeader title="Paramètres" description="Les modifications sont enregistrées dans la base de données." />
      <form onSubmit={save} className="grid gap-6 lg:grid-cols-[1.4fr_0.6fr]">
        <Card className="border-border bg-card">
          <CardHeader><CardTitle className="flex items-center gap-2"><Globe2 size={18} className="text-primary" /> Identité du site</CardTitle></CardHeader>
          <CardContent className="space-y-5">
            <div className="grid gap-5 sm:grid-cols-2">
              <label className="space-y-2 text-sm font-medium">Nom de la plateforme<Input value={form.siteName} onChange={(event) => setField('siteName', event.target.value)} required minLength={2} className="bg-background" /></label>
              <label className="space-y-2 text-sm font-medium">Langue principale<Input value={form.siteLanguage} onChange={(event) => setField('siteLanguage', event.target.value)} required className="bg-background" /></label>
            </div>
            <label className="block space-y-2 text-sm font-medium">Description courte<Input value={form.siteDescription} onChange={(event) => setField('siteDescription', event.target.value)} required className="bg-background" /></label>
            <label className="block space-y-2 text-sm font-medium">Email éditorial<Input type="email" value={form.editorialEmail} onChange={(event) => setField('editorialEmail', event.target.value)} required className="bg-background" /></label>
          </CardContent>
        </Card>
        <div className="space-y-6">
          <Card className="border-border bg-card">
            <CardHeader><CardTitle className="flex items-center gap-2"><Mail size={18} className="text-primary" /> Notifications</CardTitle></CardHeader>
            <CardContent className="space-y-4 text-sm">
              <label className="flex items-center justify-between gap-3"><span>Résumé quotidien</span><input type="checkbox" checked={form.dailyDigest} onChange={(event) => setField('dailyDigest', event.target.checked)} className="accent-red-700" /></label>
              <label className="flex items-center justify-between gap-3"><span>Alertes de modération</span><input type="checkbox" checked={form.moderationAlerts} onChange={(event) => setField('moderationAlerts', event.target.checked)} className="accent-red-700" /></label>
              <label className="flex items-center justify-between gap-3"><span>Rapport analytics hebdo</span><input type="checkbox" checked={form.weeklyAnalytics} onChange={(event) => setField('weeklyAnalytics', event.target.checked)} className="accent-red-700" /></label>
              <p className="text-xs text-muted-foreground">Ces préférences sont persistées ; l’envoi des notifications dépendra des connecteurs correspondants.</p>
            </CardContent>
          </Card>
          <Card className="border-border bg-card">
            <CardHeader><CardTitle className="flex items-center gap-2"><Shield size={18} className="text-primary" /> Sécurité</CardTitle></CardHeader>
            <CardContent className="space-y-3"><p className="text-sm text-muted-foreground">Consultez l’état actuel de la protection des accès Studio.</p><Button asChild type="button" variant="outline" className="w-full border-border gap-2"><Link href="/studio/securite"><SlidersHorizontal size={15} /> Ouvrir Sécurité</Link></Button></CardContent>
          </Card>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" disabled={update.isPending} className="bg-primary hover:bg-primary/90 gap-2"><Save size={15} />{update.isPending ? 'Enregistrement...' : 'Enregistrer les modifications'}</Button>
          {saved && <span className="flex items-center gap-1 text-sm text-emerald-400"><Check size={15} /> Enregistré</span>}
          {update.isError && <span className="text-sm text-destructive">Échec de l’enregistrement. Vérifiez les champs.</span>}
        </div>
      </form>
    </div>
  );
}
