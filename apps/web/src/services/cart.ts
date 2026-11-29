export type CartItem = {
  branch_product_id: number;
  branch_id: number;
  product_id: number;
  name: string;
  price: number;
  quantity: number;
};

function getCartKey(branchId: number) {
  return `cupclub_cart_${branchId}`;
}

export function getCartItems(branchId: number): CartItem[] {
  const data = localStorage.getItem(getCartKey(branchId));
  return data ? JSON.parse(data) as CartItem[] : [];
}

export function saveCartItems(branchId: number, items: CartItem[]) {
  localStorage.setItem(getCartKey(branchId), JSON.stringify(items));
}

export function addToCart(item: Omit<CartItem, 'quantity'>) {
  const items = getCartItems(item.branch_id);

  const existingItem = items.find(
    (cartItem) => cartItem.branch_product_id === item.branch_product_id
  );

  if (existingItem) {
    existingItem.quantity += 1;
  } else {
    items.push({ ...item, quantity: 1 });
  }

  saveCartItems(item.branch_id, items);
}