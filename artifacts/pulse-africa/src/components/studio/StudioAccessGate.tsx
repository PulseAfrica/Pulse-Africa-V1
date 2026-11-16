import { useEffect, useState, type ReactNode } from "react";
import { getGetStudioAuthStatusQueryKey, useGetStudioAuthStatus } from "@workspace/api-client-react";
import { useAuth, useClerk } from "@clerk/react";
import { AlertCircle, LoaderCircle, LockKeyhole } from "lucide-react";
import { Link, Redirect, useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import StudioLayout from "@/pages/studio/StudioLayout";

type StudioRole = "Administrateur" | "Éditeur" | "Journaliste" | "Modérateur";
type LoadingStage = "session" | "membership" | null;

const ACCESS_CHECK_TIMEOUT_MS = 15_000;

const pagePermissions: Array<{ prefix: string; roles: StudioRole[] }> = [
  { prefix: "/articles", roles: ["Administrateur", "Éditeur", "Journaliste"] },
  { prefix: "/videos", roles: ["Administrateur", "Éditeur", "Journaliste"] },
  { prefix: "/live", roles: ["Administrateur", "Éditeur"] },
  { prefix: "/emissions", roles: ["Administrateur", "Éditeur"] },
  { prefix: "/utilisateurs", roles: ["Administrateur"] },
  { prefix: "/commentaires", roles: ["Administrateur", "Modérateur"] },
  { prefix: "/moderation", roles: ["Administrateur", "Modérateur"] },
  { prefix: "/analytics", roles: ["Administrateur", "Éditeur"] },
  { prefix: "/monetisation", roles: ["Administrateur"] },
  { prefix: "/parametres", roles: ["Administrateur"] },
  { prefix: "/securite", roles: ["Administrateur"] },
];

function LoadingPanel({ label }: { label: string }) {
  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-[#080808] px-4 py-8">
      <section className="w-full max-w-sm rounded-2xl border border-white/10 bg-[#111113] p-7 text-center shadow-2xl">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-primary">Pulse Africa Studio</p>
        <LoaderCircle className="mx-auto mt-5 animate-spin text-primary" size={24} aria-hidden="true" />
        <p className="mt-4 text-sm font-semibold text-foreground" role="status" aria-live="polite">{label}</p>
        <p className="mt-2 text-xs leading-5 text-muted-foreground">La vérification protège votre espace d’administration.</p>
      </section>
    </div>
  );
}

function AccessMessage({
  title,
  message,
  action,
}: {
  title: string;
  message: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-black px-4 py-12">
      <section className="w-full max-w-lg rounded-2xl border border-border bg-card p-7 shadow-2xl sm:p-9">
        <div className="mb-5 inline-flex rounded-xl border border-primary/20 bg-primary/10 p-3 text-primary">
          <LockKeyhole size={22} />
        </div>
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-primary">Pulse Africa Studio</p>
        <h1 className="mt-3 text-2xl font-bold text-foreground">{title}</h1>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">{message}</p>
        {action && <div className="mt-6 flex flex-wrap gap-3">{action}</div>}
      </section>
    </div>
  );
}

export default function StudioAccessGate({ children }: { children: ReactNode }) {
  const { isLoaded, isSignedIn } = useAuth();
  const [location] = useLocation();
  const { signOut } = useClerk();
  const [timedOutStage, setTimedOutStage] = useState<LoadingStage>(null);
  const statusQuery = useGetStudioAuthStatus({
    query: {
      queryKey: getGetStudioAuthStatusQueryKey(),
      enabled: isLoaded && Boolean(isSignedIn),
      retry: false,
      refetchOnWindowFocus: false,
    },
  });
  const loadingStage: LoadingStage = !isLoaded
    ? "session"
    : isSignedIn && statusQuery.isLoading
      ? "membership"
      : null;

  useEffect(() => {
    setTimedOutStage(null);
    if (!loadingStage) return;
    const timer = window.setTimeout(
      () => setTimedOutStage(loadingStage),
      ACCESS_CHECK_TIMEOUT_MS,
    );
    return () => window.clearTimeout(timer);
  }, [loadingStage]);

  if (loadingStage && timedOutStage === loadingStage) {
    const sessionStalled = loadingStage === "session";
    return (
      <AccessMessage
        title={sessionStalled ? "Connexion non vérifiée" : "Accès Studio indisponible"}
        message={
          sessionStalled
            ? "Clerk n’a pas terminé la vérification de la session. Aucune donnée Studio n’a été chargée. Vérifiez la connexion réseau puis réessayez."
            : "Le serveur n’a pas confirmé votre rôle Studio à temps. Votre accès n’est pas accordé tant que cette vérification n’a pas abouti."
        }
        action={
          <>
            <Button
              onClick={() => sessionStalled ? window.location.reload() : void statusQuery.refetch()}
              className="bg-primary text-white hover:bg-primary/90"
            >
              Réessayer
            </Button>
            <Button asChild variant="outline" className="border-border">
              <Link href="~/sign-in">Ouvrir la connexion</Link>
            </Button>
            <Button asChild variant="outline" className="border-border">
              <Link href="~/">Retour à l’accueil</Link>
            </Button>
          </>
        }
      />
    );
  }
  if (loadingStage === "session") return <LoadingPanel label="Vérification de la session…" />;
  if (loadingStage === "membership") return <LoadingPanel label="Vérification des accès Studio…" />;
  if (!isSignedIn) {
    // This guard sits inside Wouter's nested /studio router. "~" escapes that
    // nested base; without it, /sign-in becomes /studio/sign-in.
    return <Redirect to="~/sign-in" />;
  }
  if (statusQuery.isLoading) return <LoadingPanel label="Vérification des accès Studio…" />;
  if (statusQuery.isError) {
    return (
      <AccessMessage
        title="Session Studio indisponible"
        message="L’accès ne peut pas être vérifié pour le moment. Réessayez, ou reconnectez-vous si la session a expiré."
        action={
          <>
            <Button onClick={() => void statusQuery.refetch()} className="bg-primary text-white hover:bg-primary/90">
              Réessayer
            </Button>
            <Button
              variant="outline"
              className="border-border"
              onClick={() => void signOut({ redirectUrl: "/sign-in" })}
            >
              Se déconnecter
            </Button>
          </>
        }
      />
    );
  }

  const status = statusQuery.data;
  const role = status?.role as StudioRole | null | undefined;
  if (!status?.isMember || !role) {
    return (
      <AccessMessage
        title="Accès Studio non accordé"
        message="Votre identité est authentifiée, mais aucun rôle Studio actif ne lui est associé. Les comptes invités sont activés après vérification de leur adresse e-mail. Le premier administrateur doit être amorcé par le propriétaire du projet."
        action={
          <>
            <Button
              variant="outline"
              className="border-border"
              onClick={() => void signOut({ redirectUrl: "/sign-in" })}
            >
              Se déconnecter
            </Button>
            <Link
              className="inline-flex h-10 items-center rounded-md px-4 text-sm font-semibold text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
              href="~/sign-in"
            >
              Changer de compte
            </Link>
          </>
        }
      />
    );
  }

  const studioPath = location.replace(/^\/studio/, "") || "/";
  const requiredRoles = pagePermissions.find(({ prefix }) => studioPath.startsWith(prefix))?.roles;
  if (requiredRoles && !requiredRoles.includes(role)) {
    return (
      <StudioLayout role={role}>
        <section className="mx-auto max-w-xl rounded-2xl border border-border bg-card p-8 text-center">
          <AlertCircle className="mx-auto text-primary" size={26} />
          <h1 className="mt-4 text-xl font-bold">Accès réservé</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Votre rôle ({role}) ne permet pas d’ouvrir cette section du Studio.
          </p>
        </section>
      </StudioLayout>
    );
  }

  return <StudioLayout role={role}>{children}</StudioLayout>;
}
