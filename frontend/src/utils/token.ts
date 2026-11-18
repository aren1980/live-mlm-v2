const TOKEN_KEY = 'mlm_access_token';

/** 读取本地令牌。 */
export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

/** 写入本地令牌。 */
export function setToken(token: string): void {
  localStorage.setItem(TOKEN_KEY, token);
}

/** 清除本地令牌。 */
export function clearToken(): void {
  localStorage.removeItem(TOKEN_KEY);
}
