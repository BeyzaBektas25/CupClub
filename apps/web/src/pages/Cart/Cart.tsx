
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  getCartItems,
  saveCartItems,
  type CartItem,
} from "../../services/cart";
import {
  createOrder,
  validateCoupon,
  type CouponValidationResult,
} from "../../services/orders";
import CustomerNav from "../../components/CustomerNav";
import "./Cart.css";

function Cart() {
  const navigate = useNavigate();
  const branchId = Number(sessionStorage.getItem("selectedBranchId"));

  const [items, setItems] = useState<CartItem[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isValidating, setIsValidating] = useState(false);
  const [couponCode, setCouponCode] = useState("");
  const [couponResult, setCouponResult] =
    useState<CouponValidationResult | null>(null);
  const [orderMessage, setOrderMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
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
    setCouponResult(null);
    setError("");
  }

  function removeItem(productId: number) {
    const updatedItems = items.filter(
      (item) => item.branch_product_id !== productId,
    );

    setItems(updatedItems);
    saveCartItems(branchId, updatedItems);
    setCouponResult(null);
    setError("");
  }

  async function handleApplyCoupon() {
    const token = sessionStorage.getItem("access_token");

    if (!token) {
      navigate("/login");
      return;
    }

    if (!couponCode.trim()) {
      setError("Lütfen bir kupon kodu giriniz.");
      return;
    }

    if (items.length === 0) {
      setError("Sepetinde ürün bulunmuyor.");
      return;
    }

    setIsValidating(true);
    setError("");
    setCouponResult(null);

    try {
      const result = await validateCoupon(
        branchId,
        couponCode.trim(),
        items.map((item) => ({
          productId: item.product_id,
          quantity: item.quantity,
        })),
        token,
      );

      setCouponResult(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Kupon doğrulanamadı.");
    } finally {
      setIsValidating(false);
    }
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
        couponResult?.isCoupon ? couponCode.trim() : undefined,
      );

      saveCartItems(branchId, []);
      setItems([]);
      setCouponResult(null);
      setCouponCode("");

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

  const finalTotal = couponResult ? couponResult.finalAmount : total;

  return (
    <div className="cart-page">
      <CustomerNav />

      <div className="cart-container">
        <div className="cart-heading">
          <h2>Sepetim</h2>
          <p>Siparişini gözden geçir, kahve keyfine hazırlan.</p>
        </div>

        {orderMessage ? (
          <div className="cart-success">
            <h3>☕ Siparişin alındı!</h3>
            <p>{orderMessage}</p>
          </div>
        ) : items.length === 0 ? (
          <div className="cart-empty">
            <h3>Sepetin şu an boş</h3>
            <p>
              Henüz sepetine ürün eklemedin. Menümüzü keşfedip favorilerini
              sepetine ekleyebilirsin.
            </p>
            <Link to="/menu" className="empty-menu-button">
              Menüyü keşfet
            </Link>
          </div>
        ) : (
          <div className="cart-layout">
            <section className="cart-items-panel">
              <h3 className="cart-panel-title">
                Sepetindeki Ürünler ({items.length})
              </h3>

              {items.map((item) => (
                <div className="cart-item" key={item.branch_product_id}>
                  <div className="cart-item-info">
                    <h4 className="cart-item-name">{item.name}</h4>
                    <p className="cart-item-price">
                      {item.price.toFixed(2)} TL / adet
                    </p>
                  </div>

                  <div className="cart-item-controls">
                    <div className="quantity-control">
                      <button
                        className="quantity-button"
                        onClick={() =>
                          updateQuantity(item.branch_product_id, -1)
                        }
                        aria-label="Adedi azalt"
                      >
                        −
                      </button>

                      <span className="quantity-number">{item.quantity}</span>

                      <button
                        className="quantity-button"
                        onClick={() =>
                          updateQuantity(item.branch_product_id, 1)
                        }
                        aria-label="Adedi artır"
                      >
                        +
                      </button>
                    </div>

                    <button
                      className="remove-button"
                      onClick={() => removeItem(item.branch_product_id)}
                    >
                      Ürünü kaldır
                    </button>
                  </div>
                </div>
              ))}
            </section>

            <aside className="cart-summary">
              <h3 className="cart-panel-title">Sipariş Özeti</h3>

              <div className="coupon-section">
                <h4>İndirim Kuponu</h4>

                <div className="coupon-input-row">
                  <input
                    className="coupon-input"
                    type="text"
                    placeholder="Kupon kodunu gir"
                    value={couponCode}
                    onChange={(event) => {
                      setCouponCode(event.target.value);
                      setCouponResult(null);
                      setError("");
                    }}
                  />

                  <button
                    className="coupon-button"
                    type="button"
                    onClick={handleApplyCoupon}
                    disabled={isValidating || items.length === 0}
                  >
                    {isValidating ? "Kontrol..." : "Uygula"}
                  </button>
                </div>

                {couponResult && (
                  <div className="coupon-success">
                    <strong>✓ Kupon uygulandı!</strong>
                    <br />
                    {couponResult.appliedCampaign?.title}
                    <br />
                    İndirim: {couponResult.discountAmount.toFixed(2)} TL
                  </div>
                )}
              </div>

              <div className="summary-line">
                <span>Ara toplam</span>
                <span>{total.toFixed(2)} TL</span>
              </div>

              {couponResult && (
                <div className="summary-line summary-discount">
                  <span>Kupon indirimi</span>
                  <span>-{couponResult.discountAmount.toFixed(2)} TL</span>
                </div>
              )}

              <hr className="summary-divider" />

              <div className="summary-total">
                <span>Toplam</span>
                <span>{finalTotal.toFixed(2)} TL</span>
              </div>

              {error && <div className="cart-error">{error}</div>}

              <button
                className="checkout-button"
                type="button"
                onClick={handleCheckout}
                disabled={isSubmitting || items.length === 0}
              >
                {isSubmitting ? "Sipariş oluşturuluyor..." : "Siparişi Tamamla"}
              </button>

              <p className="summary-note">
                Siparişini tamamlayarak kahve keyfine bir adım daha yaklaş!
              </p>
            </aside>
          </div>
        )}
      </div>
    </div>
  );
}

export default Cart;
