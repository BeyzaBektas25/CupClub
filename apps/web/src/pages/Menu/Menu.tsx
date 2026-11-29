import { useEffect, useState } from "react";
import { getBranchMenu, type BranchProduct } from "../../services/products";
import { useNavigate } from "react-router-dom";
import { addToCart } from "../../services/cart";
import { getCurrentUser } from "../../services/auth";

function Menu() {
  const navigate = useNavigate();
  async function handleAddToCart(item: BranchProduct) {
    const token = sessionStorage.getItem("access_token");

    if (!token) {
      navigate("/login");
      return;
    }

    try {
      const profile = await getCurrentUser(token);

      if (!profile.roles.includes("CUSTOMER")) {
        alert("Sepeti kullanmak için müşteri hesabıyla giriş yapmalısın.");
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

      alert("Ürün sepete eklendi.");
    } catch (err) {
      alert(err instanceof Error ? err.message : "Ürün sepete eklenemedi.");
    }
  }
  const [products, setProducts] = useState<BranchProduct[]>([]);
  const [selectedCategory, setSelectedCategory] = useState("Tümü");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const categories = [
    "Tümü",
    ...new Set(products.map((item) => item.product.category.name)),
  ];

  const filteredProducts =
    selectedCategory === "Tümü"
      ? products
      : products.filter(
          (item) => item.product.category.name === selectedCategory,
        );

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

  if (loading) {
    return <p>Menü yükleniyor...</p>;
  }

  if (error) {
    return <p>{error}</p>;
  }

  return (
    <div>
      <h1>CupClub</h1>
      <h2>Menümüz</h2>

      <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
        {categories.map((category) => (
          <button key={category} onClick={() => setSelectedCategory(category)}>
            {category}
          </button>
        ))}
      </div>

      {products.length === 0 ? (
        <p>Bu şubede görüntülenebilecek ürün bulunmuyor.</p>
      ) : (
        filteredProducts.map((item) => (
          <div key={item.id}>
            <h3>{item.product.name}</h3>
            <p>{item.product.description}</p>
            <p>{Number(item.price).toFixed(2)} TL</p>
            <button onClick={() => handleAddToCart(item)}>Sepete Ekle</button>
          </div>
        ))
      )}
    </div>
  );
}

export default Menu;
