import axios from "axios";
import { getApiBase } from "../website/landingPageTypes";

export interface AdminCustomer {
  _id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  status: "ACTIVE" | "INACTIVE" | "BLOCKED" | "SUSPENDED";
  emailVerified: boolean;
  authProviders: string[];
  orderCount: number;
  createdAt: string;
  lastLoginAt: string | null;
}

export interface AdminCustomerResult {
  customers: AdminCustomer[];
  total: number;
  page: number;
  totalPages: number;
}

export const listCustomers = (config: { headers: { Authorization: string } }, params: {
  page: number;
  limit: number;
  search?: string;
}) =>
  axios
    .get<AdminCustomerResult>(`${getApiBase()}/admin/customers`, { params, ...config })
    .then((response) => response.data);
