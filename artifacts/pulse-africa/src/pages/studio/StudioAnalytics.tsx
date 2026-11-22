import React from 'react';
import { BarChart3, Globe2, MousePointerClick, Users } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis, Line, LineChart } from 'recharts';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useGetStudioAnalytics } from '@workspace/api-client-react';
import { MetricCard, StudioPageHeader } from '@/components/studio/StudioPrimitives';

const COLORS = ['#cc0000', '#b8860b', '#3f8f76', '#477cc4', '#555555'];

export default function StudioAnalytics() {
  const analyticsQuery = useGetStudioAnalytics();
  const analytics = analyticsQuery.data;

  if (analyticsQuery.isLoading) return <div className="rounded-xl border border-border bg-card p-12 text-center text-muted-foreground">Chargement des analytics...</div>;
  if (analyticsQuery.isError || !analytics) return <div className="rounded-xl border border-destructive/40 bg-card p-12 text-center text-destructive">Les données analytics sont indisponibles.</div>;

  return (
    <div className="space-y-6">
      <StudioPageHeader title="Analytics" description="Mesurez les données réellement enregistrées et identifiez les intégrations manquantes." />
      <div className="rounded-lg border border-gold/30 bg-gold/5 p-4 text-sm text-muted-foreground">
        Les vues d’articles proviennent des compteurs persistés. La collecte des visiteurs, durées de session, sources et pays n’est pas encore instrumentée ; aucune estimation n’est affichée.
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <MetricCard label="Visiteurs suivis" value={analytics.daily.length ? analytics.visitors.toLocaleString('fr-FR') : '—'} detail={analytics.daily.length ? 'Données quotidiennes enregistrées' : 'Collecte non configurée'} icon={Users} tone="red" />
        <MetricCard label="Vues articles" value={analytics.views.toLocaleString('fr-FR')} detail="Compteurs persistés en base" icon={BarChart3} tone="gold" />
        <MetricCard label="Durée moyenne" value={analytics.averageDuration} detail="Collecte non configurée" icon={MousePointerClick} tone="green" />
        <MetricCard label="Pays actifs" value={analytics.activeCountries ? String(analytics.activeCountries) : '—'} detail="Géolocalisation non configurée" icon={Globe2} tone="default" />
      </div>
      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="border-border bg-card lg:col-span-3">
          <CardHeader><CardTitle>Audience quotidienne et pages vues</CardTitle></CardHeader>
          <CardContent>{analytics.daily.length ? <div className="h-[300px]"><ResponsiveContainer width="100%" height="100%"><LineChart data={analytics.daily}><CartesianGrid stroke="#222" strokeDasharray="3 3" vertical={false} /><XAxis dataKey="name" stroke="#888" /><YAxis stroke="#888" /><Tooltip contentStyle={{ backgroundColor: '#111', borderColor: '#333' }} /><Line type="monotone" dataKey="visitors" name="Visiteurs" stroke="#cc0000" strokeWidth={3} /><Line type="monotone" dataKey="views" name="Vues" stroke="#b8860b" strokeWidth={3} /></LineChart></ResponsiveContainer></div> : <div className="flex h-[300px] items-center justify-center rounded-lg border border-dashed border-border text-center text-sm text-muted-foreground">Aucune donnée quotidienne enregistrée.<br />La collecte événementielle pourra alimenter ce graphique.</div>}</CardContent>
        </Card>
        <Card className="border-border bg-card lg:col-span-2">
          <CardHeader><CardTitle>Sources de trafic</CardTitle></CardHeader>
          <CardContent>{analytics.trafficSources.length ? <><div className="h-[220px]"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={analytics.trafficSources} dataKey="value" nameKey="label" innerRadius={55} outerRadius={82} paddingAngle={3}>{analytics.trafficSources.map((entry, index) => <Cell key={entry.label} fill={COLORS[index % COLORS.length]} />)}</Pie><Tooltip contentStyle={{ backgroundColor: '#111', borderColor: '#333' }} /></PieChart></ResponsiveContainer></div><div className="space-y-2">{analytics.trafficSources.map((source, index) => <div key={source.label} className="flex items-center justify-between text-sm"><span className="flex items-center gap-2 text-muted-foreground"><span className="h-2 w-2 rounded-full" style={{ backgroundColor: COLORS[index % COLORS.length] }} />{source.label}</span><span className="font-bold">{source.value}%</span></div>)}</div></> : <div className="flex h-[220px] items-center justify-center text-center text-sm text-muted-foreground">Les sources apparaîtront après activation du suivi d’audience.</div>}</CardContent>
        </Card>
      </div>
      <Card className="border-border bg-card"><CardHeader><CardTitle>Répartition géographique</CardTitle></CardHeader><CardContent>{analytics.geography.length ? <div className="h-[280px]"><ResponsiveContainer width="100%" height="100%"><BarChart data={analytics.geography} layout="vertical" margin={{ left: 20, right: 24 }}><CartesianGrid stroke="#222" horizontal={false} /><XAxis type="number" stroke="#888" unit="%" /><YAxis type="category" dataKey="label" stroke="#888" width={70} /><Tooltip contentStyle={{ backgroundColor: '#111', borderColor: '#333' }} /><Bar dataKey="value" fill="#cc0000" radius={[0, 4, 4, 0]} /></BarChart></ResponsiveContainer></div> : <div className="py-12 text-center text-sm text-muted-foreground">Aucune donnée géographique n’est enregistrée.</div>}</CardContent></Card>
    </div>
  );
}
