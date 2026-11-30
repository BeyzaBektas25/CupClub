import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { loginUser, getCurrentUser } from "../../services/auth";
import "./Login.css";
import cupclubLogo from "../../assets/cupclub_logo_yazisiz.jpeg";

function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setError("");
    setLoading(true);

    try {
      const response = await loginUser({
        email,
        password,
      });

      sessionStorage.setItem("access_token", response.access_token);

      const profile = await getCurrentUser(response.access_token);

      if (profile.roles.includes("BRANCH_STAFF")) {
        navigate("/branch/orders");
      } else if (profile.roles.includes("CENTRAL_ADMIN")) {
        navigate("/central");
      } else if (profile.roles.includes("SYSTEM_ADMIN")) {
        navigate("/system");
      } else if (profile.roles.includes("CUSTOMER")) {
        navigate("/branches");
      } else {
        setError("Bu kullanıcı için tanımlanmış bir panel bulunamadı.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Bir hata oluştu.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="login-page">
      <div className="login-card">
        <div className="login-logo">
          <div className="login-brand">
            <img src={cupclubLogo} alt="CupClub Logo" />
            <h1>CupClub</h1>
          </div>
          <p>Kahvenin en tatlı hali ♡</p>
        </div>

        <div className="login-title">
          <h2>Tekrar Hoş Geldin!</h2>
          <p>Hesabına giriş yap ve lezzetli molana devam et.</p>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="login-form-group">
            <label htmlFor="email">E-posta</label>
            <input
              id="email"
              type="email"
              placeholder="E-posta adresin"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </div>

          <div className="login-form-group">
            <label htmlFor="password">Şifre</label>
            <input
              id="password"
              type="password"
              placeholder="Şifren"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
          </div>

          {error && <p className="login-error">{error}</p>}

          <button className="login-submit" type="submit" disabled={loading}>
            {loading ? "Giriş yapılıyor..." : "Giriş Yap"}
          </button>
        </form>

        <p className="login-register">
          Hesabın yok mu? <Link to="/register">Kayıt ol</Link>
        </p>

        <div className="login-guest">
          <button type="button" onClick={() => navigate("/branches")}>
            Misafir olarak devam et
          </button>
        </div>
      </div>
    </div>
  );
}

export default Login;
