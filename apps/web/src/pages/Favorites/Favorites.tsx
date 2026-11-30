
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getBranchMenu, type BranchProduct } from "../../services/products";
import CustomerNav from "../../components/CustomerNav";
import "./Favorites.css";

function Favorites() {
  const navigate = useNavigate();

  const [products, setProducts] = useState<BranchProduct[]>([]);
  const [favoriteIds, setFavoriteIds] = useState<number[]>(() => {
    const savedFavorites = localStorage.getItem("cupclub_favorites");
    return savedFavorites ? JSON.parse(savedFavorites) : [];
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function fetchFavorites() {
      const branchId = sessionStorage.getItem("selectedBranchId");

      if (!branchId) {
        setError("Favorilerini görüntülemek için önce bir şube seçmelisin.");
        setLoading(false);
        return;
      }

      try {
        const data = await getBranchMenu(Number(branchId));

        const availableProducts = data.filter(
          (item) => item.is_in_stock && item.product.is_active,
        );

        setProducts(availableProducts);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Favoriler yüklenemedi.",
        );
      } finally {
        setLoading(false);
      }
    }

    fetchFavorites();
  }, []);

  function removeFavorite(productId: number) {
    const updatedFavorites = favoriteIds.filter((id) => id !== productId);

    setFavoriteIds(updatedFavorites);
    localStorage.setItem("cupclub_favorites", JSON.stringify(updatedFavorites));
  }

  const favoriteProducts = products.filter((item) =>
    favoriteIds.includes(item.id),
  );

  return (
    <div className="favorites-page">
      <CustomerNav />

      <main className="favorites-content">
        <h1>Favorilerim</h1>
        <p className="favorites-subtitle">
          En sevdiğin lezzetler bir arada.
        </p>

        {loading ? (
          <p className="favorites-message">Favorilerin yükleniyor...</p>
        ) : error ? (
          <p className="favorites-message">{error}</p>
        ) : favoriteProducts.length === 0 ? (
          <div className="favorites-empty">
            <span>♡</span>
            <h2>Henüz favori ürünün yok.</h2>
            <p>Menümüzü keşfet ve sevdiğin lezzetleri favorilerine ekle.</p>
            <button onClick={() => navigate("/menu")}>
              Menüyü Keşfet
            </button>
          </div>
        ) : (
          <div className="favorites-grid">
            {favoriteProducts.map((item) => (
              <article className="favorites-card" key={item.id}>
                <button
                  className="favorites-remove"
                  onClick={() => removeFavorite(item.id)}
                  aria-label="Favorilerden çıkar"
                >
                  ♥
                </button>

                <div className="favorites-product-icon">☕</div>

                <h2>{item.product.name}</h2>

                <p className="favorites-allergens">
                  {item.product.allergens || "Alerjen bilgisi bulunmuyor."}
                </p>

                <div className="favorites-card-bottom">
                  <strong>{Number(item.price).toFixed(2)} TL</strong>
                  <button onClick={() => navigate("/menu")}>
                    Menüde Gör
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}

export default Favorites;
