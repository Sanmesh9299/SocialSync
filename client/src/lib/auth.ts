export function login(username: string): string {
  const userId = crypto.randomUUID();
  localStorage.setItem('socialsync_user_id', userId);
  localStorage.setItem('socialsync_username', username);
  return userId;
}

export function logout() {
  localStorage.clear();
}

export function isAuthenticated(): boolean {
  return localStorage.getItem('socialsync_user_id') !== null;
}

export function getUserId(): string | null {
  return localStorage.getItem('socialsync_user_id');
}

export function getUsername(): string | null {
  return localStorage.getItem('socialsync_username');
}










