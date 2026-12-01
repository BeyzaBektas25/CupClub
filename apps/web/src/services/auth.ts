import { apiRequest } from './api';

export type RegisterData = {
  first_name: string;
  last_name: string;
  email: string;
  password: string;
  date_of_birth: string;
};

export type LoginData = {
  email: string;
  password: string;
};

export type RegisterResponse = {
  message: string;
  userId: number;
};

export type LoginResponse = {
  access_token: string;
  user: {
    id: number;
    first_name: string;
    last_name: string;
    email: string;
  };
};

export function registerUser(data: RegisterData) {
  return apiRequest<RegisterResponse>('/auth/register', {
    method: 'POST',
    body: data,
  });
}

export function loginUser(data: LoginData) {
  return apiRequest<LoginResponse>('/auth/login', {
    method: 'POST',
    body: data,
  });
}

export type ProfileResponse = {
  user: {
    id: number;
    first_name: string;
    last_name: string;
    email: string;
    phone: string | null;
    date_of_birth: string | null;
  };
  roles: string[];
  branchId: number | null;
};

export function getCurrentUser(token: string) {
  return apiRequest<ProfileResponse>('/auth/me', {
    token,
  });
}

export type UpdateDateOfBirthResponse = {
  message: string;
  date_of_birth: string;
};

export function updateDateOfBirth(
  token: string,
  date_of_birth: string,
) {
  return apiRequest<UpdateDateOfBirthResponse>(
    '/auth/date-of-birth',
    {
      method: 'PATCH',
      token,
      body: { date_of_birth },
    },
  );
}