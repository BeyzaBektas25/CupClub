
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getCurrentUser } from "../../services/auth";
import {
  getLoyaltyAccount,
  type LoyaltyResponse,
} from "../../services/loyalty";
import {
  getBranchMenu,
  type BranchProduct,
} from "../../services/products";
import { addToCart } from "../../services/cart";
import CustomerNav from "../../components/CustomerNav";
import "./Loyalty.css";

const rewards = [
  { name: "Türk Kahvesi", points: 100 },
  { name: "Filtre Kahve", points: 100 },
  { name: "Espresso", points: 100 },
  { name: "Iced Americano", points: 150 },
  { name: "Elmalı Kurabiye", points: 150 },
  { name: "Brownie", points: 200 },
  { name: "Vişneli Brownie", points: 200 },
  { name: "Iced Latte", points: 200 },
  { name: "Iced Mocha", points: 200 },
];

function Loyalty() {
  const [loyalty, setLoyalty] = useState<LoyaltyResponse | null>(null);
  const [products, setProducts] = useState<BranchProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const token = sessionStorage.getItem("access_token");

  useEffect(() => {
    async function loadPage() {
      if (!token) {
        setError("Sadakat hesabını görüntülemek için giriş yapmalısın.");
        setLoading(false);
        return;
      }

      const branchId = Number(sessionStorage.getItem("selectedBranchId"));

      if (!branchId) {
        setError("Önce bir şube seçmelisin.");
        setLoading(false);
        return;
      }

      try {
        const profile = await getCurrentUser(token);

        if (!profile.roles.includes("CUSTOMER")) {
          setError("Bu sayfa yalnızca müşteriler içindir.");
          return;
        }

        const [loyaltyData, menuData] = await Promise.all([
          getLoyaltyAccount(profile.user.id, token),
          getBranchMenu(branchId),
        ]);

        setLoyalty(loyaltyData);
        setProducts(
          menuData.filter(
            (item) => item.is_in_stock && item.product.is_active,
          ),
        );
      } catch (err) {
        setError(err instanceof Error ? err.message : "Sayfa yüklenemedi.");
      } finally {
        setLoading(false);
      }
    }

    loadPage();
  }, [token]);

  function findRewardProduct(rewardName: string) {
    return products.find(
      (item) =>
        item.product.name.trim().toLocaleLowerCase("tr-TR") ===
        rewardName.trim().toLocaleLowerCase("tr-TR"),
    );
  }

  function handleAddReward(rewardName: string, points: number) {
    const branchId = Number(sessionStorage.getItem("selectedBranchId"));
    const product = findRewardProduct(rewardName);

    if (!product) {
      setMessage(`${rewardName} bu şubenin menüsünde bulunamadı.`);
      return;
    }

    if (!loyalty || loyalty.account.total_points < points) {
      setMessage("Bu ödülü almak için yeterli puanın bulunmuyor.");
      return;
    }

    addToCart({
      branch_product_id: product.id,
      branch_id: branchId,
      product_id: product.product_id,
      name: `${product.product.name} (Puan Ödülü)`,
      price: 0,
    });

    setMessage(`${rewardName} ücretsiz olarak sepetine eklendi.`);
  }

  if (loading) {
    return <p>Sadakat hesabın yükleniyor...</p>;
  }

  if (error && !loyalty) {
    return (
      <div className="loyalty-message">
        <p>{error}</p>
        <Link to="/login">Giriş sayfasına dön</Link>
      </div>
    );
  }

  if (!loyalty) {
    return <p className="loyalty-message">Sadakat hesabı bulunamadı.</p>;
  }

  return (
    <div className="loyalty-page">
      <CustomerNav />

      <main className="loyalty-content">
        <h1 className="loyalty-title">Sadakat Kulübüm</h1>

        <section className="loyalty-summary">
          <div className="loyalty-star">★</div>
          <p>Toplam Puanım</p>
          <strong>{loyalty.account.total_points}</strong>

          <div className="loyalty-stamp">
            <span>🎟</span>
            <p>
              Damga kartım: {loyalty.account.current_stamps}/10
            </p>
          </div>
        </section>

        <section className="loyalty-rewards-section">
          <h2>Puanlarımla Ödüllerim</h2>
          <p className="loyalty-description">
            Puanlarını kullanarak istediğin ödülü sepetine ekle.
          </p>

          <div className="loyalty-reward-list">
            {rewards.map((reward) => {
              const product = findRewardProduct(reward.name);
              const canAfford =
                loyalty.account.total_points >= reward.points;

              return (
                <article
                  className="loyalty-reward-card"
                  key={reward.name}
                >
                  <div className="loyalty-reward-image">
                    {product?.product.image_url ? (
                      <img
                        src={product.product.image_url}
                        alt={reward.name}
                      />
                    ) : (
                      <span>☕</span>
                    )}
                  </div>

                  <div className="loyalty-reward-info">
                    <h3>{reward.name}</h3>

                    <div className="loyalty-reward-points">
                      <span>★</span>
                      <strong>{reward.points} puan</strong>
                    </div>

                    {product?.product.allergens && (
                      <p className="loyalty-allergen">
                        ⚠ Alerjen Uyarısı: {product.product.allergens}
                      </p>
                    )}

                    {product && (
                      <p className="loyalty-reward-price">
                        <s>{Number(product.price).toFixed(2)} TL</s>
                        <strong>0,00 TL</strong>
                      </p>
                    )}

                    {!product && (
                      <p className="loyalty-unavailable">
                        Bu şubede bulunmuyor
                      </p>
                    )}
                  </div>

                  <button
                    className="loyalty-add-button"
                    type="button"
                    disabled={!canAfford || !product}
                    onClick={() =>
                      handleAddReward(reward.name, reward.points)
                    }
                  >
                    Sepete ekle
                  </button>
                </article>
              );
            })}
          </div>
        </section>

        <section className="loyalty-qr-section">
          <h2>▦ QR Kod ile Ödülünü Al</h2>
          <p>
            10 damganı tamamla, Türk kahvesi ödülünü kazan ve QR kodunu
            şubedeki görevliye göster.
          </p>

          <div className="loyalty-qr-box">
            <label htmlFor="stamp-reward">Almak istediğin ödül</label>

            <select id="stamp-reward" disabled>
              <option>Türk Kahvesi - 10 Damga</option>
            </select>

            <p>
              Mevcut Damgan: {loyalty.account.current_stamps}/10
            </p>

            <button
              type="button"
              disabled={loyalty.account.current_stamps < 10}
              onClick={() =>
                setMessage(
                  "Damga ödülü QR işlemini sonraki adımda bağlayacağız.",
                )
              }
            >
              ▦ QR Kod Oluştur
            </button>
          </div>
        </section>

        {message && (
          <p className="loyalty-feedback">{message}</p>
        )}

      </main>
    </div>
  );
}

export default Loyalty;
