import React from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useListModerationReports, useUpdateModerationReport } from '@workspace/api-client-react';
import { CheckCircle2, Flag, ShieldAlert, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { MetricCard, StudioPageHeader, StudioTable, StatusBadge } from '@/components/studio/StudioPrimitives';

export default function StudioModeration() {
  const queryClient = useQueryClient();
  const reportsQuery = useListModerationReports();
  const reports = reportsQuery.data ?? [];
  const refresh = () => queryClient.invalidateQueries({ queryKey: reportsQuery.queryKey });
  const updateReport = useUpdateModerationReport({ mutation: { onSuccess: refresh } });
  const pendingReports = reports.filter((report) => report.status === 'En attente');

  return (
    <div className="space-y-6">
      <StudioPageHeader title="Modération" description="Traitez et archivez les signalements persistés." />
      {reportsQuery.isLoading && <div className="rounded-xl border border-border bg-card p-10 text-center text-muted-foreground">Chargement des signalements...</div>}
      {reportsQuery.isError && <div className="rounded-xl border border-destructive/40 bg-card p-10 text-center text-destructive">Impossible de charger les signalements.</div>}
      {!reportsQuery.isLoading && !reportsQuery.isError && <>
        <div className="grid gap-4 md:grid-cols-3">
          <MetricCard label="En attente" value={String(pendingReports.length)} detail="À examiner" icon={Flag} tone="gold" />
          <MetricCard label="Traités" value={String(reports.filter((report) => report.status !== 'En attente').length)} detail="Décisions enregistrées" icon={CheckCircle2} tone="green" />
          <MetricCard label="Signalements total" value={String(reports.length)} detail="Dossiers enregistrés" icon={ShieldAlert} tone="red" />
        </div>
        {reports.length === 0 ? <div className="rounded-xl border border-dashed border-border bg-card p-10 text-center text-muted-foreground">Aucun signalement en attente.</div> :
          <StudioTable headers={['Type', 'Contenu signalé', 'Motif', 'Signalé par', 'Statut', 'Décision']}>
            {reports.map((report) => (
              <tr key={report.id} className="hover:bg-muted/20">
                <td className="px-5 py-4 font-semibold">{report.type}</td>
                <td className="px-5 py-4">{report.subject}</td>
                <td className="px-5 py-4 text-muted-foreground">{report.reason}</td>
                <td className="px-5 py-4 text-muted-foreground">{report.reporter}</td>
                <td className="px-5 py-4"><StatusBadge status={report.status} /></td>
                <td className="px-5 py-4"><div className="flex flex-wrap gap-2"><Button size="sm" variant="outline" disabled={updateReport.isPending || report.status !== 'En attente'} className="border-border text-emerald-400" onClick={() => updateReport.mutate({ id: report.id, data: { status: 'Traité' } })}><CheckCircle2 size={14} className="mr-1" /> Garder</Button><Button size="sm" variant="outline" disabled={updateReport.isPending || report.status !== 'En attente'} className="border-border text-primary" onClick={() => updateReport.mutate({ id: report.id, data: { status: 'Retiré' } })}><XCircle size={14} className="mr-1" /> Retirer</Button></div></td>
              </tr>
            ))}
          </StudioTable>
        }
        {updateReport.isError && <p className="text-sm text-destructive">La décision n’a pas pu être enregistrée.</p>}
      </>}
    </div>
  );
}
