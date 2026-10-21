import React from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { getListCommentsQueryKey, useListStudioComments, useUpdateStudioComment } from '@workspace/api-client-react';
import { Check, MessageSquare, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { MetricCard, StudioPageHeader, StudioTable, StatusBadge } from '@/components/studio/StudioPrimitives';

const labelStatus = (status: string) => status === 'approved' ? 'Approuvé' : status === 'rejected' ? 'Rejeté' : status === 'pending' ? 'En attente' : status;

export default function StudioCommentaires() {
  const queryClient = useQueryClient();
  const commentsQuery = useListStudioComments();
  const comments = commentsQuery.data ?? [];
  const updateComment = useUpdateStudioComment({
    mutation: {
      onSuccess: async (_comment, variables) => {
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: commentsQuery.queryKey }),
          queryClient.invalidateQueries({ queryKey: getListCommentsQueryKey({ articleId: _comment.articleId }) }),
        ]);
      },
    },
  });

  return (
    <div className="space-y-6">
      <StudioPageHeader title="Commentaires" description="Modérez les conversations enregistrées sur les articles." />
      {commentsQuery.isLoading && <div className="rounded-xl border border-border bg-card p-10 text-center text-muted-foreground">Chargement des commentaires...</div>}
      {commentsQuery.isError && <div className="rounded-xl border border-destructive/40 bg-card p-10 text-center text-destructive">Impossible de charger les commentaires.</div>}
      {!commentsQuery.isLoading && !commentsQuery.isError && <>
        <div className="grid gap-4 md:grid-cols-3">
          <MetricCard label="Commentaires total" value={String(comments.length)} detail="Conversations persistées" icon={MessageSquare} tone="red" />
          <MetricCard label="À modérer" value={String(comments.filter((comment) => comment.status === 'pending').length)} detail="En attente de décision" icon={MessageSquare} tone="gold" />
          <MetricCard label="Approuvés" value={String(comments.filter((comment) => comment.status === 'approved').length)} detail="Visibles sur les articles" icon={Check} tone="green" />
        </div>
        {comments.length === 0 ? <div className="rounded-xl border border-dashed border-border bg-card p-10 text-center text-muted-foreground">Aucun commentaire à afficher.</div> :
          <StudioTable headers={['Auteur', 'Commentaire', 'Article associé', 'Statut', 'Date', 'Actions']}>
            {comments.map((comment) => (
              <tr key={comment.id} className="hover:bg-muted/20">
                <td className="px-5 py-4 font-semibold">{comment.user}</td>
                <td className="max-w-[320px] px-5 py-4 text-muted-foreground"><p className="line-clamp-2">{comment.text}</p></td>
                <td className="max-w-[220px] px-5 py-4 text-muted-foreground"><span className="line-clamp-2">{comment.articleTitle}</span></td>
                <td className="px-5 py-4"><StatusBadge status={labelStatus(comment.status)} /></td>
                <td className="px-5 py-4 text-muted-foreground">{comment.time}</td>
                <td className="px-5 py-4"><div className="flex items-center gap-1">
                  <Button variant="ghost" size="icon" className="text-emerald-400" disabled={updateComment.isPending || comment.status === 'approved'} onClick={() => updateComment.mutate({ id: comment.id, data: { status: 'approved' } })} aria-label="Approuver"><Check size={16} /></Button>
                  <Button variant="ghost" size="icon" className="text-primary" disabled={updateComment.isPending || comment.status === 'rejected'} onClick={() => updateComment.mutate({ id: comment.id, data: { status: 'rejected' } })} aria-label="Rejeter"><X size={16} /></Button>
                </div></td>
              </tr>
            ))}
          </StudioTable>
        }
        {updateComment.isError && <p className="text-sm text-destructive">La mise à jour du commentaire a échoué.</p>}
      </>}
    </div>
  );
}
