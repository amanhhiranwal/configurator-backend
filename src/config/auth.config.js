// Single place where user types and their permissions are defined.
//
//  * USER_TYPES is the source of truth for the `user_types` table: its ids and names are
//    upserted into the database on `npm run db:migrate` and on every server start.
//  * ROLE_PERMISSIONS drives RBAC. Add a user type by adding it to BOTH maps (the server
//    refuses to start if they disagree) and, if it needs a new capability, to PERMISSIONS.

export const USER_TYPES = Object.freeze({
  admin: 1,
  users: 2,
});

export const PERMISSIONS = Object.freeze({
  MASTERS_READ: 'masters:read',
  MASTERS_WRITE: 'masters:write',
  CONFIGURATOR_USE: 'configurator:use', // wizard bootstrap data + live estimate
  CONFIGURATIONS_CREATE: 'configurations:create',
  CONFIGURATIONS_READ_OWN: 'configurations:read_own',
  CONFIGURATIONS_READ_ALL: 'configurations:read_all',
  USERS_MANAGE: 'users:manage',
  AUDIT_READ: 'audit:read',
  PROPOSALS_CREATE: 'proposals:create',
  PROPOSALS_READ_OWN: 'proposals:read_own',
  PROPOSALS_READ_ALL: 'proposals:read_all',
  PROPOSALS_UPDATE: 'proposals:update',
});

export const ROLE_PERMISSIONS = Object.freeze({
  admin: Object.values(PERMISSIONS),
  users: [
    PERMISSIONS.CONFIGURATOR_USE,
    PERMISSIONS.CONFIGURATIONS_CREATE,
    PERMISSIONS.CONFIGURATIONS_READ_OWN,
    PERMISSIONS.PROPOSALS_CREATE,
    PERMISSIONS.PROPOSALS_READ_OWN,
  ],
});

export const authConfig = Object.freeze({
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '8h',
  allowSelfRegistration: process.env.ALLOW_SELF_REGISTRATION === 'true', // new accounts always get `defaultUserType`
  defaultUserType: 'users',
  minPasswordLength: 8,
  loginMaxAttempts: 10, // failed logins per IP+email ...
  loginWindowMs: 15 * 60 * 1000, // ... within this window
  appUrl: process.env.APP_URL || 'http://localhost:5173',
  resetTokenTtlMinutes: 60,
  sessionMaxHours: Number(process.env.SESSION_MAX_HOURS || 168),
});

// ---- helpers (derived, don't edit) --------------------------------------------------------

const idToName = Object.fromEntries(Object.entries(USER_TYPES).map(([name, id]) => [id, name]));

export const userTypeName = (id) => idToName[id];
export const userTypeId = (name) => USER_TYPES[name];
export const permissionsFor = (typeName) => ROLE_PERMISSIONS[typeName] ?? [];

export function assertAuthConfig() {
  const ids = Object.values(USER_TYPES);
  if (new Set(ids).size !== ids.length)
    throw new Error('auth.config: USER_TYPES ids must be unique');
  for (const name of Object.keys(USER_TYPES)) {
    if (!ROLE_PERMISSIONS[name])
      throw new Error(`auth.config: ROLE_PERMISSIONS is missing user type "${name}"`);
  }
  for (const name of Object.keys(ROLE_PERMISSIONS)) {
    if (!(name in USER_TYPES))
      throw new Error(`auth.config: ROLE_PERMISSIONS has unknown user type "${name}"`);
  }
  if (!(authConfig.defaultUserType in USER_TYPES))
    throw new Error('auth.config: defaultUserType is not a user type');
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
    throw new Error('JWT_SECRET must be set (min 32 chars). Generate one: openssl rand -hex 32');
  }
  if (process.env.NODE_ENV === 'production' && process.env.JWT_SECRET.startsWith('replace-with')) {
    throw new Error('JWT_SECRET still has the example value');
  }
}
