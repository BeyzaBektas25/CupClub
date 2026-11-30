import { Link } from "react-router-dom";
import { useEffect, useRef, useState } from "react";
import { getCampaigns, type Campaign } from "../../services/campaigns";
import { getBranchMenu, type BranchProduct } from "../../services/products";
import "./CustomerHome.css";
import cupclubLogo from "../../assets/cupclub.logo.jpeg";
import CustomerNav from "../../components/CustomerNav";

function CustomerHome() {
  const selectedBranchName = sessionStorage.getItem("selectedBranchName");

  const [products, setProducts] = useState<BranchProduct[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const campaignSliderRef = useRef<HTMLDivElement>(null);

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
      <CustomerNav />
      <main>
        <section className="welcome-section">
          <div className="welcome-content">
            <span className="eyebrow">CUPCLUB'A HOŞ GELDİN</span>
            <h1>
              Kahve molanın
              <br />
              en güzel hali.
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
            <span>☕</span>
            <p>Bir fincan mutluluk</p>
          </div>
        </section>

        <section className="branch-section">
          <div>
            <span className="section-label">SENİN ŞUBEN</span>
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

          {products.length === 0 ? (
            <p>Şu anda bu şubede görüntülenebilecek ürün bulunmuyor.</p>
          ) : (
            <div className="product-grid">
              {products.slice(0, 4).map((item) => (
                <article className="product-card" key={item.id}>
                  <div className="product-placeholder">☕</div>
                  <div className="product-info">
                    <h3>{item.product.name}</h3>
                    <p>{item.product.description}</p>
                    <strong>{Number(item.price).toFixed(2)} TL</strong>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        <section className="loyalty-banner">
          <div>
            <span className="section-label">CUPCLUB AYRICALIĞI</span>
            <h2>Her kahvede biraz daha ödüle yakınsın!</h2>
            <p>Puanlarını biriktir, favori ödüllerini kazan.</p>
          </div>
          <Link to="/loyalty" className="primary-button">
            Sadakat Kulübüne Git
          </Link>
        </section>
      </main>

      <footer className="customer-footer">
        <img src={cupclubLogo} alt="CupClub" />
        <p>Her fincanda biraz mutluluk. ♡</p>
      </footer>
    </div>
  );
}

export default CustomerHome;
