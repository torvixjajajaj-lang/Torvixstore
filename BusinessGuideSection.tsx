import { StoreSettings } from '../types';

export function BusinessGuideSection({ settings }: { settings: StoreSettings }) {
  const deliveryEstimate = settings.deliveryEstimate || '5 a 15 minutos';
  const businessHours = settings.businessHours || 'Todos los días de 8:00 AM a 11:00 PM';

  return (
    <section
      id="como-funciona"
      className="border-t border-white/8 bg-[#0C0C10] py-16 sm:py-20"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-14">
        <div className="max-w-2xl space-y-3">
          <p className="text-xs font-medium tracking-wider uppercase text-[#22D3EE]">
            Cómo Funciona
          </p>
          <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#F4F4F5] tracking-tight text-balance">
            Recarga en 4 pasos simples con tu banco venezolano
          </h2>
          <p className="text-sm sm:text-base text-zinc-400 leading-relaxed">
            Precios calculados al instante en Bolívares (Bs.) en TorvixStore según la tasa del día y validación directa de tu referencia bancaria.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
          <div className="space-y-3 pt-6 border-t border-white/10">
            <span className="font-mono text-sm font-semibold text-[#00F0A8] tabular-nums">
              01.
            </span>
            <h3 className="font-display text-lg font-semibold text-[#F4F4F5]">
              Elige plataforma y paquete
            </h3>
            <p className="text-sm text-zinc-400 leading-relaxed">
              Selecciona tu juego (Free Fire, Roblox, Fortnite, COD Mobile) o streaming (Netflix, Twitch, Kick, Spotify, Disney+) y el monto deseado.
            </p>
          </div>

          <div className="space-y-3 pt-6 border-t border-white/10">
            <span className="font-mono text-sm font-semibold text-[#00F0A8] tabular-nums">
              02.
            </span>
            <h3 className="font-display text-lg font-semibold text-[#F4F4F5]">
              Ingresa los datos exactos
            </h3>
            <p className="text-sm text-zinc-400 leading-relaxed">
              Coloca tu ID o UID de jugador, servidor o región si aplica, o el correo donde deseas recibir tu suscripción o código digital.
            </p>
          </div>

          <div className="space-y-3 pt-6 border-t border-white/10">
            <span className="font-mono text-sm font-semibold text-[#00F0A8] tabular-nums">
              03.
            </span>
            <h3 className="font-display text-lg font-semibold text-[#F4F4F5]">
              Paga en Bolívares exactos
            </h3>
            <p className="text-sm text-zinc-400 leading-relaxed">
              Consulta el total en Bs. calculado con la tasa vigente y copia en un clic los datos de Pago Móvil o Transferencia Bancaria.
            </p>
          </div>

          <div className="space-y-3 pt-6 border-t border-white/10">
            <span className="font-mono text-sm font-semibold text-[#00F0A8] tabular-nums">
              04.
            </span>
            <h3 className="font-display text-lg font-semibold text-[#F4F4F5]">
              Reporta tu referencia y recibe
            </h3>
            <p className="text-sm text-zinc-400 leading-relaxed">
              Indica tu banco de origen, teléfono de Pago Móvil, referencia única y WhatsApp. Validamos el pago y acreditamos en {deliveryEstimate}.
            </p>
          </div>
        </div>

        {/* Bloque de transparencia de entrega y horarios */}
        <div
          id="operacion"
          className="bg-[#14141C] border border-white/8 rounded-xl p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start"
        >
          <div className="lg:col-span-5 space-y-2.5">
            <p className="text-xs font-medium tracking-wider uppercase text-[#00F0A8]">
              Tiempos y Garantía en Bolívares
            </p>
            <h3 className="font-display text-2xl font-semibold text-[#F4F4F5] text-balance">
              Atención verificada y seguimiento en vivo
            </h3>
            <p className="text-sm text-zinc-400 leading-relaxed">
              Cada número de referencia se registra una sola vez para proteger tu compra contra duplicados y garantizar una verificación ordenada.
            </p>
          </div>

          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div className="space-y-1.5">
              <p className="text-sm font-semibold text-[#F4F4F5]">Tiempo estimado de entrega</p>
              <p className="text-xs text-[#00F0A8] font-medium">{deliveryEstimate}</p>
              <p className="text-xs text-zinc-400 leading-relaxed">
                Una vez validada tu referencia bancaria por nuestro equipo.
              </p>
            </div>
            <div className="space-y-1.5">
              <p className="text-sm font-semibold text-[#F4F4F5]">Horario de atención</p>
              <p className="text-xs text-[#22D3EE] font-medium">{businessHours}</p>
              <p className="text-xs text-zinc-400 leading-relaxed">
                Los pedidos fuera de horario se procesan a primera hora del día siguiente.
              </p>
            </div>
            <div className="space-y-1.5">
              <p className="text-sm font-semibold text-[#F4F4F5]">Métodos aceptados</p>
              <p className="text-xs text-zinc-400 leading-relaxed">
                Pago Móvil interbancario y Transferencias desde cualquier banco nacional en Bs.
              </p>
            </div>
            <div className="space-y-1.5">
              <p className="text-sm font-semibold text-[#F4F4F5]">Control en Mis Pedidos</p>
              <p className="text-xs text-zinc-400 leading-relaxed">
                Consulta en tiempo real si tu orden está Pendiente, Procesando recarga o Completada.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
