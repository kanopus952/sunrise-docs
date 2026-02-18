import { RoleName } from "@prisma/client";

export function hasRole(userRoles: RoleName[], required: RoleName) {
  return userRoles.includes(required);
}

export function canEdit(userRoles: RoleName[]) {
  return hasRole(userRoles, RoleName.ADMIN) || hasRole(userRoles, RoleName.EDITOR);
}

export function canManageUsers(userRoles: RoleName[]) {
  return hasRole(userRoles, RoleName.ADMIN);
}

export function canViewAdmin(userRoles: RoleName[]) {
  return userRoles.some((role) =>
    [RoleName.ADMIN, RoleName.EDITOR, RoleName.VIEWER].includes(role)
  );
}