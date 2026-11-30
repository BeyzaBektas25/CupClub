import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { registerUser } from "../../services/auth";
import cupclubLogo from "../../assets/cupclub_logo_yazisiz.jpeg";
import "./Register.css";

function Register() {
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);
  const [dateOfBirth, setDateOfBirth] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setError("");
    setSuccess("");

    if (password.length < 6) {
      setError("Şifre en az 6 karakter olmalıdır.");
      return;
    }

    setLoading(true);

    try {
      await registerUser({
        first_name: firstName,
        last_name: lastName,
        email,
        password,
        date_of_birth: dateOfBirth,
      });

      setSuccess("Kayıt başarılı! Artık giriş yapabilirsiniz.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Bir hata oluştu.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="register-page">
      <div className="register-card">
        <div className="register-logo">
          <div className="register-brand">
            <img src={cupclubLogo} alt="CupClub Logo" />
            <h1>CupClub</h1>
          </div>
          <p>Kahvenin en tatlı hali ♡</p>
        </div>

        <div className="register-title">
          <h2>Aramıza Hoş Geldin!</h2>
          <p>Hemen hesabını oluştur, lezzetli molana katıl.</p>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="register-form-group">
            <label htmlFor="firstName">Ad</label>
            <input
              id="firstName"
              type="text"
              placeholder="Adın"
              value={firstName}
              onChange={(event) => setFirstName(event.target.value)}
              required
            />
          </div>

          <div className="register-form-group">
            <label htmlFor="lastName">Soyad</label>
            <input
              id="lastName"
              type="text"
              placeholder="Soyadın"
              value={lastName}
              onChange={(event) => setLastName(event.target.value)}
              required
            />
          </div>

          <div className="register-form-group">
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

          <div className="register-form-group">
            <label htmlFor="password">Şifre</label>
            <input
              id="password"
              type="password"
              placeholder="En az 6 karakter"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              minLength={6}
              required
            />
          </div>

          <div className="register-form-group">
            <label htmlFor="dateOfBirth">Doğum Tarihi</label>
            <input
              id="dateOfBirth"
              type="date"
              value={dateOfBirth}
              onChange={(event) => setDateOfBirth(event.target.value)}
              max={new Date().toISOString().split("T")[0]}
              required
            />
          </div>

          {error && <p className="register-message register-error">{error}</p>}

          {success && (
            <p className="register-message register-success">{success}</p>
          )}

          <button className="register-submit" type="submit" disabled={loading}>
            {loading ? "Kayıt yapılıyor..." : "Kayıt Ol"}
          </button>
        </form>

        <p className="register-login">
          Zaten hesabın var mı? <Link to="/login">Giriş yap</Link>
        </p>
      </div>
    </div>
  );
}

export default Register;
