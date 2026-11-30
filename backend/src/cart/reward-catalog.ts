
export const REWARD_CATALOG: Record<number, number> = {
  74: 100, // Türk Kahvesi
  73: 100, // Filtre Kahve
  72: 100, // Espresso
  81: 150, // Iced Americano
  138: 150, // Elmalı Kurabiye
  112: 200, // Brownie
  111: 200, // Vişneli Brownie
  80: 200, // Iced Latte
  79: 200, // Iced Mocha
};

export function getRewardPointsCost(productId: number): number | null {
  return REWARD_CATALOG[productId] ?? null;
}

export function isRewardProduct(productId: number): boolean {
  return Object.prototype.hasOwnProperty.call(
    REWARD_CATALOG,
    productId,
  );
}
