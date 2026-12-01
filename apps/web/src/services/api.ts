
const API_BASE_URL = 'http://localhost:3000/api';

type ApiOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  token?: string;
};

export async function apiRequest<T>(
  endpoint: string,
  options: ApiOptions = {}
): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    method: options.method ?? 'GET',
    headers: {
      'Content-Type': 'application/json',
      ...(options.token
        ? { Authorization: `Bearer ${options.token}` }
        : {}),
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });

  const responseText = await response.text();
  const data = responseText ? JSON.parse(responseText) : null;

  if (!response.ok) {
    const errorMessage =
      typeof data?.message === 'string'
        ? data.message
        : 'Bir hata oluştu.';

    if (
      response.status === 401 &&
      options.token &&
      errorMessage.includes('Hesabınız pasifleştirildi')
    ) {
      window.dispatchEvent(
        new CustomEvent('staff-account-deactivated')
      );
    }

    throw new Error(errorMessage);
  }

  return data as T;
}
