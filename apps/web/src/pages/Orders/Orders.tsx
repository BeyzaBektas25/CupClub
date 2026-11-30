import { useEffect, useState } from "react";
import { getMyOrders, type Order } from "../../services/orders";
import CustomerNav from "../../components/CustomerNav";
import "./Orders.css";

const statusLabels: Record<string, string> = {
  Pending: "Onay Bekliyor",
  Accepted: "Sipariş Onaylandı",
  Preparing: "Hazırlanıyor",
  Ready: "Teslim Almaya Hazır",
  Delivered: "Teslim Edildi",
  Cancelled: "İptal Edildi",
  Canceled: "İptal Edildi",
};

const statusSteps = [
  { value: "Pending", label: "Sipariş Alındı" },
  { value: "Accepted", label: "Sipariş Onaylandı" },
  { value: "Preparing", label: "Hazırlanıyor" },
  { value: "Ready", label: "Teslim Almaya Hazır" },
  { value: "Delivered", label: "Teslim Edildi" },
];

function Orders() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [currentOpen, setCurrentOpen] = useState(true);
  const [pastOpen, setPastOpen] = useState(false);
  const [trackingOrderId, setTrackingOrderId] = useState<number | null>(null);

  useEffect(() => {
    const token = sessionStorage.getItem("access_token");

    if (!token) {
      setError("Siparişlerini görmek için giriş yapmalısın.");
      setLoading(false);
      return;
    }

    let cancelled = false;

    async function loadOrders() {
      try {
        const data = await getMyOrders(token!);

        if (!cancelled) {
          setOrders(data);
          setError("");
        }
      } catch {
        if (!cancelled) {
          setError("Siparişler yüklenirken bir hata oluştu.");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadOrders();

    const interval = window.setInterval(loadOrders, 15000);

    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, []);

  const pastStatuses = ["Delivered", "Cancelled", "Canceled"];

  const currentOrders = orders.filter(
    (order) => !pastStatuses.includes(order.status),
  );

  const pastOrders = orders.filter((order) =>
    pastStatuses.includes(order.status),
  );

  function formatPrice(amount: number | string) {
    return Number(amount).toLocaleString("tr-TR", {
      style: "currency",
      currency: "TRY",
    });
  }

  function formatDate(date: string) {
    return new Date(date).toLocaleString("tr-TR", {
      day: "2-digit",
      month: "long",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  function getStatusClass(status: string) {
    if (status === "Delivered") return "delivered";
    if (status === "Cancelled" || status === "Canceled") return "cancelled";
    if (status === "Pending") return "pending";
    if (status === "Ready") return "ready";
    return "in-progress";
  }

  function getTrackingStep(status: string) {
    return statusSteps.findIndex((step) => step.value === status);
  }

  function renderOrderCard(order: Order, isPast: boolean) {
    const trackingStep = getTrackingStep(order.status);
    const isCancelled =
      order.status === "Cancelled" || order.status === "Canceled";

    return (
      <article className="order-card" key={order.id}>
        <div className="order-card-header">
          <div className="order-main-info">
            <h3>Sipariş #{order.order_number}</h3>
            <p>▦ {formatDate(order.created_at)}</p>
            <p>▣ Şube No: {order.branch_id}</p>
          </div>

          <span className={`order-status ${getStatusClass(order.status)}`}>
            {statusLabels[order.status] ?? order.status}
          </span>
        </div>

        <div className="order-divider" />

        <div className="order-products">
          {order.items?.map((item) => (
            <div className="order-product" key={item.id}>
              <span>{item.product?.name ?? "Ürün bilgisi yok"}</span>
              <span>× {item.quantity}</span>
            </div>
          ))}
        </div>

        <div className="order-divider" />

        <div className="order-total">
          <strong>Sipariş Tutarı</strong>
          <strong>{formatPrice(order.final_amount)}</strong>
        </div>

        {!isPast && (
          <>
            <div className="order-actions">
              <button
                className="track-order-button"
                onClick={() =>
                  setTrackingOrderId(
                    trackingOrderId === order.id ? null : order.id,
                  )
                }
              >
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z" />
                  <circle cx="12" cy="10" r="2.5" />
                </svg>
                {trackingOrderId === order.id
                  ? "Takibi Kapat"
                  : "Siparişini Takip Et"}
              </button>

              <button
                className="cancel-order-button"
                disabled
                title="Sipariş iptal işlemi henüz kullanıma açılmadı."
              >
                <span>⊗</span>
                İptal Et
              </button>
            </div>

            {trackingOrderId === order.id && (
              <div className="order-tracking">
                <h4>Sipariş Durumu</h4>

                {isCancelled ? (
                  <p className="tracking-cancelled">Sipariş iptal edildi.</p>
                ) : (
                  <div className="tracking-steps">
                    {statusSteps.map((step, index) => (
                      <div
                        className={`tracking-step ${
                          trackingStep >= index ? "completed" : ""
                        }`}
                        key={step.value}
                      >
                        <span className="tracking-dot">
                          {trackingStep >= index ? "✓" : ""}
                        </span>
                        <span>{step.label}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </article>
    );
  }

  return (
    <div className="orders-page">
      <CustomerNav />

      <main className="orders-container">
        <h1>Siparişlerim</h1>

        {loading && (
          <p className="orders-message">Siparişlerin yükleniyor...</p>
        )}

        {!loading && error && <p className="orders-message error">{error}</p>}

        {!loading && !error && (
          <>
            <section className="orders-section">
              <button
                className="orders-section-title"
                onClick={() => setCurrentOpen(!currentOpen)}
                aria-expanded={currentOpen}
              >
                <span>Güncel Siparişlerim ({currentOrders.length})</span>
                <span>{currentOpen ? "−" : "+"}</span>
              </button>

              {currentOpen && (
                <div className="orders-section-content">
                  {currentOrders.length === 0 ? (
                    <p className="orders-message">
                      Şu anda güncel bir siparişin bulunmuyor.
                    </p>
                  ) : (
                    currentOrders.map((order) => renderOrderCard(order, false))
                  )}
                </div>
              )}
            </section>

            <section className="orders-section">
              <button
                className="orders-section-title"
                onClick={() => setPastOpen(!pastOpen)}
                aria-expanded={pastOpen}
              >
                <span>Geçmiş Siparişlerim ({pastOrders.length})</span>
                <span>{pastOpen ? "−" : "+"}</span>
              </button>

              {pastOpen && (
                <div className="orders-section-content">
                  {pastOrders.length === 0 ? (
                    <p className="orders-message">
                      Henüz geçmiş siparişin bulunmuyor.
                    </p>
                  ) : (
                    pastOrders.map((order) => renderOrderCard(order, true))
                  )}
                </div>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  );
}

export default Orders;
