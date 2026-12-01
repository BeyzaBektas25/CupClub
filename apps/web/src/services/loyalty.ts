import { apiRequest } from "./api";

export type LoyaltyAccount = {
  id: number;
  user_id: number;
  total_points: number;
  current_stamps: number;
};

export type LoyaltyTransaction = {
  id: number;
  order_id: number | null;
  transaction_type: string;
  points_changed: number;
  stamps_changed: number;
  created_at: string;
};

export type LoyaltyResponse = {
  account: LoyaltyAccount;
  history: LoyaltyTransaction[];
};

export type RewardQRResponse = {
  id: number;
  user_id: number;
  reward_type: string;
  points_cost: number;
  qr_code_token: string;
  is_used: boolean;
  expires_at: string;
};

export function getLoyaltyAccount(userId: number, token: string) {
  return apiRequest<LoyaltyResponse>(`/loyalty/${userId}`, {
    token,
  });
}

export function generateRewardQR(
  userId: number,
  rewardType: string,
  token: string,
) {
  return apiRequest<RewardQRResponse>(
    `/loyalty/qr/generate/${userId}`,
    {
      method: "POST",
      body: { rewardType },
      token,
    },
  );
}
export type ConsumeRewardResponse = {
  message: string;
  reward: string;
  stampsSpent: number;
  remainingStamps: number;
};

export function consumeRewardQR(qrToken: string, token: string) {
  return apiRequest<ConsumeRewardResponse>("/loyalty/qr/consume", {
    method: "POST",
    body: { qrToken },
    token,
  });
}