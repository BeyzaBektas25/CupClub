import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getCurrentUser } from "../../services/auth";
import {
  getLoyaltyAccount,
  generateRewardQR,
  type LoyaltyResponse,
  type RewardQRResponse,
} from "../../services/loyalty";

const rewards = [
  { name: "Türk Kahvesi", type: "TURKISH_COFFEE", points: 100 },
  { name: "Filtre Kahve", type: "FILTER_COFFEE", points: 100 },
  { name: "Espresso", type: "ESPRESSO", points: 100 },
  { name: "Iced Americano", type: "ICED_AMERICANO", points: 150 },
  { name: "Elmalı Kurabiye", type: "APPLE_COOKIE", points: 150 },
  { name: "Brownie", type: "BROWNIE", points: 200 },
  { name: "Vişneli Brownie", type: "CHERRY_BROWNIE", points: 200 },
  { name: "Iced Latte", type: "ICED_LATTE", points: 200 },
  { name: "Iced Mocha", type: "ICED_MOCHA", points: 200 },
];

function Loyalty() {
  const [loyalty, setLoyalty] = useState<LoyaltyResponse | null>(null);
  const [qr, setQr] = useState<RewardQRResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedReward, setSelectedReward] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const token = sessionStorage.getItem("access_token");

  useEffect(() => {
    async function loadLoyalty() {
      if (!token) {
        setError("Sadakat hesabını görüntülemek için giriş yapmalısın.");
        setLoading(false);
        return;
      }

      try {
        const profile = await getCurrentUser(token);

        if (!profile.roles.includes("CUSTOMER")) {
          setError("Bu sayfa yalnızca müşteriler içindir.");
          return;
        }

        const data = await getLoyaltyAccount(profile.user.id, token);
        setLoyalty(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Hesap yüklenemedi.");
      } finally {
        setLoading(false);
      }
    }

    loadLoyalty();
  }, [token]);

  async function handleGenerateQR() {
    if (!token || !selectedReward) return;

    setError("");
    setMessage("");
    setQr(null);

    try {
      const profile = await getCurrentUser(token);

      const result = await generateRewardQR(
        profile.user.id,
        selectedReward,
        token,
      );

      setQr(result);
      setMessage("Ödül QR kodun oluşturuldu. Personel doğruladığında puanların düşecek.");

      const updated = await getLoyaltyAccount(profile.user.id, token);
      setLoyalty(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : "QR oluşturulamadı.");
    }
  }

  if (loading) return <p>Sadakat hesabın yükleniyor...</p>;

  if (error && !loyalty) {
    return (
      <div>
        <p>{error}</p>
        <Link to="/login">Giriş sayfasına dön</Link>
      </div>
    );
  }

  if (!loyalty) return <p>Sadakat hesabı bulunamadı.</p>;

  return (
    <div>
      <h1>Sadakat Kulübü</h1>

      <section>
        <h2>Puan ve Damgaların</h2>
        <p>Toplam Puan: {loyalty.account.total_points}</p>
        <p>Damgaların: {loyalty.account.current_stamps}</p>
      </section>

      <section>
        <h2>Ödülünü Seç</h2>
        <p>Puanlarını kullanarak aşağıdaki ödüllerden birini alabilirsin.</p>

        {rewards.map((reward) => (
          <label key={reward.type} style={{ display: "block", margin: "8px 0" }}>
            <input
              type="radio"
              name="reward"
              value={reward.type}
              checked={selectedReward === reward.type}
              onChange={() => setSelectedReward(reward.type)}
              disabled={loyalty.account.total_points < reward.points}
            />
            {" "}{reward.name} — {reward.points} puan
          </label>
        ))}

        <button
          type="button"
          onClick={handleGenerateQR}
          disabled={!selectedReward}
        >
          Ödül QR Kodumu Oluştur
        </button>
      </section>

      {message && <p>{message}</p>}
      {error && <p>{error}</p>}

      {qr && (
        <section>
          <h2>Ödül Kodun</h2>
          <p>{qr.reward_type}</p>
          <p>Geçerlilik süresi: 15 dakika</p>
          <p>QR kod anahtarı: {qr.qr_code_token}</p>
          <p>Personel doğruladığında {qr.points_cost} puan düşecek.</p>
        </section>
      )}

      <section>
        <h2>Puan Hareketlerin</h2>
        {loyalty.history.length === 0 ? (
          <p>Henüz puan hareketin bulunmuyor.</p>
        ) : (
          loyalty.history.map((item) => (
            <div key={item.id}>
              <p>
                {item.transaction_type} — {item.points_changed} puan,
                {" "}{item.stamps_changed} damga
              </p>
            </div>
          ))
        )}
      </section>

      <Link to="/customer">Ana sayfaya dön</Link>
    </div>
  );
}

export default Loyalty;
