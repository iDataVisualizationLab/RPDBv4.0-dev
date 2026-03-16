'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { jwtDecode } from 'jwt-decode';
import { useAuthToken } from '@/hooks/useAuthToken';
import { getAnonymousPermissions } from '@/lib/api';
import { isGuest } from '@/lib/auth';

export type PermissionMap = Record<string, number[]>;

interface AuthState {
    permissions: PermissionMap;
    loading: boolean;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
    const token = useAuthToken();

    const [permissions, setPermissions] = useState<PermissionMap>({});
    const [loading, setLoading] = useState(true);


    useEffect(() => {
        if (!token) {
            if (isGuest()) {
                getAnonymousPermissions().then(perms => {
                    setPermissions(perms);
                }).catch(() => {
                    setPermissions({});
                }).finally(() => {
                    setLoading(false);
                });
            }
            setPermissions({});
            setLoading(false);
            return;
        }

        try {
            const decoded: any = jwtDecode(token);
            setPermissions(decoded.permissions ?? {});
        } catch {
            setPermissions({});
        } finally {
            console.log("Auth permissions loaded:", permissions);
            setLoading(false);
        }
    }, [token]);

    return (
        <AuthContext.Provider value={{ permissions, loading }}>
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    const ctx = useContext(AuthContext);
    if (!ctx) throw new Error('useAuth must be used within AuthProvider');
    return ctx;
}
