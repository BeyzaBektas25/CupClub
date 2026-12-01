import { useState } from "react";
import { Link } from "react-router-dom";
import { consumeRewardQR } from "../../services/loyalty";
import { QrCode, ArrowLeft, Coffee } from "lucide-react";
import "./RewardValidation.css";
import cupclubLogo from "../../assets/cupclub.logo.jpeg";

function RewardValidation() {
  const [qrToken, setQrToken] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState("");

  async function handleValidation() {
    const token = sessionStorage.getItem("access_token");

    if (!token) {
      setError("Personel girişi yapmalısınız.");
      setResult("");
      return;
    }

    if (!qrToken.trim()) {
      setError("Lütfen QR kod anahtarını girin.");
      setResult("");
      return;
    }

    setLoading(true);
    setError("");
    setResult("");

    try {
      const response = await consumeRewardQR(qrToken.trim(), token);

      setResult(
        `${response.message} Kullanılan damga: ${response.stampsSpent}. Kalan damga: ${response.remainingStamps}.`,
      );
      setQrToken("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "QR kod doğrulanamadı.");
    } finally {
      setLoading(false);
    }
  }

  return (
  <div className="reward-validation-page">
    <div className="reward-validation-container">
      <img
        src={cupclubLogo}
        alt="CupClub Logo"
        className="reward-validation-logo"
      />

      <Link to="/branch/orders" className="reward-validation-back">
        <ArrowLeft size={18} />
        Şube siparişlerine dön
      </Link>

      <div className="reward-validation-card">
          <div className="reward-validation-icon">
            <QrCode size={38} strokeWidth={1.6} />
          </div>

          <h1>Ödül QR Doğrulama</h1>

          <p className="reward-validation-description">
            Müşterinin ücretsiz Türk kahvesi ödülünü kullanabilmesi için QR kod
            anahtarını girin.
          </p>

          <div className="reward-validation-reward">
            <Coffee size={21} />
            <span>Ücretsiz Türk Kahvesi</span>
          </div>

          <label htmlFor="reward-token">QR Kod Anahtarı</label>

          <input
            id="reward-token"
            type="text"
            value={qrToken}
            onChange={(event) => setQrToken(event.target.value)}
            placeholder="QR kod anahtarını girin"
            disabled={loading}
          />

          <button
            type="button"
            className="reward-validation-button"
            onClick={handleValidation}
            disabled={loading}
          >
            {loading ? "Doğrulanıyor..." : "Ödülü Doğrula"}
          </button>

          {error && (
            <div className="reward-validation-message error">{error}</div>
          )}

          {result && (
            <div className="reward-validation-message success">{result}</div>
          )}
        </div>
      </div>
    </div>
  );
}

export default RewardValidation;
