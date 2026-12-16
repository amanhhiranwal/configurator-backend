import { permissionsFor } from '../config/auth.config.js';

// Public shape of a user. Never includes password_hash.
export const userView = (u) => ({
  id: u.id,
  name: u.name,
  email: u.email,
  user_type_id: u.user_type_id,
  user_type: u.user_type,
  is_active: u.is_active,
  last_login_at: u.last_login_at,
  created_at: u.created_at,
});

export const userListView = (users) => users.map(userView);

// What the frontend needs to know about the signed-in user (permissions come from the config, not duplicated client-side).
export const sessionView = (user, token) => ({
  ...(token ? { token } : {}),
  user: userView(user),
  permissions: permissionsFor(user.user_type),
});
