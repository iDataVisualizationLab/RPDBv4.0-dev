import { useAuth } from '@/context/AuthContext';

export function usePermission() {
  const { permissions, loading } = useAuth();

  const can = (action: string, resourceId?: number | null) => {
    if (loading) return false;

    const allowed = permissions[action];
    if (!allowed) return false;

    if (resourceId == null) return allowed.length > 0;
    return allowed.includes(resourceId);
  };

  return { can, loading };
}
