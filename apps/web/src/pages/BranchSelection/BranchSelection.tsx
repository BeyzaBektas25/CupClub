import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getBranches, type Branch } from '../../services/branches';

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

  if (loading) {
    return <p>Şubeler yükleniyor...</p>;
  }

  if (error) {
    return <p>{error}</p>;
  }

  return (
    <div>
      <h1>CupClub</h1>
      <h2>Şube Seçimi</h2>
      <p>Devam etmek istediğin şubeyi seç.</p>

      {branches.length === 0 ? (
        <p>Şu anda görüntülenebilecek aktif şube bulunmuyor.</p>
      ) : (
        branches.map((branch) => (
          <div key={branch.id}>
            <h3>{branch.name}</h3>
            <p>{branch.address}</p>
            <button onClick={() => handleBranchSelect(branch)}>
              Bu Şubeyi Seç
            </button>
          </div>
        ))
      )}
    </div>
  );
}

export default BranchSelection;
