import { Link } from "react-router-dom";
import { useEffect, useState } from "react";
import { getCampaigns, type Campaign } from "../../services/campaigns";
import { getBranchMenu, type BranchProduct } from "../../services/products";

function CustomerHome() {
  const selectedBranchName = sessionStorage.getItem("selectedBranchName");
  const [products, setProducts] = useState<BranchProduct[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);

  useEffect(() => {
    async function fetchCampaigns() {
      try {
        const data = await getCampaigns();

        const now = new Date();

        const activeCampaigns = data.filter((campaign) => {
          return (
            campaign.is_active &&
            new Date(campaign.start_date) <= now &&
            new Date(campaign.end_date) >= now
          );
        });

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

      if (!branchId) {
        return;
      }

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
    <div>
      <h1>CupClub</h1>
      <h2>Müşteri Ana Sayfası</h2>
      <p>Hoş geldin!</p>

      <h2>Kampanyalar</h2>

      {campaigns.length === 0 ? (
        <p>Şu anda aktif kampanya bulunmuyor.</p>
      ) : (
        campaigns.map((campaign) => (
          <div key={campaign.id}>
            <h3>{campaign.title}</h3>
            <p>{campaign.description}</p>
            <p>
              Son geçerlilik tarihi:{" "}
              {new Date(campaign.end_date).toLocaleDateString("tr-TR")}
            </p>
          </div>
        ))
      )}

      <div>
        <Link to="/menu">Tüm Menüyü Görüntüle</Link>
      </div>

      <div>
        <Link to="/loyalty">Sadakat Kulübüm</Link>
      </div>
      <h2>Popüler Ürünler</h2>

      {products.length === 0 ? (
        <p>Şu anda bu şubede görüntülenebilecek ürün bulunmuyor.</p>
      ) : (
        products.slice(0, 4).map((item) => (
          <div key={item.id}>
            <h3>{item.product.name}</h3>
            <p>{item.product.description}</p>
            <p>{Number(item.price).toFixed(2)} TL</p>
          </div>
        ))
      )}

      {selectedBranchName ? (
        <p>Seçili Şube: {selectedBranchName}</p>
      ) : (
        <p>
          Henüz bir şube seçmedin. <Link to="/branches">Şube seç</Link>
        </p>
      )}
    </div>
  );
}

export default CustomerHome;
