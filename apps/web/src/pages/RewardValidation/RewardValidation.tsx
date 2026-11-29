import { useState } from "react";
import { Link } from "react-router-dom";
import { consumeRewardQR } from "../../services/loyalty";

function RewardValidation() {
  const [qrToken, setQrToken] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState("");

  async function handleValidation() {
    const token = sessionStorage.getItem("access_token");

    if (!token) {
      setError("Personel girişi yapmalısınız.");
      return;
    }

    if (!qrToken.trim()) {
      setError("Lütfen QR kod anahtarını girin.");
      return;
    }

    setLoading(true);
    setError("");
    setResult("");

    try {
      const response = await consumeRewardQR(qrToken.trim(), token);

      setResult(
        `${response.message} Ödül: ${response.reward}. Kullanılan puan: ${response.pointsSpent}. Kalan puan: ${response.remainingPoints}.`,
      );
      setQrToken("");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "QR kod doğrulanamadı.",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <h1>Ödül QR Doğrulama</h1>
      <p>Müşterinin ödül QR kod anahtarını girin.</p>

      <input
        type="text"
        value={qrToken}
        onChange={(event) => setQrToken(event.target.value)}
        placeholder="QR kod anahtarını girin"
      />

      <button
        type="button"
        onClick={handleValidation}
        disabled={loading}
      >
        {loading ? "Doğrulanıyor..." : "Ödülü Doğrula"}
      </button>

      {error && <p style={{ color: "red" }}>{error}</p>}
      {result && <p style={{ color: "green" }}>{result}</p>}

      <p>
        <Link to="/branch/orders">Şube siparişlerine dön</Link>
      </p>
    </div>
  );
}

export default RewardValidation;
