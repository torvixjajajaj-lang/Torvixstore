import heroBannerImg from '../assets/images/hero_gaming_setup_1796423782102.jpg';
import { CatalogProduct, StoreSettings } from '../types';

export const HERO_BANNER_IMAGE = heroBannerImg;

export const PRODUCT_IMAGES: Record<string, string> = {
  'free-fire': '/assets/aistudio/images__35__9f7d6132.jpeg',
  roblox: '/assets/aistudio/images__3__d0346f36.png',
  fortnite: '/assets/aistudio/images__36__1a3b4d3a.jpeg',
  netflix: '/assets/aistudio/images__34__f7eb5848.jpeg',
  twitch: '/assets/aistudio/images__1__3f60d17a.png',
  kick: '/assets/aistudio/images__2__c4611ebc.png',
  'disney-plus': '/assets/aistudio/images__37__a0deb401.jpeg',
  'streaming-cinema': '/assets/aistudio/images__34__f7eb5848.jpeg',
  'live-streaming': '/assets/aistudio/images__2__c4611ebc.png',
  'svg-disney': '/assets/aistudio/images__37__a0deb401.jpeg',
  'cod-mobile': '/assets/aistudio/images__38__1bbaac8e.jpeg',
  'svg-cod': '/assets/aistudio/images__38__1bbaac8e.jpeg',
  spotify: '/assets/aistudio/images__39__27f6b6f6.jpeg',
  'svg-spotify': '/assets/aistudio/images__39__27f6b6f6.jpeg',
};

export const VENEZUELAN_BANKS: string[] = [
  'Banco de Venezuela (BDV)',
  'Banesco',
  'Banco Mercantil',
  'BBVA Provincial',
  'Bancamiga',
  'Banco Nacional de Crédito (BNC)',
  'Banplus',
  'Banco Fondo Común (BFC)',
  'Banco Exterior',
  'Banco Venezolano de Crédito (BVC)',
  'Banco Plaza',
  '100% Banco',
  'Mi Banco',
];

export const DEFAULT_ADMIN_PIN = '2026';

export const DEFAULT_SETTINGS: StoreSettings = {
  exchangeRateBs: 52.5,
  rateLabel: 'Tasa Comercial del Día',
  rateMode: 'auto',
  rateSource: 'paralelo',
  lastRateSyncAt: '',
  whatsappNumber: '584120000000',
  pagoMovilBank: 'Banco de Venezuela (0102)',
  pagoMovilId: 'V-25489310',
  pagoMovilPhone: '0412-0000000',
  transferBank: 'Banesco Banco Universal',
  transferAccount: '0134-0000-00-0000000000',
  transferHolder: 'TorvixStore Digital C.A.',
  transferId: 'J-50123456-0',
  deliveryEstimate: '5 a 15 minutos',
  businessHours: 'Todos los días de 8:00 AM a 11:00 PM',
};

export const DEFAULT_CATALOG: CatalogProduct[] = [
  {
    id: 'free-fire',
    name: 'Free Fire',
    slug: 'free-fire',
    category: 'game',
    currencyUnit: 'Diamantes',
    identifierLabel: 'ID de Jugador (UID)',
    identifierPlaceholder: 'Ej. 2489103456',
    requiresServer: true,
    serverLabel: 'Región / Servidor',
    description: 'Recarga directa por ID de jugador para LATAM tras validar tu Pago Móvil.',
    imageKey: 'free-fire',
    accentHex: '#00F0A8',
    active: true,
    packages: [
      { id: 'ff-100', label: '100 + 10 Diamantes', priceUsd: 1.2, bonusText: '+10 Bonus' },
      { id: 'ff-310', label: '310 + 31 Diamantes', priceUsd: 3.4, bonusText: '+31 Bonus' },
      { id: 'ff-520', label: '520 + 52 Diamantes', priceUsd: 5.5, bonusText: '+52 Bonus' },
      { id: 'ff-1060', label: '1.060 + 106 Diamantes', priceUsd: 10.8, bonusText: 'Popular' },
      { id: 'ff-2180', label: '2.180 + 218 Diamantes', priceUsd: 21.5 },
      { id: 'ff-semanal', label: 'Membresía Semanal', priceUsd: 2.2 },
    ],
  },
  {
    id: 'roblox',
    name: 'Roblox',
    slug: 'roblox',
    category: 'game',
    currencyUnit: 'Robux',
    identifierLabel: 'Usuario de Roblox o correo para código',
    identifierPlaceholder: 'Ej. @TuUsuarioRoblox',
    requiresServer: false,
    description: 'Robux y códigos digitales globales para cuentas de Venezuela y EE. UU.',
    imageKey: 'roblox',
    accentHex: '#22D3EE',
    active: true,
    packages: [
      { id: 'rbx-400', label: '400 Robux', priceUsd: 5.2 },
      { id: 'rbx-800', label: '800 Robux', priceUsd: 10.2, bonusText: 'Más vendido' },
      { id: 'rbx-1700', label: '1.700 Robux', priceUsd: 20.5 },
      { id: 'rbx-4500', label: '4.500 Robux', priceUsd: 50.0 },
    ],
  },
  {
    id: 'fortnite',
    name: 'Fortnite',
    slug: 'fortnite',
    category: 'game',
    currencyUnit: 'Pavos (V-Bucks)',
    identifierLabel: 'Usuario de Epic Games',
    identifierPlaceholder: 'Ej. EpicTag',
    requiresServer: true,
    serverLabel: 'Plataforma (PC / PS5 / Xbox / Switch)',
    description: 'Pavos oficiales y Club de Fortnite para PC, PlayStation, Xbox y Switch.',
    imageKey: 'fortnite',
    accentHex: '#22D3EE',
    active: true,
    packages: [
      { id: 'fn-1000', label: '1.000 Pavos', priceUsd: 9.2 },
      { id: 'fn-2800', label: '2.800 Pavos', priceUsd: 23.5, bonusText: 'Ahorra 12%' },
      { id: 'fn-5000', label: '5.000 Pavos', priceUsd: 37.5 },
      { id: 'fn-club', label: 'Club de Fortnite (1 Mes)', priceUsd: 12.5, bonusText: 'Incluye Pase' },
    ],
  },
  {
    id: 'netflix',
    name: 'Netflix',
    slug: 'netflix',
    category: 'streaming',
    currencyUnit: 'Suscripción',
    identifierLabel: 'Correo de entrega para Netflix',
    identifierPlaceholder: 'Ej. tucorreo@gmail.com',
    requiresServer: false,
    description: 'Pines digitales y renovaciones mensuales 4K UHD sin interrupciones.',
    imageKey: 'netflix',
    accentHex: '#EF4444',
    active: true,
    packages: [
      { id: 'nf-1p', label: 'Perfil Privado 4K (30 días)', priceUsd: 4.5 },
      { id: 'nf-full', label: 'Cuenta Completa (30 días)', priceUsd: 14.5, bonusText: '4 Pantallas' },
      { id: 'nf-pin15', label: 'Gift Card $15 USD', priceUsd: 16.0 },
    ],
  },
  {
    id: 'twitch',
    name: 'Twitch',
    slug: 'twitch',
    category: 'streaming',
    currencyUnit: 'Bits y Subs',
    identifierLabel: 'Usuario de Twitch o canal',
    identifierPlaceholder: 'Ej. twitch.tv/tu_usuario',
    requiresServer: false,
    description: 'Recarga Bits para tus creadores o activa tarjetas de regalo Twitch.',
    imageKey: 'twitch',
    accentHex: '#A855F7',
    active: true,
    packages: [
      { id: 'tw-500', label: '500 Bits', priceUsd: 7.5 },
      { id: 'tw-1500', label: '1.500 Bits', priceUsd: 20.8 },
      { id: 'tw-sub', label: 'Gift Card $15 (Subs / Bits)', priceUsd: 16.2 },
    ],
  },
  {
    id: 'kick',
    name: 'Kick',
    slug: 'kick',
    category: 'streaming',
    currencyUnit: 'Suscripciones',
    identifierLabel: 'Usuario de Kick o canal destino',
    identifierPlaceholder: 'Ej. kick.com/tu_canal',
    requiresServer: false,
    description: 'Suscripciones mensuales y regalos para canales de Kick en bolívares.',
    imageKey: 'kick',
    accentHex: '#00F0A8',
    active: true,
    packages: [
      { id: 'kk-1m', label: 'Suscripción 1 Mes', priceUsd: 5.5 },
      { id: 'kk-5g', label: '5 Subs de Regalo', priceUsd: 26.5, bonusText: 'Pack Comunidad' },
      { id: 'kk-10g', label: '10 Subs de Regalo', priceUsd: 52.0 },
    ],
  },
  {
    id: 'cod-mobile',
    name: 'Call of Duty Mobile',
    slug: 'cod-mobile',
    category: 'game',
    currencyUnit: 'CP (COD Points)',
    identifierLabel: 'UID de Jugador COD Mobile',
    identifierPlaceholder: 'Ej. 6742901823412',
    requiresServer: true,
    serverLabel: 'Región / Servidor (Global / Garena)',
    description: 'COD Points oficiales para ruletas míticas y pases mediante UID.',
    imageKey: 'cod-mobile',
    accentHex: '#F59E0B',
    active: true,
    packages: [
      { id: 'cod-420', label: '420 CP', priceUsd: 5.2 },
      { id: 'cod-880', label: '880 CP', priceUsd: 10.3 },
      { id: 'cod-2400', label: '2.400 CP', priceUsd: 25.5 },
    ],
  },
  {
    id: 'spotify',
    name: 'Spotify Premium',
    slug: 'spotify',
    category: 'streaming',
    currencyUnit: 'Suscripción',
    identifierLabel: 'Correo de tu cuenta Spotify',
    identifierPlaceholder: 'Ej. musica@gmail.com',
    requiresServer: false,
    description: 'Planes Individual o Dúo sin anuncios y con descargas sin conexión.',
    imageKey: 'spotify',
    accentHex: '#00F0A8',
    active: true,
    packages: [
      { id: 'sp-1m', label: 'Plan Individual (1 Mes)', priceUsd: 3.8 },
      { id: 'sp-3m', label: 'Plan Individual (3 Meses)', priceUsd: 10.5, bonusText: 'Ahorra 8%' },
      { id: 'sp-duo', label: 'Plan Dúo (1 Mes)', priceUsd: 5.5 },
    ],
  },
  {
    id: 'disney-plus',
    name: 'Disney+ Estándar / Premium',
    slug: 'disney-plus',
    category: 'streaming',
    currencyUnit: 'Suscripción',
    identifierLabel: 'Correo de entrega para Disney+',
    identifierPlaceholder: 'Ej. tucorreo@gmail.com',
    requiresServer: false,
    description: 'Acceso a Disney+, Pixar, Marvel, Star Wars y deportes en vivo ESPN.',
    imageKey: 'disney-plus',
    accentHex: '#22D3EE',
    active: true,
    packages: [
      { id: 'dp-1p', label: 'Perfil Privado (30 días)', priceUsd: 3.5 },
      { id: 'dp-full', label: 'Cuenta Completa Premium (30 días)', priceUsd: 11.5 },
    ],
  },
];

export function formatBs(amountBs: number): string {
  return (
    new Intl.NumberFormat('es-VE', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amountBs) + ' Bs.'
  );
}

export function formatUsd(amountUsd: number): string {
  return (
    '$' +
    new Intl.NumberFormat('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amountUsd)
  );
}

export function calculateBs(priceUsd: number, rateBs: number): number {
  return Math.round(priceUsd * rateBs * 100) / 100;
}

export function buildWhatsAppUrl(phoneRaw: string, message: string): string {
  const digits = phoneRaw.replace(/\D/g, '');
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

interface DolarApiEntry {
  fuente?: string;
  nombre?: string;
  compra?: number | null;
  venta?: number | null;
  promedio?: number | null;
  fechaActualizacion?: string;
}

export interface LiveRateResult {
  rateBs: number;
  updatedAtIso: string;
  sourceLabel: string;
}

export async function fetchLiveVenezuelanRate(
  source: 'paralelo' | 'oficial' = 'paralelo'
): Promise<LiveRateResult> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 8000);

  try {
    const res = await fetch('https://ve.dolarapi.com/v1/dolares', {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });

    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }

    const data = (await res.json()) as DolarApiEntry[];
    if (!Array.isArray(data) || data.length === 0) {
      throw new Error('Respuesta vacía de tasa de cambio');
    }

    const match =
      source === 'oficial'
        ? data.find(
            (d) =>
              d.fuente?.toLowerCase() === 'oficial' ||
              d.fuente?.toLowerCase() === 'bcv' ||
              d.nombre?.toLowerCase().includes('oficial')
          )
        : data.find(
            (d) =>
              d.fuente?.toLowerCase() === 'paralelo' ||
              d.nombre?.toLowerCase().includes('paralelo')
          );

    const chosen = match || data[0];
    const numericRate = Number(chosen.promedio ?? chosen.venta ?? chosen.compra);

    if (!Number.isFinite(numericRate) || numericRate <= 0) {
      throw new Error('Valor numérico inválido');
    }

    return {
      rateBs: Math.round(numericRate * 100) / 100,
      updatedAtIso: new Date().toISOString(),
      sourceLabel: chosen.nombre || (source === 'oficial' ? 'Oficial BCV' : 'Paralelo'),
    };
  } finally {
    window.clearTimeout(timer);
  }
}

export function formatRateSyncTime(iso?: string): string | null {
  if (!iso) return null;
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return null;
  return new Intl.DateTimeFormat('es-VE', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(parsed);
}
