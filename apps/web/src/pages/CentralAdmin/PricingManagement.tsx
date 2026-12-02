import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import { getBranches, type Branch } from "../../services/branches";

import { updateBranchProduct } from "../../services/products";

import { apiRequest } from "../../services/api";

import "./CentralAdmin.css";

function PricingManagement() {
  const navigate = useNavigate();

  // ==========================================
  // GENEL ŞUBE BİLGİLERİ
  // ==========================================

  // Sistemde kayıtlı şubeler
  const [branches, setBranches] = useState<Branch[]>([]);
  const [loading, setLoading] = useState(true);

  // Hata mesajları
  const [error, setError] = useState("");

  // ==========================================
  // ŞUBE ÜRÜNLERİ VE FİYAT / STOK BİLGİLERİ
  // ==========================================

  // İşlem yapılacak şubenin ID'si
  const [selectedBranchId, setSelectedBranchId] = useState("");

  // Seçilen ürün kategorisi
  const [selectedCategory, setSelectedCategory] = useState("Tümü");

  // Seçilen şubeye ait ürün ve stok bilgileri
  const [branchProducts, setBranchProducts] = useState<any[]>([]);

  // Şube ürünleri yükleniyor mu?
  const [loadingBranchProducts, setLoadingBranchProducts] = useState(false);

  // Ürünlerin düzenlenen fiyatları
  const [priceInputs, setPriceInputs] = useState<Record<number, string>>({});

  // Güncellenmekte olan ürünün ID'si
  const [updatingProductId, setUpdatingProductId] = useState<number | null>(
    null,
  );

  // ==========================================
  // ŞUBELERİ YÜKLE
  // ==========================================

  useEffect(() => {
    async function loadBranches() {
      const token = sessionStorage.getItem("access_token");

      if (!token) {
        setError("Oturum bilgisi bulunamadı. Lütfen tekrar giriş yapın.");
        setLoading(false);
        return;
      }

      try {
        const data = await getBranches(token);
        setBranches(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Şubeler yüklenemedi.");
      } finally {
        setLoading(false);
      }
    }

    loadBranches();
  }, []);

  // ==========================================
  // SEÇİLEN ŞUBENİN ÜRÜNLERİNİ YÜKLE
  // ==========================================

  useEffect(() => {
    const fetchBranchProducts = async () => {
      if (!selectedBranchId) {
        setBranchProducts([]);
        setPriceInputs({});
        return;
      }

      const token = sessionStorage.getItem("access_token");

      if (!token) {
        setError("Oturum bilgisi bulunamadı.");
        return;
      }

      try {
        setLoadingBranchProducts(true);
        setError("");

        const response = await apiRequest<any[]>(
          `/branches/${selectedBranchId}/products`,
          { token },
        );

        setBranchProducts(response);

        console.log("İlk ürünün detayları:", response[0]?.product);

        const prices: Record<number, string> = {};

        response.forEach((item) => {
          prices[item.product_id] = String(item.price);
        });

        setPriceInputs(prices);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Şube ürünleri yüklenemedi.",
        );
      } finally {
        setLoadingBranchProducts(false);
      }
    };

    fetchBranchProducts();
  }, [selectedBranchId]);

  // ==========================================
  // FİYAT VE STOK BİLGİLERİNİ GÜNCELLE
  // ==========================================

  const handleUpdateBranchProduct = async (productId: number) => {
    const token = sessionStorage.getItem("access_token");

    if (!token || !selectedBranchId) {
      setError("Oturum veya şube bilgisi bulunamadı.");
      return;
    }

    const branchProduct = branchProducts.find(
      (item) => item.product_id === productId,
    );

    if (!branchProduct) {
      setError("Ürün bilgisi bulunamadı.");
      return;
    }

    const priceText = priceInputs[productId];

    if (priceText === undefined || priceText.trim() === "") {
      setError("Geçerli bir fiyat girin.");
      return;
    }

    const price = Number(priceText);

    if (!Number.isFinite(price) || price < 0) {
      setError("Geçerli bir fiyat girin.");
      return;
    }

    try {
      setUpdatingProductId(productId);
      setError("");

      await updateBranchProduct(
        Number(selectedBranchId),
        productId,
        {
          price,
          is_in_stock: branchProduct.is_in_stock,
        },
        token,
      );

      setError("");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Fiyat ve stok bilgisi güncellenemedi.",
      );
    } finally {
      setUpdatingProductId(null);
    }
  };

  // Şubedeki ürünlerden kategori listesini oluştur
  const categories = [
    "Tümü",
    ...Array.from(
      new Set(
        branchProducts
          .map((item) => item.product?.category?.name)
          .filter(Boolean),
      ),
    ),
  ];

  // Seçilen kategoriye ait ürünleri filtrele
  const filteredBranchProducts =
    selectedCategory === "Tümü"
      ? branchProducts
      : branchProducts.filter(
          (item) => item.product?.category?.name === selectedCategory,
        );

  // ==========================================
  // SAYFA GÖRÜNÜMÜ
  // ==========================================

  return (
    <div className="central-admin">
      <div className="central-admin-header">
        <button
          type="button"
          style={{ marginBottom: "20px" }}
          onClick={() => navigate("/central")}
        >
          ← Ana sayfaya dön
        </button>

        <h1>Fiyat ve Stok Yönetimi</h1>
      </div>

      {error && <p className="central-admin-error">{error}</p>}
      {loading ? (
        <p>Şubeler yükleniyor...</p>
      ) : (
        <section>
          <p>Şubelere özel fiyat ve stok bilgilerini düzenle.</p>

          <label>
            Şube Seçin:
            <select
              value={selectedBranchId}
              onChange={(e) => setSelectedBranchId(e.target.value)}
            >
              <option value="">Şube seçin</option>
              {branches.map((branch) => (
                <option key={branch.id} value={branch.id}>
                  {branch.name}
                </option>
              ))}
            </select>
          </label>

          {loadingBranchProducts && <p>Ürünler yükleniyor...</p>}

          {selectedBranchId && !loadingBranchProducts && (
            <div>
              {/* Kategori filtreleme butonları */}
              <div className="central-admin-category-filter">
                {categories.map((category) => (
                  <button
                    key={category}
                    type="button"
                    className={selectedCategory === category ? "selected" : ""}
                    onClick={() => setSelectedCategory(category)}
                  >
                    {category}
                  </button>
                ))}
              </div>

              {branchProducts.length === 0 ? (
                <p>Bu şubeye atanmış ürün bulunamadı.</p>
              ) : (
                filteredBranchProducts.map((item) => (
                  <article className="central-admin-pricing-card" key={item.id}>
                    <h3>{item.product?.name}</h3>

                    <label>
                      Fiyat:
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={priceInputs[item.product_id] ?? ""}
                        onChange={(e) =>
                          setPriceInputs((prev) => ({
                            ...prev,
                            [item.product_id]: e.target.value,
                          }))
                        }
                      />
                    </label>

                    <label className="central-admin-stock-label">
                      Stokta
                      <input
                        type="checkbox"
                        checked={item.is_in_stock}
                        onChange={(e) => {
                          const updatedProducts = branchProducts.map(
                            (product) =>
                              product.product_id === item.product_id
                                ? {
                                    ...product,
                                    is_in_stock: e.target.checked,
                                  }
                                : product,
                          );

                          setBranchProducts(updatedProducts);
                        }}
                      />
                    </label>

                    <button
                      type="button"
                      onClick={() => handleUpdateBranchProduct(item.product_id)}
                      disabled={updatingProductId === item.product_id}
                    >
                      {updatingProductId === item.product_id
                        ? "Kaydediliyor..."
                        : "Değişiklikleri Kaydet"}
                    </button>
                  </article>
                ))
              )}
            </div>
          )}
        </section>
      )}
    </div>
  );
}

export default PricingManagement;
