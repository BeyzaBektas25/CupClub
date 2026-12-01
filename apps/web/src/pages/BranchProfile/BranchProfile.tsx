import { useEffect, useState } from "react";
import { getCurrentUser } from "../../services/auth";
import "./BranchProfile.css";
import cupclubLogo from "../../assets/cupclub.logo.jpeg";

function BranchProfile() {
  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  

  useEffect(() => {
    async function loadProfile() {
      try {
        const token = sessionStorage.getItem("access_token");

        if (!token) {
          throw new Error("Oturum bulunamadı.");
        }

        const data = await getCurrentUser(token);
        setProfile(data);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Profil bilgileri yüklenemedi.",
        );
      } finally {
        setLoading(false);
      }
    }

    loadProfile();
  }, []);

  if (loading) {
    return <div className="branch-profile-page">Profil yükleniyor...</div>;
  }

  if (error || !profile) {
    return (
      <div className="branch-profile-page">
        {error || "Profil bilgileri bulunamadı."}
      </div>
    );
  }

  return (
    <div className="branch-profile-page">
      <div className="branch-profile-container">
  <img
    src={cupclubLogo}
    alt="CupClub Logo"
    className="branch-profile-logo"
  />

  <button
    className="branch-profile-back"
          onClick={() => window.history.back()}
        >
          ← Geri Dön
        </button>

        <h1>Personel Profilim</h1>
        <p className="branch-profile-description">
          Hesap bilgilerinizi buradan görüntüleyebilirsiniz.
        </p>

        <div className="branch-profile-card">
          <div className="branch-profile-avatar">
            {profile.user.first_name.charAt(0)}
            {profile.user.last_name.charAt(0)}
          </div>

          <h2>
            {profile.user.first_name} {profile.user.last_name}
          </h2>

          <span className="branch-profile-role">Şube Personeli</span>

          <div className="branch-profile-details">
            <div className="branch-profile-detail">
              <span>Ad Soyad</span>
              <strong>
                {profile.user.first_name} {profile.user.last_name}
              </strong>
            </div>

            <div className="branch-profile-detail">
              <span>E-posta</span>
              <strong>{profile.user.email}</strong>
            </div>

            <div className="branch-profile-detail">
              <span>Telefon</span>
              <strong>Belirtilmemiş</strong>
            </div>

            <div className="branch-profile-detail">
              <span>Şube No</span>
              <strong>{profile.branchId}</strong>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default BranchProfile;
