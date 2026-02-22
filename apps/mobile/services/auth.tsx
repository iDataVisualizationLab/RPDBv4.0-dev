
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { loginUser, LoginResponse } from './api';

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

  useEffect(() => {
    loadStoredAuth();
  }, []);

  async function loadStoredAuth() {
    try {
      const storedToken = await AsyncStorage.getItem('token');
      const storedUser = await AsyncStorage.getItem('user');
      
      if (storedToken && storedUser) {
        setToken(storedToken);
        setUser(JSON.parse(storedUser));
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
