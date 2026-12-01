import { useState } from "react";
import { consumeRewardQR } from "../../services/loyalty";
import "./RewardQR.css";

function RewardQR() {
  const [qrToken, setQrToken] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState<"success" | "error" | "">("");

  async function handleVerifyQR() {
    if (!qrToken.trim()) {
      setMessage("Lütfen QR kodunu girin.");
      setMessageType("error");
      return;
    }

    try {
      const token = sessionStorage.getItem("access_token");

      if (!token) {
        throw new Error("Oturum bulunamadı. Lütfen tekrar giriş yapın.");
      }

      setLoading(true);
      setMessage("");

      const result = await consumeRewardQR(qrToken.trim(), token);

      setMessage(
        `${result.message} Müşteriden ${result.stampsSpent} damga düşüldü. Kalan damga: ${result.remainingStamps}.`
      );
      setMessageType("success");
      setQrToken("");
    } catch (err) {
      setMessage(
        err instanceof Error
          ? err.message
          : "QR kodu doğrulanırken bir hata oluştu."
      );
      setMessageType("error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="reward-qr-page">
      <div className="reward-qr-container">
        <h1>Ödül QR Doğrulama</h1>
        <p>
          Müşterinin ücretsiz Türk kahvesi ödülünü kullanabilmesi için QR
          kodunu doğrulayın.
        </p>

        <div className="reward-qr-card">
          <label htmlFor="reward-qr-token">QR Kod</label>

          <input
            id="reward-qr-token"
            type="text"
            value={qrToken}
            onChange={(e) => setQrToken(e.target.value)}
            placeholder="QR kodunu buraya girin"
            disabled={loading}
          />

          <button onClick={handleVerifyQR} disabled={loading}>
            {loading ? "Doğrulanıyor..." : "QR Kodunu Doğrula"}
          </button>

          {message && (
            <div className={`reward-qr-message ${messageType}`}>
              {message}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default RewardQR;
