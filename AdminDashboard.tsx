import React, { useEffect, useState } from 'react';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  CheckCircle2,
  Clock,
  Database,
  ExternalLink,
  Image as ImageIcon,
  KeyRound,
  Loader2,
  MessageCircle,
  Plus,
  RefreshCw,
  Save,
  Search,
  XCircle,
} from 'lucide-react';
import {
  buildWhatsAppUrl,
  DEFAULT_ADMIN_PIN,
  DEFAULT_CATALOG,
  fetchLiveVenezuelanRate,
  formatBs,
  formatRateSyncTime,
  formatUsd,
} from '../data/defaultCatalog';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  CatalogProduct,
  FIELD_LIMITS,
  OrderStatus,
  ProductCategory,
  RateMode,
  RateSource,
  StoreSettings,
  TopUpOrder,
} from '../types';

interface AdminDashboardProps {
  settings: StoreSettings;
  effectiveSettings?: StoreSettings;
  catalog: CatalogProduct[];
  isCatalogSynced: boolean;
  onSeedDatabase: () => Promise<void>;
  onSettingsUpdated: (next: StoreSettings) => void;
  onCatalogUpdated: () => Promise<void>;
}

type AdminTab = 'orders' | 'settings' | 'catalog';

export function AdminDashboard({
  settings,
  effectiveSettings,
  catalog,
  isCatalogSynced,
  onSeedDatabase,
  onSettingsUpdated,
  onCatalogUpdated,
}: AdminDashboardProps) {
  const [tab, setTab] = useState<AdminTab>('orders');

  // Orders state
  const [orders, setOrders] = useState<TopUpOrder[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<'all' | OrderStatus>('all');
  const [orderSearch, setOrderSearch] = useState('');
  const [selectedOrder, setSelectedOrder] = useState<TopUpOrder | null>(null);
  const [deliveryNoteInput, setDeliveryNoteInput] = useState('');
  const [updatingOrder, setUpdatingOrder] = useState(false);

  // Settings form state
  const [formSettings, setFormSettings] = useState<StoreSettings>({
    ...settings,
    rateMode: settings.rateMode || 'auto',
    rateSource: settings.rateSource || 'paralelo',
    lastRateSyncAt: settings.lastRateSyncAt || '',
    deliveryEstimate: settings.deliveryEstimate || '5 a 15 minutos',
    businessHours: settings.businessHours || 'Todos los días de 8:00 AM a 11:00 PM',
  });
  const [savingSettings, setSavingSettings] = useState(false);
  const [fetchingRate, setFetchingRate] = useState(false);
  const [settingsFeedback, setSettingsFeedback] = useState<string | null>(null);

  // Admin PIN state
  const [newPin, setNewPin] = useState('');
  const [savingPin, setSavingPin] = useState(false);
  const [pinFeedback, setPinFeedback] = useState<string | null>(null);

  // Catalog state
  const [seeding, setSeeding] = useState(false);
  const [syncingDefaults, setSyncingDefaults] = useState(false);
  const [editingImageId, setEditingImageId] = useState<string | null>(null);
  const [imageUrlDraft, setImageUrlDraft] = useState('');
  const [savingImageUrl, setSavingImageUrl] = useState(false);

  const [showNewProduct, setShowNewProduct] = useState(false);
  const [newProdName, setNewProdName] = useState('');
  const [newProdCategory, setNewProdCategory] = useState<ProductCategory>('game');
  const [newProdUnit, setNewProdUnit] = useState('Monedas');
  const [newProdIdLabel, setNewProdIdLabel] = useState('ID de Jugador');
  const [newProdImageUrl, setNewProdImageUrl] = useState('');
  const [newProdDesc, setNewProdDesc] = useState('');
  const [newProdPkgLabel, setNewProdPkgLabel] = useState('Paquete Inicial');
  const [newProdPkgUsd, setNewProdPkgUsd] = useState('5.00');
  const [savingProduct, setSavingProduct] = useState(false);

  useEffect(() => {
    setFormSettings({
      ...settings,
      rateMode: settings.rateMode || 'auto',
      rateSource: settings.rateSource || 'paralelo',
      lastRateSyncAt: settings.lastRateSyncAt || '',
      deliveryEstimate: settings.deliveryEstimate || '5 a 15 minutos',
      businessHours: settings.businessHours || 'Todos los días de 8:00 AM a 11:00 PM',
    });
  }, [settings]);

  useEffect(() => {
    setOrdersLoading(true);
    const path = 'orders';
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(100));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list: TopUpOrder[] = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<TopUpOrder, 'id'>),
        }));
        setOrders(list);
        setOrdersLoading(false);
      },
      (error) => {
        setOrdersLoading(false);
        handleFirestoreError(error, OperationType.LIST, path);
      }
    );

    return unsubscribe;
  }, []);

  const filteredOrders = orders.filter((ord) => {
    const matchesStatus = statusFilter === 'all' || ord.status === statusFilter;
    const q = orderSearch.trim().toLowerCase();
    const matchesSearch =
      !q ||
      ord.referenceNumber.toLowerCase().includes(q) ||
      ord.userEmail.toLowerCase().includes(q) ||
      ord.playerIdentifier.toLowerCase().includes(q) ||
      ord.productName.toLowerCase().includes(q) ||
      ord.id.toLowerCase().includes(q);
    return matchesStatus && matchesSearch;
  });

  const pendingCount = orders.filter((o) => o.status === 'pending' || o.status === 'verifying').length;

  const handleUpdateOrderStatus = async (order: TopUpOrder, nextStatus: OrderStatus) => {
    setUpdatingOrder(true);
    const path = `orders/${order.id}`;
    const noteClean = deliveryNoteInput.trim().slice(0, FIELD_LIMITS.deliveryNote.max);
    try {
      await updateDoc(doc(db, 'orders', order.id), {
        status: nextStatus,
        deliveryNote: noteClean,
        updatedAt: serverTimestamp(),
      });
      setSelectedOrder(null);
      setDeliveryNoteInput('');
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    } finally {
      setUpdatingOrder(false);
    }
  };

  const handleSyncRateNow = async () => {
    setFetchingRate(true);
    setSettingsFeedback(null);
    try {
      const result = await fetchLiveVenezuelanRate(formSettings.rateSource || 'paralelo');
      setFormSettings((prev) => ({
        ...prev,
        exchangeRateBs: result.rateBs,
        lastRateSyncAt: result.updatedAtIso,
      }));
      setSettingsFeedback(
        `Tasa ${result.sourceLabel} obtenida (${formatBs(result.rateBs)}). Pulsa Guardar Configuración para fijarla como respaldo en Firestore.`
      );
    } catch {
      setSettingsFeedback(
        'No se pudo consultar la API en este momento. Puedes editar el valor manualmente.'
      );
    } finally {
      setFetchingRate(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const rate = Number(formSettings.exchangeRateBs);
    if (!Number.isFinite(rate) || rate <= 0 || rate > 1000000) {
      setSettingsFeedback('Ingresa una tasa en Bs. válida mayor a 0.');
      return;
    }

    const whatsappClean = formSettings.whatsappNumber.replace(/\s+/g, '');
    if (!FIELD_LIMITS.whatsappPattern.test(whatsappClean)) {
      setSettingsFeedback('El número de WhatsApp solo debe contener dígitos o +.');
      return;
    }

    setSavingSettings(true);
    setSettingsFeedback(null);
    const path = 'settings/storeConfig';
    const nextRateMode: RateMode = formSettings.rateMode === 'manual' ? 'manual' : 'auto';
    const nextRateSource: RateSource =
      formSettings.rateSource === 'oficial' ? 'oficial' : 'paralelo';
    const syncIso = (formSettings.lastRateSyncAt || new Date().toISOString()).slice(
      0,
      FIELD_LIMITS.lastRateSyncAt.max
    );

    const payload: StoreSettings = {
      exchangeRateBs: rate,
      rateLabel: formSettings.rateLabel.trim().slice(0, FIELD_LIMITS.rateLabel.max),
      rateMode: nextRateMode,
      rateSource: nextRateSource,
      lastRateSyncAt: syncIso,
      whatsappNumber: whatsappClean.slice(0, 25),
      pagoMovilBank: formSettings.pagoMovilBank.trim().slice(0, FIELD_LIMITS.bankName.max),
      pagoMovilId: formSettings.pagoMovilId.trim().slice(0, FIELD_LIMITS.docId.max),
      pagoMovilPhone: formSettings.pagoMovilPhone.trim().slice(0, 25),
      transferBank: formSettings.transferBank.trim().slice(0, FIELD_LIMITS.bankName.max),
      transferAccount: formSettings.transferAccount.trim().slice(0, FIELD_LIMITS.accountNumber.max),
      transferHolder: formSettings.transferHolder.trim().slice(0, FIELD_LIMITS.holderName.max),
      transferId: formSettings.transferId.trim().slice(0, FIELD_LIMITS.docId.max),
      deliveryEstimate:
        (formSettings.deliveryEstimate || '5 a 15 minutos').trim().slice(0, FIELD_LIMITS.deliveryEstimate.max),
      businessHours:
        (formSettings.businessHours || 'Todos los días de 8:00 AM a 11:00 PM')
          .trim()
          .slice(0, FIELD_LIMITS.businessHours.max),
    };

    try {
      await setDoc(doc(db, 'settings', 'storeConfig'), {
        ...payload,
        updatedAt: serverTimestamp(),
      });
      onSettingsUpdated(payload);
      setSettingsFeedback('Tasa, modo de actualización y cuentas bancarias guardadas en Firestore.');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    } finally {
      setSavingSettings(false);
    }
  };

  const handleSaveAdminPin = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newPin.trim();
    if (!FIELD_LIMITS.pinPattern.test(cleaned)) {
      setPinFeedback('El PIN debe tener entre 4 y 12 dígitos numéricos.');
      return;
    }
    setSavingPin(true);
    setPinFeedback(null);
    try {
      await setDoc(doc(db, 'adminConfig', 'security'), {
        adminPin: cleaned,
        updatedAt: serverTimestamp(),
      });
      setNewPin('');
      setPinFeedback('PIN de seguridad actualizado correctamente.');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'adminConfig/security');
    } finally {
      setSavingPin(false);
    }
  };

  const handleToggleProductActive = async (product: CatalogProduct) => {
    const path = `catalog/${product.id}`;
    try {
      await updateDoc(doc(db, 'catalog', product.id), {
        active: !product.active,
        updatedAt: serverTimestamp(),
      });
      await onCatalogUpdated();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  };

  const handleSaveImageUrl = async (product: CatalogProduct) => {
    const cleanedUrl = imageUrlDraft.trim().slice(0, FIELD_LIMITS.imageUrl.max);
    setSavingImageUrl(true);
    const path = `catalog/${product.id}`;
    try {
      await updateDoc(doc(db, 'catalog', product.id), {
        imageUrl: cleanedUrl,
        updatedAt: serverTimestamp(),
      });
      setEditingImageId(null);
      await onCatalogUpdated();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    } finally {
      setSavingImageUrl(false);
    }
  };

  const handleSyncDefaultArtAndCopy = async () => {
    setSyncingDefaults(true);
    try {
      const batch = writeBatch(db);
      for (const item of DEFAULT_CATALOG) {
        const existingItem = catalog.find((c) => c.id === item.id);
        const { id, ...rest } = item;
        batch.set(doc(db, 'catalog', id), {
          ...rest,
          imageUrl: existingItem?.imageUrl || '',
          active: existingItem ? existingItem.active : item.active,
          updatedAt: serverTimestamp(),
        });
      }
      batch.delete(doc(db, 'catalog', 'valorant'));
      await batch.commit();
      await onCatalogUpdated();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'catalog');
    } finally {
      setSyncingDefaults(false);
    }
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = newProdName.trim();
    const slug = cleanName
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
    const price = Number(newProdPkgUsd);
    if (!slug || slug.length < 2 || !Number.isFinite(price) || price <= 0) return;

    setSavingProduct(true);
    const path = `catalog/${slug}`;

    try {
      await setDoc(doc(db, 'catalog', slug), {
        name: cleanName.slice(0, 80),
        slug: slug.slice(0, 60),
        category: newProdCategory,
        currencyUnit: newProdUnit.trim().slice(0, 40) || 'Recarga',
        identifierLabel: newProdIdLabel.trim().slice(0, 60) || 'ID de cuenta',
        identifierPlaceholder: 'Ingresa tu ID o correo',
        requiresServer: false,
        description:
          newProdDesc.trim().slice(0, 240) ||
          `Recarga oficial para ${cleanName} pagando en Bolívares.`,
        imageKey: slug,
        imageUrl: newProdImageUrl.trim().slice(0, FIELD_LIMITS.imageUrl.max),
        accentHex: newProdCategory === 'game' ? '#00F0A8' : '#22D3EE',
        active: true,
        packages: [
          {
            id: `${slug}-1`,
            label: newProdPkgLabel.trim().slice(0, 80) || 'Paquete Base',
            priceUsd: price,
          },
        ],
        updatedAt: serverTimestamp(),
      });
      setShowNewProduct(false);
      setNewProdName('');
      setNewProdDesc('');
      setNewProdImageUrl('');
      await onCatalogUpdated();
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    } finally {
      setSavingProduct(false);
    }
  };

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Top Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/8 pb-6">
        <div className="space-y-1">
          <p className="text-xs text-zinc-400">Administración Privada · TorvixStore</p>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-white">
            Panel Torvix
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#14141C] border border-white/8 rounded-lg self-start">
          <button
            type="button"
            onClick={() => setTab('orders')}
            className={`px-3.5 py-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tab === 'orders' ? 'bg-[#00F0A8] text-[#09090B]' : 'text-zinc-400 hover:text-white'
            }`}
          >
            Pedidos ({pendingCount} por revisar)
          </button>
          <button
            type="button"
            onClick={() => setTab('settings')}
            className={`px-3.5 py-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tab === 'settings' ? 'bg-[#00F0A8] text-[#09090B]' : 'text-zinc-400 hover:text-white'
            }`}
          >
            Tasa, Bancos y PIN
          </button>
          <button
            type="button"
            onClick={() => setTab('catalog')}
            className={`px-3.5 py-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tab === 'catalog' ? 'bg-[#00F0A8] text-[#09090B]' : 'text-zinc-400 hover:text-white'
            }`}
          >
            Catálogo e Imágenes
          </button>
        </div>
      </div>

      {/* Sync Banner if Firestore hasn't been seeded yet */}
      {!isCatalogSynced && (
        <div className="bg-[#14141C] border border-amber-500/30 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-sm font-semibold text-amber-300">
              Inicialización de Base de Datos Requerida
            </h2>
            <p className="text-xs text-zinc-400">
              Publica la tasa inicial (Bs./USD) y las 9 plataformas predeterminadas en Firestore para habilitar pedidos reales.
            </p>
          </div>
          <button
            type="button"
            disabled={seeding}
            onClick={async () => {
              setSeeding(true);
              try {
                await onSeedDatabase();
              } finally {
                setSeeding(false);
              }
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-amber-400 text-[#09090B] text-xs font-bold hover:bg-amber-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Database className="w-4 h-4" />
            {seeding ? 'Publicando...' : 'Publicar Catálogo y Tasa Inicial'}
          </button>
        </div>
      )}

      {/* TAB 1: ORDERS */}
      {tab === 'orders' && (
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-1 p-1 bg-[#14141C] border border-white/8 rounded-lg">
              {(
                [
                  ['all', 'Todos'],
                  ['pending', 'Pendientes'],
                  ['verifying', 'Procesando'],
                  ['completed', 'Completados'],
                  ['rejected', 'Rechazados'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setStatusFilter(key)}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    statusFilter === key
                      ? 'bg-white/10 text-white'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={orderSearch}
                onChange={(e) => setOrderSearch(e.target.value)}
                placeholder="Buscar referencia, correo o ID..."
                className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#14141C] border border-white/10 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#00F0A8]"
              />
            </div>
          </div>

          <div className="bg-[#14141C] border border-white/8 rounded-xl overflow-hidden">
            {ordersLoading ? (
              <div className="p-8 text-center text-sm text-zinc-400">Cargando pedidos...</div>
            ) : filteredOrders.length === 0 ? (
              <div className="p-12 text-center space-y-2">
                <p className="text-sm font-medium text-white">Sin pedidos en esta vista</p>
                <p className="text-xs text-zinc-400">
                  Los pagos enviados por los clientes aparecerán aquí en tiempo real.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-white/8 text-[11px] uppercase tracking-wider text-zinc-400">
                      <th className="py-3 px-4 font-medium">Plataforma / Destino</th>
                      <th className="py-3 px-4 font-medium">Cliente / WhatsApp</th>
                      <th className="py-3 px-4 font-medium">Pago / Referencia</th>
                      <th className="py-3 px-4 font-medium text-right">Monto Bs.</th>
                      <th className="py-3 px-4 font-medium">Estado</th>
                      <th className="py-3 px-4 font-medium text-right">Acción</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/6 text-xs">
                    {filteredOrders.map((ord) => (
                      <tr key={ord.id} className="hover:bg-white/[0.02] transition-colors">
                        <td className="py-3.5 px-4">
                          <p className="font-medium text-white">
                            {ord.productName} · {ord.packageLabel}
                          </p>
                          <p className="font-mono text-zinc-400 mt-0.5">
                            {ord.playerIdentifier}
                            {ord.accountServer ? ` (${ord.accountServer})` : ''}
                          </p>
                        </td>
                        <td className="py-3.5 px-4">
                          <p className="text-zinc-200">{ord.userName}</p>
                          <p className="font-mono text-zinc-400">
                            {ord.whatsappContact || ord.senderPhone}
                          </p>
                        </td>
                        <td className="py-3.5 px-4">
                          <p className="font-mono text-white">Ref: {ord.referenceNumber}</p>
                          <p className="text-zinc-400">
                            {ord.paymentMethod === 'pago_movil' ? 'Pago Móvil' : 'Transferencia'} ·{' '}
                            {ord.senderBank}
                          </p>
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono font-semibold text-[#00F0A8] tabular-nums">
                          {formatBs(ord.amountBs)}
                        </td>
                        <td className="py-3.5 px-4">
                          <OrderStatusLabel status={ord.status} />
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedOrder(ord);
                              setDeliveryNoteInput(ord.deliveryNote || '');
                            }}
                            className="px-3 py-1.5 rounded-md bg-white/6 text-zinc-200 font-medium hover:bg-[#00F0A8] hover:text-[#09090B] transition-colors whitespace-nowrap cursor-pointer"
                          >
                            Verificar
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: EXCHANGE RATE, BANKS, HOURS & PIN */}
      {tab === 'settings' && (
        <div className="space-y-8">
          <form onSubmit={handleSaveSettings} className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-5 bg-[#14141C] border border-white/8 rounded-xl p-6 space-y-4">
              <div className="space-y-1">
                <h2 className="font-display text-lg font-semibold text-white">
                  Tasa de Cambio y Atención
                </h2>
                <p className="text-xs text-zinc-400">
                  Configura la actualización automática vía API o fija un respaldo manual en Bs. para todo el catálogo.
                </p>
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-medium text-zinc-300">
                  Modo de tasa en tienda
                </label>
                <div className="grid grid-cols-2 gap-1 p-1 bg-[#09090B] border border-white/10 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setFormSettings({ ...formSettings, rateMode: 'auto' })}
                    className={`py-2 px-3 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                      (formSettings.rateMode || 'auto') === 'auto'
                        ? 'bg-[#00F0A8] text-[#09090B]'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    Automática (API)
                  </button>
                  <button
                    type="button"
                    onClick={() => setFormSettings({ ...formSettings, rateMode: 'manual' })}
                    className={`py-2 px-3 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                      formSettings.rateMode === 'manual'
                        ? 'bg-[#00F0A8] text-[#09090B]'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    Manual (Respaldo)
                  </button>
                </div>
              </div>

              {(formSettings.rateMode || 'auto') === 'auto' && (
                <div className="space-y-2 bg-[#09090B] border border-white/8 rounded-lg p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs text-zinc-400">Fuente automática</span>
                    <select
                      value={formSettings.rateSource || 'paralelo'}
                      onChange={(e) =>
                        setFormSettings({
                          ...formSettings,
                          rateSource: e.target.value as RateSource,
                        })
                      }
                      className="px-2.5 py-1.5 rounded-md bg-[#14141C] border border-white/12 text-xs text-white focus:outline-none focus:border-[#00F0A8]"
                    >
                      <option value="paralelo">Dólar Paralelo</option>
                      <option value="oficial">Oficial BCV</option>
                    </select>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <span className="text-[11px] text-zinc-500">
                      En vivo:{' '}
                      <span className="font-mono text-zinc-200">
                        {formatBs((effectiveSettings || settings).exchangeRateBs)}
                      </span>
                    </span>
                    <button
                      type="button"
                      disabled={fetchingRate}
                      onClick={handleSyncRateNow}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-[#14141C] border border-white/12 text-[11px] font-semibold text-[#22D3EE] hover:border-[#22D3EE]/50 transition-colors cursor-pointer"
                    >
                      <RefreshCw className={`w-3 h-3 ${fetchingRate ? 'animate-spin' : ''}`} />
                      {fetchingRate ? 'Consultando...' : 'Consultar API Ahora'}
                    </button>
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="block text-xs font-medium text-zinc-300">
                    {(formSettings.rateMode || 'auto') === 'manual'
                      ? 'Tasa manual fija (Bs. por 1 USD)'
                      : 'Tasa de respaldo guardada (Bs. / USD)'}
                  </label>
                  {formatRateSyncTime(
                    (effectiveSettings || formSettings).lastRateSyncAt || formSettings.lastRateSyncAt
                  ) && (
                    <span className="text-[11px] text-zinc-500">
                      Sync:{' '}
                      {formatRateSyncTime(
                        (effectiveSettings || formSettings).lastRateSyncAt ||
                          formSettings.lastRateSyncAt
                      )}
                    </span>
                  )}
                </div>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  value={formSettings.exchangeRateBs}
                  onChange={(e) =>
                    setFormSettings({ ...formSettings, exchangeRateBs: Number(e.target.value) })
                  }
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#09090B] border border-white/12 font-mono text-base font-bold text-[#00F0A8] tabular-nums focus:outline-none focus:border-[#00F0A8]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-zinc-300">
                  Etiqueta de la tasa
                </label>
                <input
                  type="text"
                  required
                  maxLength={FIELD_LIMITS.rateLabel.max}
                  value={formSettings.rateLabel}
                  onChange={(e) => setFormSettings({ ...formSettings, rateLabel: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#09090B] border border-white/12 text-sm text-white focus:outline-none focus:border-[#00F0A8]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-zinc-300">
                  WhatsApp del comercio
                </label>
                <input
                  type="text"
                  required
                  maxLength={25}
                  value={formSettings.whatsappNumber}
                  onChange={(e) =>
                    setFormSettings({ ...formSettings, whatsappNumber: e.target.value })
                  }
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#09090B] border border-white/12 font-mono text-sm text-white focus:outline-none focus:border-[#00F0A8]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-zinc-300">
                  Tiempo estimado de entrega
                </label>
                <input
                  type="text"
                  required
                  maxLength={FIELD_LIMITS.deliveryEstimate.max}
                  value={formSettings.deliveryEstimate || ''}
                  onChange={(e) =>
                    setFormSettings({ ...formSettings, deliveryEstimate: e.target.value })
                  }
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#09090B] border border-white/12 text-sm text-white focus:outline-none focus:border-[#00F0A8]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-zinc-300">
                  Horario de atención
                </label>
                <input
                  type="text"
                  required
                  maxLength={FIELD_LIMITS.businessHours.max}
                  value={formSettings.businessHours || ''}
                  onChange={(e) =>
                    setFormSettings({ ...formSettings, businessHours: e.target.value })
                  }
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#09090B] border border-white/12 text-sm text-white focus:outline-none focus:border-[#00F0A8]"
                />
              </div>
            </div>

            <div className="lg:col-span-7 bg-[#14141C] border border-white/8 rounded-xl p-6 space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div className="space-y-4">
                  <h3 className="font-display text-base font-semibold text-white">
                    Datos de Pago Móvil
                  </h3>
                  <div className="space-y-1.5">
                    <label className="block text-xs text-zinc-400">Banco</label>
                    <input
                      type="text"
                      required
                      value={formSettings.pagoMovilBank}
                      onChange={(e) =>
                        setFormSettings({ ...formSettings, pagoMovilBank: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-lg bg-[#09090B] border border-white/12 text-xs text-white focus:outline-none focus:border-[#00F0A8]"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs text-zinc-400">Cédula / RIF</label>
                    <input
                      type="text"
                      required
                      value={formSettings.pagoMovilId}
                      onChange={(e) =>
                        setFormSettings({ ...formSettings, pagoMovilId: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-lg bg-[#09090B] border border-white/12 font-mono text-xs text-white focus:outline-none focus:border-[#00F0A8]"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs text-zinc-400">Teléfono afiliado</label>
                    <input
                      type="text"
                      required
                      value={formSettings.pagoMovilPhone}
                      onChange={(e) =>
                        setFormSettings({ ...formSettings, pagoMovilPhone: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-lg bg-[#09090B] border border-white/12 font-mono text-xs text-white focus:outline-none focus:border-[#00F0A8]"
                    />
                  </div>
                </div>

                <div className="space-y-4">
                  <h3 className="font-display text-base font-semibold text-white">
                    Transferencia Bancaria
                  </h3>
                  <div className="space-y-1.5">
                    <label className="block text-xs text-zinc-400">Banco</label>
                    <input
                      type="text"
                      required
                      value={formSettings.transferBank}
                      onChange={(e) =>
                        setFormSettings({ ...formSettings, transferBank: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-lg bg-[#09090B] border border-white/12 text-xs text-white focus:outline-none focus:border-[#00F0A8]"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs text-zinc-400">Número de cuenta</label>
                    <input
                      type="text"
                      required
                      value={formSettings.transferAccount}
                      onChange={(e) =>
                        setFormSettings({ ...formSettings, transferAccount: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-lg bg-[#09090B] border border-white/12 font-mono text-xs text-white focus:outline-none focus:border-[#00F0A8]"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs text-zinc-400">Titular</label>
                    <input
                      type="text"
                      required
                      value={formSettings.transferHolder}
                      onChange={(e) =>
                        setFormSettings({ ...formSettings, transferHolder: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-lg bg-[#09090B] border border-white/12 text-xs text-white focus:outline-none focus:border-[#00F0A8]"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs text-zinc-400">Cédula / RIF titular</label>
                    <input
                      type="text"
                      required
                      value={formSettings.transferId}
                      onChange={(e) =>
                        setFormSettings({ ...formSettings, transferId: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-lg bg-[#09090B] border border-white/12 font-mono text-xs text-white focus:outline-none focus:border-[#00F0A8]"
                    />
                  </div>
                </div>
              </div>

              {settingsFeedback && (
                <p className="text-xs text-[#00F0A8] bg-[#00F0A8]/10 border border-[#00F0A8]/25 rounded-lg px-3 py-2">
                  {settingsFeedback}
                </p>
              )}

              <button
                type="submit"
                disabled={savingSettings}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#00F0A8] text-[#09090B] text-xs font-bold hover:bg-[#00d897] transition-colors cursor-pointer"
              >
                <Save className="w-4 h-4" />
                {savingSettings ? 'Guardando...' : 'Guardar Configuración'}
              </button>
            </div>
          </form>

          {/* PIN Security form */}
          <form
            onSubmit={handleSaveAdminPin}
            className="bg-[#14141C] border border-white/8 rounded-xl p-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4"
          >
            <div className="space-y-1.5 flex-1">
              <div className="flex items-center gap-2 text-white font-display text-base font-semibold">
                <KeyRound className="w-4 h-4 text-[#00F0A8]" />
                Cambiar PIN del Panel Torvix (#admin / #torvix)
              </div>
              <p className="text-xs text-zinc-400">
                El PIN actual predeterminado es <span className="font-mono text-zinc-200">{DEFAULT_ADMIN_PIN}</span> si aún no lo has cambiado.
              </p>
              <input
                type="password"
                inputMode="numeric"
                minLength={4}
                maxLength={12}
                required
                value={newPin}
                onChange={(e) => setNewPin(e.target.value)}
                placeholder="Nuevo PIN numérico (4 a 12 dígitos)"
                className="w-full max-w-xs px-3.5 py-2 rounded-lg bg-[#09090B] border border-white/12 font-mono text-sm text-white focus:outline-none focus:border-[#00F0A8]"
              />
              {pinFeedback && <p className="text-xs text-[#00F0A8]">{pinFeedback}</p>}
            </div>
            <button
              type="submit"
              disabled={savingPin}
              className="px-4 py-2.5 rounded-lg bg-white/8 border border-white/12 text-xs font-semibold text-white hover:border-[#00F0A8]/60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {savingPin ? 'Actualizando...' : 'Actualizar PIN'}
            </button>
          </form>
        </div>
      )}

      {/* TAB 3: CATALOG & CUSTOM IMAGES */}
      {tab === 'catalog' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <p className="text-sm text-zinc-400">
              Administra los juegos, plataformas de streaming y cambia la URL de imagen de cualquier tarjeta.
            </p>
            <div className="flex flex-wrap items-center gap-2.5">
              {isCatalogSynced && (
                <button
                  type="button"
                  disabled={syncingDefaults}
                  onClick={handleSyncDefaultArtAndCopy}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#14141C] border border-white/12 text-xs font-semibold text-zinc-200 hover:border-[#22D3EE]/60 transition-colors cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  {syncingDefaults ? 'Sincronizando...' : 'Sincronizar Artes Predeterminados'}
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowNewProduct((v) => !v)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#00F0A8] text-[#09090B] text-xs font-bold hover:bg-[#00d897] transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Agregar Plataforma
              </button>
            </div>
          </div>

          {showNewProduct && (
            <form
              onSubmit={handleCreateProduct}
              className="bg-[#14141C] border border-white/10 rounded-xl p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4"
            >
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Nombre del juego o app</label>
                <input
                  type="text"
                  required
                  value={newProdName}
                  onChange={(e) => setNewProdName(e.target.value)}
                  placeholder="Ej. Genshin Impact"
                  className="w-full px-3 py-2 rounded-lg bg-[#09090B] border border-white/12 text-xs text-white focus:outline-none focus:border-[#00F0A8]"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Categoría</label>
                <select
                  value={newProdCategory}
                  onChange={(e) => setNewProdCategory(e.target.value as ProductCategory)}
                  className="w-full px-3 py-2 rounded-lg bg-[#09090B] border border-white/12 text-xs text-white focus:outline-none focus:border-[#00F0A8]"
                >
                  <option value="game">Videojuego</option>
                  <option value="streaming">Streaming</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Moneda / Unidad</label>
                <input
                  type="text"
                  required
                  value={newProdUnit}
                  onChange={(e) => setNewProdUnit(e.target.value)}
                  placeholder="Ej. Cristales Génesis"
                  className="w-full px-3 py-2 rounded-lg bg-[#09090B] border border-white/12 text-xs text-white focus:outline-none focus:border-[#00F0A8]"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Campo requerido al cliente</label>
                <input
                  type="text"
                  required
                  value={newProdIdLabel}
                  onChange={(e) => setNewProdIdLabel(e.target.value)}
                  placeholder="Ej. UID y Servidor"
                  className="w-full px-3 py-2 rounded-lg bg-[#09090B] border border-white/12 text-xs text-white focus:outline-none focus:border-[#00F0A8]"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Nombre paquete inicial</label>
                <input
                  type="text"
                  required
                  value={newProdPkgLabel}
                  onChange={(e) => setNewProdPkgLabel(e.target.value)}
                  placeholder="Ej. Bendición Lunar"
                  className="w-full px-3 py-2 rounded-lg bg-[#09090B] border border-white/12 text-xs text-white focus:outline-none focus:border-[#00F0A8]"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Precio base (USD)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0.1"
                  required
                  value={newProdPkgUsd}
                  onChange={(e) => setNewProdPkgUsd(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#09090B] border border-white/12 font-mono text-xs text-white focus:outline-none focus:border-[#00F0A8]"
                />
              </div>
              <div className="sm:col-span-2 lg:col-span-3">
                <label className="block text-xs text-zinc-400 mb-1">URL de imagen (opcional)</label>
                <input
                  type="url"
                  maxLength={FIELD_LIMITS.imageUrl.max}
                  value={newProdImageUrl}
                  onChange={(e) => setNewProdImageUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full px-3 py-2 rounded-lg bg-[#09090B] border border-white/12 text-xs text-white focus:outline-none focus:border-[#00F0A8]"
                />
              </div>
              <div className="sm:col-span-2 lg:col-span-3">
                <label className="block text-xs text-zinc-400 mb-1">Descripción breve</label>
                <input
                  type="text"
                  value={newProdDesc}
                  onChange={(e) => setNewProdDesc(e.target.value)}
                  placeholder="Recarga directa por UID pagando con Pago Móvil."
                  className="w-full px-3 py-2 rounded-lg bg-[#09090B] border border-white/12 text-xs text-white focus:outline-none focus:border-[#00F0A8]"
                />
              </div>
              <div className="sm:col-span-2 lg:col-span-3 flex gap-2">
                <button
                  type="submit"
                  disabled={savingProduct}
                  className="px-4 py-2 rounded-lg bg-[#00F0A8] text-[#09090B] text-xs font-bold hover:bg-[#00d897] cursor-pointer"
                >
                  {savingProduct ? 'Guardando...' : 'Guardar Plataforma'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowNewProduct(false)}
                  className="px-4 py-2 rounded-lg bg-white/6 text-zinc-300 text-xs font-medium hover:bg-white/10 cursor-pointer"
                >
                  Cancelar
                </button>
              </div>
            </form>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {catalog.map((item) => {
              const minUsd = Math.min(...item.packages.map((p) => p.priceUsd));
              const isEditingImg = editingImageId === item.id;

              return (
                <div
                  key={item.id}
                  className="bg-[#14141C] border border-white/8 rounded-xl p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs text-zinc-400">
                        {item.category === 'game' ? 'Videojuego' : 'Streaming'} · {item.packages.length} paquetes
                      </span>
                      <span
                        className={`text-xs font-medium ${
                          item.active ? 'text-[#00F0A8]' : 'text-zinc-500'
                        }`}
                      >
                        {item.active ? 'Activo' : 'Oculto'}
                      </span>
                    </div>
                    <h3 className="font-display text-lg font-semibold text-white">{item.name}</h3>
                    <p className="font-mono text-xs text-zinc-400 tabular-nums">
                      Desde {formatUsd(minUsd)} ({formatBs(minUsd * (effectiveSettings || settings).exchangeRateBs)})
                    </p>
                    {item.imageUrl && (
                      <p className="text-[11px] text-[#22D3EE] truncate">
                        URL personalizada: {item.imageUrl}
                      </p>
                    )}
                  </div>

                  {isCatalogSynced && (
                    <div className="space-y-2">
                      {isEditingImg ? (
                        <div className="space-y-2 pt-2 border-t border-white/8">
                          <input
                            type="url"
                            maxLength={FIELD_LIMITS.imageUrl.max}
                            value={imageUrlDraft}
                            onChange={(e) => setImageUrlDraft(e.target.value)}
                            placeholder="Pega URL de imagen (o deja vacío para usar arte local)"
                            className="w-full px-3 py-1.5 rounded-lg bg-[#09090B] border border-white/12 text-xs text-white focus:outline-none focus:border-[#00F0A8]"
                          />
                          <div className="flex gap-2">
                            <button
                              type="button"
                              disabled={savingImageUrl}
                              onClick={() => handleSaveImageUrl(item)}
                              className="flex-1 py-1.5 rounded-md bg-[#00F0A8] text-[#09090B] text-xs font-bold cursor-pointer"
                            >
                              {savingImageUrl ? 'Guardando...' : 'Guardar URL'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingImageId(null)}
                              className="px-3 py-1.5 rounded-md bg-white/6 text-zinc-300 text-xs cursor-pointer"
                            >
                              Cancelar
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingImageId(item.id);
                              setImageUrlDraft(item.imageUrl || '');
                            }}
                            className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-[#09090B] border border-white/10 text-xs font-medium text-zinc-200 hover:border-[#22D3EE]/60 transition-colors cursor-pointer"
                          >
                            <ImageIcon className="w-3.5 h-3.5" />
                            Cambiar Imagen
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleProductActive(item)}
                            className="py-2 px-3 rounded-lg bg-[#09090B] border border-white/10 text-xs font-medium text-zinc-200 hover:border-white/25 transition-colors cursor-pointer"
                          >
                            {item.active ? 'Ocultar' : 'Activar'}
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ORDER VERIFICATION MODAL */}
      {selectedOrder && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg bg-[#14141C] border border-white/12 rounded-xl p-6 space-y-5">
            <div className="space-y-1">
              <p className="font-mono text-xs text-zinc-400">{selectedOrder.id}</p>
              <h3 className="font-display text-xl font-semibold text-white">
                Verificar Pago — {selectedOrder.productName}
              </h3>
            </div>

            <div className="bg-[#09090B] border border-white/8 rounded-lg p-4 space-y-2 text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-zinc-400">Paquete</span>
                <span className="text-white font-medium text-right">{selectedOrder.packageLabel}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-zinc-400">Cuenta / ID cliente</span>
                <span className="font-mono text-[#22D3EE] text-right">
                  {selectedOrder.playerIdentifier}
                  {selectedOrder.accountServer ? ` (${selectedOrder.accountServer})` : ''}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-zinc-400">Referencia bancaria</span>
                <span className="font-mono text-white font-bold">
                  {selectedOrder.referenceNumber}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-zinc-400">Banco / Teléfono</span>
                <span className="text-zinc-200 text-right">
                  {selectedOrder.senderBank} · {selectedOrder.senderPhone}
                </span>
              </div>
              {selectedOrder.whatsappContact && (
                <div className="flex justify-between gap-2">
                  <span className="text-zinc-400">WhatsApp cliente</span>
                  <span className="font-mono text-zinc-200">{selectedOrder.whatsappContact}</span>
                </div>
              )}
              <div className="flex justify-between pt-2 border-t border-white/8">
                <span className="text-zinc-400">Monto esperado</span>
                <span className="font-mono text-sm font-bold text-[#00F0A8] tabular-nums">
                  {formatBs(selectedOrder.amountBs)}
                </span>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-zinc-300">
                Pin / Código entregado o motivo (visible para el cliente)
              </label>
              <textarea
                rows={3}
                maxLength={FIELD_LIMITS.deliveryNote.max}
                value={deliveryNoteInput}
                onChange={(e) => setDeliveryNoteInput(e.target.value)}
                placeholder="Ej. Diamantes acreditados al ID o Pin: XXXX-YYYY-ZZZZ"
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#09090B] border border-white/12 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#00F0A8]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                type="button"
                disabled={updatingOrder}
                onClick={() => handleUpdateOrderStatus(selectedOrder, 'verifying')}
                className="py-2.5 px-3 rounded-lg bg-[#22D3EE]/15 border border-[#22D3EE]/30 text-[#22D3EE] text-xs font-semibold hover:bg-[#22D3EE]/25 transition-colors cursor-pointer"
              >
                Procesando recarga
              </button>
              <button
                type="button"
                disabled={updatingOrder}
                onClick={() => handleUpdateOrderStatus(selectedOrder, 'completed')}
                className="py-2.5 px-3 rounded-lg bg-[#00F0A8] text-[#09090B] text-xs font-bold hover:bg-[#00d897] transition-colors cursor-pointer"
              >
                Aprobar / Completar
              </button>
              <button
                type="button"
                disabled={updatingOrder}
                onClick={() => handleUpdateOrderStatus(selectedOrder, 'rejected')}
                className="py-2.5 px-3 rounded-lg bg-red-500/15 border border-red-500/30 text-red-400 text-xs font-semibold hover:bg-red-500/25 transition-colors cursor-pointer"
              >
                Rechazar
              </button>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-white/8">
              <a
                href={buildWhatsAppUrl(
                  selectedOrder.whatsappContact || selectedOrder.senderPhone,
                  `Hola ${selectedOrder.userName}, te contactamos de TorvixStore respecto a tu orden ${selectedOrder.id} (${selectedOrder.productName} - ${selectedOrder.packageLabel}).`
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#22D3EE] hover:underline"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                Escribir al cliente por WhatsApp
                <ExternalLink className="w-3 h-3" />
              </a>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="text-xs text-zinc-400 hover:text-white cursor-pointer"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

function OrderStatusLabel({ status }: { status: OrderStatus }) {
  if (status === 'completed') {
    return (
      <span className="inline-flex items-center gap-1.5 text-[#00F0A8] font-medium">
        <CheckCircle2 className="w-3.5 h-3.5" />
        Completado
      </span>
    );
  }
  if (status === 'verifying') {
    return (
      <span className="inline-flex items-center gap-1.5 text-[#22D3EE] font-medium">
        <Loader2 className="w-3.5 h-3.5" />
        Procesando recarga
      </span>
    );
  }
  if (status === 'rejected') {
    return (
      <span className="inline-flex items-center gap-1.5 text-red-400 font-medium">
        <XCircle className="w-3.5 h-3.5" />
        Rechazado
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-amber-400 font-medium">
      <Clock className="w-3.5 h-3.5" />
      Pendiente
    </span>
  );
}
