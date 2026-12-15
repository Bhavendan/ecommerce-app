function decodeBase64Url(segment) {
  const base64 = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
  const binary = atob(padded);
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

export function isValidJwtFormat(token) {
  return typeof token === 'string' && token.split('.').length === 3;
}

export function decodeJwtPayload(token) {
  if (!isValidJwtFormat(token)) {
    return null;
  }

  try {
    const payloadSegment = token.split('.')[1];
    const json = decodeBase64Url(payloadSegment);
    const parsed = JSON.parse(json);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

export function isTokenExpired(token, clockSkewSeconds = 5) {
  const payload = decodeJwtPayload(token);
  if (!payload || typeof payload.exp !== 'number') {
    return true;
  }
  const nowSeconds = Math.floor(Date.now() / 1000);
  return payload.exp <= nowSeconds + clockSkewSeconds;
}

export function getTokenRemainingMs(token) {
  const payload = decodeJwtPayload(token);
  if (!payload || typeof payload.exp !== 'number') {
    return 0;
  }
  return Math.max(0, payload.exp * 1000 - Date.now());
}

/**
 * Extracts session metadata strictly from verified JWT claims (`sub`, `role`, `exp`).
 * No role is inferred if the backend token does not contain a `role` claim.
 */
export function parseTokenSession(token) {
  const payload = decodeJwtPayload(token);
  if (!payload || typeof payload.sub !== 'string' || !payload.sub.trim()) {
    return null;
  }

  let rawRole =
    typeof payload.role === 'string' && payload.role.trim()
      ? payload.role.trim().toUpperCase()
      : null;

  if (rawRole && rawRole.startsWith('ROLE_')) {
    rawRole = rawRole.slice(5);
  }

  return {
    email: payload.sub,
    role: rawRole,
    roleVerified: rawRole !== null,
    exp: typeof payload.exp === 'number' ? payload.exp : null,
  };
}
