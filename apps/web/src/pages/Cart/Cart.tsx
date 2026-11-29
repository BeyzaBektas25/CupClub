import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  getCartItems,
  saveCartItems,
  type CartItem,
} from "../../services/cart";

function Cart() {
  const navigate = useNavigate();
  const branchId = Number(sessionStorage.getItem("selectedBranchId"));

  const [items, setItems] = useState<CartItem[]>([]);

  useEffect(() => {
    console.log("Sepet kontrolü:", Boolean(sessionStorage.getItem("access_token")));
    console.log("Token değeri:", sessionStorage.getItem("access_token"));
    console.log("Şube değeri:", sessionStorage.getItem("selectedBranchId"));
    if (!sessionStorage.getItem("access_token")) {
      navigate("/login");
      return;
    }

    setItems(getCartItems(branchId));
  }, [branchId, navigate]);

  function updateQuantity(productId: number, change: number) {
    const updatedItems = items
      .map((item) =>
        item.branch_product_id === productId
          ? { ...item, quantity: item.quantity + change }
          : item,
      )
      .filter((item) => item.quantity > 0);

    setItems(updatedItems);
    saveCartItems(branchId, updatedItems);
  }

  function removeItem(productId: number) {
    const updatedItems = items.filter(
      (item) => item.branch_product_id !== productId,
    );

    setItems(updatedItems);
    saveCartItems(branchId, updatedItems);
  }

  const total = items.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0,
  );

  return (
    <div>
      <h1>CupClub</h1>
      <h2>Sepetim</h2>

      <Link to="/menu">Menüye dön</Link>

      {items.length === 0 ? (
        <p>Sepetinde henüz ürün bulunmuyor.</p>
      ) : (
        <>
          {items.map((item) => (
            <div key={item.branch_product_id}>
              <h3>{item.name}</h3>
              <p>{item.price.toFixed(2)} TL</p>

              <button
                onClick={() => updateQuantity(item.branch_product_id, -1)}
              >
                -
              </button>

              <span> {item.quantity} </span>

              <button onClick={() => updateQuantity(item.branch_product_id, 1)}>
                +
              </button>

              <button onClick={() => removeItem(item.branch_product_id)}>
                Ürünü Sil
              </button>

              <p>Ara toplam: {(item.price * item.quantity).toFixed(2)} TL</p>
            </div>
          ))}

          <h3>Toplam: {total.toFixed(2)} TL</h3>
        </>
      )}
    </div>
  );
}

export default Cart;
