import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  getCurrentUser,
  updateDateOfBirth,
  type ProfileResponse,
} from "../../services/auth";
import CustomerNav from "../../components/CustomerNav";
import "./Profile.css";

function Profile() {
  const navigate = useNavigate();
  const [profile, setProfile] = useState<ProfileResponse["user"] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [showPersonalInfo, setShowPersonalInfo] = useState(false);
  const [birthDate, setBirthDate] = useState("");
  const [showDateInput, setShowDateInput] = useState(false);
  const [savingDate, setSavingDate] = useState(false);
  const [dateMessage, setDateMessage] = useState("");

  useEffect(() => {
    async function fetchProfile() {
      const token = sessionStorage.getItem("access_token");

      if (!token) {
        navigate("/login");
        return;
      }

      try {
        const response = await getCurrentUser(token);

        if (!response.roles.includes("CUSTOMER")) {
          setError("Bu sayfa müşteri hesapları içindir.");
          return;
        }

        setProfile(response.user);
        setBirthDate(response.user.date_of_birth?.slice(0, 10) ?? "");
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Profil bilgileri yüklenemedi.",
        );
      } finally {
        setLoading(false);
      }
    }

    fetchProfile();
  }, [navigate]);

  async function handleSaveDate() {
    const token = sessionStorage.getItem("access_token");

    if (!token) {
      navigate("/login");
      return;
    }

    if (!birthDate) {
      setDateMessage("Lütfen doğum tarihini seç.");
      return;
    }

    setSavingDate(true);
    setDateMessage("");

    try {
      const response = await updateDateOfBirth(token, birthDate);

      setProfile((current) =>
        current
          ? { ...current, date_of_birth: response.date_of_birth }
          : current,
      );

      setBirthDate(response.date_of_birth.slice(0, 10));
      setShowDateInput(false);
      setDateMessage("Doğum tarihin başarıyla kaydedildi! ☕");
    } catch (err) {
      setDateMessage(
        err instanceof Error ? err.message : "Doğum tarihi kaydedilemedi.",
      );
    } finally {
      setSavingDate(false);
    }
  }

  function handleLogout() {
    sessionStorage.removeItem("access_token");
    sessionStorage.removeItem("selectedBranchId");
    sessionStorage.removeItem("selectedBranchName");
    navigate("/login");
  }

  if (loading) {
    return (
      <div className="profile-page">
        <CustomerNav />
        <p className="profile-status">Profil bilgilerin yükleniyor...</p>
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div className="profile-page">
        <CustomerNav />
        <p className="profile-error">
          {error || "Profil bilgileri bulunamadı."}
        </p>
      </div>
    );
  }

  return (
    <div className="profile-page">
      <CustomerNav />

      <div className="profile-container">
        <div className="profile-greeting">
          <div className="profile-avatar">👤</div>

          <div>
            <h1>
              Merhaba, {profile.first_name} {profile.last_name}
            </h1>
            <p>CupClub Üyesi</p>
          </div>
        </div>

        <Link to="/loyalty" className="profile-section loyalty-card">
          <div className="loyalty-heading">
            <span className="profile-menu-icon">🎁</span>
            <span>Sadakat Kulübüm</span>
            <span className="profile-menu-arrow">›</span>
          </div>

          <div className="loyalty-description">
            Puanlarını, damgalarını ve ödüllerini görüntüle
          </div>
        </Link>

        <section className="profile-section">
          <h2 className="profile-section-title">Hesabım</h2>

          <div className="profile-menu-list">
            <button
              type="button"
              className="profile-menu-row"
              onClick={() => setShowPersonalInfo(!showPersonalInfo)}
            >
              <span className="profile-menu-icon">👤</span>
              <span>Kişisel Bilgiler</span>
              <span className="profile-menu-arrow">
                {showPersonalInfo ? "⌄" : "›"}
              </span>
            </button>

            {showPersonalInfo && (
              <div className="profile-personal-details">
                <div className="profile-field">
                  <span className="profile-label">Ad Soyad</span>
                  <span className="profile-value">
                    {profile.first_name} {profile.last_name}
                  </span>
                </div>

                <div className="profile-field">
                  <span className="profile-label">E-posta</span>
                  <span className="profile-value">{profile.email}</span>
                </div>

                <div className="profile-field">
                  <span className="profile-label">Doğum Tarihi</span>
                  <span className="profile-value">
                    {profile.date_of_birth
                      ? new Date(
                          `${profile.date_of_birth.slice(0, 10)}T00:00:00`,
                        ).toLocaleDateString("tr-TR")
                      : "—"}
                  </span>

                  {!showDateInput && (
                    <button
                      type="button"
                      className="birthdate-link"
                      onClick={() => {
                        setShowDateInput(true);
                        setDateMessage("");
                      }}
                    >
                      Doğum tarihini değiştir
                    </button>
                  )}

                  {showDateInput && (
                    <div className="birthdate-editor">
                      <input
                        type="date"
                        value={birthDate}
                        onChange={(event) => setBirthDate(event.target.value)}
                      />

                      <button
                        type="button"
                        className="birthdate-save"
                        onClick={handleSaveDate}
                        disabled={savingDate}
                      >
                        {savingDate ? "Kaydediliyor..." : "Kaydet"}
                      </button>

                      <button
                        type="button"
                        className="birthdate-cancel"
                        onClick={() => {
                          setShowDateInput(false);
                          setBirthDate(
                            profile.date_of_birth?.slice(0, 10) ?? "",
                          );
                          setDateMessage("");
                        }}
                      >
                        Vazgeç
                      </button>
                    </div>
                  )}

                  {dateMessage && (
                    <p className="birthdate-message">{dateMessage}</p>
                  )}
                </div>
              </div>
            )}

            <div
              className="profile-menu-row"
              onClick={() => navigate("/favorites")}
            >
              <span className="profile-menu-icon">❤️</span>
              <span>Favorilerim</span>
              <span className="profile-menu-arrow">›</span>
            </div>

            <div
              className="profile-menu-row"
              onClick={() => navigate("/orders")}
            >
              <span className="profile-menu-icon">🛍️</span>
              <span>Siparişlerim</span>
              <span className="profile-menu-arrow">›</span>
            </div>
          </div>
        </section>

        <section className="profile-section">
          <h2 className="profile-section-title">Destek ve Bilgi</h2>

          <div>
            <div
              className="profile-menu-row"
              onClick={() => navigate("/support")}
            >
              <span className="profile-menu-icon">🎧</span>
              <span>Yardım ve Destek</span>
              <span className="profile-menu-arrow">›</span>
            </div>

            <div
              className="profile-menu-row"
              onClick={() => navigate("/about")}
            >
              <span className="profile-menu-icon">ⓘ</span>
              <span>Site Hakkında</span>
              <span className="profile-menu-arrow">›</span>
            </div>
          </div>
        </section>

        <button type="button" className="profile-logout" onClick={handleLogout}>
          <span>↪</span>
          Çıkış Yap
        </button>
      </div>
    </div>
  );
}

export default Profile;
