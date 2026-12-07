import React, { useState } from 'react';
import { User } from 'firebase/auth';
import { doc, getDoc, serverTimestamp, writeBatch } from 'firebase/firestore';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Lock,
  MessageCircle,
  X,
} from 'lucide-react';
import {
  buildWhatsAppUrl,
  calculateBs,
  formatBs,
  formatRateSyncTime,
  formatUsd,
  VENEZUELAN_BANKS,
} from '../data/defaultCatalog';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  CatalogProduct,
  FIELD_LIMITS,
  PaymentMethod,
  ProductPackage,
  StoreSettings,
} from '../types';
import { ProductVisual } from './ProductVisual';

interface ProductDetailModalProps {
  product: CatalogProduct;
  settings: StoreSettings;
  user: User | null;
  isAdmin: boolean;
  isCatalogSynced: boolean;
  onSeedDatabase: () => Promise<void>;
  onSignIn: () => Promise<void>;
  onClose: () => void;
  onGoToOrders: () => void;
}

type CheckoutStep = 'package' | 'payment' | 'success';

export function ProductDetailModal({
  product,
  settings,
  user,
  isAdmin,
  isCatalogSynced,
  onSeedDatabase,
  onSignIn,
  onClose,
  onGoToOrders,
}: ProductDetailModalProps) {
  const [step, setStep] = useState<CheckoutStep>('package');
  const [selectedPkg, setSelectedPkg] = useState<ProductPackage>(product.packages[0]);
  const [playerIdentifier, setPlayerIdentifier] = useState('');
  const [accountServer, setAccountServer] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('pago_movil');
  const [referenceNumber, setReferenceNumber] = useState('');
  const [senderBank, setSenderBank] = useState(VENEZUELAN_BANKS[0]);
  const [senderPhone, setSenderPhone] = useState('');
  const [whatsappContact, setWhatsappContact] = useState('');
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [createdOrderId, setCreatedOrderId] = useState<string | null>(null);
  const [seedingDb, setSeedingDb] = useState(false);

  const amountBs = calculateBs(selectedPkg.priceUsd, settings.exchangeRateBs);
  const deliveryEstimate = settings.deliveryEstimate || '5 a 15 minutos';
  const businessHours = settings.businessHours || 'Todos los días de 8:00 AM a 11:00 PM';
  const syncTimeLabel = formatRateSyncTime(settings.lastRateSyncAt);

  const handleCopy = async (label: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(label);
      setTimeout(() => setCopiedField((prev) => (prev === label ? null : prev)), 1800);
    } catch {
      // Clipboard blocked fallback
    }
  };

  const handleContinueToPayment = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = playerIdentifier.trim();
    if (
      cleaned.length < FIELD_LIMITS.playerIdentifier.min ||
      cleaned.length > FIELD_LIMITS.playerIdentifier.max
    ) {
      setFormError(
        `Ingresa un ${product.identifierLabel.toLowerCase()} válido (entre ${FIELD_LIMITS.playerIdentifier.min} y ${FIELD_LIMITS.playerIdentifier.max} caracteres).`
      );
      return;
    }

    if (product.requiresServer && accountServer.trim().length > FIELD_LIMITS.accountServer.max) {
      setFormError('El campo de servidor o plataforma es demasiado largo.');
      return;
    }

    setFormError(null);
    setStep('payment');
  };

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      await onSignIn();
      return;
    }

    if (!isCatalogSynced) {
      setFormError(
        isAdmin
          ? 'Primero publica el catálogo inicial en Firestore usando el botón de inicialización.'
          : 'La tienda aún está finalizando la publicación del catálogo. Intenta nuevamente en unos instantes.'
      );
      return;
    }

    const refClean = referenceNumber.trim().toUpperCase();
    const bankClean = senderBank.trim();
    const whatsappClean = whatsappContact.trim();
    const phoneClean =
      paymentMethod === 'pago_movil' ? senderPhone.trim() : senderPhone.trim() || whatsappClean;
    const identifierClean = playerIdentifier.trim();
    const serverClean = accountServer.trim();

    if (
      refClean.length < FIELD_LIMITS.referenceNumber.min ||
      refClean.length > FIELD_LIMITS.referenceNumber.max ||
      !FIELD_LIMITS.referencePattern.test(refClean)
    ) {
      setFormError(
        'El número de referencia debe tener entre 4 y 30 caracteres (solo letras, números o guiones, sin espacios).'
      );
      return;
    }

    if (bankClean.length < FIELD_LIMITS.senderBank.min || bankClean.length > FIELD_LIMITS.senderBank.max) {
      setFormError('Selecciona el banco desde donde realizaste el pago.');
      return;
    }

    if (
      paymentMethod === 'pago_movil' &&
      (phoneClean.length < FIELD_LIMITS.senderPhone.min || phoneClean.length > FIELD_LIMITS.senderPhone.max)
    ) {
      setFormError('Ingresa el número de teléfono emisor de tu Pago Móvil.');
      return;
    }

    if (
      whatsappClean.length < FIELD_LIMITS.whatsappContact.min ||
      whatsappClean.length > FIELD_LIMITS.whatsappContact.max
    ) {
      setFormError('Ingresa un número de WhatsApp válido para contactarte o entregar tu pedido.');
      return;
    }

    setFormError(null);
    setSubmitting(true);

    try {
      // Check duplicate reference number before attempting atomic batch
      const refSnap = await getDoc(doc(db, 'usedReferences', refClean));
      if (refSnap.exists()) {
        setFormError(
          `La referencia ${refClean} ya fue registrada en otro pedido. Verifica el comprobante o contáctanos por WhatsApp.`
        );
        setSubmitting(false);
        return;
      }
    } catch {
      // Proceed to atomic batch which enforces uniqueness in Firestore rules
    }

    const orderId = `ord-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const orderPath = `orders/${orderId}`;

    try {
      const batch = writeBatch(db);
      const orderRef = doc(db, 'orders', orderId);
      const usedRefDoc = doc(db, 'usedReferences', refClean);

      const orderPayload: Record<string, unknown> = {
        userId: user.uid,
        userEmail: (user.email || 'usuario@torvixstore.app').slice(0, 120),
        userName: (user.displayName || user.email?.split('@')[0] || 'Cliente').slice(0, 100),
        productId: product.id,
        productName: product.name.slice(0, 80),
        category: product.category,
        packageId: selectedPkg.id.slice(0, 60),
        packageLabel: selectedPkg.label.slice(0, 80),
        playerIdentifier: identifierClean,
        amountUsd: selectedPkg.priceUsd,
        exchangeRateUsed: settings.exchangeRateBs,
        amountBs,
        paymentMethod,
        referenceNumber: refClean,
        senderBank: bankClean,
        senderPhone: phoneClean,
        whatsappContact: whatsappClean,
        status: 'pending',
        deliveryNote: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      if (serverClean) {
        orderPayload.accountServer = serverClean;
      }

      batch.set(orderRef, orderPayload);
      batch.set(usedRefDoc, {
        orderId,
        userId: user.uid,
        createdAt: serverTimestamp(),
      });

      await batch.commit();

      setReferenceNumber(refClean);
      setCreatedOrderId(orderId);
      setStep('success');
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      if (msg.includes('PERMISSION_DENIED') || msg.includes('Missing or insufficient permissions')) {
        setFormError(
          `No se pudo registrar el pedido. Es posible que la referencia ${refClean} ya exista o que el catálogo requiera sincronización.`
        );
      } else {
        handleFirestoreError(error, OperationType.CREATE, orderPath);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const whatsappSummary = `Hola, acabo de registrar mi pedido en TorvixStore:\n• Orden: ${createdOrderId || ''}\n• Plataforma: ${product.name}\n• Paquete: ${selectedPkg.label}\n• Cuenta/ID: ${playerIdentifier.trim()}${accountServer.trim() ? ` (${accountServer.trim()})` : ''}\n• Monto: ${formatBs(amountBs)}\n• Método: ${paymentMethod === 'pago_movil' ? 'Pago Móvil' : 'Transferencia'}\n• Referencia: ${referenceNumber.trim()}\n• Banco: ${senderBank}\n• WhatsApp: ${whatsappContact.trim()}`;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-product-title"
    >
      <div className="w-full max-w-4xl bg-[#111117] border border-white/10 rounded-xl overflow-hidden shadow-2xl my-auto">
        {/* Top Modal Bar */}
        <div className="px-5 sm:px-6 py-4 border-b border-white/8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            {step === 'payment' && (
              <button
                type="button"
                onClick={() => {
                  setFormError(null);
                  setStep('package');
                }}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
                aria-label="Volver a paquetes"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <div className="min-w-0">
              <p className="text-xs text-zinc-400 truncate">
                {product.category === 'game' ? 'Videojuego' : 'Streaming'} · {product.currencyUnit}
              </p>
              <h2
                id="modal-product-title"
                className="font-display text-lg font-semibold text-[#F4F4F5] truncate"
              >
                {product.name}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-zinc-400 hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
            aria-label="Cerrar ventana"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        {step === 'package' && (
          <form onSubmit={handleContinueToPayment} className="grid grid-cols-1 lg:grid-cols-12">
            {/* Left summary column */}
            <div className="lg:col-span-5 bg-[#0C0C10] p-5 sm:p-6 border-b lg:border-b-0 lg:border-r border-white/8 flex flex-col justify-between gap-6">
              <div className="space-y-4">
                <ProductVisual
                  productId={product.id}
                  imageKey={product.imageKey}
                  imageUrl={product.imageUrl}
                  name={product.name}
                  accentHex={product.accentHex}
                  category={product.category}
                  className="aspect-[4/3] rounded-lg border border-white/8"
                />
                <p className="text-sm text-zinc-400 leading-relaxed">{product.description}</p>
              </div>

              <div className="pt-4 border-t border-white/8 space-y-2">
                <div className="space-y-0.5">
                  <div className="flex items-center justify-between text-xs text-zinc-400">
                    <span>{settings.rateLabel}</span>
                    <span className="font-mono tabular-nums text-zinc-300">
                      1 USD = {formatBs(settings.exchangeRateBs)}
                    </span>
                  </div>
                  {syncTimeLabel && (
                    <p className="text-[11px] text-zinc-500 text-right">
                      Actualizada: {syncTimeLabel}
                    </p>
                  )}
                </div>
                <div className="flex items-baseline justify-between">
                  <span className="text-sm text-zinc-300">Total a pagar</span>
                  <div className="text-right">
                    <p className="font-mono text-2xl font-bold text-[#00F0A8] tabular-nums">
                      {formatBs(amountBs)}
                    </p>
                    <p className="font-mono text-xs text-zinc-500 tabular-nums">
                      Ref. {formatUsd(selectedPkg.priceUsd)}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Right selection column */}
            <div className="lg:col-span-7 p-5 sm:p-6 space-y-5">
              <div className="space-y-3">
                <label className="block text-sm font-medium text-zinc-200">
                  1. Selecciona el paquete o plan
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {product.packages.map((pkg) => {
                    const isSelected = pkg.id === selectedPkg.id;
                    const pkgBs = calculateBs(pkg.priceUsd, settings.exchangeRateBs);
                    return (
                      <button
                        key={pkg.id}
                        type="button"
                        onClick={() => setSelectedPkg(pkg)}
                        className={`text-left p-3.5 rounded-lg border transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-[#00F0A8]/10 border-[#00F0A8] text-white'
                            : 'bg-[#16161F] border-white/8 text-zinc-300 hover:border-white/25'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-sm font-semibold leading-snug">{pkg.label}</span>
                          {pkg.bonusText && (
                            <span className="text-[11px] font-medium text-[#22D3EE] shrink-0">
                              {pkg.bonusText}
                            </span>
                          )}
                        </div>
                        <div className="mt-2 flex items-baseline justify-between">
                          <span className="font-mono text-sm font-bold text-[#00F0A8] tabular-nums">
                            {formatBs(pkgBs)}
                          </span>
                          <span className="font-mono text-xs text-zinc-500 tabular-nums">
                            {formatUsd(pkg.priceUsd)}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-4">
                <div className="space-y-1.5">
                  <label htmlFor="player-id-input" className="block text-sm font-medium text-zinc-200">
                    2. {product.identifierLabel}
                  </label>
                  <input
                    id="player-id-input"
                    type="text"
                    required
                    minLength={FIELD_LIMITS.playerIdentifier.min}
                    maxLength={FIELD_LIMITS.playerIdentifier.max}
                    value={playerIdentifier}
                    onChange={(e) => setPlayerIdentifier(e.target.value)}
                    placeholder={product.identifierPlaceholder}
                    className="w-full px-4 py-3 rounded-lg bg-[#09090B] border border-white/12 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#00F0A8]"
                  />
                </div>

                {product.requiresServer && (
                  <div className="space-y-1.5">
                    <label htmlFor="account-server-input" className="block text-xs font-medium text-zinc-300">
                      {product.serverLabel || 'Servidor / Plataforma (opcional)'}
                    </label>
                    <input
                      id="account-server-input"
                      type="text"
                      maxLength={FIELD_LIMITS.accountServer.max}
                      value={accountServer}
                      onChange={(e) => setAccountServer(e.target.value)}
                      placeholder="Ej. LATAM / Norteamérica / PS5"
                      className="w-full px-4 py-2.5 rounded-lg bg-[#09090B] border border-white/12 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#00F0A8]"
                    />
                  </div>
                )}

                <div className="flex items-start gap-2.5 bg-amber-500/10 border border-amber-500/25 rounded-lg p-3 text-xs text-amber-200 leading-relaxed">
                  <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <p>
                    Verifica bien tu <span className="font-semibold text-white">ID/UID de jugador o correo</span> antes de continuar. Las recargas enviadas a un dato incorrecto ingresado por el usuario{' '}
                    <span className="font-semibold text-amber-100">no tienen reverso</span>.
                  </p>
                </div>
              </div>

              {formError && (
                <p className="text-xs text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2">
                  {formError}
                </p>
              )}

              <button
                type="submit"
                className="w-full py-3.5 px-6 rounded-lg bg-[#00F0A8] text-[#09090B] text-sm font-bold hover:bg-[#00d897] transition-colors cursor-pointer"
              >
                Continuar al Pago ({formatBs(amountBs)})
              </button>
            </div>
          </form>
        )}

        {step === 'payment' && (
          <form onSubmit={handleSubmitOrder} className="p-5 sm:p-6 space-y-6">
            {!isCatalogSynced && isAdmin && (
              <div className="bg-amber-500/10 border border-amber-500/25 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-xs text-amber-200 leading-relaxed">
                  El catálogo inicial aún no está guardado en Firestore. Publícalo ahora para permitir órdenes reales.
                </p>
                <button
                  type="button"
                  disabled={seedingDb}
                  onClick={async () => {
                    setSeedingDb(true);
                    try {
                      await onSeedDatabase();
                    } finally {
                      setSeedingDb(false);
                    }
                  }}
                  className="px-4 py-2 rounded-lg bg-amber-400 text-[#09090B] text-xs font-bold hover:bg-amber-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {seedingDb ? 'Publicando...' : 'Publicar Catálogo Ahora'}
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left: Store Venezuelan Bank Info */}
              <div className="lg:col-span-6 space-y-4">
                <div className="flex items-center gap-1 p-1 bg-[#09090B] border border-white/10 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('pago_movil')}
                    className={`flex-1 py-2 px-3 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                      paymentMethod === 'pago_movil'
                        ? 'bg-[#00F0A8] text-[#09090B]'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    Pago Móvil
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('transferencia')}
                    className={`flex-1 py-2 px-3 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                      paymentMethod === 'transferencia'
                        ? 'bg-[#00F0A8] text-[#09090B]'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    Transferencia Bancaria
                  </button>
                </div>

                <div className="bg-[#09090B] border border-white/10 rounded-lg p-5 space-y-4">
                  <div className="flex items-center justify-between pb-3 border-b border-white/8">
                    <span className="text-xs text-zinc-400">Monto exacto a transferir</span>
                    <button
                      type="button"
                      onClick={() => handleCopy('amount', amountBs.toFixed(2))}
                      className="inline-flex items-center gap-2 font-mono text-lg font-bold text-[#00F0A8] tabular-nums hover:opacity-85 cursor-pointer"
                    >
                      {formatBs(amountBs)}
                      {copiedField === 'amount' ? (
                        <Check className="w-4 h-4 text-[#00F0A8]" />
                      ) : (
                        <Copy className="w-4 h-4 text-zinc-400" />
                      )}
                    </button>
                  </div>

                  {paymentMethod === 'pago_movil' ? (
                    <div className="space-y-3 text-sm">
                      <CopyRow
                        label="Banco destino"
                        value={settings.pagoMovilBank}
                        copied={copiedField === 'pmBank'}
                        onCopy={() => handleCopy('pmBank', settings.pagoMovilBank)}
                      />
                      <CopyRow
                        label="Cédula / RIF"
                        value={settings.pagoMovilId}
                        mono
                        copied={copiedField === 'pmId'}
                        onCopy={() => handleCopy('pmId', settings.pagoMovilId)}
                      />
                      <CopyRow
                        label="Teléfono Pago Móvil"
                        value={settings.pagoMovilPhone}
                        mono
                        copied={copiedField === 'pmPhone'}
                        onCopy={() => handleCopy('pmPhone', settings.pagoMovilPhone)}
                      />
                    </div>
                  ) : (
                    <div className="space-y-3 text-sm">
                      <CopyRow
                        label="Banco"
                        value={settings.transferBank}
                        copied={copiedField === 'trBank'}
                        onCopy={() => handleCopy('trBank', settings.transferBank)}
                      />
                      <CopyRow
                        label="Número de Cuenta"
                        value={settings.transferAccount}
                        mono
                        copied={copiedField === 'trAcc'}
                        onCopy={() => handleCopy('trAcc', settings.transferAccount)}
                      />
                      <CopyRow
                        label="Titular"
                        value={settings.transferHolder}
                        copied={copiedField === 'trHolder'}
                        onCopy={() => handleCopy('trHolder', settings.transferHolder)}
                      />
                      <CopyRow
                        label="Cédula / RIF"
                        value={settings.transferId}
                        mono
                        copied={copiedField === 'trId'}
                        onCopy={() => handleCopy('trId', settings.transferId)}
                      />
                    </div>
                  )}
                </div>

                <div className="bg-[#16161F] border border-white/8 rounded-lg p-4 text-xs text-zinc-400 space-y-1">
                  <p className="text-zinc-200 font-medium">
                    Resumen: {product.name} · {selectedPkg.label}
                  </p>
                  <p>
                    Destino: <span className="font-mono text-zinc-200">{playerIdentifier}</span>
                    {accountServer.trim() ? ` · ${accountServer.trim()}` : ''}
                  </p>
                  <p className="text-zinc-500">
                    Entrega estimada: {deliveryEstimate} · {businessHours}
                  </p>
                </div>
              </div>

              {/* Right: Customer Payment Reference Form */}
              <div className="lg:col-span-6 space-y-4">
                {!user ? (
                  <div className="bg-[#09090B] border border-white/10 rounded-lg p-6 text-center space-y-4">
                    <div className="w-11 h-11 mx-auto rounded-lg bg-[#00F0A8]/10 border border-[#00F0A8]/25 flex items-center justify-center text-[#00F0A8]">
                      <Lock className="w-5 h-5" />
                    </div>
                    <div className="space-y-1.5">
                      <h3 className="font-display text-base font-semibold text-white">
                        Inicia sesión para registrar tu recarga
                      </h3>
                      <p className="text-xs text-zinc-400 leading-relaxed">
                        Vinculamos tu pedido a tu cuenta de Google para que puedas consultar el estado y recibir tus códigos con seguridad.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={onSignIn}
                      className="w-full py-3 px-4 rounded-lg bg-[#00F0A8] text-[#09090B] text-sm font-bold hover:bg-[#00d897] transition-colors cursor-pointer"
                    >
                      Continuar con Google
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="space-y-1.5">
                      <label htmlFor="sender-bank" className="block text-xs font-medium text-zinc-300">
                        Banco de origen
                      </label>
                      <select
                        id="sender-bank"
                        value={senderBank}
                        onChange={(e) => setSenderBank(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-lg bg-[#09090B] border border-white/12 text-sm text-white focus:outline-none focus:border-[#00F0A8]"
                      >
                        {VENEZUELAN_BANKS.map((bank) => (
                          <option key={bank} value={bank}>
                            {bank}
                          </option>
                        ))}
                      </select>
                    </div>

                    {paymentMethod === 'pago_movil' && (
                      <div className="space-y-1.5">
                        <label htmlFor="sender-phone" className="block text-xs font-medium text-zinc-300">
                          Teléfono desde donde enviaste el Pago Móvil
                        </label>
                        <input
                          id="sender-phone"
                          type="tel"
                          required
                          minLength={FIELD_LIMITS.senderPhone.min}
                          maxLength={FIELD_LIMITS.senderPhone.max}
                          value={senderPhone}
                          onChange={(e) => setSenderPhone(e.target.value)}
                          placeholder="Ej. 0412-5551234"
                          className="w-full px-3.5 py-2.5 rounded-lg bg-[#09090B] border border-white/12 font-mono text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#00F0A8]"
                        />
                      </div>
                    )}

                    <div className="space-y-1.5">
                      <label htmlFor="ref-number" className="block text-xs font-medium text-zinc-300">
                        Número de Referencia Bancaria (única por pedido)
                      </label>
                      <input
                        id="ref-number"
                        type="text"
                        required
                        minLength={FIELD_LIMITS.referenceNumber.min}
                        maxLength={FIELD_LIMITS.referenceNumber.max}
                        value={referenceNumber}
                        onChange={(e) => setReferenceNumber(e.target.value.toUpperCase())}
                        placeholder="Ej. 04928172"
                        className="w-full px-3.5 py-2.5 rounded-lg bg-[#09090B] border border-white/12 font-mono text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#00F0A8]"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label htmlFor="whatsapp-contact" className="block text-xs font-medium text-zinc-300">
                        Número de WhatsApp para contacto y entrega
                      </label>
                      <input
                        id="whatsapp-contact"
                        type="tel"
                        required
                        minLength={FIELD_LIMITS.whatsappContact.min}
                        maxLength={FIELD_LIMITS.whatsappContact.max}
                        value={whatsappContact}
                        onChange={(e) => setWhatsappContact(e.target.value)}
                        placeholder="Ej. 0414-9876543"
                        className="w-full px-3.5 py-2.5 rounded-lg bg-[#09090B] border border-white/12 font-mono text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#00F0A8]"
                      />
                    </div>

                    {formError && (
                      <p className="text-xs text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2 leading-relaxed">
                        {formError}
                      </p>
                    )}

                    <div className="flex items-start gap-2 bg-amber-500/10 border border-amber-500/20 rounded-lg p-2.5 text-[11px] text-amber-200 leading-relaxed">
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                      <p>
                        Confirma que el destino (<span className="font-mono text-white">{playerIdentifier.trim()}</span>) sea exacto; recargas enviadas a datos erróneos no tienen reverso.
                      </p>
                    </div>

                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full py-3.5 px-6 rounded-lg bg-[#00F0A8] text-[#09090B] text-sm font-bold hover:bg-[#00d897] transition-colors disabled:opacity-60 cursor-pointer"
                    >
                      {submitting ? 'Verificando y registrando...' : 'Reportar Pago y Enviar Pedido'}
                    </button>
                  </>
                )}
              </div>
            </div>
          </form>
        )}

        {step === 'success' && (
          <div className="p-6 sm:p-8 max-w-xl mx-auto text-center space-y-6">
            <div className="w-14 h-14 mx-auto rounded-full bg-[#00F0A8]/15 border border-[#00F0A8]/30 flex items-center justify-center text-[#00F0A8]">
              <CheckCircle2 className="w-7 h-7" />
            </div>

            <div className="space-y-2">
              <h3 className="font-display text-2xl font-semibold text-white">
                Pedido registrado para verificación
              </h3>
              <p className="text-sm text-zinc-400 leading-relaxed">
                Tu referencia <span className="font-mono text-white">{referenceNumber}</span> quedó registrada. Tiempo estimado de entrega:{' '}
                <span className="text-[#00F0A8] font-medium">{deliveryEstimate}</span> ({businessHours}).
              </p>
            </div>

            <div className="bg-[#09090B] border border-white/10 rounded-lg p-4 text-left space-y-2 text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-zinc-500">Número de orden</span>
                <span className="font-mono text-zinc-200">{createdOrderId}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-zinc-500">Paquete</span>
                <span className="text-zinc-200 text-right">
                  {product.name} · {selectedPkg.label}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-zinc-500">Cuenta destino</span>
                <span className="font-mono text-zinc-200 text-right">
                  {playerIdentifier}
                  {accountServer.trim() ? ` (${accountServer.trim()})` : ''}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-zinc-500">WhatsApp</span>
                <span className="font-mono text-zinc-200">{whatsappContact}</span>
              </div>
              <div className="flex justify-between gap-2 pt-2 border-t border-white/8">
                <span className="text-zinc-500">Total pagado</span>
                <span className="font-mono text-[#00F0A8] font-semibold tabular-nums">
                  {formatBs(amountBs)}
                </span>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <a
                href={buildWhatsAppUrl(settings.whatsappNumber, whatsappSummary)}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 inline-flex items-center justify-center gap-2 py-3 px-4 rounded-lg bg-[#16161F] border border-white/12 text-sm font-semibold text-white hover:border-[#00F0A8]/60 transition-colors"
              >
                <MessageCircle className="w-4 h-4 text-[#00F0A8]" />
                Notificar por WhatsApp
                <ExternalLink className="w-3.5 h-3.5 text-zinc-400" />
              </a>
              <button
                type="button"
                onClick={onGoToOrders}
                className="flex-1 py-3 px-4 rounded-lg bg-[#00F0A8] text-[#09090B] text-sm font-bold hover:bg-[#00d897] transition-colors cursor-pointer"
              >
                Ver Mis Pedidos
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function CopyRow({
  label,
  value,
  mono = false,
  copied,
  onCopy,
}: {
  label: string;
  value: string;
  mono?: boolean;
  copied: boolean;
  onCopy: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="text-zinc-400 text-xs">{label}</span>
      <button
        type="button"
        onClick={onCopy}
        className={`inline-flex items-center gap-2 text-right hover:text-[#00F0A8] transition-colors cursor-pointer ${
          mono ? 'font-mono text-zinc-100 tabular-nums' : 'text-zinc-100 font-medium'
        }`}
      >
        <span className="break-all">{value}</span>
        {copied ? (
          <Check className="w-3.5 h-3.5 text-[#00F0A8] shrink-0" />
        ) : (
          <Copy className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
        )}
      </button>
    </div>
  );
}
