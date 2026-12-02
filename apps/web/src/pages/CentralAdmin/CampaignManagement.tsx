import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  getCampaigns,
  createCampaign,
  deleteCampaign,
  type Campaign,
} from "../../services/campaigns";
import "./CentralAdmin.css";

// Kampanya yönetimi sayfası
function CampaignManagement() {
  const navigate = useNavigate();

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

  // Kampanya silme işlemi
  const [deletingCampaignId, setDeletingCampaignId] = useState<number | null>(
    null,
  );
  const [campaignDeletePassword, setCampaignDeletePassword] = useState("");

  // Kampanya işlemlerinde oluşan hata mesajı
  const [error, setError] = useState("");

  // Sayfa açıldığında kampanyaları API'den yükle
  useEffect(() => {
    async function loadCampaigns() {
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
    }

    loadCampaigns();
  }, []);

  // Yeni kampanya oluşturma işlemi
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

  // Kampanya silme panelini aç
  const handleDeleteCampaign = (id: number) => {
    setDeletingCampaignId(id);
    setCampaignDeletePassword("");
    setError("");
  };

  // Kampanyayı şifre doğrulamasıyla sil
  const confirmDeleteCampaign = async (id: number) => {
    const token = sessionStorage.getItem("access_token");

    if (!token) {
      setError("Oturum bilgisi bulunamadı.");
      return;
    }

    if (!campaignDeletePassword.trim()) {
      setError("Lütfen yönetici şifrenizi girin.");
      return;
    }

    try {
      setError("");

      await deleteCampaign(token, id, campaignDeletePassword);

      const updatedCampaigns = await getCampaigns(token);
      setCampaigns(updatedCampaigns);

      setDeletingCampaignId(null);
      setCampaignDeletePassword("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Kampanya silinemedi.");
    }
  };

  return (
    <div className="central-admin">
      {/* Merkez yönetimine dönüş */}
      <button
        type="button"
        style={{ marginBottom: "20px" }}
        onClick={() => navigate("/central")}
      >
        ← Ana Sayfaya Dön
      </button>

      <h1>Kampanya Yönetimi</h1>
      <p>Kampanyaları oluştur ve yönet.</p>

      {/* İşlem hata mesajları */}
      {error && <p className="central-admin-error">{error}</p>}

      {/* Yeni kampanya formunu açıp kapatma */}
      <button
        type="button"
        onClick={() => setShowCampaignForm(!showCampaignForm)}
      >
        {showCampaignForm ? "Formu Kapat" : "Yeni Kampanya Oluştur"}
      </button>

      {/* Yeni kampanya formu */}
      {showCampaignForm && (
        <div className="central-admin-campaign-form">
          <h2>Yeni Kampanya</h2>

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

          <label className="central-admin-campaign-checkbox">
            Diğer kampanyalarla birleştirilebilir
            <input
              type="checkbox"
              checked={campaignCanCombine}
              onChange={(e) => setCampaignCanCombine(e.target.checked)}
            />
          </label>

          <label className="central-admin-campaign-checkbox">
            Kampanya aktif
            <input
              type="checkbox"
              checked={campaignIsActive}
              onChange={(e) => setCampaignIsActive(e.target.checked)}
            />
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

      {/* Hata mesajı */}
      {error && <p className="central-admin-error">{error}</p>}

      {/* Kayıtlı kampanyalar */}
      {loadingCampaigns ? (
        <p>Kampanyalar yükleniyor...</p>
      ) : campaigns.length === 0 ? (
        <p>Henüz kampanya bulunmuyor.</p>
      ) : (
        <div className="central-admin-campaign-list">
          {campaigns.map((campaign) => (
            <article className="central-admin-campaign-card" key={campaign.id}>
              <h3>{campaign.title}</h3>

              {/* Kampanya türü, başlığın hemen altında gösterilir */}
              <p>
                <strong>Kampanya Türü:</strong> {campaign.campaign_type}
              </p>

              {/* Kampanya açıklaması */}
              <p>{campaign.description || "Açıklama bulunmuyor."}</p>

              {/* Kampanyanın diğer bilgileri */}
              <p>
                <strong>Minimum Sepet Tutarı:</strong>{" "}
                {campaign.min_cart_amount} TL
              </p>

              <p>
                <strong>Öncelik:</strong> {campaign.priority}
              </p>

              <p>
                <strong>Durum:</strong> {campaign.is_active ? "Aktif" : "Pasif"}
              </p>

              {/* İndirim kuralları */}
              {campaign.rules.map((rule) => (
                <p key={rule.id}>
                  <strong>İndirim Kuralı:</strong> {rule.rule_type} -{" "}
                  {rule.rule_value}
                </p>
              ))}
              {/* Kampanya silme işlemi */}
              {deletingCampaignId === campaign.id ? (
                <div
                  className="central-admin-delete-box"
                  style={{ marginTop: "16px" }}
                >
                  <p>Kampanyayı silmek için yönetici şifrenizi girin:</p>

                  <input
                    type="password"
                    value={campaignDeletePassword}
                    onChange={(e) => setCampaignDeletePassword(e.target.value)}
                    placeholder="Yönetici şifresi"
                  />

                  {error && (
                    <p
                      style={{
                        color: "red",
                        marginTop: "6px",
                        marginBottom: "12px",
                      }}
                    >
                      {error}
                    </p>
                  )}

                  <button
                    type="button"
                    style={{ marginRight: "10px" }}
                    onClick={() => confirmDeleteCampaign(campaign.id)}
                  >
                    Silme İşlemini Onayla
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDeletingCampaignId(null);
                      setCampaignDeletePassword("");
                      setError("");
                    }}
                  >
                    İptal
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => handleDeleteCampaign(campaign.id)}
                >
                  Kampanyayı Sil
                </button>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
export default CampaignManagement;
