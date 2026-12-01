import { Routes, Route, Navigate } from "react-router-dom";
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

function App() {
  return (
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
      <Route path="/central" element={<CentralAdmin />} />
      <Route path="/customer" element={<CustomerHome />} />
      <Route path="/branches" element={<BranchSelection />} />
      <Route path="/menu" element={<Menu />} />
      <Route path="/branch/reward-qr" element={<RewardQR />} />
    </Routes>
  );
}

export default App;
