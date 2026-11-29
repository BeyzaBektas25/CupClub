import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getBranches, type Branch } from '../../services/branches';
import './BranchSelection.css';

function BranchSelection() {
  const [branches, setBranches] = useState<Branch[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    async function fetchBranches() {
      try {
        const data = await getBranches();
        setBranches(data.filter((branch) => branch.is_active));
      } catch (err) {
        setError(
          err instanceof Error ? err.message : 'Şubeler yüklenemedi.'
        );
      } finally {
        setLoading(false);
      }
    }

    fetchBranches();
  }, []);

  function handleBranchSelect(branch: Branch) {
    sessionStorage.setItem('selectedBranchId', String(branch.id));
    sessionStorage.setItem('selectedBranchName', branch.name);
    navigate('/customer');
  }

  return (
    <div className="branch-selection">
      <header className="branch-header">
        <span className="branch-brand">CupClub</span>
      </header>

      <main className="branch-main">
        <section className="branch-intro">
          <h1>Şubelerimiz</h1>
          <p>Sipariş vermek istediğin şubeyi seç.</p>
        </section>

        {loading ? (
          <p className="branch-message">Şubeler yükleniyor...</p>
        ) : error ? (
          <p className="branch-message branch-error">{error}</p>
        ) : branches.length === 0 ? (
          <p className="branch-message">
            Şu anda görüntülenebilecek aktif şube bulunmuyor.
          </p>
        ) : (
          <section className="branch-list">
            {branches.map((branch) => (
              <article className="branch-card" key={branch.id}>
                <h2>{branch.name}</h2>

                <div className="branch-detail">
                  <span className="branch-icon">♧</span>
                  <p>{branch.address}</p>
                </div>

                <div className="branch-detail">
                  <span className="branch-icon">◷</span>
                  <p>Çalışma saatleri: {branch.working_hours}</p>
                </div>

                <button
                  className="branch-select-button"
                  onClick={() => handleBranchSelect(branch)}
                >
                  Bu şubeyi seç
                </button>
              </article>
            ))}
          </section>
        )}

        <p className="branch-footer">
          Seçtiğin şubeye göre menü ve fiyatlar gösterilir.
        </p>
      </main>
    </div>
  );
}

export default BranchSelection;
