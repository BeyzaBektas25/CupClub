import CustomerNav from "../../components/CustomerNav";
import "./Support.css";

function Support() {
  return (
    <div className="support-page">
      <CustomerNav />

      <main className="support-content">
        <h1>Yardım ve Destek</h1>

        <div className="support-card">
          <div className="support-question">
            <span>🛍️</span>
            <h2>Nasıl sipariş verebilirim?</h2>
          </div>
          <p>
            Önce şubeni seç. Menüden dilediğin ürünü ve ürün
            özelleştirmelerini seçerek sepetine ekle. Sepetinden
            siparişini tamamlayabilirsin. Afiyet olsun!
          </p>
        </div>

        <div className="support-card">
          <div className="support-question">
            <span>📍</span>
            <h2>Şubemi nasıl değiştiririm?</h2>
          </div>
          <p>
            Ana sayfada bulunan seçili şube kartına dokunarak
            başka bir şube seçebilirsin.
          </p>
        </div>

        <div className="support-card">
          <div className="support-question">
            <span>🧾</span>
            <h2>Siparişimi nereden takip edebilirim?</h2>
          </div>
          <p>
            Sipariş oluşturduktan sonra sipariş takip ekranından
            siparişinin güncel durumunu görüntüleyebilirsin.
          </p>
        </div>

        <div className="support-card">
          <div className="support-question">
            <span>🎁</span>
            <h2>Sadakat puanlarımı nereden görebilirim?</h2>
          </div>
          <p>
            Profilim sayfasındaki Sadakat Kulübüm bölümünden
            puanlarını, damgalarını ve ödüllerini inceleyebilirsin.
          </p>
        </div>
      </main>
    </div>
  );
}

export default Support;