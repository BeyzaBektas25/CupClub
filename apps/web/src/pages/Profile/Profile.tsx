import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  getCurrentUser,
  updateDateOfBirth,
  type ProfileResponse,
} from "../../services/auth";
import CustomerNav from "../../components/CustomerNav";

function Profile() {
  const [profile, setProfile] = useState<ProfileResponse["user"] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [showDateInput, setShowDateInput] = useState(false);
  const [savingDate, setSavingDate] = useState(false);
  const [dateMessage, setDateMessage] = useState("");

  const navigate = useNavigate();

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
          err instanceof Error
            ? err.message
            : "Profil bilgileri yüklenemedi."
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
          : current
      );

      setBirthDate(response.date_of_birth.slice(0, 10));
      setShowDateInput(false);
      setDateMessage("Doğum tarihin başarıyla kaydedildi! ☕");
    } catch (err) {
      setDateMessage(
        err instanceof Error
          ? err.message
          : "Doğum tarihi kaydedilemedi."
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

  return (
    <div className="profile-page">
      <style>{`
        .profile-page {
          min-height: 100vh;
          box-sizing: border-box;
          padding: 40px 20px;
          background: #FCF5E9;
          color: #7A4A2F;
          font-family: Arial, sans-serif;
        }

        .profile-container {
          max-width: 650px;
          margin: 0 auto;
        }

        .profile-top {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 12px;
          margin-bottom: 35px;
        }

        .profile-top a {
          color: #7A4A2F;
          text-decoration: none;
          font-weight: 600;
        }

        .profile-card {
          background: white;
          border-radius: 22px;
          padding: 35px;
          box-shadow: 0 8px 25px rgba(122, 74, 47, 0.08);
        }

        .profile-card h1 {
          margin-top: 0;
          margin-bottom: 8px;
          font-size: 30px;
        }

        .profile-description {
          color: #94745F;
          margin-bottom: 30px;
        }

        .profile-field {
          padding: 17px 0;
          border-bottom: 1px solid #F0E4D6;
        }

        .profile-field:last-child {
          border-bottom: none;
        }

        .profile-label {
          display: block;
          color: #94745F;
          font-size: 13px;
          margin-bottom: 7px;
        }

        .profile-value {
          font-weight: 600;
          overflow-wrap: anywhere;
        }

        .birthdate-link {
          display: block;
          margin-top: 8px;
          padding: 0;
          border: none;
          background: transparent;
          color: #7A4A2F;
          font: inherit;
          font-weight: 600;
          text-decoration: underline;
          cursor: pointer;
        }

        .birthdate-editor {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 10px;
          margin-top: 12px;
        }

        .birthdate-editor input {
          padding: 10px;
          border: 1px solid #E9CCB4;
          border-radius: 9px;
          color: #7A4A2F;
          font: inherit;
        }

        .birthdate-save,
        .birthdate-cancel {
          padding: 10px 14px;
          border: none;
          border-radius: 9px;
          font-weight: 600;
          cursor: pointer;
        }

        .birthdate-save {
          background: #7A4A2F;
          color: white;
        }

        .birthdate-cancel {
          background: #E9CCB4;
          color: #7A4A2F;
        }

        .birthdate-message {
          margin-top: 10px;
          color: #7A4A2F;
          font-size: 13px;
        }

        .profile-actions {
          display: flex;
          flex-wrap: wrap;
          gap: 12px;
          margin-top: 30px;
        }

        .profile-button {
          display: inline-block;
          padding: 13px 20px;
          border-radius: 12px;
          background: #7A4A2F;
          color: white;
          text-decoration: none;
          border: none;
          font-size: 14px;
          font-weight: 600;
          cursor: pointer;
        }

        .profile-button.secondary {
          background: #E9CCB4;
          color: #7A4A2F;
        }

        .profile-button.logout {
          background: #ECCAB9;
          color: #7A4A2F;
        }

        .profile-error {
          color: #A33B2F;
          font-weight: 600;
        }

        @media (max-width: 480px) {
          .profile-card {
            padding: 24px;
          }

          .profile-top {
            align-items: flex-start;
            flex-direction: column;
          }
        }
      `}</style>

      <div className="profile-container">
        <CustomerNav />

        <main className="profile-card">
          <h1>Profilim</h1>
          <p className="profile-description">
            Hesap bilgilerini buradan görüntüleyebilirsin.
          </p>

          {loading ? (
            <p>Profil bilgilerin yükleniyor...</p>
          ) : error ? (
            <p className="profile-error">{error}</p>
          ) : profile ? (
            <>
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
                        `${profile.date_of_birth.slice(0, 10)}T00:00:00`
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
                          profile.date_of_birth?.slice(0, 10) ?? ""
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

              <div className="profile-actions">
                <Link to="/loyalty" className="profile-button">
                  Sadakat Kulübüm
                </Link>

                <Link to="/cart" className="profile-button secondary">
                  Sepetim
                </Link>

                <button
                  type="button"
                  className="profile-button logout"
                  onClick={handleLogout}
                >
                  Çıkış Yap
                </button>
              </div>
            </>
          ) : null}
        </main>
      </div>
    </div>
  );
}

export default Profile;