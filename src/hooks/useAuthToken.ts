'use client';
import { useEffect, useState } from 'react';
import { useAuthChanged } from '@/hooks/useAuthChanged';

export function useAuthToken() {
  const [token, setToken] = useState<string | null>(null);

  const readToken = () => {
    setToken(localStorage.getItem('token'));
  };

  // initial load
  useEffect(() => {
    readToken();
  }, []);

  // react to auth changes
  useAuthChanged(readToken);

  return token;
}
