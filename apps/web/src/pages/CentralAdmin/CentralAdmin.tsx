import { useEffect, useState, type FormEvent } from "react";
import "./CentralAdmin.css";
import {
  getBranches,
  createBranch,
  deleteBranch,
  type Branch,
} from "../../services/branches";
import {
  getProducts,
  getCategories,
  createProduct,
  updateProduct,
  updateBranchProduct,
  type Product,
  type Category,
} from "../../services/products";
import { apiRequest } from "../../services/api";
import { getCampaigns, type Campaign } from "../../services/campaigns";
import { createCampaign } from "../../services/campaigns";
import cupclubLogo from "../../assets/cupclub.logo.jpeg";
import {
  getStaff,
  createStaff,
  updateStaff,
  updateStaffStatus,
  deleteStaff,
  type Staff,
} from "../../services/users";

function CentralAdmin() {
  // ==========================================
  // GENEL ŞUBE BİLGİLERİ
  // ==========================================

  // Sistemde kayıtlı şubeler
  const [branches, setBranches] = useState<Branch[]>([]);

  // Şubeler yüklenirken kullanılan durum
  const [loading, setLoading] = useState(true);

  // Genel hata mesajları
  const [error, setError] = useState("");

  // ==========================================
  // ÜRÜN YÖNETİMİ
  // ==========================================

  // Sistemdeki ürünlerin listesi
  const [products, setProducts] = useState<Product[]>([]);

  // Ürünler yükleniyor mu?
  const [loadingProducts, setLoadingProducts] = useState(true);

  // Ürün kategorilerinin listesi
  const [categories, setCategories] = useState<Category[]>([]);

  // Kategoriler yükleniyor mu?
  const [loadingCategories, setLoadingCategories] = useState(true);

  // Yeni ürün ekleme formunun açık/kapalı durumu
  const [showProductForm, setShowProductForm] = useState(false);

  // Yeni ürün formundaki alanlar
  const [productName, setProductName] = useState("");
  const [productCategoryId, setProductCategoryId] = useState("");
  const [productDescription, setProductDescription] = useState("");
  const [productAllergens, setProductAllergens] = useState("");

  // Düzenlenmekte olan ürünün ID'si
  const [editingProductId, setEditingProductId] = useState<number | null>(null);

  // Ürün düzenleme formundaki alanlar
  const [editProductName, setEditProductName] = useState("");
  const [editProductCategoryId, setEditProductCategoryId] = useState("");
  const [editProductDescription, setEditProductDescription] = useState("");
  const [editProductAllergens, setEditProductAllergens] = useState("");

  // Ürün değişiklikleri kaydediliyor mu?
  const [savingProduct, setSavingProduct] = useState(false);

  // ==========================================
  // ŞUBE YÖNETİMİ
  // ==========================================

  // Yeni şube ekleme formunun açık/kapalı durumu
  const [showBranchForm, setShowBranchForm] = useState(false);

  // Yeni şube formundaki bilgiler
  const [branchName, setBranchName] = useState("");
  const [branchAddress, setBranchAddress] = useState("");
  const [branchLatitude, setBranchLatitude] = useState("");
  const [branchLongitude, setBranchLongitude] = useState("");
  const [branchWorkingHours, setBranchWorkingHours] = useState("");

  // Silinmek üzere seçilen şubenin ID'si
  const [deletingBranchId, setDeletingBranchId] = useState<number | null>(null);

  // Şube silme işlemi için yönetici şifresi
  const [deletePassword, setDeletePassword] = useState("");

  // ==========================================
  // FİYAT VE STOK YÖNETİMİ
  // ==========================================

  // İşlem yapılacak şubenin ID'si
  const [selectedBranchId, setSelectedBranchId] = useState("");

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
  // KAMPANYA YÖNETİMİ
  // ==========================================

  // Kampanyaların listesi
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);

  // Kampanyalar yükleniyor mu?
  const [loadingCampaigns, setLoadingCampaigns] = useState(true);

  // Yeni kampanya formunun açık/kapalı durumu
  const [showCampaignForm, setShowCampaignForm] = useState(false);

  // Kampanya formundaki bilgiler
  const [campaignTitle, setCampaignTitle] = useState("");
  const [campaignDescription, setCampaignDescription] = useState("");
  const [campaignType, setCampaignType] = useState("DISCOUNT_PERCENT");
  const [campaignRuleType, setCampaignRuleType] = useState("DISCOUNT_PERCENT");
  const [campaignRuleValue, setCampaignRuleValue] = useState("");
  const [campaignMinCartAmount, setCampaignMinCartAmount] = useState("0");
  const [campaignPriority, setCampaignPriority] = useState("0");
  const [campaignStartDate, setCampaignStartDate] = useState("");
  const [campaignEndDate, setCampaignEndDate] = useState("");
  const [campaignCanCombine, setCampaignCanCombine] = useState(false);
  const [campaignIsActive, setCampaignIsActive] = useState(true);

  // Kampanya oluşturuluyor mu?
  const [creatingCampaign, setCreatingCampaign] = useState(false);

  // ==========================================
  // PERSONEL YÖNETİMİ
  // ==========================================

  // Personel listesi
  const [staff, setStaff] = useState<Staff[]>([]);

  // Personeller yükleniyor mu?
  const [loadingStaff, setLoadingStaff] = useState(true);

  // Personel işlemleriyle ilgili hata mesajı
  const [staffError, setStaffError] = useState("");

  // Yeni personel formunun açık/kapalı durumu
  const [showStaffForm, setShowStaffForm] = useState(false);

  // Düzenlenmekte olan personelin ID'si
  const [editingStaffId, setEditingStaffId] = useState<number | null>(null);

  // Personel formundaki bilgiler
  const [staffFirstName, setStaffFirstName] = useState("");
  const [staffLastName, setStaffLastName] = useState("");
  const [staffEmail, setStaffEmail] = useState("");
  const [staffPhone, setStaffPhone] = useState("");
  const [staffPassword, setStaffPassword] = useState("");
  const [staffBranchId, setStaffBranchId] = useState("");

  // Personel kaydediliyor mu?
  const [savingStaff, setSavingStaff] = useState(false);

  // Durumu güncellenen personelin ID'si
  const [updatingStaffStatusId, setUpdatingStaffStatusId] = useState<
    number | null
  >(null);

  // Silinmekte olan personelin ID'si
  const [deletingStaffId, setDeletingStaffId] = useState<number | null>(null);

  // Şubeleri yükle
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

  useEffect(() => {
    async function loadStaff() {
      const token = sessionStorage.getItem("access_token");

      if (!token) {
        setStaffError("Oturum bilgisi bulunamadı. Lütfen tekrar giriş yapın.");
        setLoadingStaff(false);
        return;
      }

      try {
        const data = await getStaff(token);
        setStaff(data);
      } catch (err) {
        setStaffError(
          err instanceof Error ? err.message : "Personeller yüklenemedi.",
        );
      } finally {
        setLoadingStaff(false);
      }
    }

    loadStaff();
  }, []);

  // Ürünleri yükle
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

  // Kategorileri yükle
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

  useEffect(() => {
    const fetchBranchProducts = async () => {
      if (!selectedBranchId) {
        setBranchProducts([]);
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

  useEffect(() => {
    const loadCampaigns = async () => {
      const token = sessionStorage.getItem("access_token");

      if (!token) {
        setError("Oturum bilgisi bulunamadı.");
        setLoadingCampaigns(false);
        return;
      }

      try {
        const data = await getCampaigns(token);
        setCampaigns(data);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Kampanyalar yüklenemedi.",
        );
      } finally {
        setLoadingCampaigns(false);
      }
    };

    loadCampaigns();
  }, []);

  // Yeni şube oluştur
  async function handleCreateBranch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const token = sessionStorage.getItem("access_token");

    if (!token) {
      setError("Oturum bilgisi bulunamadı.");
      return;
    }

    try {
      setError("");

      await createBranch(
        {
          name: branchName,
          address: branchAddress,
          latitude: branchLatitude ? Number(branchLatitude) : undefined,
          longitude: branchLongitude ? Number(branchLongitude) : undefined,
          working_hours: branchWorkingHours,
        },
        token,
      );

      const updatedBranches = await getBranches(token);
      setBranches(updatedBranches);

      setBranchName("");
      setBranchAddress("");
      setBranchLatitude("");
      setBranchLongitude("");
      setBranchWorkingHours("");
      setShowBranchForm(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Şube oluşturulamadı.");
    }
  }
  async function handleSaveStaff(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const token = sessionStorage.getItem("access_token");

    if (!token) {
      setStaffError("Oturum bilgisi bulunamadı.");
      return;
    }

    if (!staffBranchId) {
      setStaffError("Lütfen personelin çalışacağı şubeyi seçin.");
      return;
    }

    try {
      setSavingStaff(true);
      setStaffError("");

      if (editingStaffId !== null) {
        await updateStaff(token, editingStaffId, {
          first_name: staffFirstName,
          last_name: staffLastName,
          email: staffEmail,
          phone: staffPhone,
          branch_id: Number(staffBranchId),
        });
      } else {
        if (!staffPassword) {
          setStaffError("Yeni personel için şifre girilmelidir.");
          return;
        }

        await createStaff(token, {
          first_name: staffFirstName,
          last_name: staffLastName,
          email: staffEmail,
          phone: staffPhone,
          password: staffPassword,
          branch_id: Number(staffBranchId),
        });
      }

      const updatedStaff = await getStaff(token);
      setStaff(updatedStaff);

      setStaffFirstName("");
      setStaffLastName("");
      setStaffEmail("");
      setStaffPhone("");
      setStaffPassword("");
      setStaffBranchId("");
      setEditingStaffId(null);
      setShowStaffForm(false);
    } catch (err) {
      setStaffError(
        err instanceof Error ? err.message : "Personel kaydedilemedi.",
      );
    } finally {
      setSavingStaff(false);
    }
  }

  async function handleToggleStaffStatus(person: Staff) {
    const token = sessionStorage.getItem("access_token");

    if (!token) {
      setStaffError("Oturum bilgisi bulunamadı.");
      return;
    }

    try {
      setUpdatingStaffStatusId(person.id);
      setStaffError("");

      const newStatus = !person.is_active;

      await updateStaffStatus(token, person.id, newStatus);

      setStaff((currentStaff) =>
        currentStaff.map((item) =>
          item.id === person.id ? { ...item, is_active: newStatus } : item,
        ),
      );
    } catch (err) {
      setStaffError(
        err instanceof Error ? err.message : "Personel durumu güncellenemedi.",
      );
    } finally {
      setUpdatingStaffStatusId(null);
    }
  }

  async function handleDeleteStaff(id: number) {
    const confirmed = window.confirm(
      "Bu personeli kalıcı olarak silmek istediğinize emin misiniz?",
    );

    if (!confirmed) return;

    const token = sessionStorage.getItem("access_token");

    if (!token) {
      setStaffError("Oturum bilgisi bulunamadı.");
      return;
    }

    try {
      setDeletingStaffId(id);
      setStaffError("");

      const password = window.prompt(
        "Personeli silmek için yönetici şifrenizi girin:",
      );

      if (password === null) return;

      if (!password.trim()) {
        setStaffError("Yönetici şifresi boş bırakılamaz.");
        return;
      }

      await deleteStaff(token, id, password);

      const updatedStaff = await getStaff(token);
      setStaff(updatedStaff);
    } catch (err) {
      setStaffError(
        err instanceof Error ? err.message : "Personel silinemedi.",
      );
    } finally {
      setDeletingStaffId(null);
    }
  }

  // Şube silme onayını aç
  function handleDeleteBranch(branchId: number) {
    setError("");
    setDeletePassword("");
    setDeletingBranchId(branchId);
  }

  const handleCreateCampaign = async () => {
    const token = sessionStorage.getItem("access_token");

    if (!token) {
      setError("Oturum bilgisi bulunamadı.");
      return;
    }

    if (
      !campaignTitle.trim() ||
      !campaignRuleValue.trim() ||
      !campaignStartDate ||
      !campaignEndDate
    ) {
      setError("Lütfen zorunlu kampanya alanlarını doldurun.");
      return;
    }

    if (new Date(campaignEndDate) <= new Date(campaignStartDate)) {
      setError("Kampanya bitiş tarihi başlangıç tarihinden sonra olmalıdır.");
      return;
    }

    try {
      setCreatingCampaign(true);
      setError("");

      await createCampaign(
        {
          title: campaignTitle.trim(),
          description: campaignDescription.trim(),
          campaign_type: campaignType,
          priority: Number(campaignPriority),
          can_combine: campaignCanCombine,
          min_cart_amount: Number(campaignMinCartAmount),
          start_date: new Date(campaignStartDate).toISOString(),
          end_date: new Date(campaignEndDate).toISOString(),
          is_active: campaignIsActive,
          rule_type: campaignRuleType,
          rule_value: campaignRuleValue,
        },
        token,
      );

      const updatedCampaigns = await getCampaigns(token);
      setCampaigns(updatedCampaigns);

      setCampaignTitle("");
      setCampaignDescription("");
      setCampaignRuleValue("");
      setCampaignMinCartAmount("0");
      setCampaignPriority("0");
      setCampaignStartDate("");
      setCampaignEndDate("");
      setCampaignType("DISCOUNT_PERCENT");
      setCampaignRuleType("DISCOUNT_PERCENT");
      setCampaignCanCombine(false);
      setCampaignIsActive(true);
      setShowCampaignForm(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Kampanya oluşturulamadı.");
    } finally {
      setCreatingCampaign(false);
    }
  };

  // Şifre doğrulayarak şubeyi sil
  async function confirmDeleteBranch(branchId: number) {
    const token = sessionStorage.getItem("access_token");

    if (!token) {
      setError("Oturum bilgisi bulunamadı.");
      return;
    }

    if (!deletePassword.trim()) {
      setError("Lütfen yönetici şifrenizi girin.");
      return;
    }

    try {
      setError("");

      await deleteBranch(branchId, deletePassword, token);

      const updatedBranches = await getBranches(token);
      setBranches(updatedBranches);

      setDeletingBranchId(null);
      setDeletePassword("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Şube silinemedi.");
    }
  }

  // Ürün düzenleme formunu aç
  function handleStartEditProduct(product: Product) {
    setEditingProductId(product.id);
    setEditProductName(product.name);
    setEditProductCategoryId(String(product.category_id));
    setEditProductDescription(product.description || "");
    setEditProductAllergens(product.allergens || "");
  }

  // Ürün bilgilerini kaydet
  async function handleUpdateProduct(productId: number) {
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

  // Ürünü aktif veya pasif yap
  async function handleToggleProductStatus(product: Product) {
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

  // Yeni ürün oluştur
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
      setShowProductForm(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ürün oluşturulamadı.");
    }
  }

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

  return (
    <div className="central-admin">
      <div className="central-admin-header">
        <img
          src={cupclubLogo}
          alt="CupClub Logo"
          className="central-admin-logo"
        />

        <div>
          <h1>Merkezi Yönetim Paneli</h1>
          <p>CupClub işletme yönetimi</p>
        </div>
      </div>

      {error && <p>{error}</p>}

      <section>
        <h2>Şube Yönetimi</h2>

        <button
          type="button"
          onClick={() => setShowBranchForm(!showBranchForm)}
        >
          {showBranchForm ? "Formu Kapat" : "Yeni Şube Ekle"}
        </button>

        {showBranchForm && (
          <form onSubmit={handleCreateBranch}>
            <div>
              <label>Şube Adı</label>
              <input
                value={branchName}
                onChange={(event) => setBranchName(event.target.value)}
                required
              />
            </div>

            <div>
              <label>Adres</label>
              <input
                value={branchAddress}
                onChange={(event) => setBranchAddress(event.target.value)}
                required
              />
            </div>

            <div>
              <label>Enlem</label>
              <input
                type="number"
                step="any"
                value={branchLatitude}
                onChange={(event) => setBranchLatitude(event.target.value)}
              />
            </div>

            <div>
              <label>Boylam</label>
              <input
                type="number"
                step="any"
                value={branchLongitude}
                onChange={(event) => setBranchLongitude(event.target.value)}
              />
            </div>

            <div>
              <label>Çalışma Saatleri</label>
              <input
                value={branchWorkingHours}
                onChange={(event) => setBranchWorkingHours(event.target.value)}
                placeholder="08:00 - 23:00"
                required
              />
            </div>

            <button type="submit">Şubeyi Kaydet</button>
          </form>
        )}

        {loading && <p>Şubeler yükleniyor...</p>}

        {!loading && (
          <div>
            {branches.map((branch) => (
              <article key={branch.id}>
                <h3>{branch.name}</h3>
                <p>{branch.address}</p>
                <p>Durum: {branch.is_active ? "Aktif" : "Pasif"}</p>

                <button
                  type="button"
                  onClick={() => handleDeleteBranch(branch.id)}
                >
                  Şubeyi Sil
                </button>

                {deletingBranchId === branch.id && (
                  <div>
                    <p>Şubeyi silmek için yönetici şifrenizi girin:</p>

                    <input
                      type="password"
                      value={deletePassword}
                      onChange={(event) =>
                        setDeletePassword(event.target.value)
                      }
                      placeholder="Yönetici şifresi"
                    />

                    <button
                      type="button"
                      onClick={() => confirmDeleteBranch(branch.id)}
                    >
                      Silme İşlemini Onayla
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setDeletingBranchId(null);
                        setDeletePassword("");
                      }}
                    >
                      İptal
                    </button>
                  </div>
                )}
              </article>
            ))}

            {branches.length === 0 && <p>Kayıtlı şube bulunamadı.</p>}
          </div>
        )}
      </section>

      <section>
        <h2>Ürün Yönetimi</h2>

        <button
          type="button"
          onClick={() => setShowProductForm(!showProductForm)}
        >
          {showProductForm ? "Formu Kapat" : "Yeni Ürün Ekle"}
        </button>

        {showProductForm && (
          <form onSubmit={handleCreateProduct}>
            <h3>Yeni Ürün Oluştur</h3>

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

        {loadingProducts && <p>Ürünler yükleniyor...</p>}

        {!loadingProducts && (
          <div>
            {products
              .filter((product) => product.id < 4 || product.id > 60)
              .map((product) => (
                <article key={product.id}>
                  {editingProductId === product.id ? (
                    <div>
                      <h3>Ürün Düzenle</h3>

                      <label>
                        Ürün Adı:
                        <input
                          value={editProductName}
                          onChange={(e) => setEditProductName(e.target.value)}
                        />
                      </label>

                      <label>
                        Kategori:
                        <select
                          value={editProductCategoryId}
                          onChange={(e) =>
                            setEditProductCategoryId(e.target.value)
                          }
                        >
                          {categories.map((category) => (
                            <option key={category.id} value={category.id}>
                              {category.name}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label>
                        Açıklama:
                        <textarea
                          value={editProductDescription}
                          onChange={(e) =>
                            setEditProductDescription(e.target.value)
                          }
                        />
                      </label>

                      <label>
                        Alerjen Bilgisi:
                        <input
                          value={editProductAllergens}
                          onChange={(e) =>
                            setEditProductAllergens(e.target.value)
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
                    <div>
                      <h3>{product.name}</h3>
                      <p>Kategori: {product.category.name}</p>
                      <p>Açıklama: {product.description}</p>
                      <p>
                        Alerjen Bilgisi: {product.allergens || "Belirtilmemiş"}
                      </p>
                      <p>Durum: {product.is_active ? "Aktif" : "Pasif"}</p>

                      <button
                        type="button"
                        onClick={() => handleStartEditProduct(product)}
                      >
                        Düzenle
                      </button>

                      <button
                        type="button"
                        onClick={() => handleToggleProductStatus(product)}
                      >
                        {product.is_active
                          ? "Ürünü Pasifleştir"
                          : "Ürünü Aktifleştir"}
                      </button>
                    </div>
                  )}
                </article>
              ))}

            {products.length === 0 && <p>Kayıtlı ürün bulunamadı.</p>}
          </div>
        )}
      </section>

      <section>
        <h2>Fiyat ve Stok Yönetimi</h2>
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
            {branchProducts.length === 0 ? (
              <p>Bu şubeye atanmış ürün bulunamadı.</p>
            ) : (
              branchProducts.map((item) => (
                <div key={item.id}>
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

                  <label>
                    <input
                      type="checkbox"
                      checked={item.is_in_stock}
                      onChange={(e) => {
                        const updatedProducts = branchProducts.map((product) =>
                          product.product_id === item.product_id
                            ? { ...product, is_in_stock: e.target.checked }
                            : product,
                        );

                        setBranchProducts(updatedProducts);
                      }}
                    />
                    Stokta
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
                </div>
              ))
            )}
          </div>
        )}
      </section>

      <section>
        <h2>Kampanya Yönetimi</h2>
        <p>Kampanyaları oluştur ve yönet.</p>

        <button
          type="button"
          onClick={() => setShowCampaignForm(!showCampaignForm)}
        >
          {showCampaignForm ? "Formu Kapat" : "Yeni Kampanya Oluştur"}
        </button>

        {showCampaignForm && (
          <div>
            <h3>Yeni Kampanya</h3>

            <label>Kampanya Adı</label>
            <input
              value={campaignTitle}
              onChange={(e) => setCampaignTitle(e.target.value)}
              placeholder="Örn: Kahve Molası İndirimi"
            />

            <label>Açıklama</label>
            <textarea
              value={campaignDescription}
              onChange={(e) => setCampaignDescription(e.target.value)}
              placeholder="Kampanya açıklaması"
            />

            <label>Kampanya Türü</label>
            <select
              value={campaignType}
              onChange={(e) => {
                setCampaignType(e.target.value);
                setCampaignRuleType(e.target.value);
              }}
            >
              <option value="DISCOUNT_PERCENT">Yüzdesel İndirim</option>
              <option value="DISCOUNT_FIXED">Sabit TL İndirimi</option>
              <option value="COMBO_DISCOUNT">Kombin İndirimi</option>
              <option value="FREE_ITEM">Ücretsiz Ürün</option>
              <option value="FIRST_ORDER">İlk Sipariş İndirimi</option>
            </select>

            <label>İndirim Değeri</label>
            <input
              type="number"
              min="0"
              value={campaignRuleValue}
              onChange={(e) => setCampaignRuleValue(e.target.value)}
              placeholder="Örn: 30"
            />

            <label>Minimum Sepet Tutarı (TL)</label>
            <input
              type="number"
              min="0"
              value={campaignMinCartAmount}
              onChange={(e) => setCampaignMinCartAmount(e.target.value)}
            />

            <label>Öncelik</label>
            <input
              type="number"
              value={campaignPriority}
              onChange={(e) => setCampaignPriority(e.target.value)}
            />

            <label>Başlangıç Tarihi</label>
            <input
              type="datetime-local"
              value={campaignStartDate}
              onChange={(e) => setCampaignStartDate(e.target.value)}
            />

            <label>Bitiş Tarihi</label>
            <input
              type="datetime-local"
              value={campaignEndDate}
              onChange={(e) => setCampaignEndDate(e.target.value)}
            />

            <label>
              <input
                type="checkbox"
                checked={campaignCanCombine}
                onChange={(e) => setCampaignCanCombine(e.target.checked)}
              />
              Diğer kampanyalarla birleştirilebilir
            </label>

            <label>
              <input
                type="checkbox"
                checked={campaignIsActive}
                onChange={(e) => setCampaignIsActive(e.target.checked)}
              />
              Kampanya aktif
            </label>

            <button
              type="button"
              onClick={handleCreateCampaign}
              disabled={creatingCampaign}
            >
              {creatingCampaign ? "Kaydediliyor..." : "Kampanyayı Kaydet"}
            </button>
          </div>
        )}

        {loadingCampaigns ? (
          <p>Kampanyalar yükleniyor...</p>
        ) : campaigns.length === 0 ? (
          <p>Henüz aktif kampanya bulunmuyor.</p>
        ) : (
          <div>
            {campaigns.map((campaign) => (
              <div key={campaign.id}>
                <h3>{campaign.title}</h3>

                <p>{campaign.description || "Açıklama bulunmuyor."}</p>

                <p>Kampanya Türü: {campaign.campaign_type}</p>

                <p>Minimum Sepet Tutarı: {campaign.min_cart_amount} TL</p>

                <p>Öncelik: {campaign.priority}</p>

                <p>Durum: {campaign.is_active ? "Aktif" : "Pasif"}</p>

                {campaign.rules.map((rule) => (
                  <p key={rule.id}>
                    İndirim Kuralı: {rule.rule_type} - {rule.rule_value}
                  </p>
                ))}
              </div>
            ))}
          </div>
        )}
      </section>

      <section>
        <h2>Personel Yönetimi</h2>
        <p>Şube personellerini ekle, düzenle ve yönet.</p>

        <button
          type="button"
          onClick={() => {
            setEditingStaffId(null);
            setStaffFirstName("");
            setStaffLastName("");
            setStaffEmail("");
            setStaffPhone("");
            setStaffPassword("");
            setStaffBranchId("");
            setStaffError("");
            setShowStaffForm(!showStaffForm);
          }}
        >
          {showStaffForm ? "Formu Kapat" : "Yeni Personel Ekle"}
        </button>

        {showStaffForm && (
          <form onSubmit={handleSaveStaff}>
            <h3>
              {editingStaffId !== null
                ? "Personel Bilgilerini Düzenle"
                : "Yeni Personel"}
            </h3>

            <label>Ad</label>
            <input
              required
              value={staffFirstName}
              onChange={(e) => setStaffFirstName(e.target.value)}
              placeholder="Personelin adı"
            />

            <label>Soyad</label>
            <input
              required
              value={staffLastName}
              onChange={(e) => setStaffLastName(e.target.value)}
              placeholder="Personelin soyadı"
            />

            <label>E-posta</label>
            <input
              type="email"
              required
              value={staffEmail}
              onChange={(e) => setStaffEmail(e.target.value)}
              placeholder="personel@cupclub.com"
            />

            <label>Telefon</label>
            <input
              required
              value={staffPhone}
              onChange={(e) => setStaffPhone(e.target.value)}
              placeholder="05XXXXXXXXX"
            />

            {editingStaffId === null && (
              <>
                <label>Şifre</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={staffPassword}
                  onChange={(e) => setStaffPassword(e.target.value)}
                  placeholder="En az 6 karakter"
                />
              </>
            )}

            <label>Çalışacağı Şube</label>
            <select
              required
              value={staffBranchId}
              onChange={(e) => setStaffBranchId(e.target.value)}
            >
              <option value="">Şube seçin</option>
              {branches.map((branch) => (
                <option key={branch.id} value={branch.id}>
                  {branch.name}
                </option>
              ))}
            </select>

            {staffError && <p>{staffError}</p>}

            <button type="submit" disabled={savingStaff}>
              {savingStaff ? "Kaydediliyor..." : "Personeli Kaydet"}
            </button>
          </form>
        )}

        {staffError && !showStaffForm && <p>{staffError}</p>}

        {loadingStaff ? (
          <p>Personeller yükleniyor...</p>
        ) : staff.length === 0 ? (
          <p>Henüz kayıtlı personel bulunmuyor.</p>
        ) : (
          <div>
            {staff.map((person) => (
              <div key={person.id}>
                <h3>
                  {person.first_name} {person.last_name}
                </h3>

                <p>E-posta: {person.email}</p>
                <p>Telefon: {person.phone}</p>
                <p>Şube: {person.branch_name}</p>
                <p>Durum: {person.is_active ? "Aktif" : "Pasif"}</p>

                <button
                  type="button"
                  onClick={() => {
                    setEditingStaffId(person.id);
                    setStaffFirstName(person.first_name);
                    setStaffLastName(person.last_name);
                    setStaffEmail(person.email);
                    setStaffPhone(person.phone);
                    setStaffPassword("");
                    setStaffBranchId(String(person.branch_id));
                    setStaffError("");
                    setShowStaffForm(true);
                  }}
                >
                  Düzenle
                </button>

                <button
                  type="button"
                  disabled={updatingStaffStatusId === person.id}
                  onClick={() => handleToggleStaffStatus(person)}
                >
                  {updatingStaffStatusId === person.id
                    ? "Güncelleniyor..."
                    : person.is_active
                      ? "Pasifleştir"
                      : "Aktifleştir"}
                </button>

                <button
                  type="button"
                  disabled={deletingStaffId === person.id}
                  onClick={() => handleDeleteStaff(person.id)}
                >
                  {deletingStaffId === person.id
                    ? "Siliniyor..."
                    : "Personeli Sil"}
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export default CentralAdmin;
