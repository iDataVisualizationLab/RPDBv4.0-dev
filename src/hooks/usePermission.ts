import { useAuth } from '@/context/AuthContext';

export function usePermission() {
  const { permissions, loading } = useAuth();
  console.log("usePermission: permissions =", permissions, "loading =", loading);

  const can = (action: string, resourceId?: number | null) => {
    if (loading) return false;
    if (resourceId == null) return false; // no resource = no permission

    const allowed = permissions[action];
    if (!allowed) return false;

    return allowed.includes(resourceId);
  };

  return { can, loading };
}