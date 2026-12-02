import { useEffect, useState, type FormEvent } from "react";
import { useLocation, useNavigate } from "react-router-dom";

import {
  getProducts,
  getCategories,
  createProduct,
  updateProduct,
  type Product,
  type Category,
} from "../../services/products";

import "./CentralAdmin.css";

function ProductManagement() {
  const navigate = useNavigate();
  const location = useLocation();

  // ==========================================
  // ÜRÜN VE KATEGORİ LİSTELERİ
  // ==========================================

  // Sistemdeki ürünler
  const [products, setProducts] = useState<Product[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(true);

  // Ürün kategorileri
  const [categories, setCategories] = useState<Category[]>([]);
  const [loadingCategories, setLoadingCategories] = useState(true);

  // Hata mesajı
  const [error, setError] = useState("");

  // ==========================================
  // YENİ ÜRÜN EKLEME
  // ==========================================

  const [productName, setProductName] = useState("");
  const [productCategoryId, setProductCategoryId] = useState("");
  const [productDescription, setProductDescription] = useState("");
  const [productAllergens, setProductAllergens] = useState("");

  // ==========================================
  // ÜRÜN DÜZENLEME
  // ==========================================

  const [editingProductId, setEditingProductId] = useState<number | null>(null);

  const [editProductName, setEditProductName] = useState("");
  const [editProductCategoryId, setEditProductCategoryId] = useState("");
  const [editProductDescription, setEditProductDescription] = useState("");
  const [editProductAllergens, setEditProductAllergens] = useState("");

  const [savingProduct, setSavingProduct] = useState(false);

  // ==========================================
  // ÜRÜNLERİ YÜKLEME
  // ==========================================

  useEffect(() => {
    async function loadProducts() {
      const token = sessionStorage.getItem("access_token");

      if (!token) {
        setError("Oturum bilgisi bulunamadı.");
        setLoadingProducts(false);
        return;
      }

      try {
        const data = await getProducts(token);
        setProducts(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Ürünler yüklenemedi.");
      } finally {
        setLoadingProducts(false);
      }
    }

    loadProducts();
  }, []);

  // ==========================================
  // KATEGORİLERİ YÜKLEME
  // ==========================================

  useEffect(() => {
    async function loadCategories() {
      const token = sessionStorage.getItem("access_token");

      if (!token) {
        setError("Oturum bilgisi bulunamadı.");
        setLoadingCategories(false);
        return;
      }

      try {
        const data = await getCategories(token);
        setCategories(data);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Kategoriler yüklenemedi.",
        );
      } finally {
        setLoadingCategories(false);
      }
    }

    loadCategories();
  }, []);

  // ==========================================
  // YENİ ÜRÜN OLUŞTURMA
  // ==========================================

  async function handleCreateProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const token = sessionStorage.getItem("access_token");

    if (!token) {
      setError("Oturum bilgisi bulunamadı.");
      return;
    }

    try {
      setError("");

      await createProduct(
        {
          name: productName,
          category_id: Number(productCategoryId),
          description: productDescription,
          allergens: productAllergens,
        },
        token,
      );

      const updatedProducts = await getProducts(token);
      setProducts(updatedProducts);

      setProductName("");
      setProductCategoryId("");
      setProductDescription("");
      setProductAllergens("");
      setActiveView(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ürün oluşturulamadı.");
    }
  }

  // ==========================================
  // ÜRÜN DÜZENLEME FORMUNU AÇMA
  // ==========================================

  function handleStartEditProduct(product: Product) {
    // İlk 3 ürün kesinlikle değiştirilemez.
    if (product.id <= 3) return;

    setEditingProductId(product.id);
    setEditProductName(product.name);
    setEditProductCategoryId(String(product.category_id));
    setEditProductDescription(product.description || "");
    setEditProductAllergens(product.allergens || "");
  }

  // ==========================================
  // ÜRÜN BİLGİLERİNİ GÜNCELLEME
  // ==========================================

  async function handleUpdateProduct(productId: number) {
    // İlk 3 ürün kesinlikle güncellenemez.
    if (productId <= 3) return;

    const token = sessionStorage.getItem("access_token");

    if (!token) {
      setError("Oturum bilgisi bulunamadı.");
      return;
    }

    if (!editProductName.trim() || !editProductCategoryId) {
      setError("Ürün adı ve kategorisi zorunludur.");
      return;
    }

    try {
      setSavingProduct(true);
      setError("");

      await updateProduct(
        productId,
        {
          name: editProductName.trim(),
          category_id: Number(editProductCategoryId),
          description: editProductDescription.trim(),
          allergens: editProductAllergens.trim(),
        },
        token,
      );

      const updatedProducts = await getProducts(token);
      setProducts(updatedProducts);
      setEditingProductId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ürün güncellenemedi.");
    } finally {
      setSavingProduct(false);
    }
  }

  // ==========================================
  // ÜRÜNÜ AKTİF / PASİF YAPMA
  // ==========================================

  async function handleToggleProductStatus(product: Product) {
    // İlk 3 ürünün durumu yalnızca web arayüzünde geçici olarak değiştirilir.
    if (product.id <= 3) {
      setProducts((currentProducts) =>
        currentProducts.map((item) =>
          item.id === product.id
            ? { ...item, is_active: !item.is_active }
            : item,
        ),
      );

      return;
    }

    // Diğer ürünlerin durumu veritabanında güncellenir.
    const token = sessionStorage.getItem("access_token");

    if (!token) {
      setError("Oturum bilgisi bulunamadı.");
      return;
    }

    try {
      setError("");

      await updateProduct(product.id, { is_active: !product.is_active }, token);

      const updatedProducts = await getProducts(token);
      setProducts(updatedProducts);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Ürün durumu güncellenemedi.",
      );
    }
  }

  // ==========================================
  // SAYFA GÖRÜNÜMÜ
  // ==========================================

  // Açık olan ürün yönetimi bölümü
  // Menüden seçilen ürün yönetimi bölümünü otomatik aç
  // Sayfada açık olan yönetim bölümü
  const [activeView, setActiveView] = useState<string | null>(() => {
    const selectedView = location.state?.activeView;

    if (selectedView === "Yeni Ürün Ekle") return "new";
    if (selectedView === "Mevcut Ürünleri Görüntüle") return "active";
    if (selectedView === "Pasif Ürünleri Görüntüle") return "inactive";

    return null;
  });

  // Mevcut ürünler ekranında seçilen kategori
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | null>(
    null,
  );

  return (
    <div className="central-admin">
      {/* Ana sayfaya dönüş */}
      <button
        type="button"
        style={{ marginBottom: "20px" }}
        onClick={() => navigate("/central")}
      >
        ← Ana Sayfaya Dön
      </button>

      <h1 className="central-admin-page-title">Ürün Yönetimi</h1>

      {error && <p className="central-admin-error">{error}</p>}

      {/* ================================== */}
      {/* YENİ ÜRÜN EKLE */}
      {/* ================================== */}

      <section className="central-admin-management-section">
        <button
          type="button"
          className="central-admin-menu-trigger"
          aria-expanded={activeView === "new"}
          onClick={() => setActiveView(activeView === "new" ? null : "new")}
        >
          <span>Yeni Ürün Ekle</span>
          <span>{activeView === "new" ? "−" : "+"}</span>
        </button>

        {activeView === "new" && (
          <form onSubmit={handleCreateProduct}>
            <label>
              Ürün Adı:
              <input
                type="text"
                value={productName}
                onChange={(event) => setProductName(event.target.value)}
                required
              />
            </label>

            <label>
              Kategori:
              <select
                value={productCategoryId}
                onChange={(event) => setProductCategoryId(event.target.value)}
                required
                disabled={loadingCategories}
              >
                <option value="">
                  {loadingCategories
                    ? "Kategoriler yükleniyor..."
                    : "Kategori seçin"}
                </option>

                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Ürün Açıklaması:
              <textarea
                value={productDescription}
                onChange={(event) => setProductDescription(event.target.value)}
              />
            </label>

            <label>
              Alerjen Bilgisi:
              <input
                type="text"
                value={productAllergens}
                onChange={(event) => setProductAllergens(event.target.value)}
                placeholder="Örn: Süt, gluten, fındık"
              />
            </label>

            <button type="submit" disabled={loadingCategories}>
              Ürünü Kaydet
            </button>
          </form>
        )}
      </section>

      {/* ================================== */}
      {/* MEVCUT ÜRÜNLER */}
      {/* ================================== */}

      <section className="central-admin-management-section">
        <button
          type="button"
          className="central-admin-menu-trigger"
          aria-expanded={activeView === "active"}
          onClick={() =>
            setActiveView(activeView === "active" ? null : "active")
          }
        >
          <span>Mevcut Ürünleri Görüntüle</span>
          <span>{activeView === "active" ? "−" : "+"}</span>
        </button>

        {activeView === "active" && (
          <div>
            {/* Ürün kategorileri için seçim alanı */}
            <div className="central-admin-category-filter">
              <button
                type="button"
                className={selectedCategoryId === null ? "selected" : ""}
                onClick={() => setSelectedCategoryId(null)}
              >
                Tüm Kategoriler
              </button>

              {categories.map((category) => {
                const hasProducts = products.some(
                  (product) =>
                    product.category_id === category.id &&
                    product.is_active &&
                    (product.id < 4 || product.id > 60),
                );

                if (!hasProducts) return null;

                return (
                  <button
                    key={category.id}
                    type="button"
                    className={
                      selectedCategoryId === category.id ? "selected" : ""
                    }
                    onClick={() => setSelectedCategoryId(category.id)}
                  >
                    {category.name}
                  </button>
                );
              })}
            </div>
            {loadingProducts ? (
              <p>Ürünler yükleniyor...</p>
            ) : (
              categories.map((category) => {
                // Seçili kategoriye ait aktif ürünleri filtreler
                const categoryProducts = products.filter(
                  (product) =>
                    product.category_id === category.id &&
                    product.is_active &&
                    (product.id < 4 || product.id > 60) &&
                    (selectedCategoryId === null ||
                      selectedCategoryId === category.id),
                );

                if (categoryProducts.length === 0) return null;

                return (
                  <div key={category.id}>
                    <h2>{category.name}</h2>

                    <div className="central-admin-product-list">
                      {categoryProducts.map((product) => (
                        <article
                          className="central-admin-product-card"
                          key={product.id}
                        >
                          {editingProductId === product.id ? (
                            <div>
                              <h3>Ürün Düzenle</h3>

                              <label>
                                Ürün Adı:
                                <input
                                  value={editProductName}
                                  onChange={(event) =>
                                    setEditProductName(event.target.value)
                                  }
                                />
                              </label>

                              <label>
                                Kategori:
                                <select
                                  value={editProductCategoryId}
                                  onChange={(event) =>
                                    setEditProductCategoryId(event.target.value)
                                  }
                                >
                                  {categories.map((item) => (
                                    <option key={item.id} value={item.id}>
                                      {item.name}
                                    </option>
                                  ))}
                                </select>
                              </label>

                              <label>
                                Açıklama:
                                <textarea
                                  value={editProductDescription}
                                  onChange={(event) =>
                                    setEditProductDescription(
                                      event.target.value,
                                    )
                                  }
                                />
                              </label>

                              <label>
                                Alerjen Bilgisi:
                                <input
                                  value={editProductAllergens}
                                  onChange={(event) =>
                                    setEditProductAllergens(event.target.value)
                                  }
                                />
                              </label>

                              <button
                                type="button"
                                onClick={() => handleUpdateProduct(product.id)}
                                disabled={savingProduct}
                              >
                                {savingProduct
                                  ? "Kaydediliyor..."
                                  : "Değişiklikleri Kaydet"}
                              </button>

                              <button
                                type="button"
                                onClick={() => setEditingProductId(null)}
                              >
                                İptal
                              </button>
                            </div>
                          ) : (
                            <div className="central-admin-product-actions">
                              <h3>{product.name}</h3>

                              <p>
                                <strong>Kategori:</strong>{" "}
                                <span>{product.category.name}</span>
                              </p>

                              <p>
                                <strong>Açıklama:</strong>{" "}
                                <span>{product.description}</span>
                              </p>

                              <p>
                                <strong>Alerjen Bilgisi:</strong>{" "}
                                <span>
                                  {product.allergens || "Belirtilmemiş"}
                                </span>
                              </p>
                              <>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleStartEditProduct(product)
                                  }
                                >
                                  Düzenle
                                </button>

                                <button
                                  type="button"
                                  onClick={() =>
                                    handleToggleProductStatus(product)
                                  }
                                >
                                  Ürünü Pasifleştir
                                </button>
                              </>
                            </div>
                          )}
                        </article>
                      ))}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}
      </section>

      {/* ================================== */}
      {/* PASİF ÜRÜNLER */}
      {/* ================================== */}

      <section className="central-admin-management-section">
        <button
          type="button"
          className="central-admin-menu-trigger"
          aria-expanded={activeView === "inactive"}
          onClick={() =>
            setActiveView(activeView === "inactive" ? null : "inactive")
          }
        >
          <span>Pasif Ürünleri Görüntüle</span>
          <span>{activeView === "inactive" ? "−" : "+"}</span>
        </button>

        {activeView === "inactive" && (
          <div>
            {loadingProducts ? (
              <p>Ürünler yükleniyor...</p>
            ) : (
              <div className="central-admin-product-list">
                {products
                  .filter(
                    (product) =>
                      !product.is_active && (product.id < 4 || product.id > 60),
                  )
                  .map((product) => (
                    <article
                      className="central-admin-product-card"
                      key={product.id}
                    >
                      <h3>{product.name}</h3>
                      <p>
                        <strong>Kategori:</strong>{" "}
                        <span>{product.category.name}</span>
                      </p>
                      <p>
                        <strong>Açıklama:</strong>{" "}
                        <span>{product.description}</span>
                      </p>
                      <p>
                        <strong>Alerjen Bilgisi:</strong>{" "}
                        <span>{product.allergens || "Belirtilmemiş"}</span>
                      </p>
                      <button
                        type="button"
                        onClick={() => handleToggleProductStatus(product)}
                      >
                        Ürünü Aktifleştir
                      </button>
                    </article>
                  ))}
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
export default ProductManagement;
