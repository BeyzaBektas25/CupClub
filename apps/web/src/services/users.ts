
import { apiRequest } from "./api";

export type Staff = {
  id: number;
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  is_active: boolean;
  branch_id: number;
  branch_name: string;
  role_name: string;
};

export type CreateStaffData = {
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  password: string;
  branch_id: number;
};

export type UpdateStaffData = {
  first_name?: string;
  last_name?: string;
  email?: string;
  phone?: string;
  branch_id?: number;
};

// Personel listesini getirir.
export function getStaff(token: string) {
  return apiRequest<Staff[]>("/users", { token });
}

// Yeni personel oluşturur.
export function createStaff(token: string, data: CreateStaffData) {
  return apiRequest("/users", {
    method: "POST",
    token,
    body: data,
  });
}

// Personel bilgilerini günceller.
export function updateStaff(
  token: string,
  id: number,
  data: UpdateStaffData
) {
  return apiRequest(`/users/${id}`, {
    method: "PATCH",
    token,
    body: data,
  });
}

// Personelin aktif/pasif durumunu değiştirir.
export function updateStaffStatus(
  token: string,
  id: number,
  is_active: boolean
) {
  return apiRequest(`/users/${id}/status`, {
    method: "PATCH",
    token,
    body: { is_active },
  });
}

// Personeli yönetici şifresiyle siler.
export function deleteStaff(
  token: string,
  id: number,
  password: string,
) {
  return apiRequest(`/users/${id}`, {
    method: "DELETE",
    token,
    body: JSON.stringify({ password }),
  });
}