import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getBranchMenu, type BranchProduct } from "../../services/products";
import { addToCart } from "../../services/cart";
import { getCurrentUser } from "../../services/auth";
import CustomerNav from "../../components/CustomerNav";
import "./Menu.css";
import { getProductImage } from "../../utils/productImages";

function Menu() {
  const navigate = useNavigate();

  const [products, setProducts] = useState<BranchProduct[]>([]);
  const [searchText, setSearchText] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("Tümü");
  const [favoriteIds, setFavoriteIds] = useState<number[]>(() => {
    const savedFavorites = localStorage.getItem("cupclub_favorites");
    return savedFavorites ? JSON.parse(savedFavorites) : [];
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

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

  const firstCategoryRow = [
    "Favoriler",
    "Sıcak İçecekler",
    "Soğuk İçecekler",
    "Tatlılar",
    "Atıştırmalıklar",
  ];

  const secondCategoryRow = [
    "Tümü",
    "Soğuk Kahveler",
    "Soğuk Çaylar",
    "Milkshake Çeşitleri",
    "Meyve Suları",
    "Gazlı İçecekler",
  ];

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

  const filteredProducts = products.filter((item) => {
    const categoryName = item.product.category.name;

    const matchesCategory = (() => {
      switch (selectedCategory) {
        case "Tümü":
          return true;

        case "Favoriler":
          return favoriteIds.includes(item.id);

        case "Sıcak İçecekler":
          return categoryName.startsWith("Sıcak İçecekler /");

        case "Soğuk İçecekler":
          return categoryName.startsWith("Soğuk İçecekler /");

        case "Tatlılar":
          return categoryName.startsWith("Tatlılar /");

        case "Atıştırmalıklar":
          return categoryName === "Atıştırmalıklar";

        case "Soğuk Kahveler":
          return categoryName === "Soğuk İçecekler / Soğuk Kahveler";

        case "Soğuk Çaylar":
          return categoryName === "Soğuk İçecekler / Soğuk Çaylar";

        case "Milkshake Çeşitleri":
          return categoryName === "Soğuk İçecekler / Milkshake Çeşitleri";

        case "Meyve Suları":
          return categoryName === "Soğuk İçecekler / Meyve Suları";

        case "Gazlı İçecekler":
          return categoryName === "Soğuk İçecekler / Gazlı İçecekler";

        default:
          return false;
      }
    })();

    const matchesSearch = item.product.name
      .toLocaleLowerCase("tr-TR")
      .includes(searchText.trim().toLocaleLowerCase("tr-TR"));

    return matchesCategory && matchesSearch;
  });

  useEffect(() => {
    async function fetchMenu() {
      const branchId = sessionStorage.getItem("selectedBranchId");

      if (!branchId) {
        setError("Menüyü görüntülemek için önce bir şube seçmelisin.");
        setLoading(false);
        return;
      }

      try {
        const data = await getBranchMenu(Number(branchId));
        console.log(
          "Stokta ve fiyatı olan aktif ürün sayısı:",
          data.filter(
            (item) =>
              item.is_in_stock && item.price !== null && item.product.is_active,
          ).length,
        );

        console.log(
          "Stokta ama fiyatı olmayan ürün sayısı:",
          data.filter(
            (item) =>
              item.is_in_stock && item.price === null && item.product.is_active,
          ).length,
        );
        console.log("Seçilen şube ID:", branchId);

        console.table(
          data.map((item) => ({
            ürün: item.product.name,
            kategori: item.product.category.name,
            fiyat: item.price,
            stok: item.is_in_stock,
          })),
        );
        const availableProducts = data.filter(
          (item) => item.is_in_stock && item.product.is_active,
        );

        setProducts(availableProducts);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Menü yüklenemedi.");
      } finally {
        setLoading(false);
      }
    }

    fetchMenu();
  }, []);

  return (
    <div className="menu-page">
      {toast && (
        <div className={`cupclub-toast ${toast.type}`}>
          <span className="cupclub-toast-icon">
            {toast.type === "success" ? "✓" : "!"}
          </span>
          <span>{toast.message}</span>
        </div>
      )}

      <div className="menu-hero">
        <CustomerNav />

        <div className="menu-heading">
          <span className="menu-label">CUPCLUB LEZZETLERİ</span>
          <h1>Menümüz</h1>
          <p>Sevdiğin lezzeti keşfet, kahve molanı güzelleştir.</p>
        </div>

        <div className="menu-search">
          <span>⌕</span>
          <input
            type="text"
            placeholder="Ne aramıştınız?"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
          />
        </div>

        <svg
          className="menu-wave"
          viewBox="0 0 1440 120"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path
            d="M0,45 C240,120 480,0 720,48 C960,100 1200,15 1440,55 L1440,120 L0,120 Z"
            fill="#FCF5E9"
          />
        </svg>
      </div>

      <main className="menu-content">
        {loading ? (
          <p className="menu-message">Menümüz hazırlanıyor...</p>
        ) : error ? (
          <p className="menu-message">{error}</p>
        ) : (
          <>
            <div className="menu-categories">
              <div className="menu-category-row">
                {firstCategoryRow.map((category) => (
                  <button
                    key={category}
                    className={selectedCategory === category ? "selected" : ""}
                    onClick={() => setSelectedCategory(category)}
                  >
                    {category}
                  </button>
                ))}
              </div>

              <div className="menu-category-row">
                {secondCategoryRow.map((category) => (
                  <button
                    key={category}
                    className={selectedCategory === category ? "selected" : ""}
                    onClick={() => setSelectedCategory(category)}
                  >
                    {category}
                  </button>
                ))}
              </div>
            </div>

            {products.length === 0 ? (
              <p className="menu-message">
                Bu şubede görüntülenebilecek ürün bulunmuyor.
              </p>
            ) : filteredProducts.length === 0 ? (
              <p className="menu-message">
                Bu kategoride henüz ürün bulunmuyor.
              </p>
            ) : (
              <div className="menu-product-grid">
                {filteredProducts.map((item) => (
                  <article className="menu-product-card" key={item.id}>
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
            )}
          </>
        )}
      </main>
    </div>
  );
}

export default Menu;
