import { useState } from "react";

/**
 * UserStats Component
 * 
 * Menampilkan info wallet user dan tombol delegate.
 * DELEGATION adalah langkah kritis yang sering dilupakan!
 */
export default function UserStats({ dao, account }) {
  const [delegating, setDelegating] = useState(false);
  const [delegateStatus, setDelegateStatus] = useState(null);

  const handleDelegate = async () => {
    setDelegating(true);
    setDelegateStatus(null);
    try {
      const txHash = await dao.delegate();
      setDelegateStatus({ type: "success", hash: txHash });
    } catch (err) {
      setDelegateStatus({ type: "error", msg: err.message });
    } finally {
      setDelegating(false);
    }
  };

  const hasTokens = parseFloat(dao.userTokenBalance) > 0;
  const hasVotingPower = parseFloat(dao.userVotingPower) > 0;

  return (
    <div className="user-stats">
      <div className="stats-grid">
        <div className="stat-item">
          <div className="stat-icon">🪙</div>
          <div className="stat-content">
            <span className="stat-value">{parseFloat(dao.userTokenBalance).toLocaleString()}</span>
            <span className="stat-label">GVT Balance</span>
          </div>
        </div>

        <div className="stat-item">
          <div className="stat-icon">⚡</div>
          <div className="stat-content">
            <span className="stat-value">{parseFloat(dao.userVotingPower).toLocaleString()}</span>
            <span className="stat-label">Voting Power</span>
          </div>
        </div>

        <div className="stat-item">
          <div className="stat-icon">👤</div>
          <div className="stat-content">
            <span className="stat-value mono">{account?.slice(0, 6)}...{account?.slice(-4)}</span>
            <span className="stat-label">Connected Wallet</span>
          </div>
        </div>

        {/* Delegate Button — muncul jika punya token tapi belum delegate */}
        {hasTokens && !hasVotingPower && (
          <div className="stat-item delegate-cta">
            <div className="stat-icon">🔔</div>
            <div className="stat-content">
              <span className="stat-label">Aktifkan Voting Power</span>
              <button
                className="btn btn-primary btn-sm"
                onClick={handleDelegate}
                disabled={delegating}
              >
                {delegating ? "⏳ Processing..." : "⚡ Delegate ke Diri Sendiri"}
              </button>
              <span className="form-hint">
                Diperlukan sebelum bisa vote atau submit proposal
              </span>
            </div>
          </div>
        )}
      </div>

      {delegateStatus && (
        <div className={`tx-status ${delegateStatus.type}`}>
          {delegateStatus.type === "success"
            ? <>✅ Berhasil delegate!{" "}
                <a href={`https://sepolia.etherscan.io/tx/${delegateStatus.hash}`} target="_blank" rel="noopener noreferrer">
                  Etherscan ↗
                </a>
              </>
            : <>❌ {delegateStatus.msg}</>
          }
        </div>
      )}
    </div>
  );
}
