import { useEffect, useState } from 'react';
import { PRODUCT_IMAGES } from '../data/defaultCatalog';

interface ProductVisualProps {
  productId?: string;
  imageKey: string;
  imageUrl?: string;
  name: string;
  accentHex: string;
  category: 'game' | 'streaming';
  className?: string;
}

export function ProductVisual({
  productId,
  imageKey,
  imageUrl,
  name,
  accentHex,
  category,
  className = '',
}: ProductVisualProps) {
  const customUrl = imageUrl?.trim();
  const resolvedSrc =
    customUrl || (productId ? PRODUCT_IMAGES[productId] : '') || PRODUCT_IMAGES[imageKey] || '';
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [resolvedSrc]);

  const visualId = !customUrl ? productId || imageKey : '';

  if (resolvedSrc && !imgFailed) {
    if (visualId === 'roblox') {
      return (
        <div
          className={`relative overflow-hidden flex items-center justify-center ${className}`}
          style={{ backgroundColor: '#335FFF' }}
        >
          <img
            src={resolvedSrc}
            alt={`Recarga ${name}`}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-contain p-3 sm:p-4 transition-transform duration-300 group-hover:scale-[1.04]"
          />
        </div>
      );
    }

    if (visualId === 'twitch') {
      return (
        <div
          className={`relative overflow-hidden flex items-center justify-center ${className}`}
          style={{ backgroundColor: '#9146FF' }}
        >
          <img
            src={resolvedSrc}
            alt={`Recarga ${name}`}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-contain p-3 sm:p-4 transition-transform duration-300 group-hover:scale-[1.04]"
          />
        </div>
      );
    }

    if (visualId === 'kick') {
      return (
        <div
          className={`relative overflow-hidden flex items-center justify-center bg-[#050706] ${className}`}
          style={{
            backgroundImage:
              'radial-gradient(circle at 50% 50%, rgba(0, 240, 168, 0.16) 0%, rgba(5, 7, 6, 0.98) 72%)',
          }}
        >
          <div className="w-[72%] aspect-square rounded-2xl overflow-hidden shadow-lg">
            <img
              src={resolvedSrc}
              alt={`Recarga ${name}`}
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover scale-[1.05] transition-transform duration-300 group-hover:scale-[1.09]"
            />
          </div>
          <div className="absolute inset-0 bg-gradient-to-t from-[#14141C]/50 via-transparent to-transparent pointer-events-none" />
        </div>
      );
    }

    if (visualId === 'netflix') {
      return (
        <div
          className={`relative overflow-hidden flex items-center justify-center bg-[#120B0E] ${className}`}
          style={{
            backgroundImage:
              'radial-gradient(circle at 50% 46%, rgba(229, 9, 20, 0.34) 0%, rgba(40, 11, 17, 0.92) 55%, #121016 100%)',
          }}
        >
          <img
            src={resolvedSrc}
            alt={`Recarga ${name}`}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-contain p-5 sm:p-6 mix-blend-screen brightness-110 contrast-110 transition-transform duration-300 group-hover:scale-[1.04]"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#14141C]/65 via-transparent to-white/[0.04] pointer-events-none" />
        </div>
      );
    }

    return (
      <div className={`relative overflow-hidden bg-[#101016] ${className}`}>
        <img
          src={resolvedSrc}
          alt={`Recarga ${name}`}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#14141C] via-[#14141C]/20 to-transparent pointer-events-none" />
      </div>
    );
  }

  return (
    <div
      className={`relative overflow-hidden bg-[#101016] flex items-center justify-center ${className}`}
      style={{
        backgroundImage: `radial-gradient(circle at 50% 42%, ${accentHex}28 0%, rgba(16,16,22,0.98) 72%)`,
      }}
    >
      <div className="text-center px-4 space-y-2 z-10">
        <span
          className="inline-block font-display text-xl font-bold tracking-tight"
          style={{ color: accentHex }}
        >
          {name}
        </span>
        <p className="text-[11px] text-zinc-400">
          {category === 'game' ? 'Recarga Gamer' : 'Plataforma Streaming'}
        </p>
      </div>
      <div className="absolute inset-0 bg-gradient-to-t from-[#14141C] via-transparent to-transparent pointer-events-none" />
    </div>
  );
}
