import { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  CheckCircle2,
  Clock,
  Edit3,
  Loader2,
  MessageCircle,
  XCircle,
} from 'lucide-react';
import { buildWhatsAppUrl, formatBs } from '../data/defaultCatalog';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { FIELD_LIMITS, OrderStatus, StoreSettings, TopUpOrder } from '../types';

interface MyOrdersViewProps {
  user: User | null;
  authReady: boolean;
  settings: StoreSettings;
  onSignIn: () => void;
  onBrowseStore: () => void;
}

const STATUS_META: Record<
  OrderStatus,
  { label: string; textClass: string; icon: typeof Clock }
> = {
  pending: {
    label: 'Pendiente de verificación',
    textClass: 'text-amber-400',
    icon: Clock,
  },
  verifying: {
    label: 'Procesando recarga',
    textClass: 'text-[#22D3EE]',
    icon: Loader2,
  },
  completed: {
    label: 'Completado',
    textClass: 'text-[#00F0A8]',
    icon: CheckCircle2,
  },
  rejected: {
    label: 'Rechazado',
    textClass: 'text-red-400',
    icon: XCircle,
  },
};

export function MyOrdersView({
  user,
  authReady,
  settings,
  onSignIn,
  onBrowseStore,
}: MyOrdersViewProps) {
  const [orders, setOrders] = useState<TopUpOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingOrderId, setEditingOrderId] = useState<string | null>(null);
  const [editPhone, setEditPhone] = useState('');
  const [editWhatsapp, setEditWhatsapp] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  const uid = user?.uid;
  const deliveryEstimate = settings.deliveryEstimate || '5 a 15 minutos';
  const businessHours = settings.businessHours || 'Todos los días de 8:00 AM a 11:00 PM';

  useEffect(() => {
    if (!authReady || !uid) {
      setLoading(false);
      setOrders([]);
      return;
    }

    setLoading(true);
    const path = 'orders';
    const q = query(
      collection(db, path),
      where('userId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(50)
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list: TopUpOrder[] = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<TopUpOrder, 'id'>),
        }));
        setOrders(list);
        setLoading(false);
      },
      (error) => {
        setLoading(false);
        handleFirestoreError(error, OperationType.LIST, path);
      }
    );

    return unsubscribe;
  }, [authReady, uid]);

  const handleSavePendingEdit = async (order: TopUpOrder) => {
    const phoneClean = editPhone.trim();
    const whatsappClean = editWhatsapp.trim();

    if (phoneClean.length < FIELD_LIMITS.senderPhone.min || phoneClean.length > FIELD_LIMITS.senderPhone.max) {
      setEditError('Teléfono Pago Móvil inválido (mínimo 7 caracteres).');
      return;
    }

    if (
      whatsappClean.length < FIELD_LIMITS.whatsappContact.min ||
      whatsappClean.length > FIELD_LIMITS.whatsappContact.max
    ) {
      setEditError('Número de WhatsApp inválido (mínimo 7 caracteres).');
      return;
    }

    setEditError(null);
    setSavingEdit(true);
    const path = `orders/${order.id}`;

    try {
      await updateDoc(doc(db, 'orders', order.id), {
        senderPhone: phoneClean,
        whatsappContact: whatsappClean,
        updatedAt: serverTimestamp(),
      });
      setEditingOrderId(null);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    } finally {
      setSavingEdit(false);
    }
  };

  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-white/8 pb-6">
        <div className="space-y-1">
          <h1 className="font-display text-3xl font-semibold text-white">Mis Pedidos</h1>
          <p className="text-sm text-zinc-400">
            Seguimiento en vivo de tus pagos en Bolívares y entregas completadas.
          </p>
        </div>
        <button
          type="button"
          onClick={onBrowseStore}
          className="px-4 py-2 rounded-lg bg-[#14141C] border border-white/10 text-xs font-semibold text-zinc-200 hover:border-[#00F0A8]/60 transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto cursor-pointer"
        >
          Nueva Recarga
        </button>
      </div>

      {/* Visible Delivery Estimate, Business Hours & Direct WhatsApp Support */}
      <div className="bg-[#14141C] border border-white/10 rounded-xl p-5 grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
        <div className="space-y-1">
          <p className="text-xs text-zinc-400">Tiempo estimado de entrega</p>
          <p className="text-sm font-semibold text-[#00F0A8]">{deliveryEstimate}</p>
        </div>
        <div className="space-y-1">
          <p className="text-xs text-zinc-400">Horario de atención</p>
          <p className="text-sm font-semibold text-[#22D3EE]">{businessHours}</p>
        </div>
        <div className="md:flex md:justify-end">
          <a
            href={buildWhatsAppUrl(
              settings.whatsappNumber,
              'Hola TorvixStore, tengo una consulta sobre mis pedidos o pagos en Bolívares.'
            )}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 w-full md:w-auto px-4 py-2.5 rounded-lg bg-[#00F0A8]/12 border border-[#00F0A8]/35 text-xs font-semibold text-[#00F0A8] hover:bg-[#00F0A8]/20 transition-colors"
          >
            <MessageCircle className="w-4 h-4" />
            Soporte Directo por WhatsApp
          </a>
        </div>
      </div>

      {!user ? (
        <div className="bg-[#14141C] border border-white/8 rounded-xl p-8 sm:p-12 text-center space-y-4">
          <h2 className="font-display text-xl font-semibold text-white">
            Inicia sesión para consultar tus pedidos
          </h2>
          <p className="text-sm text-zinc-400 max-w-md mx-auto">
            Conecta tu cuenta de Google para ver el estado en tiempo real de tus recargas y recibir tus códigos o comprobantes.
          </p>
          <button
            type="button"
            onClick={onSignIn}
            className="px-6 py-3 rounded-lg bg-[#00F0A8] text-[#09090B] text-sm font-bold hover:bg-[#00d897] transition-colors cursor-pointer"
          >
            Iniciar Sesión con Google
          </button>
        </div>
      ) : loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((row) => (
            <div
              key={row}
              className="h-28 rounded-xl bg-[#14141C] border border-white/8 animate-pulse"
            />
          ))}
        </div>
      ) : orders.length === 0 ? (
        <div className="bg-[#14141C] border border-white/8 rounded-xl p-12 text-center space-y-4">
          <h2 className="font-display text-xl font-semibold text-white">Aún no tienes recargas</h2>
          <p className="text-sm text-zinc-400 max-w-md mx-auto">
            Cuando realices tu primer pedido con Pago Móvil o Transferencia aparecerá aquí con su estado actualizado.
          </p>
          <button
            type="button"
            onClick={onBrowseStore}
            className="px-5 py-2.5 rounded-lg bg-[#00F0A8] text-[#09090B] text-sm font-bold hover:bg-[#00d897] transition-colors cursor-pointer"
          >
            Explorar Catálogo
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => {
            const meta = STATUS_META[order.status];
            const Icon = meta.icon;
            const isEditing = editingOrderId === order.id;

            return (
              <article
                key={order.id}
                className="bg-[#14141C] border border-white/8 rounded-xl p-5 sm:p-6 space-y-4"
              >
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400">
                      <span className="font-mono text-zinc-300">{order.id}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {order.paymentMethod === 'pago_movil' ? 'Pago Móvil' : 'Transferencia'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{order.senderBank}</span>
                    </div>
                    <h3 className="font-display text-lg font-semibold text-white">
                      {order.productName} — {order.packageLabel}
                    </h3>
                    <p className="text-xs text-zinc-400">
                      Cuenta / ID destino:{' '}
                      <span className="font-mono text-zinc-200">{order.playerIdentifier}</span>
                      {order.accountServer ? (
                        <span className="text-zinc-400"> · {order.accountServer}</span>
                      ) : null}
                    </p>
                  </div>

                  <div className="flex flex-col md:items-end gap-1.5">
                    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${meta.textClass}`}>
                      <Icon className="w-4 h-4" />
                      {meta.label}
                    </span>
                    <p className="font-mono text-lg font-bold text-[#F4F4F5] tabular-nums">
                      {formatBs(order.amountBs)}
                    </p>
                    <p className="font-mono text-xs text-zinc-500 tabular-nums">
                      Ref: {order.referenceNumber}
                    </p>
                  </div>
                </div>

                {order.deliveryNote && (
                  <div className="bg-[#09090B] border border-white/10 rounded-lg p-4 space-y-1">
                    <p className="text-xs font-medium text-[#00F0A8]">
                      Respuesta / Código de Entrega
                    </p>
                    <p className="font-mono text-sm text-zinc-100 break-all">
                      {order.deliveryNote}
                    </p>
                  </div>
                )}

                {isEditing ? (
                  <div className="pt-3 border-t border-white/8 space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs text-zinc-400 mb-1">
                          Actualizar teléfono Pago Móvil
                        </label>
                        <input
                          type="text"
                          value={editPhone}
                          onChange={(e) => setEditPhone(e.target.value)}
                          className="w-full px-3 py-2 rounded-lg bg-[#09090B] border border-white/12 font-mono text-xs text-white focus:outline-none focus:border-[#00F0A8]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-zinc-400 mb-1">
                          Actualizar WhatsApp de contacto
                        </label>
                        <input
                          type="text"
                          value={editWhatsapp}
                          onChange={(e) => setEditWhatsapp(e.target.value)}
                          className="w-full px-3 py-2 rounded-lg bg-[#09090B] border border-white/12 font-mono text-xs text-white focus:outline-none focus:border-[#00F0A8]"
                        />
                      </div>
                    </div>
                    {editError && <p className="text-xs text-red-400">{editError}</p>}
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={savingEdit}
                        onClick={() => handleSavePendingEdit(order)}
                        className="px-4 py-1.5 rounded-lg bg-[#00F0A8] text-[#09090B] text-xs font-bold hover:bg-[#00d897] transition-colors cursor-pointer"
                      >
                        {savingEdit ? 'Guardando...' : 'Guardar Cambios'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingOrderId(null);
                          setEditError(null);
                        }}
                        className="px-4 py-1.5 rounded-lg bg-white/5 text-zinc-300 text-xs font-medium hover:bg-white/10 transition-colors cursor-pointer"
                      >
                        Cancelar
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="pt-3 border-t border-white/8 flex flex-wrap items-center justify-between gap-3">
                    {order.status === 'pending' ? (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingOrderId(order.id);
                          setEditPhone(order.senderPhone);
                          setEditWhatsapp(order.whatsappContact || order.senderPhone);
                          setEditError(null);
                        }}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-300 hover:text-[#00F0A8] transition-colors cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        Actualizar teléfono / WhatsApp
                      </button>
                    ) : (
                      <span className="text-xs text-zinc-500">
                        Registro verificado en plataforma
                      </span>
                    )}

                    <a
                      href={buildWhatsAppUrl(
                        settings.whatsappNumber,
                        `Hola, consulto por mi orden ${order.id} (${order.productName} - ${order.packageLabel}, Ref: ${order.referenceNumber}).`
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-[#22D3EE] hover:underline"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      Consultar por WhatsApp
                    </a>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
