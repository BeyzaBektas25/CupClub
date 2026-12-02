import { apiRequest } from "./api";

export type CampaignRule = {
  id: number;
  campaign_id: number;
  rule_type: string;
  rule_value: string;
};

export type Campaign = {
  id: number;
  title: string;
  description: string | null;
  campaign_type: string;
  priority: number;
  can_combine: boolean;
  min_cart_amount: string;
  start_date: string;
  end_date: string;
  is_active: boolean;
  rules: CampaignRule[];
};

export function getCampaigns(token?: string) {
  return apiRequest<Campaign[]>("/campaigns", {
    token,
  });
}

export type CreateCampaignData = {
  title: string;
  description?: string;
  campaign_type: string;
  priority: number;
  can_combine: boolean;
  min_cart_amount: number;
  start_date: string;
  end_date: string;
  is_active: boolean;
  rule_type: string;
  rule_value: string;
};

export function createCampaign(data: CreateCampaignData, token: string) {
  return apiRequest<Campaign>("/campaigns", {
    method: "POST",
    token,
    body: data,
  });
}
export function deleteCampaign(
  token: string,
  id: number,
  password: string,
) {
  return apiRequest(`/campaigns/${id}`, {
    method: "DELETE",
    token,
    body: { password },
  });
}
