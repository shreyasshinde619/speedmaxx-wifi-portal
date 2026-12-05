import { useCallback, useEffect, useState } from 'react';

const LOGO_STORAGE_KEY = 'speedmaxx_custom_logo_dataurl';
const LOGO_EVENT_NAME = 'speedmaxx-logo-updated';

export function useLogoStorage() {
  const [logoDataUrl, setLogoDataUrl] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    return localStorage.getItem(LOGO_STORAGE_KEY);
  });

  useEffect(() => {
    const syncFromStorage = () => {
      setLogoDataUrl(localStorage.getItem(LOGO_STORAGE_KEY));
    };
    window.addEventListener(LOGO_EVENT_NAME, syncFromStorage);
    window.addEventListener('storage', syncFromStorage);
    return () => {
      window.removeEventListener(LOGO_EVENT_NAME, syncFromStorage);
      window.removeEventListener('storage', syncFromStorage);
    };
  }, []);

  const saveLogoFile = useCallback((file: File): Promise<void> => {
    return new Promise((resolve, reject) => {
      if (!file.type.startsWith('image/')) {
        reject(new Error('Please upload an image file (PNG, JPG, SVG, or WebP).'));
        return;
      }
      if (file.size > 3 * 1024 * 1024) {
        reject(new Error('Logo image must be smaller than 3 MB.'));
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        const result = typeof reader.result === 'string' ? reader.result : null;
        if (!result) {
          reject(new Error('Could not read the selected image file.'));
          return;
        }
        localStorage.setItem(LOGO_STORAGE_KEY, result);
        setLogoDataUrl(result);
        window.dispatchEvent(new Event(LOGO_EVENT_NAME));
        resolve();
      };
      reader.onerror = () => reject(new Error('Failed to read image file.'));
      reader.readAsDataURL(file);
    });
  }, []);

  const clearLogo = useCallback(() => {
    localStorage.removeItem(LOGO_STORAGE_KEY);
    setLogoDataUrl(null);
    window.dispatchEvent(new Event(LOGO_EVENT_NAME));
  }, []);

  return { logoDataUrl, saveLogoFile, clearLogo };
}
