const admin = require('firebase-admin');

function getAdminEmails() {
  return (process.env.ADMIN_EMAILS || '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

function resolveRoleForEmail(email) {
  const normalized = (email || '').toLowerCase();
  return getAdminEmails().includes(normalized) ? 'admin' : 'user';
}

async function setUserRoleClaim(uid, email) {
  const role = resolveRoleForEmail(email);
  await admin.auth().setCustomUserClaims(uid, { role });
  return role;
}

/** Явна роль (панель адміна), не залежить від ADMIN_EMAILS */
async function setExplicitUserRole(uid, role) {
  if (role !== 'admin' && role !== 'user') {
    throw new Error('Недопустима роль');
  }
  await admin.auth().setCustomUserClaims(uid, { role });
  return role;
}

function isAdminFromToken(decodedToken) {
  return decodedToken?.role === 'admin';
}

module.exports = {
  getAdminEmails,
  resolveRoleForEmail,
  setUserRoleClaim,
  setExplicitUserRole,
  isAdminFromToken,
};
