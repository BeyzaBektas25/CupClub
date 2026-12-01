import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { getCurrentUser } from "../../services/auth";
import {
  getBranchOrders,
  updateOrderStatus,
  type Order,
} from "../../services/orders";
import "./BranchOrders.css";
import { UserRound, LogOut } from "lucide-react";
import cupclubLogo from "../../assets/cupclub.logo.jpeg";

function getStatusLabel(status: string) {
  const labels: Record<string, string> = {
    Pending: "Bekliyor",
    Accepted: "Kabul Edildi",
    Preparing: "Hazırlanıyor",
    Ready: "Hazır",
    Delivered: "Teslim Edildi",
  };

  return labels[status] ?? status;
}

function BranchOrders() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [branchId, setBranchId] = useState<number | null>(null);
  const [updatingOrderId, setUpdatingOrderId] = useState<number | null>(null);
  const [orderView, setOrderView] = useState<"active" | "completed">("active");
  const [showOrderMenu, setShowOrderMenu] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const navigate = useNavigate();
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

  function handleLogout() {
    sessionStorage.removeItem("access_token");
    sessionStorage.removeItem("selectedBranchName");
    navigate("/login");
  }

  async function handleStatusUpdate(orderId: number, newStatus: string) {
    console.log(
      "Sipariş durumu:",
      orders.map((order) => order.status),
    );
    try {
      const token = sessionStorage.getItem("access_token");

      if (!token || branchId === null) {
        throw new Error("Oturum veya şube bilgisi bulunamadı.");
      }

      setUpdatingOrderId(orderId);
      setError("");

      await updateOrderStatus(orderId, branchId, newStatus, token);

      const updatedOrders = await getBranchOrders(branchId, token);
      setOrders(updatedOrders);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Sipariş durumu güncellenemedi.",
      );
    } finally {
      setUpdatingOrderId(null);
    }
  }

  useEffect(() => {
    let cancelled = false;

    async function loadOrders() {
      try {
        const token = sessionStorage.getItem("access_token");

        if (!token) {
          throw new Error("Oturum bulunamadı. Lütfen tekrar giriş yapın.");
        }

        const profile = await getCurrentUser(token);
        console.log("Personel profili:", profile);

        if (profile.branchId === null) {
          throw new Error("Kullanıcının bağlı olduğu şube bulunamadı.");
        }

        if (cancelled) return;

        setBranchId(profile.branchId);

        const branchOrders = await getBranchOrders(profile.branchId, token);

        if (!cancelled) {
          setOrders(branchOrders);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Siparişler yüklenemedi.",
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadOrders();

    const intervalId = window.setInterval(() => {
      loadOrders();
    }, 10000);

    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
    };
  }, []);

  const activeOrders = orders.filter((order) => order.status !== "Delivered");

  const completedOrders = orders.filter(
    (order) => order.status === "Delivered",
  );

  const renderOrderCard = (order: Order) => (
    <article className="branch-order-card" key={order.id}>
      <div className="branch-order-header">
        <div>
          <span className="branch-order-label">Sipariş</span>
          <h2>{order.order_number}</h2>
        </div>

        <span className={`order-status status-${order.status.toLowerCase()}`}>
          {getStatusLabel(order.status)}
        </span>
      </div>

      <div className="branch-order-details">
        <div>
          <span>Toplam Tutar</span>
          <strong>
            {Number(order.final_amount ?? order.total_amount).toFixed(2)} TL
          </strong>
        </div>

        <div>
          <span>Sipariş Tarihi</span>
          <strong>{new Date(order.created_at).toLocaleString("tr-TR")}</strong>
        </div>
      </div>

      <div className="branch-order-products">
        <h3>Sipariş Ürünleri</h3>

        {order.items.map((item) => (
          <div className="branch-order-product" key={item.id}>
            <span>{item.product?.name ?? "Ürün bilgisi yok"}</span>
            <span>{item.quantity} adet</span>
            <strong>{Number(item.unit_price).toFixed(2)} TL</strong>
          </div>
        ))}
      </div>

      {order.status !== "Delivered" && (
        <div className="branch-order-footer">
          {order.status === "Pending" && (
            <button
              className="order-action-button"
              onClick={() => handleStatusUpdate(order.id, "Accepted")}
              disabled={updatingOrderId === order.id}
            >
              {updatingOrderId === order.id ? "Güncelleniyor..." : "Kabul Et"}
            </button>
          )}

          {order.status === "Accepted" && (
            <button
              className="order-action-button"
              onClick={() => handleStatusUpdate(order.id, "Preparing")}
              disabled={updatingOrderId === order.id}
            >
              {updatingOrderId === order.id
                ? "Güncelleniyor..."
                : "Hazırlamaya Başla"}
            </button>
          )}

          {order.status === "Preparing" && (
            <button
              className="order-action-button"
              onClick={() => handleStatusUpdate(order.id, "Ready")}
              disabled={updatingOrderId === order.id}
            >
              {updatingOrderId === order.id ? "Güncelleniyor..." : "Hazır"}
            </button>
          )}

          {order.status === "Ready" && (
            <button
              className="order-action-button"
              onClick={() => handleStatusUpdate(order.id, "Delivered")}
              disabled={updatingOrderId === order.id}
            >
              {updatingOrderId === order.id
                ? "Güncelleniyor..."
                : "Teslim Edildi"}
            </button>
          )}
        </div>
      )}
    </article>
  );

  if (loading) {
    return (
      <div className="branch-orders-page">
        <p className="branch-orders-loading">Siparişler yükleniyor...</p>
      </div>
    );
  }

  return (
    <div className="branch-orders-page">
      <div className="branch-orders-container">
        <header className="branch-orders-header">
          <div>
            <img
              src={cupclubLogo}
              alt="CupClub Logo"
              className="branch-orders-logo"
            />
            <h1>Şube Siparişleri</h1>
            <p>Şubenize gelen siparişleri buradan yönetebilirsiniz.</p>
          </div>

          <div className="branch-orders-header-right">
            <div className="branch-info">
              <span>Şube No</span>
              <strong>{branchId}</strong>
            </div>

            <div className="staff-profile">
              <button
                className="staff-profile-button"
                onClick={() => setShowProfileMenu(!showProfileMenu)}
              >
                <span className="staff-profile-icon">♙</span>
                <span>Hesap İşlemleri</span>
                <span>{showProfileMenu ? "⌄" : "›"}</span>
              </button>

              {showProfileMenu && (
                <div className="staff-profile-menu">
                  <button
                    className="staff-menu-item"
                    style={{ color: "#65432f" }}
                    onClick={() => {
                      setShowProfileMenu(false);
                      navigate("/branch/profile");
                    }}
                  >
                    <UserRound size={18} strokeWidth={2.2} color="#65432f" />
                    Profilim
                  </button>

                  <button
                    className="staff-logout-button"
                    onClick={() => {
                      setShowProfileMenu(false);
                      setShowLogoutConfirm(true);
                    }}
                  >
                    <LogOut size={18} strokeWidth={1.8} />
                    Çıkış Yap
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>
        <div className="branch-orders-actions">
          <Link to="/branch/rewards" className="branch-rewards-link">
            Müşteri Ödül QR Kodunu Doğrula
          </Link>
        </div>

        {error && <p className="branch-orders-error">Hata: {error}</p>}

        {orders.length === 0 ? (
          <div className="branch-orders-empty">
            <span>☕</span>
            <h2>Henüz sipariş yok</h2>
            <p>Bu şubeye henüz gelen bir sipariş bulunmuyor.</p>
          </div>
        ) : (
          <>
            <div className="branch-orders-section">
              <div className="branch-orders-section-header">
                <div className="order-view-dropdown">
                  <div className="order-view-dropdown">
                    <button
                      className="order-view-trigger"
                      onClick={() => setShowOrderMenu(!showOrderMenu)}
                    >
                      <span
                        className={`order-view-arrow ${showOrderMenu ? "open" : ""}`}
                      >
                        ›
                      </span>
                      {orderView === "active"
                        ? "Aktif Siparişler"
                        : "Geçmiş Siparişler"}
                    </button>

                    {showOrderMenu && (
                      <div className="order-view-menu">
                        {/* Mevcut iki seçenek butonun burada kalacak. */}
                      </div>
                    )}
                  </div>

                  {showOrderMenu && (
                    <div className="order-view-menu">
                      <button
                        className={orderView === "active" ? "selected" : ""}
                        onClick={() => {
                          setOrderView("active");
                          setShowOrderMenu(false);
                        }}
                      >
                        Aktif Siparişler
                      </button>

                      <button
                        className={orderView === "completed" ? "selected" : ""}
                        onClick={() => {
                          setOrderView("completed");
                          setShowOrderMenu(false);
                        }}
                      >
                        Geçmiş Siparişler
                      </button>
                    </div>
                  )}
                </div>

                <span>
                  {orderView === "active"
                    ? `${activeOrders.length} sipariş`
                    : `${completedOrders.length} sipariş`}
                </span>
              </div>

              {orderView === "active" ? (
                activeOrders.length === 0 ? (
                  <div className="branch-orders-empty">
                    <span>☕</span>
                    <h2>Aktif sipariş bulunmuyor</h2>
                    <p>Yeni siparişler burada görüntülenecek.</p>
                  </div>
                ) : (
                  <div className="branch-orders-list">
                    {activeOrders.map(renderOrderCard)}
                  </div>
                )
              ) : completedOrders.length === 0 ? (
                <div className="branch-orders-empty">
                  <span>📋</span>
                  <h2>Henüz teslim edilmiş sipariş yok</h2>
                  <p>Teslim edilen siparişler burada görüntülenecek.</p>
                </div>
              ) : (
                <div className="branch-orders-list">
                  {completedOrders.map(renderOrderCard)}
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {showLogoutConfirm && (
        <div className="logout-confirm-overlay">
          <div className="logout-confirm-box">
            <h2>Çıkış Yap</h2>

            <p>Çıkış yapmak istediğinize emin misiniz?</p>

            <div className="logout-confirm-actions">
              <button
                className="logout-cancel-button"
                onClick={() => setShowLogoutConfirm(false)}
              >
                İptal
              </button>

              <button className="logout-confirm-button" onClick={handleLogout}>
                Çıkış Yap
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default BranchOrders;
