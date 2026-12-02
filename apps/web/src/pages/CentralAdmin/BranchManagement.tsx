import { useEffect, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";

import {
  getBranches,
  createBranch,
  deleteBranch,
  type Branch,
} from "../../services/branches";

import "./CentralAdmin.css";

function BranchManagement() {
  const navigate = useNavigate();

  const [branches, setBranches] = useState<Branch[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [activeView, setActiveView] = useState<string | null>(null);

  const [branchName, setBranchName] = useState("");
  const [branchAddress, setBranchAddress] = useState("");
  const [branchLatitude, setBranchLatitude] = useState("");
  const [branchLongitude, setBranchLongitude] = useState("");
  const [branchWorkingHours, setBranchWorkingHours] = useState("");

  const [deletingBranchId, setDeletingBranchId] = useState<number | null>(null);
  const [deletePassword, setDeletePassword] = useState("");

  useEffect(() => {
    async function loadBranches() {
      const token = sessionStorage.getItem("access_token");

      if (!token) {
        setError("Oturum bilgisi bulunamadı. Lütfen tekrar giriş yapın.");
        setLoading(false);
        return;
      }

      try {
        const data = await getBranches(token);
        setBranches(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Şubeler yüklenemedi.");
      } finally {
        setLoading(false);
      }
    }

    loadBranches();
  }, []);

  async function handleCreateBranch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const token = sessionStorage.getItem("access_token");

    if (!token) {
      setError("Oturum bilgisi bulunamadı.");
      return;
    }

    try {
      setError("");

      await createBranch(
        {
          name: branchName,
          address: branchAddress,
          latitude: branchLatitude ? Number(branchLatitude) : undefined,
          longitude: branchLongitude ? Number(branchLongitude) : undefined,
          working_hours: branchWorkingHours,
        },
        token,
      );

      const updatedBranches = await getBranches(token);
      setBranches(updatedBranches);

      setBranchName("");
      setBranchAddress("");
      setBranchLatitude("");
      setBranchLongitude("");
      setBranchWorkingHours("");
      setActiveView(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Şube oluşturulamadı.");
    }
  }

  function handleDeleteBranch(branchId: number) {
    setError("");
    setDeletePassword("");
    setDeletingBranchId(branchId);
  }

  async function confirmDeleteBranch(branchId: number) {
    const token = sessionStorage.getItem("access_token");

    if (!token) {
      setError("Oturum bilgisi bulunamadı.");
      return;
    }

    if (!deletePassword.trim()) {
      setError("Lütfen yönetici şifrenizi girin.");
      return;
    }

    try {
      setError("");

      await deleteBranch(branchId, deletePassword, token);

      const updatedBranches = await getBranches(token);
      setBranches(updatedBranches);

      setDeletingBranchId(null);
      setDeletePassword("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Şube silinemedi.");
    }
  }

  return (
    <div className="central-admin">
      <button
        type="button"
        style={{ marginBottom: "20px" }}
        onClick={() => navigate("/central")}
      >
        ← Ana Sayfaya Dön
      </button>

      <h1 className="central-admin-page-title">Şube Yönetimi</h1>

      {error && <p className="central-admin-error">{error}</p>}

      <div className="central-admin-menu">
        <div className="central-admin-menu-section">
          <button
            type="button"
            className="central-admin-menu-trigger"
            aria-expanded={activeView === "branches"}
            onClick={() =>
              setActiveView(activeView === "branches" ? null : "branches")
            }
          >
            <span>Mevcut Şubeleri Görüntüle</span>
            <span>{activeView === "branches" ? "−" : "+"}</span>
          </button>

          {activeView === "branches" && (
            <div className="central-admin-branch-list">
              {loading && <p>Şubeler yükleniyor...</p>}

              {!loading &&
                branches.map((branch) => (
                  <article
                    className="central-admin-branch-card"
                    key={branch.id}
                  >
                    <h2>{branch.name}</h2>
                    <p>{branch.address}</p>
                    <p>Durum: {branch.is_active ? "Aktif" : "Pasif"}</p>

                    <div className="central-admin-branch-actions">
                      <button
                        type="button"
                        onClick={() => handleDeleteBranch(branch.id)}
                      >
                        Şubeyi Sil
                      </button>
                    </div>

                    {deletingBranchId === branch.id && (
                      <div className="central-admin-delete-box">
                        <p>Şubeyi silmek için yönetici şifrenizi girin:</p>

                        <input
                          type="password"
                          value={deletePassword}
                          onChange={(event) =>
                            setDeletePassword(event.target.value)
                          }
                          placeholder="Yönetici şifresi"
                        />

                        <button
                          type="button"
                          style={{ marginRight: "10px" }}
                          onClick={() => confirmDeleteBranch(branch.id)}
                        >
                          Silme İşlemini Onayla
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setDeletingBranchId(null);
                            setDeletePassword("");
                          }}
                        >
                          İptal
                        </button>
                      </div>
                    )}
                  </article>
                ))}

              {!loading && branches.length === 0 && (
                <p>Kayıtlı şube bulunamadı.</p>
              )}
            </div>
          )}
        </div>

        <div className="central-admin-menu-section">
          <button
            type="button"
            className="central-admin-menu-trigger"
            aria-expanded={activeView === "new"}
            onClick={() => setActiveView(activeView === "new" ? null : "new")}
          >
            <span>Şube Ekle</span>
            <span>{activeView === "new" ? "−" : "+"}</span>
          </button>

          {activeView === "new" && (
            <form
              className="central-admin-branch-form"
              onSubmit={handleCreateBranch}
            >
              <label>Şube Adı</label>
              <input
                value={branchName}
                onChange={(event) => setBranchName(event.target.value)}
                required
              />

              <label>Adres</label>
              <input
                value={branchAddress}
                onChange={(event) => setBranchAddress(event.target.value)}
                required
              />

              <label>Enlem</label>
              <input
                type="number"
                step="any"
                value={branchLatitude}
                onChange={(event) => setBranchLatitude(event.target.value)}
              />

              <label>Boylam</label>
              <input
                type="number"
                step="any"
                value={branchLongitude}
                onChange={(event) => setBranchLongitude(event.target.value)}
              />

              <label>Çalışma Saatleri</label>
              <input
                value={branchWorkingHours}
                onChange={(event) => setBranchWorkingHours(event.target.value)}
                placeholder="08:00 - 23:00"
                required
              />

              <button type="submit">Şubeyi Kaydet</button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

export default BranchManagement;
