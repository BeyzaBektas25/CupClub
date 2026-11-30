
import { NavLink } from "react-router-dom";
import "./CustomerNav.css";
import cupclubLogo from "../assets/cupclub.logo.jpeg";

function CustomerNav() {
  return (
    <header className="customer-header">
      <NavLink to="/customer" className="brand">
        <img src={cupclubLogo} alt="CupClub Logo" />
      </NavLink>

      <nav className="customer-nav">
        <NavLink to="/customer" end>
          Ana Sayfa
        </NavLink>

        <NavLink to="/menu">
          Menü
        </NavLink>

        <NavLink to="/cart" className="nav-cart">
          Sepetim
        </NavLink>

        <NavLink to="/profile">
          Profilim
        </NavLink>
      </nav>
    </header>
  );
}

export default CustomerNav;
