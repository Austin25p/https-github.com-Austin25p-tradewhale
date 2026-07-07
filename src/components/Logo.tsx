import React, { useState, useEffect } from 'react';
import logoPremium from '../assets/images/tradewhale_premium_logo_1779203248170.png';
import logoClassic from '../assets/images/tradewhale_logo_1779202496469.png';
import logoQuantum from '../assets/images/tradewhale_quantum_logo_1783372983420.jpg';
import logoMinimal from '../assets/images/tradewhale_minimal_logo_1783372996308.jpg';

export const LOGO_VARIANTS = {
  premium: {
    id: 'premium',
    name: 'Premium Teal Wave',
    src: logoPremium,
    desc: 'Metallic abstract ocean whale with teal core reflections'
  },
  quantum: {
    id: 'quantum',
    name: 'Quantum Cyber',
    src: logoQuantum,
    desc: 'Ultra modern 3D glossmorphic whale with cyan light trails'
  },
  minimal: {
    id: 'minimal',
    name: 'Swiss Geometric',
    src: logoMinimal,
    desc: 'Flat vector corporate emblem with gold-blue gradient'
  },
  classic: {
    id: 'classic',
    name: 'Legacy Neon',
    src: logoClassic,
    desc: 'Original clean minimalist lines with neon sky accents'
  }
};

interface LogoProps {
  className?: string;
  size?: number;
  withText?: boolean;
}

export function Logo({ className = "", size = 32, withText = true }: LogoProps) {
  const [activeLogo, setActiveLogo] = useState<string>(() => {
    return localStorage.getItem('tradewhale_active_logo') || 'quantum';
  });

  useEffect(() => {
    const handleLogoChange = () => {
      const updated = localStorage.getItem('tradewhale_active_logo') || 'quantum';
      setActiveLogo(updated);
    };

    window.addEventListener('tradewhale_logo_changed', handleLogoChange);
    return () => {
      window.removeEventListener('tradewhale_logo_changed', handleLogoChange);
    };
  }, []);

  const logoDetails = LOGO_VARIANTS[activeLogo as keyof typeof LOGO_VARIANTS] || LOGO_VARIANTS.quantum;

  return (
    <div className={`flex items-center gap-3 ${className}`}>
      <img 
        src={logoDetails.src} 
        alt="Tradewhale Logo" 
        style={{ width: size * 1.5, height: size * 1.5, objectFit: 'cover' }}
        className="shrink-0 rounded-2xl shadow-[0_4px_12px_rgba(0,0,0,0.1)] dark:shadow-[0_4px_12px_rgba(56,189,248,0.3)] border border-gray-200 dark:border-white/10 transition-all duration-300 hover:scale-105"
        referrerPolicy="no-referrer"
      />
      {withText && (
        <span 
          style={{ fontSize: size * 0.85 }}
          className="font-display font-bold tracking-tight text-gray-900 dark:text-white antialiased flex items-center drop-shadow-sm"
        >
          Trade<span className="text-transparent bg-clip-text bg-gradient-to-r from-emerald-500 via-teal-500 to-blue-600 dark:from-emerald-400 dark:via-teal-400 dark:to-blue-500">whale</span>
        </span>
      )}
    </div>
  );
}
