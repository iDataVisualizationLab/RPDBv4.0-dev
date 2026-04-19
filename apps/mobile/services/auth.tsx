
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useContext, useState, useEffect, useRef, ReactNode } from 'react';
import { loginUser, LoginResponse, decodeJwtExpiry, refreshAccessToken } from './api';

interface User {
  email: string;
  username: string;
  role: string;
  isGuest: boolean;
}

interface AuthContextType {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  login: (identifier: string, password: string) => Promise<void>;
  loginAsGuest: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const refreshTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    loadStoredAuth();
    return () => { if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current); };
  }, []);

  /** Schedule a silent token refresh 60 s before the access token expires. */
  function scheduleRefresh(accessToken: string) {
    if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
    const exp = decodeJwtExpiry(accessToken);
    if (!exp) return;
    const msUntilRefresh = exp * 1000 - Date.now() - 60_000;
    if (msUntilRefresh <= 0) {
      // Already near/past expiry — attempt refresh immediately
      doRefresh();
      return;
    }
    refreshTimerRef.current = setTimeout(doRefresh, msUntilRefresh);
  }

  async function doRefresh() {
    try {
      const storedRefresh = await AsyncStorage.getItem('refreshToken');
      if (!storedRefresh) return;
      const data = await refreshAccessToken(storedRefresh);
      await AsyncStorage.setItem('token', data.access_token);
      if (data.refresh_token) await AsyncStorage.setItem('refreshToken', data.refresh_token);
      setToken(data.access_token);
      scheduleRefresh(data.access_token);
    } catch {
      // Refresh failed — let the user get a 401 on their next request
      // and handle from the UI (e.g. redirect to login)
    }
  }

  async function loadStoredAuth() {
    try {
      const storedToken = await AsyncStorage.getItem('token');
      const storedUser = await AsyncStorage.getItem('user');
      
      if (storedToken && storedUser) {
        setToken(storedToken);
        setUser(JSON.parse(storedUser));
        scheduleRefresh(storedToken);
      }
    } catch (error) {
      console.error('Failed to load auth:', error);
    } finally {
      setIsLoading(false);
    }
  }

  async function login(identifier: string, password: string) {
    const data: LoginResponse = await loginUser(identifier, password);
    
    const userData: User = {
      email: data.email,
      username: data.username,
      role: data.role,
      isGuest: false,
    };

    await AsyncStorage.setItem('token', data.access_token);
    await AsyncStorage.setItem('refreshToken', data.refresh_token);
    await AsyncStorage.setItem('user', JSON.stringify(userData));

    setToken(data.access_token);
    setUser(userData);
    scheduleRefresh(data.access_token);
  }

  async function loginAsGuest() {
    const guestUser: User = {
      email: '',
      username: 'Guest',
      role: 'guest',
      isGuest: true,
    };

    await AsyncStorage.setItem('user', JSON.stringify(guestUser));
    await AsyncStorage.removeItem('token');
    await AsyncStorage.removeItem('refreshToken');

    setToken(null);
    setUser(guestUser);
  }

  async function logout() {
    if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
    await AsyncStorage.removeItem('token');
    await AsyncStorage.removeItem('refreshToken');
    await AsyncStorage.removeItem('user');

    setToken(null);
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, token, isLoading, login, loginAsGuest, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
