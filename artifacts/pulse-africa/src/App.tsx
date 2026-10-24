import { type ReactNode, useCallback, useEffect, useRef } from 'react';
import { QueryClient, QueryClientProvider, useQueryClient } from '@tanstack/react-query';
import { ClerkProvider, SignIn, SignUp, useClerk } from '@clerk/react';
import { publishableKeyFromHost } from '@clerk/react/internal';
import { shadcn } from '@clerk/themes';
import { ErrorBoundary } from '@/components/error-boundary';
import StudioAccessGate from '@/components/studio/StudioAccessGate';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import { Route, Switch, useLocation, Router as WouterRouter } from 'wouter';

import MainLayout from '@/components/layout/MainLayout';
import Home from '@/pages/Home';
import Actualites from '@/pages/Actualites';
import ActualiteDetail from '@/pages/ActualiteDetail';
import Videos from '@/pages/Videos';
import Emissions from '@/pages/Emissions';
import Live from '@/pages/Live';
import Tendances from '@/pages/Tendances';
import Recherche from '@/pages/Recherche';
import Connexion from '@/pages/Connexion';
import Profil from '@/pages/Profil';

import StudioDashboard from '@/pages/studio/StudioDashboard';
import StudioArticles from '@/pages/studio/StudioArticles';
import StudioVideos from '@/pages/studio/StudioVideos';
import StudioLive from '@/pages/studio/StudioLive';
import StudioEmissions from '@/pages/studio/StudioEmissions';
import StudioUtilisateurs from '@/pages/studio/StudioUtilisateurs';
import StudioCommentaires from '@/pages/studio/StudioCommentaires';
import StudioModeration from '@/pages/studio/StudioModeration';
import StudioAnalytics from '@/pages/studio/StudioAnalytics';
import StudioMonetisation from '@/pages/studio/StudioMonetisation';
import StudioParametres from '@/pages/studio/StudioParametres';
import StudioSecurite from '@/pages/studio/StudioSecurite';
import Notifications from '@/pages/Notifications';
import NotFound from '@/pages/not-found';
import { PulseProvider } from '@/state/PulseProvider';

const queryClient = new QueryClient();
const basePath = import.meta.env.BASE_URL.replace(/\/$/, '');
const clerkPubKey = publishableKeyFromHost(
  window.location.hostname,
  import.meta.env.VITE_CLERK_PUBLISHABLE_KEY,
);
const clerkProxyUrl = import.meta.env.VITE_CLERK_PROXY_URL;

if (!clerkPubKey) {
  throw new Error('Missing VITE_CLERK_PUBLISHABLE_KEY in the app environment.');
}

function stripBase(path: string): string {
  return basePath && path.startsWith(basePath) ? path.slice(basePath.length) || '/' : path;
}

const clerkAppearance = {
  theme: shadcn,
  cssLayerName: 'clerk',
  options: {
    logoPlacement: 'inside' as const,
    logoLinkUrl: basePath || '/',
    logoImageUrl: `${window.location.origin}${basePath}/logo.svg`,
  },
  variables: {
    colorPrimary: '#d71920',
    colorBackground: '#111113',
    colorForeground: '#f4f4f5',
    colorMutedForeground: '#a1a1aa',
    colorInput: '#18181b',
    colorInputForeground: '#f4f4f5',
    colorNeutral: '#303036',
    colorDanger: '#ef4444',
    fontFamily: 'Inter, system-ui, sans-serif',
    borderRadius: '0.75rem',
  },
  elements: {
    rootBox: 'w-full flex justify-center',
    cardBox: 'bg-[#111113] border border-white/10 rounded-2xl shadow-2xl w-[440px] max-w-full overflow-hidden',
    card: '!shadow-none !border-0 !bg-transparent !rounded-none',
    footer: '!shadow-none !border-0 !bg-transparent !rounded-none',
    headerTitle: 'text-white',
    headerSubtitle: 'text-zinc-400',
    formFieldLabel: 'text-zinc-300',
    footerActionLink: 'text-red-400 hover:text-red-300',
  },
};

function SignInPage() {
  return (
    <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-6 bg-background px-4 py-10">
      <div className="text-center">
        <p className="text-2xl font-black tracking-tight text-primary">PULSE <span className="text-foreground">AFRICA</span></p>
        <p className="mt-1 text-xs font-semibold uppercase tracking-[0.24em] text-muted-foreground">Studio sécurisé</p>
      </div>
      <SignIn
        routing="path"
        path={`${basePath}/sign-in`}
        signUpUrl={`${basePath}/sign-up`}
        forceRedirectUrl={`${basePath}/studio`}
        appearance={clerkAppearance}
      />
    </div>
  );
}

function SignUpPage() {
  return (
    <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-6 bg-background px-4 py-10">
      <div className="text-center">
        <p className="text-2xl font-black tracking-tight text-primary">PULSE <span className="text-foreground">AFRICA</span></p>
        <p className="mt-1 text-xs font-semibold uppercase tracking-[0.24em] text-muted-foreground">Créer une identité sécurisée</p>
      </div>
      <SignUp
        routing="path"
        path={`${basePath}/sign-up`}
        signInUrl={`${basePath}/sign-in`}
        forceRedirectUrl={`${basePath}/studio`}
        appearance={clerkAppearance}
      />
    </div>
  );
}

function ClerkCacheInvalidator() {
  const { addListener } = useClerk();
  const queryClient = useQueryClient();
  const prevUserIdRef = useRef<string | null | undefined>(undefined);

  useEffect(() => {
    const unsubscribe = addListener(({ user }) => {
      const userId = user?.id ?? null;
      if (prevUserIdRef.current !== undefined && prevUserIdRef.current !== userId) {
        queryClient.clear();
      }
      prevUserIdRef.current = userId;
    });
    return unsubscribe;
  }, [addListener, queryClient]);

  return null;
}

function Router() {
  return (
    <RoutedErrorBoundary>
      <Switch>
        <Route path="/sign-in/*?" component={SignInPage} />
        <Route path="/sign-up/*?" component={SignUpPage} />

        {/* Studio Routes (Separate Layout) */}
        <Route path="/studio" nest>
          <StudioAccessGate>
            <Switch>
              <Route path="/" component={StudioDashboard} />
              <Route path="/articles" component={StudioArticles} />
              <Route path="/videos" component={StudioVideos} />
              <Route path="/live" component={StudioLive} />
              <Route path="/emissions" component={StudioEmissions} />
              <Route path="/utilisateurs" component={StudioUtilisateurs} />
              <Route path="/commentaires" component={StudioCommentaires} />
              <Route path="/moderation" component={StudioModeration} />
              <Route path="/analytics" component={StudioAnalytics} />
              <Route path="/monetisation" component={StudioMonetisation} />
              <Route path="/parametres" component={StudioParametres} />
              <Route path="/securite" component={StudioSecurite} />
              <Route component={NotFound} />
            </Switch>
          </StudioAccessGate>
        </Route>
        
        {/* Auth Routes */}
        <Route path="/connexion" component={Connexion} />

        {/* Public Routes with Main Layout */}
        <Route>
          <MainLayout>
            <Switch>
              <Route path="/" component={Home} />
              <Route path="/actualites" component={Actualites} />
              <Route path="/actualites/:slug" component={ActualiteDetail} />
              <Route path="/videos" component={Videos} />
              <Route path="/emissions" component={Emissions} />
              <Route path="/live" component={Live} />
              <Route path="/tendances" component={Tendances} />
              <Route path="/recherche" component={Recherche} />
              <Route path="/profil" component={Profil} />
              <Route path="/notifications" component={Notifications} />
              <Route component={NotFound} />
            </Switch>
          </MainLayout>
        </Route>
      </Switch>
    </RoutedErrorBoundary>
  );
}

function RoutedErrorBoundary({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  return <ErrorBoundary resetKey={location}>{children}</ErrorBoundary>;
}

function ClerkProviderWithRoutes() {
  const [, setLocation] = useLocation();
  const routerPush = useCallback(
    (to: string) => setLocation(stripBase(to)),
    [setLocation],
  );
  const routerReplace = useCallback(
    (to: string) => setLocation(stripBase(to), { replace: true }),
    [setLocation],
  );

  return (
    <ClerkProvider
      publishableKey={clerkPubKey}
      proxyUrl={clerkProxyUrl}
      appearance={clerkAppearance}
      signInUrl={`${basePath}/sign-in`}
      signUpUrl={`${basePath}/sign-up`}
      localization={{
        signIn: {
          start: {
            title: 'Connexion au Studio',
            subtitle: 'Accédez à votre espace éditorial sécurisé.',
          },
        },
        signUp: {
          start: {
            title: 'Créer une identité Studio',
            subtitle: 'Les droits Studio sont accordés séparément.',
          },
        },
      }}
      routerPush={routerPush}
      routerReplace={routerReplace}
    >
      <ClerkCacheInvalidator />
      <Router />
    </ClerkProvider>
  );
}

function App() {
  return (
    <PulseProvider>
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <WouterRouter base={basePath}>
            <ClerkProviderWithRoutes />
          </WouterRouter>
          <Toaster />
        </TooltipProvider>
      </QueryClientProvider>
    </PulseProvider>
  );
}

export default App;
