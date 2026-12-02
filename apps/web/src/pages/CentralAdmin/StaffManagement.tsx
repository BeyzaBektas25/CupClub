import { useEffect, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";

import { getBranches, type Branch } from "../../services/branches";
import {
  getStaff,
  createStaff,
  updateStaff,
  updateStaffStatus,
  deleteStaff,
  type Staff,
} from "../../services/users";

import "./CentralAdmin.css";

function StaffManagement() {
  const navigate = useNavigate();

  // ==========================================
  // ŞUBE BİLGİLERİ
  // ==========================================

  const [branches, setBranches] = useState<Branch[]>([]);

  // Seçilen şubenin ID'si
  const [selectedBranchId, setSelectedBranchId] = useState("");

  // ==========================================
  // PERSONEL LİSTESİ VE DURUMLARI
  // ==========================================

  const [staff, setStaff] = useState<Staff[]>([]);
  const [loadingStaff, setLoadingStaff] = useState(true);
  const [staffError, setStaffError] = useState("");

  // ==========================================
  // PERSONEL FORMU
  // ==========================================

  const [showStaffForm, setShowStaffForm] = useState(false);
  const [editingStaffId, setEditingStaffId] = useState<number | null>(null);

  const [staffFirstName, setStaffFirstName] = useState("");
  const [staffLastName, setStaffLastName] = useState("");
  const [staffEmail, setStaffEmail] = useState("");
  const [staffPhone, setStaffPhone] = useState("");
  const [staffPassword, setStaffPassword] = useState("");
  const [staffBranchId, setStaffBranchId] = useState("");

  const [savingStaff, setSavingStaff] = useState(false);
  const [updatingStaffStatusId, setUpdatingStaffStatusId] = useState<
    number | null
  >(null);
  const [deletingStaffId, setDeletingStaffId] = useState<number | null>(null);

  const [staffDeletePassword, setStaffDeletePassword] = useState("");

  // Seçilen şubeye bağlı personeller
  const filteredStaff =
    selectedBranchId === ""
      ? []
      : staff.filter((person) => String(person.branch_id) === selectedBranchId);

  // ==========================================
  // ŞUBELERİ VE PERSONELLERİ YÜKLE
  // ==========================================

  useEffect(() => {
    async function loadData() {
      const token = sessionStorage.getItem("access_token");

      if (!token) {
        setStaffError("Oturum bilgisi bulunamadı. Lütfen tekrar giriş yapın.");
        setLoadingStaff(false);
        return;
      }

      try {
        const [branchData, staffData] = await Promise.all([
          getBranches(token),
          getStaff(token),
        ]);

        setBranches(branchData);
        setStaff(staffData);
      } catch (err) {
        setStaffError(
          err instanceof Error
            ? err.message
            : "Personel veya şube bilgileri yüklenemedi.",
        );
      } finally {
        setLoadingStaff(false);
      }
    }

    loadData();
  }, []);

  // ==========================================
  // PERSONEL EKLEME VE DÜZENLEME
  // ==========================================

  async function handleSaveStaff(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const token = sessionStorage.getItem("access_token");

    if (!token) {
      setStaffError("Oturum bilgisi bulunamadı.");
      return;
    }

    if (!staffBranchId) {
      setStaffError("Lütfen personelin çalışacağı şubeyi seçin.");
      return;
    }

    try {
      setSavingStaff(true);
      setStaffError("");

      if (editingStaffId !== null) {
        await updateStaff(token, editingStaffId, {
          first_name: staffFirstName,
          last_name: staffLastName,
          email: staffEmail,
          phone: staffPhone,
          branch_id: Number(staffBranchId),
        });
      } else {
        if (!staffPassword) {
          setStaffError("Yeni personel için şifre girilmelidir.");
          return;
        }

        await createStaff(token, {
          first_name: staffFirstName,
          last_name: staffLastName,
          email: staffEmail,
          phone: staffPhone,
          password: staffPassword,
          branch_id: Number(staffBranchId),
        });
      }

      const updatedStaff = await getStaff(token);
      setStaff(updatedStaff);

      setStaffFirstName("");
      setStaffLastName("");
      setStaffEmail("");
      setStaffPhone("");
      setStaffPassword("");
      setStaffBranchId("");
      setEditingStaffId(null);
      setShowStaffForm(false);
    } catch (err) {
      setStaffError(
        err instanceof Error ? err.message : "Personel kaydedilemedi.",
      );
    } finally {
      setSavingStaff(false);
    }
  }

  // ==========================================
  // PERSONEL AKTİF / PASİF DURUMU
  // ==========================================

  async function handleToggleStaffStatus(person: Staff) {
    const token = sessionStorage.getItem("access_token");

    if (!token) {
      setStaffError("Oturum bilgisi bulunamadı.");
      return;
    }

    try {
      setUpdatingStaffStatusId(person.id);
      setStaffError("");

      const newStatus = !person.is_active;

      await updateStaffStatus(token, person.id, newStatus);

      setStaff((currentStaff) =>
        currentStaff.map((item) =>
          item.id === person.id ? { ...item, is_active: newStatus } : item,
        ),
      );
    } catch (err) {
      setStaffError(
        err instanceof Error ? err.message : "Personel durumu güncellenemedi.",
      );
    } finally {
      setUpdatingStaffStatusId(null);
    }
  }

  // ==========================================
  // PERSONEL SİLME
  // ==========================================

  async function handleDeleteStaff(id: number) {
    setDeletingStaffId(id);
    setStaffDeletePassword("");
    setStaffError("");
  }

  async function confirmDeleteStaff(id: number) {
    const token = sessionStorage.getItem("access_token");

    if (!token) {
      setStaffError("Oturum bilgisi bulunamadı.");
      return;
    }

    if (!staffDeletePassword.trim()) {
      setStaffError("Yönetici şifresi boş bırakılamaz.");
      return;
    }

    try {
      setStaffError("");

      await deleteStaff(token, id, staffDeletePassword);

      const updatedStaff = await getStaff(token);
      setStaff(updatedStaff);

      setDeletingStaffId(null);
      setStaffDeletePassword("");
    } catch (err) {
      setStaffError(
        err instanceof Error ? err.message : "Personel silinemedi.",
      );
    }
  }
  // ==========================================
  // SAYFA GÖRÜNÜMÜ
  // ==========================================

  return (
    <main className="central-admin">
      <div className="central-admin-header">
        <button
          type="button"
          style={{ marginBottom: "20px" }}
          onClick={() => navigate("/central")}
        >
          ← Ana sayfaya dön
        </button>

        <h1>Personel Yönetimi</h1>
      </div>

      {staffError && <p className="central-admin-error">{staffError}</p>}

      <section>
        <h2>Personel Yönetimi</h2>
        <p>Şube personellerini ekle, düzenle ve yönet.</p>

        {/* ŞUBE SEÇİMİ */}
        <div className="central-admin-staff-branch-select">
          <label htmlFor="staff-branch-select">
            Personellerini görüntülemek istediğin şube:
          </label>

          <select
            id="staff-branch-select"
            value={selectedBranchId}
            onChange={(e) => setSelectedBranchId(e.target.value)}
          >
            <option value="">Şube seçin</option>

            {branches.map((branch) => (
              <option key={branch.id} value={branch.id}>
                {branch.name}
              </option>
            ))}
          </select>
        </div>

        {/* YENİ PERSONEL EKLEME BUTONU */}
        <button
          type="button"
          onClick={() => {
            setEditingStaffId(null);
            setStaffFirstName("");
            setStaffLastName("");
            setStaffEmail("");
            setStaffPhone("");
            setStaffPassword("");
            setStaffBranchId(selectedBranchId);
            setStaffError("");
            setShowStaffForm(!showStaffForm);
          }}
        >
          {showStaffForm ? "Formu Kapat" : "Yeni Personel Ekle"}
        </button>

        {/* PERSONEL EKLEME / DÜZENLEME FORMU */}
        {showStaffForm && (
          <form onSubmit={handleSaveStaff}>
            <h3>
              {editingStaffId !== null
                ? "Personel Bilgilerini Düzenle"
                : "Yeni Personel"}
            </h3>

            <label>Ad</label>
            <input
              required
              value={staffFirstName}
              onChange={(e) => setStaffFirstName(e.target.value)}
              placeholder="Personelin adı"
            />

            <label>Soyad</label>
            <input
              required
              value={staffLastName}
              onChange={(e) => setStaffLastName(e.target.value)}
              placeholder="Personelin soyadı"
            />

            <label>E-posta</label>
            <input
              type="email"
              required
              value={staffEmail}
              onChange={(e) => setStaffEmail(e.target.value)}
              placeholder="personel@cupclub.com"
            />

            <label>Telefon</label>
            <input
              required
              value={staffPhone}
              onChange={(e) => setStaffPhone(e.target.value)}
              placeholder="05XXXXXXXXX"
            />

            {editingStaffId === null && (
              <>
                <label>Şifre</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={staffPassword}
                  onChange={(e) => setStaffPassword(e.target.value)}
                  placeholder="En az 6 karakter"
                />
              </>
            )}

            <label>Çalışacağı Şube</label>
            <select
              required
              value={staffBranchId}
              onChange={(e) => setStaffBranchId(e.target.value)}
            >
              <option value="">Şube seçin</option>

              {branches.map((branch) => (
                <option key={branch.id} value={branch.id}>
                  {branch.name}
                </option>
              ))}
            </select>

            {staffError && <p>{staffError}</p>}

            <button type="submit" disabled={savingStaff}>
              {savingStaff ? "Kaydediliyor..." : "Personeli Kaydet"}
            </button>
          </form>
        )}

        {/* ŞUBEYE GÖRE PERSONEL LİSTESİ */}
        {loadingStaff ? (
          <p>Personeller yükleniyor...</p>
        ) : selectedBranchId === "" ? (
          <p>Personelleri görüntülemek için önce bir şube seçin.</p>
        ) : filteredStaff.length === 0 ? (
          <p>Seçilen şubede kayıtlı personel bulunmuyor.</p>
        ) : (
          <div className="central-admin-staff-list">
            {filteredStaff.map((person) => (
              <article className="central-admin-staff-card" key={person.id}>
                <h3>
                  {person.first_name} {person.last_name}
                </h3>

                <p>
                  <strong>E-posta:</strong> <span>{person.email}</span>
                </p>

                <p>
                  <strong>Telefon:</strong> <span>{person.phone}</span>
                </p>

                <p>
                  <strong>Şube:</strong> <span>{person.branch_name}</span>
                </p>

                <p>
                  <strong>Durum:</strong>{" "}
                  <span>{person.is_active ? "Aktif" : "Pasif"}</span>
                </p>
                
                {/* PERSONEL DÜZENLEME */}
                <button
                  type="button"
                  onClick={() => {
                    setEditingStaffId(person.id);
                    setStaffFirstName(person.first_name);
                    setStaffLastName(person.last_name);
                    setStaffEmail(person.email);
                    setStaffPhone(person.phone);
                    setStaffPassword("");
                    setStaffBranchId(String(person.branch_id));
                    setStaffError("");
                    setShowStaffForm(true);
                  }}
                >
                  Düzenle
                </button>

                {/* PERSONEL AKTİF / PASİF */}
                <button
                  type="button"
                  disabled={updatingStaffStatusId === person.id}
                  onClick={() => handleToggleStaffStatus(person)}
                >
                  {updatingStaffStatusId === person.id
                    ? "Güncelleniyor..."
                    : person.is_active
                      ? "Pasifleştir"
                      : "Aktifleştir"}
                </button>

                {/* PERSONEL SİL */}
                <button
                  type="button"
                  onClick={() => handleDeleteStaff(person.id)}
                >
                  Sil
                </button>

                {/* PERSONEL SİLME ŞİFRE ALANI */}
                {deletingStaffId === person.id && (
                  <div
                    className="central-admin-delete-box"
                    style={{ marginTop: "16px" }}
                  >
                    <p>Personeli silmek için yönetici şifrenizi girin:</p>

                    <input
                      type="password"
                      value={staffDeletePassword}
                      onChange={(event) =>
                        setStaffDeletePassword(event.target.value)
                      }
                      placeholder="Yönetici şifresi"
                    />

                    <button
                      type="button"
                      onClick={() => confirmDeleteStaff(person.id)}
                    >
                      Silme İşlemini Onayla
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setDeletingStaffId(null);
                        setStaffDeletePassword("");
                      }}
                    >
                      İptal
                    </button>
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}

export default StaffManagement;
