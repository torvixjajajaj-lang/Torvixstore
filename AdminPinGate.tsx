import React, { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { ArrowLeft, KeyRound, ShieldAlert } from 'lucide-react';
import { DEFAULT_ADMIN_PIN } from '../data/defaultCatalog';
import { db } from '../firebase';

interface AdminPinGateProps {
  user: User | null;
  isAdmin: boolean;
  onSignIn: () => void;
  onUnlock: () => void;
  onBackToStore: () => void;
}

export function AdminPinGate({
  user,
  isAdmin,
  onSignIn,
  onUnlock,
  onBackToStore,
}: AdminPinGateProps) {
  const [pinInput, setPinInput] = useState('');
  const [expectedPin, setExpectedPin] = useState(DEFAULT_ADMIN_PIN);
  const [loadingPin, setLoadingPin] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user || !isAdmin) return;
    let mounted = true;
    setLoadingPin(true);
    getDoc(doc(db, 'adminConfig', 'security'))
      .then((snap) => {
        if (!mounted) return;
        if (snap.exists()) {
          const data = snap.data() as { adminPin?: string };
          if (data.adminPin) {
            setExpectedPin(data.adminPin);
          }
        }
      })
      .catch(() => {
        // Fallback to DEFAULT_ADMIN_PIN if doc not created yet
      })
      .finally(() => {
        if (mounted) setLoadingPin(false);
      });
    return () => {
      mounted = false;
    };
  }, [user, isAdmin]);

  const handleVerifyPin = (e: React.FormEvent) => {
    e.preventDefault();
    if (pinInput.trim() === expectedPin) {
      setError(null);
      onUnlock();
    } else {
      setError('PIN incorrecto. Verifica e intenta nuevamente.');
    }
  };

  return (
    <section className="max-w-md mx-auto px-4 py-16 sm:py-24">
      <div className="bg-[#14141C] border border-white/10 rounded-xl p-6 sm:p-8 space-y-6">
        {!user ? (
          <>
            <div className="w-12 h-12 rounded-lg bg-[#00F0A8]/10 border border-[#00F0A8]/25 flex items-center justify-center text-[#00F0A8]">
              <KeyRound className="w-6 h-6" />
            </div>
            <div className="space-y-2">
              <h1 className="font-display text-2xl font-semibold text-white">
                Acceso Panel Torvix
              </h1>
              <p className="text-sm text-zinc-400 leading-relaxed">
                Inicia sesión con la cuenta de Google autorizada del administrador de TorvixStore para continuar.
              </p>
            </div>
            <button
              type="button"
              onClick={onSignIn}
              className="w-full py-3 px-4 rounded-lg bg-[#00F0A8] text-[#09090B] text-sm font-bold hover:bg-[#00d897] transition-colors cursor-pointer"
            >
              Iniciar Sesión con Google
            </button>
          </>
        ) : !isAdmin ? (
          <>
            <div className="w-12 h-12 rounded-lg bg-red-500/10 border border-red-500/25 flex items-center justify-center text-red-400">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <div className="space-y-2">
              <h1 className="font-display text-2xl font-semibold text-white">
                Acceso Restringido
              </h1>
              <p className="text-sm text-zinc-400 leading-relaxed">
                La cuenta <span className="text-zinc-200">{user.email}</span> no cuenta con permisos administrativos en TorvixStore.
              </p>
            </div>
          </>
        ) : (
          <form onSubmit={handleVerifyPin} className="space-y-5">
            <div className="w-12 h-12 rounded-lg bg-[#00F0A8]/10 border border-[#00F0A8]/25 flex items-center justify-center text-[#00F0A8]">
              <KeyRound className="w-6 h-6" />
            </div>
            <div className="space-y-1.5">
              <h1 className="font-display text-2xl font-semibold text-white">
                Ingresa tu PIN de Seguridad
              </h1>
              <p className="text-xs text-zinc-400 leading-relaxed">
                Sesión verificada como <span className="text-zinc-200">{user.email}</span>. Introduce tu PIN numérico para desbloquear el Panel Torvix.
              </p>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="admin-pin-input" className="block text-xs font-medium text-zinc-300">
                PIN de Administrador
              </label>
              <input
                id="admin-pin-input"
                type="password"
                inputMode="numeric"
                autoFocus
                required
                minLength={4}
                maxLength={12}
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                placeholder="••••"
                className="w-full px-4 py-3 rounded-lg bg-[#09090B] border border-white/12 font-mono text-lg tracking-widest text-white placeholder:text-zinc-600 focus:outline-none focus:border-[#00F0A8]"
              />
            </div>

            {error && (
              <p className="text-xs text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loadingPin}
              className="w-full py-3 px-4 rounded-lg bg-[#00F0A8] text-[#09090B] text-sm font-bold hover:bg-[#00d897] transition-colors disabled:opacity-60 cursor-pointer"
            >
              {loadingPin ? 'Verificando...' : 'Desbloquear Panel Torvix'}
            </button>
          </form>
        )}

        <button
          type="button"
          onClick={onBackToStore}
          className="inline-flex items-center gap-2 text-xs text-zinc-400 hover:text-white transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Volver a la tienda
        </button>
      </div>
    </section>
  );
}
