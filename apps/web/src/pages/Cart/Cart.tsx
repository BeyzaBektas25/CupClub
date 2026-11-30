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
      <style>{`
        .cart-page {
          min-height: 100vh;
          background: #FCF5E9;
          color: #7A4A2F;
          padding: 35px 24px 60px;
          box-sizing: border-box;
          font-family: Arial, sans-serif;
        }

        .cart-container {
          max-width: 1120px;
          margin: 0 auto;
        }

        .cart-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          border-bottom: 1px solid #E9CCB4;
          padding-bottom: 22px;
          margin-bottom: 35px;
          gap: 15px;
        }

        .cart-logo {
          color: #7A4A2F;
          font-size: 30px;
          font-weight: 800;
          letter-spacing: 1px;
          margin: 0;
        }

        .cart-header-links {
          display: flex;
          align-items: center;
          gap: 10px;
          flex-wrap: wrap;
        }

        .cart-menu-link,
        .cart-profile-link {
          color: #7A4A2F;
          text-decoration: none;
          font-size: 14px;
          font-weight: 600;
          padding: 11px 16px;
          border: 1px solid #D59E6C;
          border-radius: 10px;
          transition: 0.2s;
          white-space: nowrap;
        }

        .cart-menu-link:hover,
        .cart-profile-link:hover {
          background: #7A4A2F;
          color: #FCF5E9;
        }

        .cart-heading {
          margin-bottom: 28px;
        }

        .cart-heading h2 {
          font-size: 32px;
          margin: 0 0 8px;
          color: #7A4A2F;
        }

        .cart-heading p {
          color: #92745E;
          margin: 0;
          font-size: 15px;
        }

        .cart-layout {
          display: grid;
          grid-template-columns: minmax(0, 1.7fr) minmax(300px, 1fr);
          gap: 28px;
          align-items: start;
        }

        .cart-items-panel,
        .cart-summary {
          background: #FFFFFF;
          border: 1px solid #E9CCB4;
          border-radius: 18px;
          padding: 25px;
          box-sizing: border-box;
        }

        .cart-panel-title {
          font-size: 20px;
          font-weight: 700;
          margin: 0 0 22px;
        }

        .cart-item {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 16px;
          padding: 19px 0;
          border-bottom: 1px solid #F0E3D5;
        }

        .cart-item:first-of-type {
          padding-top: 0;
        }

        .cart-item:last-child {
          border-bottom: none;
          padding-bottom: 0;
        }

        .cart-item-info {
          min-width: 0;
        }

        .cart-item-name {
          font-size: 17px;
          font-weight: 700;
          margin: 0 0 8px;
          color: #7A4A2F;
        }

        .cart-item-price {
          color: #92745E;
          font-size: 14px;
          margin: 0;
        }

        .cart-item-controls {
          display: flex;
          align-items: center;
          gap: 9px;
          flex-wrap: wrap;
          justify-content: flex-end;
        }

        .quantity-control {
          display: flex;
          align-items: center;
          gap: 12px;
          background: #FCF5E9;
          border-radius: 10px;
          padding: 5px 8px;
        }

        .quantity-button {
          border: none;
          background: #E9CCB4;
          color: #7A4A2F;
          width: 29px;
          height: 29px;
          border-radius: 8px;
          font-size: 18px;
          font-weight: 700;
          cursor: pointer;
        }

        .quantity-button:hover {
          background: #D59E6C;
        }

        .quantity-number {
          min-width: 16px;
          text-align: center;
          font-weight: 700;
        }

        .remove-button {
          background: transparent;
          border: none;
          color: #A65B4B;
          cursor: pointer;
          font-size: 13px;
          padding: 8px;
        }

        .remove-button:hover {
          text-decoration: underline;
        }

        .coupon-section {
          background: #FCF5E9;
          border-radius: 13px;
          padding: 18px;
          margin-bottom: 22px;
        }

        .coupon-section h4 {
          font-size: 16px;
          margin: 0 0 12px;
        }

        .coupon-input-row {
          display: flex;
          gap: 8px;
        }

        .coupon-input {
          min-width: 0;
          flex: 1;
          padding: 12px;
          border: 1px solid #E9CCB4;
          border-radius: 9px;
          background: #FFFFFF;
          color: #7A4A2F;
          font-size: 14px;
          outline: none;
          box-sizing: border-box;
        }

        .coupon-input:focus {
          border-color: #D59E6C;
        }

        .coupon-button {
          border: none;
          border-radius: 9px;
          background: #E9CCB4;
          color: #7A4A2F;
          padding: 0 16px;
          font-weight: 700;
          cursor: pointer;
          white-space: nowrap;
        }

        .coupon-button:hover {
          background: #D59E6C;
        }

        .coupon-button:disabled,
        .checkout-button:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }

        .coupon-success {
          margin-top: 13px;
          padding: 12px;
          border-radius: 9px;
          background: #F5E8DC;
          color: #7A4A2F;
          font-size: 13px;
          line-height: 1.6;
        }

        .summary-line {
          display: flex;
          justify-content: space-between;
          gap: 12px;
          font-size: 15px;
          margin: 16px 0;
          color: #80634F;
        }

        .summary-discount {
          color: #64804E;
        }

        .summary-divider {
          border: none;
          border-top: 1px solid #E9CCB4;
          margin: 20px 0;
        }

        .summary-total {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 12px;
          font-size: 20px;
          font-weight: 800;
          color: #7A4A2F;
          margin: 20px 0;
        }

        .checkout-button {
          width: 100%;
          border: none;
          border-radius: 11px;
          background: #7A4A2F;
          color: #FCF5E9;
          padding: 16px;
          font-size: 16px;
          font-weight: 700;
          cursor: pointer;
          transition: 0.2s;
        }

        .checkout-button:hover {
          background: #5F3825;
        }

        .summary-note {
          text-align: center;
          color: #A28A76;
          font-size: 12px;
          margin: 13px 0 0;
        }

        .cart-empty,
        .cart-success {
          background: #FFFFFF;
          border: 1px solid #E9CCB4;
          border-radius: 18px;
          padding: 45px 25px;
          text-align: center;
        }

        .cart-empty h3,
        .cart-success h3 {
          font-size: 23px;
          margin: 0 0 12px;
          color: #7A4A2F;
        }

        .cart-empty p,
        .cart-success p {
          color: #92745E;
          line-height: 1.6;
        }

        .cart-success {
          background: #F5E8DC;
          border-color: #D59E6C;
        }

        .cart-success h3 {
          color: #64804E;
        }

        .empty-menu-button {
          display: inline-block;
          margin-top: 15px;
          padding: 13px 23px;
          background: #7A4A2F;
          color: #FCF5E9;
          border-radius: 10px;
          text-decoration: none;
          font-weight: 700;
        }

        .empty-menu-button:hover {
          background: #5F3825;
        }

        .cart-error {
          background: #FCE8E4;
          color: #A13E32;
          padding: 12px 14px;
          border-radius: 9px;
          font-size: 14px;
          margin: 15px 0;
        }

        @media (max-width: 760px) {
          .cart-page {
            padding: 22px 15px 40px;
          }

          .cart-header {
            margin-bottom: 27px;
          }

          .cart-logo {
            font-size: 25px;
          }

          .cart-heading h2 {
            font-size: 27px;
          }

          .cart-layout {
            grid-template-columns: 1fr;
          }

          .cart-items-panel,
          .cart-summary {
            padding: 19px;
          }
        }

        @media (max-width: 480px) {
          .cart-header {
            align-items: flex-start;
            flex-direction: column;
          }

          .cart-item {
            align-items: flex-start;
            flex-direction: column;
          }

          .cart-item-controls {
            width: 100%;
            justify-content: space-between;
          }

          .coupon-input-row {
            flex-direction: column;
          }

          .coupon-button {
            padding: 12px;
          }

          .cart-menu-link,
          .cart-profile-link {
            font-size: 13px;
            padding: 9px 11px;
          }
        }
      `}</style>

      <div className="cart-container">
        <CustomerNav />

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
