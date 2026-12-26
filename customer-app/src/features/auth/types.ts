export interface Customer {
  id: string;
  fullName: string;
  phone: string;
  email?: string | null;
  createdAt?: string;
}

export interface ApiSuccessResponse<T> {
  data: T;
}

export interface RegisterRequest {
  fullName: string;
  phone: string;
  password: string;
  email?: string;
}

export interface RegisterResponse {
  id: string;
  fullName: string;
  phone: string;
  message: string;
}

export interface LoginRequest {
  phone: string;
  password: string;
}

export interface LoginResponse {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  customer: Customer;
}

export interface RefreshResponse {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}
