import { useEffect, useState } from "react";
import { Routes, Route, Navigate, useNavigate } from "react-router-dom";

import Login from "./pages/Login/Login";
import Register from "./pages/Register/Register";
import BranchOrders from "./pages/BranchOrders/BranchOrders";
import CentralAdmin from "./pages/CentralAdmin/CentralAdmin";
import CustomerHome from "./pages/CustomerHome/CustomerHome";
import BranchSelection from "./pages/BranchSelection/BranchSelection";
import Menu from "./pages/Menu/Menu";
import Cart from "./pages/Cart/Cart";
import Loyalty from "./pages/Loyalty/Loyalty";
import RewardValidation from "./pages/RewardValidation/RewardValidation";
import Profile from "./pages/Profile/Profile";
import Orders from "./pages/Orders/Orders";
import Support from "./pages/Support/Support";
import About from "./pages/About/About";
import Favorites from "./pages/Favorites/Favorites";
import BranchProfile from "./pages/BranchProfile/BranchProfile";
import RewardQR from "./pages/RewardQR/RewardQR";
import CentralAdminHome from "./pages/CentralAdmin/CentralAdminHome";
import BranchManagement from "./pages/CentralAdmin/BranchManagement";
import ProductManagement from "./pages/CentralAdmin/ProductManagement";
import PricingManagement from "./pages/CentralAdmin/PricingManagement";
import CampaignManagement from "./pages/CentralAdmin/CampaignManagement";
import StaffManagement from "./pages/CentralAdmin/StaffManagement";


function App() {
  const navigate = useNavigate();
  const [accountDeactivated, setAccountDeactivated] = useState(false);

  useEffect(() => {
    const handleAccountDeactivated = () => {
      setAccountDeactivated(true);
    };

    window.addEventListener(
      "staff-account-deactivated",
      handleAccountDeactivated,
    );

    return () => {
      window.removeEventListener(
        "staff-account-deactivated",
        handleAccountDeactivated,
      );
    };
  }, []);

  useEffect(() => {
    if (!accountDeactivated) return;

    const preventEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
      }
    };

    window.addEventListener("keydown", preventEscape);

    return () => {
      window.removeEventListener("keydown", preventEscape);
    };
  }, [accountDeactivated]);

  const handleForcedLogout = () => {
    sessionStorage.removeItem("access_token");
    setAccountDeactivated(false);
    navigate("/login", { replace: true });
  };

  return (
    <>
      <Routes>
        <Route path="/branch/profile" element={<BranchProfile />} />
        <Route path="/favorites" element={<Favorites />} />
        <Route path="/support" element={<Support />} />
        <Route path="/about" element={<About />} />
        <Route path="/orders" element={<Orders />} />
        <Route path="/profile" element={<Profile />} />
        <Route path="/branch/rewards" element={<RewardValidation />} />
        <Route path="/loyalty" element={<Loyalty />} />
        <Route path="/cart" element={<Cart />} />
        <Route path="/" element={<Navigate to="/login" replace />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/branch/orders" element={<BranchOrders />} />
        <Route path="/central" element={<CentralAdminHome />} />
        <Route path="/central/branches" element={<BranchManagement />} />
        <Route path="/central/legacy" element={<CentralAdmin />} />
        <Route path="/customer" element={<CustomerHome />} />
        <Route path="/branches" element={<BranchSelection />} />
        <Route path="/menu" element={<Menu />} />
        <Route path="/branch/reward-qr" element={<RewardQR />} />
        <Route path="/central/products" element={<ProductManagement />} />
        <Route path="/central/pricing" element={<PricingManagement />} />
        <Route path="/central/campaigns" element={<CampaignManagement />} />
        <Route path="/central/staff" element={<StaffManagement />} />
      </Routes>

      {accountDeactivated && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 99999,
            backgroundColor: "rgba(0, 0, 0, 0.65)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "20px",
          }}
        >
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="deactivated-title"
            aria-describedby="deactivated-message"
            style={{
              width: "100%",
              maxWidth: "420px",
              backgroundColor: "#FCF5E9",
              borderRadius: "16px",
              padding: "32px 24px",
              textAlign: "center",
              boxShadow: "0 10px 35px rgba(0,0,0,0.25)",
            }}
          >
            <h2
              id="deactivated-title"
              style={{
                color: "#7A4A2F",
                marginTop: 0,
                marginBottom: "16px",
              }}
            >
              Hesabınız Pasifleştirildi
            </h2>

            <p
              id="deactivated-message"
              style={{
                color: "#5C4638",
                lineHeight: 1.6,
                marginBottom: "24px",
              }}
            >
              Personel hesabınız yönetici tarafından pasifleştirildi.
              Güvenliğiniz için oturumunuz sonlandırılmalıdır.
            </p>

            <button
              type="button"
              onClick={handleForcedLogout}
              style={{
                width: "100%",
                padding: "13px 20px",
                border: "none",
                borderRadius: "8px",
                backgroundColor: "#7A4A2F",
                color: "#FFFFFF",
                fontSize: "15px",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              Oturumu Kapat
            </button>
          </div>
        </div>
      )}
    </>
  );
}

export default App;
