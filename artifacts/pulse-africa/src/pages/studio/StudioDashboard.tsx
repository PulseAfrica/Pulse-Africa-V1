import React from 'react';
import { Link } from 'wouter';
import { useGetStudioSummary } from '@workspace/api-client-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { FileText, Users, Eye, CreditCard, ArrowUpRight } from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import SafeImage from '@/components/content/SafeImage';
import { MetricCard, StudioPageHeader } from '@/components/studio/StudioPrimitives';

export default function StudioDashboard() {
  const summaryQuery = useGetStudioSummary();
  const summary = summaryQuery.data;
  const daily = summary?.daily ?? [];

  if (summaryQuery.isLoading) return <div className="rounded-xl border border-border bg-card p-12 text-center text-muted-foreground">Chargement du tableau de bord...</div>;
  if (summaryQuery.isError || !summary) return <div className="rounded-xl border border-destructive/40 bg-card p-12 text-center text-destructive">Les données du Studio ne sont pas disponibles.</div>;

  return (
    <div className="space-y-6">
      <StudioPageHeader title="Vue d’ensemble" description="Une vue fiable des contenus et des données réellement disponibles." />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="Vues des articles" value={summary.totalViews.toLocaleString('fr-FR')} detail="Total enregistré sur les articles" icon={Eye} tone="red" />
        <MetricCard label="Abonnés Premium" value={summary.premiumSubscribers.toLocaleString('fr-FR')} detail="Aucun fournisseur de paiement connecté" icon={Users} tone="gold" />
        <MetricCard label="Articles publiés" value={summary.publishedArticles.toLocaleString('fr-FR')} detail="Contenus actuellement en base" icon={FileText} tone="green" />
        <MetricCard label="Revenus récurrents" value="—" detail="Disponible après connexion des paiements" icon={CreditCard} tone="default" />
      </div>
      <div className="grid gap-5 xl:grid-cols-7">
        <Card className="border-border bg-card xl:col-span-4">
          <CardHeader><CardTitle>Audience quotidienne</CardTitle><p className="text-sm text-muted-foreground">La collecte analytics n’est pas encore connectée.</p></CardHeader>
          <CardContent>
            {daily.length > 0 ? (
              <div className="h-[300px] w-full"><ResponsiveContainer width="100%" height="100%"><LineChart data={daily} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}><CartesianGrid strokeDasharray="3 3" stroke="#222" vertical={false} /><XAxis dataKey="name" stroke="#888" fontSize={12} tickLine={false} axisLine={false} /><YAxis stroke="#888" fontSize={12} tickLine={false} axisLine={false} /><Tooltip contentStyle={{ backgroundColor: '#111', borderColor: '#222', color: '#fff' }} /><Line type="monotone" dataKey="views" name="Pages vues" stroke="#CC0000" strokeWidth={3} dot={{ r: 4, fill: '#CC0000' }} /></LineChart></ResponsiveContainer></div>
            ) : <div className="flex h-[300px] items-center justify-center rounded-lg border border-dashed border-border text-center text-sm text-muted-foreground">Aucune série temporelle enregistrée.<br />Les vues cumulées restent disponibles ci-dessus.</div>}
          </CardContent>
        </Card>
        <Card className="border-border bg-card xl:col-span-3">
          <CardHeader><CardTitle>Articles les plus consultés</CardTitle></CardHeader>
          <CardContent>
            {summary.topArticles.length ? <div className="space-y-5">{summary.topArticles.map((article) => (
              <Link key={article.id} href={`/studio/articles`} className="flex items-center gap-3">
                <div className="h-12 w-16 shrink-0 overflow-hidden rounded bg-muted"><SafeImage src={article.imageUrl} alt="" className="h-full w-full object-cover" /></div>
                <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{article.title}</p><p className="mt-1 text-xs text-muted-foreground">{article.category} · {article.views.toLocaleString('fr-FR')} vues</p></div>
                <ArrowUpRight size={15} className="text-muted-foreground" />
              </Link>
            ))}</div> : <p className="py-10 text-center text-sm text-muted-foreground">Aucun article publié pour le moment.</p>}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
