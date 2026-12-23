const ADMIN_TOKEN_KEY = 'ams_admin_token';
const CLIENT_TOKEN_KEY = 'ams_client_token';

function readStorage(key) {
  try {
    return localStorage.getItem(key) || '';
  } catch {
    return '';
  }
}

function writeStorage(key, value) {
  try {
    if (value) {
      localStorage.setItem(key, value);
    } else {
      localStorage.removeItem(key);
    }
  } catch {
    // ignore storage errors
  }
}

export function getAdminToken() {
  return readStorage(ADMIN_TOKEN_KEY);
}

export function setAdminToken(token) {
  writeStorage(ADMIN_TOKEN_KEY, token);
}

export function clearAdminToken() {
  writeStorage(ADMIN_TOKEN_KEY, '');
}

export function hasAdminToken() {
  return Boolean(getAdminToken());
}

export function getClientToken() {
  return readStorage(CLIENT_TOKEN_KEY);
}

export function setClientToken(token) {
  writeStorage(CLIENT_TOKEN_KEY, token);
}

export function clearClientToken() {
  writeStorage(CLIENT_TOKEN_KEY, '');
}

export function hasClientToken() {
  return Boolean(getClientToken());
}
