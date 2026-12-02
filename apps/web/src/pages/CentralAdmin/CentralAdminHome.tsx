import { useNavigate } from "react-router-dom";
import cupclubLogo from "../../assets/cupclub.logo.jpeg";
import "./CentralAdmin.css";

function CentralAdminHome() {
  const navigate = useNavigate();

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
