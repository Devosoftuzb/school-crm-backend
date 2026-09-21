export function normalizeRoles(role: unknown): string[] {
  if (Array.isArray(role)) {
    return role.map((r) => String(r).trim().toLowerCase());
  }
  if (typeof role === 'string') {
    return role
      .split(',')
      .map((r) => r.trim().toLowerCase())
      .filter(Boolean);
  }
  return [];
}

export function hasRequiredRole(
  userRole: unknown,
  requiredRoles: string[],
): boolean {
  const userRoles = normalizeRoles(userRole);
  const normalizedRequired = requiredRoles.map((r) => r.trim().toLowerCase());
  return normalizedRequired.some((role) => userRoles.includes(role));
}
