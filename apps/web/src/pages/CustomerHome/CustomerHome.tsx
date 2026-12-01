import { Link, useNavigate } from "react-router-dom";
import { useEffect, useRef, useState } from "react";
import { getCampaigns, type Campaign } from "../../services/campaigns";
import { getBranchMenu, type BranchProduct } from "../../services/products";
import { addToCart } from "../../services/cart";
import { getCurrentUser } from "../../services/auth";
import "./CustomerHome.css";
import cupclubLogo from "../../assets/cupclub.logo.jpeg";
import CustomerNav from "../../components/CustomerNav";
import { getProductImage } from "../../utils/productImages";

function CustomerHome() {
  const navigate = useNavigate();
  const selectedBranchName = sessionStorage.getItem("selectedBranchName");

  const [products, setProducts] = useState<BranchProduct[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [favoriteIds, setFavoriteIds] = useState<number[]>(() => {
    const savedFavorites = localStorage.getItem("cupclub_favorites");
    return savedFavorites ? JSON.parse(savedFavorites) : [];
  });
  const campaignSliderRef = useRef<HTMLDivElement>(null);
  const popularSliderRef = useRef<HTMLDivElement>(null);
  const popularProductNames = [
    "Brownie",
    "Strawberry Matcha Latte",
    "Pumpkin Spice Latte",
    "Çilekli Muzlu Waffle",
    "San Sebastian Cheesecake",
    "Çilekli Milkshake",
  ];

  const popularProducts = popularProductNames
    .map((name) =>
      products.find(
        (item) =>
          item.product.name.toLocaleLowerCase("tr-TR") ===
          name.toLocaleLowerCase("tr-TR"),
      ),
    )
    .filter((item): item is BranchProduct => item !== undefined);

  const [toast, setToast] = useState<{
    message: string;
    type: "success" | "error";
  } | null>(null);

  const toastTimerRef = useRef<number | null>(null);

  function showToast(message: string, type: "success" | "error") {
    setToast({ message, type });

    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }

    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 3000);
  }

  function toggleFavorite(productId: number) {
    setFavoriteIds((previous) =>
      previous.includes(productId)
        ? previous.filter((id) => id !== productId)
        : [...previous, productId],
    );
  }

  async function handleAddToCart(item: BranchProduct) {
    const token = sessionStorage.getItem("access_token");

    if (!token) {
      navigate("/login");
      return;
    }

    try {
      const profile = await getCurrentUser(token);

      if (!profile.roles.includes("CUSTOMER")) {
        showToast(
          "Sepeti kullanmak için müşteri hesabıyla giriş yapmalısın.",
          "error",
        );
        return;
      }

      const branchId = Number(sessionStorage.getItem("selectedBranchId"));

      addToCart({
        branch_product_id: item.id,
        branch_id: branchId,
        product_id: item.product_id,
        name: item.product.name,
        price: Number(item.price),
      });

      showToast("Ürün sepetine eklendi! ♡", "success");
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Ürün sepete eklenemedi.",
        "error",
      );
    }
  }

  useEffect(() => {
    localStorage.setItem("cupclub_favorites", JSON.stringify(favoriteIds));
  }, [favoriteIds]);

  useEffect(() => {
    async function fetchCampaigns() {
      try {
        const data = await getCampaigns();
        const now = new Date();

        const activeCampaigns = data.filter(
          (campaign) =>
            campaign.is_active &&
            new Date(campaign.start_date) <= now &&
            new Date(campaign.end_date) >= now,
        );

        setCampaigns(activeCampaigns);
      } catch (error) {
        console.error("Kampanyalar yüklenemedi:", error);
      }
    }

    fetchCampaigns();
  }, []);

  useEffect(() => {
    async function fetchProducts() {
      const branchId = sessionStorage.getItem("selectedBranchId");
      if (!branchId) return;

      try {
        const data = await getBranchMenu(Number(branchId));

        const availableProducts = data.filter(
          (item) => item.is_in_stock && item.product.is_active,
        );

        setProducts(availableProducts);
      } catch (error) {
        console.error("Ürünler yüklenemedi:", error);
      }
    }

    fetchProducts();
  }, []);

  return (
    <div className="customer-home">
      {toast && (
        <div className={`cupclub-toast ${toast.type}`}>
          <span className="cupclub-toast-icon">
            {toast.type === "success" ? "✓" : "!"}
          </span>
          <span>{toast.message}</span>
        </div>
      )}
      <CustomerNav />
      <main>
        <section className="welcome-section">
          <div className="welcome-content">
            <span className="eyebrow">CUPCLUB'A HOŞ GELDİN</span>
            <h1>
              Kahvenin
              <br />
              en tatlı hali ♡
            </h1>
            <p>
              Sevdiğin lezzetleri keşfet, favori kahveni seç ve CupClub
              ayrıcalıklarının tadını çıkar.
            </p>
            <Link to="/menu" className="primary-button">
              Menüyü Keşfet
            </Link>
          </div>

          <div className="welcome-decoration">
            <img src={cupclubLogo} alt="CupClub" />
          </div>
        </section>

        <section className="branch-section">
          <div>
            <span className="section-label">MEVCUT ŞUBEN</span>
            <h2>{selectedBranchName || "Henüz şube seçilmedi"}</h2>
            <p>
              {selectedBranchName
                ? "Siparişlerini bu şubeden oluşturabilirsin."
                : "Sana en yakın CupClub şubesini seç."}
            </p>
          </div>

          <Link to="/branches" className="secondary-button">
            {selectedBranchName ? "Şubeyi Değiştir" : "Şube Seç"}
          </Link>
        </section>

        <section className="campaign-section">
          <div className="section-heading">
            <div>
              <span className="section-label">SANA ÖZEL FIRSATLAR</span>
              <h2>Günün Kampanyaları</h2>
            </div>
          </div>

          {campaigns.length === 0 ? (
            <p>Şu anda aktif kampanya bulunmuyor.</p>
          ) : (
            <div className="campaign-carousel">
              <button
                className="campaign-arrow"
                onClick={() =>
                  campaignSliderRef.current?.scrollBy({
                    left: -320,
                    behavior: "smooth",
                  })
                }
                aria-label="Önceki kampanyalar"
              >
                ‹
              </button>

              <div className="campaign-slider" ref={campaignSliderRef}>
                {campaigns.map((campaign) => (
                  <article className="campaign-card" key={campaign.id}>
                    <span className="campaign-icon">✦</span>
                    <h3>{campaign.title}</h3>
                    <p>{campaign.description}</p>
                    <span className="campaign-date">
                      Son gün:{" "}
                      {new Date(campaign.end_date).toLocaleDateString("tr-TR")}
                    </span>
                  </article>
                ))}
              </div>

              <button
                className="campaign-arrow"
                onClick={() =>
                  campaignSliderRef.current?.scrollBy({
                    left: 320,
                    behavior: "smooth",
                  })
                }
                aria-label="Sonraki kampanyalar"
              >
                ›
              </button>
            </div>
          )}
        </section>

        <section className="popular-section">
          <div className="section-heading">
            <div>
              <span className="section-label">CUPCLUB LEZZETLERİ</span>
              <h2>Popüler Ürünler</h2>
            </div>

            <Link to="/menu" className="text-link">
              Tüm menüyü gör →
            </Link>
          </div>

          {popularProducts.length === 0 ? (
            <p>Şu anda bu şubede görüntülenebilecek ürün bulunmuyor.</p>
          ) : (
            <div className="popular-carousel">
              <button
                className="popular-arrow"
                onClick={() =>
                  popularSliderRef.current?.scrollBy({
                    left: -280,
                    behavior: "smooth",
                  })
                }
                aria-label="Önceki ürünler"
              >
                ‹
              </button>

              <div className="popular-slider" ref={popularSliderRef}>
                {popularProducts.map((item) => (
                  <article
                    className="menu-product-card popular-card"
                    key={item.id}
                  >
                    <div className="menu-product-icon">
                      <button
                        className={`menu-favorite-button ${
                          favoriteIds.includes(item.id) ? "is-favorite" : ""
                        }`}
                        onClick={() => toggleFavorite(item.id)}
                        aria-label="Favorilere ekle veya çıkar"
                      >
                        {favoriteIds.includes(item.id) ? "♥" : "♡"}
                      </button>

                      {getProductImage(item.product.name) ? (
                        <img
                          className="menu-product-image"
                          src={getProductImage(item.product.name)}
                          alt={item.product.name}
                        />
                      ) : (
                        <span className="menu-product-placeholder">☕</span>
                      )}
                    </div>

                    <div className="menu-product-info">
                      <h2>{item.product.name}</h2>

                      <div className="menu-allergen-section">
                        <div className="menu-allergen-heading">
                          <span className="menu-allergen-icon">⚠</span>
                          <strong>Alerjen uyarısı</strong>
                        </div>

                        <p>
                          {item.product.allergens ||
                            "Alerjen bilgisi bulunmuyor."}
                        </p>
                      </div>
                    </div>

                    <div className="menu-product-bottom">
                      <strong>{Number(item.price).toFixed(2)} TL</strong>

                      <button onClick={() => handleAddToCart(item)}>
                        Sepete Ekle
                      </button>
                    </div>
                  </article>
                ))}
              </div>

              <button
                className="popular-arrow"
                onClick={() =>
                  popularSliderRef.current?.scrollBy({
                    left: 280,
                    behavior: "smooth",
                  })
                }
                aria-label="Sonraki ürünler"
              >
                ›
              </button>
            </div>
          )}
        </section>
      </main>

      <footer className="customer-footer">
        <img src={cupclubLogo} alt="CupClub" />
        <p>Kahvenin en tatlı hali ♡</p>
      </footer>
    </div>
  );
}

export default CustomerHome;
