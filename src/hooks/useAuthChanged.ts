'use client';
import { useEffect } from 'react';

export function useAuthChanged(handler: () => void) {
  useEffect(() => {
    window.addEventListener('auth-changed', handler);
    return () => {
      window.removeEventListener('auth-changed', handler);
    };
  }, [handler]);
}
