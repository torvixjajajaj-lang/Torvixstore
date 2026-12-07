import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import { ArrowRight, MessageCircle, RefreshCw, Search } from 'lucide-react';
import { AdminDashboard } from './components/AdminDashboard';
import { AdminPinGate } from './components/AdminPinGate';
import { BusinessGuideSection } from './components/BusinessGuideSection';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AppView, Header } from './components/Header';
import { MyOrdersView } from './components/MyOrdersView';
import { ProductDetailModal } from './components/ProductDetailModal';
import { ProductVisual } from './components/ProductVisual';
import {
  buildWhatsAppUrl,
  calculateBs,
  DEFAULT_CATALOG,
  DEFAULT_SETTINGS,
  fetchLiveVenezuelanRate,
  formatBs,
  formatRateSyncTime,
  formatUsd,
  HERO_BANNER_IMAGE,
  LiveRateResult,
} from './data/defaultCatalog';
import {
  auth,
  BOOTSTRAPPED_ADMIN_EMAIL,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
  testConnection,
} from './firebase';
import { CatalogProduct, ProductCategory, StoreSettings } from './types';

function isAdminHash(hash: string): boolean {
  return hash === '#admin' || hash === '#torvix';
}

function MainApp() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminUnlocked, setAdminUnlocked] = useState(false);

  const [currentView, setCurrentView] = useState<AppView>(() =>
    isAdminHash(window.location.hash) ? 'admin' : 'store'
  );
  const [settings, setSettings] = useState<StoreSettings>(DEFAULT_SETTINGS);
  const [liveRate, setLiveRate] = useState<LiveRateResult | null>(null);
  const [rateSyncing, setRateSyncing] = useState(false);
  const [catalog, setCatalog] = useState<CatalogProduct[]>(DEFAULT_CATALOG);
  const [isCatalogSynced, setIsCatalogSynced] = useState(false);
  const [catalogLoading, setCatalogLoading] = useState(true);

  const [categoryFilter, setCategoryFilter] = useState<'all' | ProductCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedProduct, setSelectedProduct] = useState<CatalogProduct | null>(null);
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  // Sync hidden #admin / #torvix route with browser hash
  useEffect(() => {
    const handleHashChange = () => {
      if (isAdminHash(window.location.hash)) {
        setCurrentView('admin');
      }
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  // Boot connection check
  useEffect(() => {
    testConnection();
  }, []);

  // Auth listener & Admin RBAC resolution
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        const isBootstrapped =
          currentUser.email === BOOTSTRAPPED_ADMIN_EMAIL && currentUser.emailVerified;
        if (isBootstrapped) {
          setIsAdmin(true);
        } else {
          try {
            const adminSnap = await getDoc(doc(db, 'admins', currentUser.uid));
            setIsAdmin(adminSnap.exists());
          } catch {
            setIsAdmin(false);
          }
        }
      } else {
        setIsAdmin(false);
        setAdminUnlocked(false);
      }
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  // Load Store Settings & Catalog from Firestore
  const loadStoreData = useCallback(async (adminMode: boolean) => {
    setCatalogLoading(true);
    try {
      const settingsSnap = await getDoc(doc(db, 'settings', 'storeConfig'));
      if (settingsSnap.exists()) {
        setSettings({
          ...DEFAULT_SETTINGS,
          ...(settingsSnap.data() as StoreSettings),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, 'settings/storeConfig');
    }

    try {
      const catalogRef = collection(db, 'catalog');
      const q = adminMode
        ? query(catalogRef, limit(50))
        : query(catalogRef, where('active', '==', true), limit(50));
      const snap = await getDocs(q);
      if (!snap.empty) {
        const loaded: CatalogProduct[] = snap.docs.map((d) => {
          const data = d.data() as Omit<CatalogProduct, 'id'>;
          const cleanDescription =
            d.id === 'free-fire' && data.description?.includes('Latinoamérica')
              ? 'Recarga directa por ID de jugador para LATAM tras validar tu Pago Móvil.'
              : data.description;
          return {
            id: d.id,
            ...data,
            description: cleanDescription,
          };
        });
        setCatalog(loaded);
        setIsCatalogSynced(true);
      } else {
        setCatalog(DEFAULT_CATALOG);
        setIsCatalogSynced(false);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'catalog');
    } finally {
      setCatalogLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authReady) return;
    loadStoreData(isAdmin);
  }, [authReady, isAdmin, loadStoreData]);

  // Automatic Venezuelan exchange rate polling with manual admin backup
  const rateMode = settings.rateMode || 'auto';
  const rateSource = settings.rateSource || 'paralelo';

  const refreshLiveRate = useCallback(async () => {
    if (rateMode === 'manual') return;
    setRateSyncing(true);
    try {
      const result = await fetchLiveVenezuelanRate(rateSource);
      setLiveRate(result);
    } catch {
      // Keep manual/persisted Firestore rate as automatic fallback
    } finally {
      setRateSyncing(false);
    }
  }, [rateMode, rateSource]);

  useEffect(() => {
    if (rateMode === 'manual') {
      setLiveRate(null);
      return;
    }
    refreshLiveRate();
    const intervalId = window.setInterval(refreshLiveRate, 10 * 60 * 1000);
    return () => window.clearInterval(intervalId);
  }, [rateMode, refreshLiveRate]);

  const effectiveSettings: StoreSettings = useMemo(() => {
    if (rateMode !== 'manual' && liveRate) {
      return {
        ...settings,
        exchangeRateBs: liveRate.rateBs,
        lastRateSyncAt: liveRate.updatedAtIso,
      };
    }
    return settings;
  }, [settings, rateMode, liveRate]);

  const syncTimeLabel = formatRateSyncTime(effectiveSettings.lastRateSyncAt);

  // Guarded explicit 1-click seeding for Admin
  const handleSeedDatabase = async () => {
    if (!isAdmin) return;
    const batch = writeBatch(db);
    batch.set(doc(db, 'settings', 'storeConfig'), {
      ...effectiveSettings,
      updatedAt: serverTimestamp(),
    });
    for (const item of DEFAULT_CATALOG) {
      const { id, ...rest } = item;
      batch.set(doc(db, 'catalog', id), {
        ...rest,
        updatedAt: serverTimestamp(),
      });
    }
    try {
      await batch.commit();
      await loadStoreData(true);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'catalog');
    }
  };

  const handleSignIn = async () => {
    setAuthLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      console.error('Error al iniciar sesión:', error);
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setAdminUnlocked(false);
    if (currentView === 'admin') {
      handleNavigate('store');
    }
  };

  const handleNavigate = (view: AppView, sectionId?: string) => {
    if (view !== 'admin' && isAdminHash(window.location.hash)) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
    setCurrentView(view);
    if (view === 'store' && sectionId) {
      setTimeout(() => {
        document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
      }, 80);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const visibleCatalog = catalog.filter((item) => {
    if (currentView === 'store' && (!item.active || item.id === 'valorant')) return false;
    const matchesCategory = categoryFilter === 'all' || item.category === categoryFilter;
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      item.name.toLowerCase().includes(q) ||
      item.currencyUnit.toLowerCase().includes(q);
    return matchesCategory && matchesSearch;
  });

  const supportWhatsAppUrl = buildWhatsAppUrl(
    effectiveSettings.whatsappNumber,
    'Hola TorvixStore, necesito ayuda o información sobre una recarga.'
  );

  return (
    <div className="min-h-screen bg-[#09090B] text-[#F4F4F5] flex flex-col">
      <Header
        currentView={currentView}
        onNavigate={handleNavigate}
        user={user}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
        authLoading={authLoading}
      />

      <main className="flex-1">
        {currentView === 'store' && (
          <>
            {/* SECTION 1: HERO */}
            <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 sm:pt-12 pb-12 sm:pb-16">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
                <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
                  <div className="space-y-4">
                    <p className="text-xs sm:text-sm font-medium text-[#22D3EE] leading-relaxed">
                      TorvixStore Venezuela · Pago Móvil y Transferencia
                    </p>
                    <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-white leading-[1.12] text-balance">
                      Recarga tus juegos y streaming en Bolívares
                    </h1>
                    <p className="text-sm sm:text-base text-zinc-400 leading-relaxed max-w-xl">
                      Diamantes de Free Fire, Robux, Pavos de Fortnite, COD Mobile, Netflix, Twitch, Kick, Spotify y Disney+ con cálculo en VES y entrega verificada.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 sm:gap-4">
                    <button
                      type="button"
                      onClick={() => handleNavigate('store', 'catalogo')}
                      className="inline-flex items-center gap-2 px-5 sm:px-6 py-3 rounded-lg bg-[#00F0A8] text-[#09090B] text-sm font-bold hover:bg-[#00d897] transition-colors cursor-pointer"
                    >
                      Explorar Catálogo
                      <ArrowRight className="w-4 h-4" />
                    </button>

                    <div className="px-4 py-2.5 rounded-lg bg-[#14141C] border border-white/10 text-xs space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="text-zinc-400">{effectiveSettings.rateLabel}:</span>
                        <span className="font-mono font-semibold text-white tabular-nums">
                          {formatBs(effectiveSettings.exchangeRateBs)} / USD
                        </span>
                        {rateMode !== 'manual' && (
                          <button
                            type="button"
                            onClick={refreshLiveRate}
                            disabled={rateSyncing}
                            title="Actualizar tasa del día"
                            className="text-zinc-400 hover:text-[#00F0A8] transition-colors cursor-pointer"
                          >
                            <RefreshCw className={`w-3.5 h-3.5 ${rateSyncing ? 'animate-spin' : ''}`} />
                          </button>
                        )}
                      </div>
                      <p className="text-[11px] text-zinc-500">
                        {rateMode === 'manual'
                          ? `Tasa manual${syncTimeLabel ? ` · ${syncTimeLabel}` : ''}`
                          : liveRate
                          ? `Actualizada: ${syncTimeLabel} · ${liveRate.sourceLabel}`
                          : rateSyncing
                          ? 'Consultando tasa vigente...'
                          : `Tasa de respaldo${syncTimeLabel ? ` · ${syncTimeLabel}` : ''}`}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="lg:col-span-6">
                  <div className="relative h-60 sm:h-80 lg:h-full min-h-[260px] rounded-xl overflow-hidden border border-white/10 bg-[#14141C]">
                    {!heroImgFailed ? (
                      <img
                        src={HERO_BANNER_IMAGE}
                        alt="Estación gamer y streaming en escritorio oscuro"
                        referrerPolicy="no-referrer"
                        onError={() => setHeroImgFailed(true)}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full bg-gradient-to-br from-[#14141C] via-[#09090B] to-[#0b2520] flex items-center justify-center p-8 text-center">
                        <p className="font-display text-2xl font-semibold text-zinc-200">
                          TorvixStore Digital
                        </p>
                      </div>
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-[#09090B]/70 via-transparent to-transparent pointer-events-none" />
                  </div>
                </div>
              </div>
            </section>

            {/* SECTION 2: CATALOG */}
            <section id="catalogo" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-20 space-y-8">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/8 pb-6">
                <div className="grid grid-cols-3 sm:inline-flex items-center gap-1 p-1 bg-[#14141C] border border-white/8 rounded-lg w-full sm:w-auto">
                  {(
                    [
                      ['all', 'Todos'],
                      ['game', 'Juegos'],
                      ['streaming', 'Streaming'],
                    ] as const
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setCategoryFilter(key)}
                      className={`px-3 sm:px-4 py-2.5 sm:py-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap text-center cursor-pointer ${
                        categoryFilter === key
                          ? 'bg-[#00F0A8] text-[#09090B]'
                          : 'text-zinc-400 hover:text-white'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <div className="relative w-full md:w-80">
                  <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Buscar Free Fire, Roblox, Netflix..."
                    className="w-full pl-10 pr-4 py-2.5 rounded-lg bg-[#14141C] border border-white/10 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#00F0A8]"
                  />
                </div>
              </div>

              {catalogLoading ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {[1, 2, 3, 4, 5, 6].map((n) => (
                    <div
                      key={n}
                      className="h-80 rounded-xl bg-[#14141C] border border-white/8 animate-pulse"
                    />
                  ))}
                </div>
              ) : visibleCatalog.length === 0 ? (
                <div className="bg-[#14141C] border border-white/8 rounded-xl p-12 text-center space-y-2">
                  <p className="text-base font-medium text-white">No encontramos resultados</p>
                  <p className="text-sm text-zinc-400">
                    Prueba buscando otra plataforma o selecciona el filtro Todos.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {visibleCatalog.map((product) => {
                    const lowestUsd = Math.min(...product.packages.map((p) => p.priceUsd));
                    const lowestBs = calculateBs(lowestUsd, effectiveSettings.exchangeRateBs);

                    return (
                      <article
                        key={product.id}
                        onClick={() => setSelectedProduct(product)}
                        className="group bg-[#14141C] border border-white/8 rounded-xl overflow-hidden hover:border-white/25 hover:-translate-y-0.5 transition-all duration-150 flex flex-col cursor-pointer"
                      >
                        <ProductVisual
                          productId={product.id}
                          imageKey={product.imageKey}
                          imageUrl={product.imageUrl}
                          name={product.name}
                          accentHex={product.accentHex}
                          category={product.category}
                          className="aspect-[4/3] w-full"
                        />

                        <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                          <div className="space-y-1.5">
                            <p className="text-xs text-zinc-400">
                              {product.category === 'game' ? 'Videojuego' : 'Streaming'} ·{' '}
                              {product.currencyUnit}
                            </p>
                            <h3 className="font-display text-lg font-semibold text-white group-hover:text-[#00F0A8] transition-colors">
                              {product.name}
                            </h3>
                            <p className="text-xs text-zinc-400 leading-relaxed">
                              {product.description}
                            </p>
                          </div>

                          <div className="pt-3 border-t border-white/8 flex items-baseline justify-between gap-2">
                            <div>
                              <span className="text-[11px] text-zinc-500 block">Desde</span>
                              <span className="font-mono text-base font-bold text-[#00F0A8] tabular-nums">
                                {formatBs(lowestBs)}
                              </span>
                            </div>
                            <div className="text-right">
                              <span className="font-mono text-xs text-zinc-500 tabular-nums block">
                                {formatUsd(lowestUsd)}
                              </span>
                              <span className="text-xs font-semibold text-zinc-200 group-hover:text-white">
                                Recargar →
                              </span>
                            </div>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>

            {/* SECTION 3: HOW IT WORKS & BUSINESS GUIDE */}
            <BusinessGuideSection settings={effectiveSettings} />
          </>
        )}

        {currentView === 'orders' && (
          <MyOrdersView
            user={user}
            authReady={authReady}
            settings={effectiveSettings}
            onSignIn={handleSignIn}
            onBrowseStore={() => handleNavigate('store', 'catalogo')}
          />
        )}

        {currentView === 'admin' &&
          (isAdmin && adminUnlocked ? (
            <AdminDashboard
              settings={settings}
              effectiveSettings={effectiveSettings}
              catalog={catalog}
              isCatalogSynced={isCatalogSynced}
              onSeedDatabase={handleSeedDatabase}
              onSettingsUpdated={(next) => setSettings(next)}
              onCatalogUpdated={() => loadStoreData(true)}
            />
          ) : (
            <AdminPinGate
              user={user}
              isAdmin={isAdmin}
              onSignIn={handleSignIn}
              onUnlock={() => setAdminUnlocked(true)}
              onBackToStore={() => handleNavigate('store')}
            />
          ))}
      </main>

      {/* SECTION 4: FOOTER (Public links + direct WhatsApp support, no Admin link) */}
      <footer className="border-t border-white/8 bg-[#09090B] py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-center justify-between gap-4 text-xs text-zinc-500">
          <p>© {new Date().getFullYear()} TorvixStore — Recargas Gamer y Streaming en Bolívares</p>
          <div className="flex flex-wrap items-center justify-center gap-5 sm:gap-6">
            <button
              type="button"
              onClick={() => handleNavigate('store', 'catalogo')}
              className="hover:text-zinc-300 transition-colors cursor-pointer"
            >
              Catálogo
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('store', 'como-funciona')}
              className="hover:text-zinc-300 transition-colors cursor-pointer"
            >
              Cómo Funciona
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('orders')}
              className="hover:text-zinc-300 transition-colors cursor-pointer"
            >
              Mis Pedidos
            </button>
            <a
              href={supportWhatsAppUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#14141C] border border-white/10 text-[#00F0A8] font-medium hover:border-[#00F0A8]/50 transition-colors"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              Soporte WhatsApp
            </a>
          </div>
        </div>
      </footer>

      {selectedProduct && (
        <ProductDetailModal
          product={selectedProduct}
          settings={effectiveSettings}
          user={user}
          isAdmin={isAdmin}
          isCatalogSynced={isCatalogSynced}
          onSeedDatabase={handleSeedDatabase}
          onSignIn={handleSignIn}
          onClose={() => setSelectedProduct(null)}
          onGoToOrders={() => {
            setSelectedProduct(null);
            handleNavigate('orders');
          }}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MainApp />
    </ErrorBoundary>
  );
}
