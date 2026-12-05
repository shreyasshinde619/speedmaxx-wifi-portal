import React from 'react';
import speedmaxxLogo from '../../assets/speedmaxx-logo.jpg';

interface BrandLogoPlaceholderProps {
  variant?: 'navbar' | 'login';
  onNotify?: (type: 'success' | 'error', title: string, description?: string) => void;
}

export const BrandLogoPlaceholder: React.FC<BrandLogoPlaceholderProps> = ({
  variant = 'navbar',
}) => {
  const isNavbar = variant === 'navbar';

  return (
    <div
      className={[
        'inline-flex items-center justify-center overflow-hidden bg-white select-none',
        isNavbar
          ? 'h-11 rounded-xl px-3 shadow-sm border border-white/25'
          : 'h-20 w-full max-w-[300px] rounded-2xl px-5 shadow-md border border-slate-200 dark:border-slate-700',
      ].join(' ')}
    >
      <img
        src={speedmaxxLogo}
        alt="SpeedMaxx Digital Networks Logo"
        className={isNavbar ? 'h-8 w-auto object-contain' : 'h-14 w-auto object-contain'}
      />
    </div>
  );
};
