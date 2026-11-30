// Assets klasöründeki ürün görsellerini otomatik bulur.
const productImages = import.meta.glob("../assets/**/*.{jpg,jpeg,png,webp}", {
  eager: true,
  import: "default",
}) as Record<string, string>;

// Türkçe karakterleri ve boşlukları eşleştirmeye uygun hâle getirir.
function normalizeName(name: string): string {
  return name
    .toLocaleLowerCase("tr-TR")
    .replace(/ı/g, "i")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]/g, "");
}

// Dosya adı ile ürün adı farklı olan özel durumlar.
const imageAliases: Record<string, string> = {
  sanssebastiancheesecake: "sansebastian",
  sicakcikolata: "sicakcikolata",
};

// Ürün adına karşılık gelen görseli bulur.
export function getProductImage(productName: string): string | undefined {
  const normalizedName = normalizeName(productName);

  const imageName = imageAliases[normalizedName] ?? normalizedName;

  const matchingImage = Object.entries(productImages).find(([path]) => {
    const fileName = path
      .split("/")
      .pop()
      ?.replace(/\.(jpg|jpeg|png|webp)$/i, "");

    return normalizeName(fileName ?? "") === imageName;
  });

  return matchingImage?.[1];
}
