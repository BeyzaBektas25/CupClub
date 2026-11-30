import CustomerNav from "../../components/CustomerNav";
import cupclubLogo from "../../assets/cupclub.logo.jpeg";
import "./About.css";

function About() {
  return (
    <div className="about-page">
      <CustomerNav />

      <main className="about-content">
        <h1>Site Hakkında</h1>

        <div className="about-brand">
          <img src={cupclubLogo} alt="CupClub Logo" />
          <h2>CupClub</h2>
          <p>Kahvenin en tatlı hali ♡</p>
        </div>

        <div className="about-description">
          <p>
            Cupclub; kahve, çay, soğuk içecek ve tatlılarını seçtiğin
            şubeden kolayca sipariş verebilmen için tasarlanmış bir web
            sitesidir. Kampanyaları keşfedebilir, siparişlerini takip
            edebilir ve Sadakat Kulübü ile ödüllerini görüntüleyebilirsin.
          </p>
        </div>
      </main>
    </div>
  );
}

export default About;
