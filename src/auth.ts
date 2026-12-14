import { AuthenticationDetails, CognitoUser, CognitoUserPool } from 'amazon-cognito-identity-js';
import type { AuthSession, UserRole } from './types';

const POOL_ID = import.meta.env.VITE_USER_POOL_ID || import.meta.env.VITE_COGNITO_USER_POOL_ID || '';
const CLIENT_ID = import.meta.env.VITE_USER_POOL_CLIENT_ID || import.meta.env.VITE_COGNITO_CLIENT_ID || '';
const STORAGE_KEY = 'routesense_v3_session';

function parseJwtPayload(token: string): Record<string, unknown> {
  try {
    const base64 = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(atob(base64));
  } catch {
    return {};
  }
}

export function loadSession(): AuthSession | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AuthSession;
    const claims = parseJwtPayload(parsed.idToken);
    const exp = Number(claims.exp || 0);
    if (exp && exp * 1000 < Date.now() + 60_000) {
      localStorage.removeItem(STORAGE_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function clearSession(): void {
  localStorage.removeItem(STORAGE_KEY);
}

export function signIn(username: string, password: string): Promise<AuthSession> {
  if (!POOL_ID || !CLIENT_ID) {
    return Promise.reject(new Error('Cognito configuration missing.'));
  }
  const pool = new CognitoUserPool({ UserPoolId: POOL_ID, ClientId: CLIENT_ID });
  const user = new CognitoUser({ Username: username.trim(), Pool: pool });
  const details = new AuthenticationDetails({ Username: username.trim(), Password: password });

  return new Promise((resolve, reject) => {
    user.authenticateUser(details, {
      onSuccess(result) {
        const idToken = result.getIdToken().getJwtToken();
        const claims = parseJwtPayload(idToken);
        const groups = (claims['cognito:groups'] as string[] | undefined) || [];
        const role: UserRole = groups.some((g) => g.toLowerCase() === 'manager') ? 'manager' : 'operator';
        const session: AuthSession = {
          username: String(claims['cognito:username'] || username.trim()),
          role,
          idToken,
        };
        localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
        resolve(session);
      },
      onFailure(err) {
        reject(new Error(err?.message || 'Sign-in failed'));
      },
    });
  });
}
