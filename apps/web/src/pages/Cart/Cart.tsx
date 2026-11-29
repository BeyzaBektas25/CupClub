import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  getCartItems,
  saveCartItems,
  type CartItem,
} from "../../services/cart";
import { createOrder } from "../../services/orders";

function Cart() {
  const navigate = useNavigate();
  const branchId = Number(sessionStorage.getItem("selectedBranchId"));

  const [items, setItems] = useState<CartItem[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [orderMessage, setOrderMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    console.log(
      "Sepet kontrolü:",
      Boolean(sessionStorage.getItem("access_token")),
    );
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

  async function handleCheckout() {
    const token = sessionStorage.getItem("access_token");

    if (!token) {
      navigate("/login");
      return;
    }

    if (!branchId || items.length === 0) {
      setError("Sepetin boş veya seçili şuben bulunmuyor.");
      return;
    }

    setIsSubmitting(true);
    setError("");
    setOrderMessage("");

    try {
      const order = await createOrder(
        branchId,
        items.map((item) => ({
          productId: item.product_id,
          quantity: item.quantity,
        })),
        token,
      );

      saveCartItems(branchId, []);
      setItems([]);
      setOrderMessage(
        `Siparişin başarıyla oluşturuldu! Sipariş numaran: ${order.order_number}`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sipariş oluşturulamadı.");
    } finally {
      setIsSubmitting(false);
    }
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

          <button
            type="button"
            onClick={handleCheckout}
            disabled={isSubmitting || items.length === 0}
          >
            {isSubmitting ? "Sipariş oluşturuluyor..." : "Siparişi Tamamla"}
          </button>

          {orderMessage && <p>{orderMessage}</p>}
          {error && <p style={{ color: "red" }}>{error}</p>}

          {orderMessage && <p>{orderMessage}</p>}
          {error && <p style={{ color: "red" }}>{error}</p>}
        </>
      )}
    </div>
  );
}

export default Cart;
