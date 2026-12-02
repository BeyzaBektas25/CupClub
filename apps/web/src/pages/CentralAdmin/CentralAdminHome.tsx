import { useNavigate } from "react-router-dom";
import { useState } from "react";
import cupclubLogo from "../../assets/cupclub.logo.jpeg";
import "./CentralAdmin.css";

function CentralAdminHome() {
  const navigate = useNavigate();
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

  const handleLogout = () => {
    sessionStorage.removeItem("access_token");
    sessionStorage.removeItem("selectedBranchName");
    navigate("/login");
  };

  const sections = [
    {
      title: "Şube Yönetimi",
      path: "/central/branches",
      options: [
        { title: "Mevcut Şubeleri Görüntüle", path: "/central/branches" },
        { title: "Şube Ekle", path: "/central/branches" },
      ],
    },
    {
      title: "Ürün Yönetimi",
      path: "/central/products",
      options: [
        { title: "Yeni Ürün Ekle", path: "/central/products" },
        { title: "Mevcut Ürünleri Görüntüle", path: "/central/products" },
        { title: "Pasif Ürünleri Görüntüle", path: "/central/products" },
      ],
    },
    {
      title: "Fiyat ve Stok Yönetimi",
      path: "/central/pricing",
      options: [{ title: "Fiyat ve Stok Düzenle", path: "/central/pricing" }],
    },
    {
      title: "Kampanya Yönetimi",
      path: "/central/campaigns",
      options: [
        { title: "Yeni Kampanya Oluştur", path: "/central/campaigns" },
        { title: "Mevcut Kampanyaları Görüntüle", path: "/central/campaigns" },
      ],
    },
    {
      title: "Personel Yönetimi",
      path: "/central/staff",
      options: [
        { title: "Mevcut Personellerimi Görüntüle", path: "/central/staff" },
        { title: "Yeni Personel Ekle", path: "/central/staff" },
      ],
    },
  ];

  return (
    <div className="central-admin" style={{ position: "relative" }}>
      <button
        type="button"
        onClick={() => setShowLogoutConfirm(true)}
        style={{
          position: "absolute",
          top: "20px",
          right: "40px",
        }}
      >
        Çıkış Yap
      </button>
      {showLogoutConfirm && (
        <div
          style={{
            position: "absolute",
            top: "65px",
            right: "20px",
            backgroundColor: "#ECCAB9",
            padding: "16px",
            borderRadius: "10px",
            zIndex: 10,
          }}
        >
          <p style={{ marginBottom: "16px" }}>
            Çıkış yapmak istediğinize emin misiniz?
          </p>

          <button
            type="button"
            onClick={handleLogout}
            style={{ marginRight: "10px" }}
          >
            Çıkış Yap
          </button>

          <button type="button" onClick={() => setShowLogoutConfirm(false)}>
            İptal
          </button>
        </div>
      )}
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

      <div className="central-admin-menu">
        {sections.map((section) => (
          <div className="central-admin-menu-section" key={section.title}>
            <button
              type="button"
              className="central-admin-menu-trigger"
              onClick={() => navigate(section.path)}
            >
              <span>{section.title}</span>
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

export default CentralAdminHome;
