
import { apiRequest } from './api';

export type OrderItem = {
  id: number;
  product_id: number;
  quantity: number;
  unit_price: number | string;
  product: {
    id: number;
    name: string;
  };
  options: {
    id: number;
  }[];
};

export type Order = {
  id: number;
  order_number: string;
  user_id: number;
  branch_id: number;
  total_amount: number | string;
  discount_amount: number | string;
  final_amount: number | string;
  status: string;
  created_at: string;
  items: OrderItem[];
};

export type CouponValidationResult = {
  appliedCampaign: {
    id: number;
    title: string;
    campaign_type: string;
  } | null;
  campaignId: number | null;
  strategyUsed: string;
  priority: number;
  canCombine: boolean;
  discountAmount: number;
  cartTotal: number;
  finalAmount: number;
  isCoupon: boolean;
};

export function getBranchOrders(branchId: number, token: string) {
  return apiRequest<Order[]>(`/branches/${branchId}/orders`, {
    token,
  });
}

export function updateOrderStatus(
  orderId: number,
  branchId: number,
  status: string,
  token: string
) {
  return apiRequest(`/orders/${orderId}/status`, {
    method: 'PATCH',
    token,
    body: {
      branchId,
      status,
    },
  });
}

// Kupon kodunu sipariş oluşturmadan doğrular.
export function validateCoupon(
  branchId: number,
  couponCode: string,
  items: {
    productId: number;
    quantity: number;
    optionIds?: number[];
  }[],
  token: string
) {
  return apiRequest<CouponValidationResult>('/orders/validate-coupon', {
    method: 'POST',
    token,
    body: {
      branchId,
      couponCode,
      items,
    },
  });
}

// Sipariş oluşturur. Kupon kodu isteğe bağlıdır.
export function createOrder(
  branchId: number,
  items: {
    productId: number;
    quantity: number;
    optionIds?: number[];
  }[],
  token: string,
  couponCode?: string
) {
  return apiRequest<Order>('/orders', {
    method: 'POST',
    token,
    body: {
      branchId,
      items,
      couponCode,
    },
  });
}
// Giriş yapan müşterinin kendi siparişlerini getirir.
export function getMyOrders(token: string) {
  return apiRequest<Order[]>('/orders/my', {
    token,
  });
}