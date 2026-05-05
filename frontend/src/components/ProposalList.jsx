import { useState, useEffect } from "react";
import { ethers } from "ethers";

/**
 * STATE LABELS — mapping angka ke nama yang human-readable
 * OpenZeppelin Governor ProposalState enum:
 * 0=Pending, 1=Active, 2=Canceled, 3=Defeated,
 * 4=Succeeded, 5=Queued, 6=Expired, 7=Executed
 */
const STATE_CONFIG = {
  0: { label: "Pending",   color: "#f59e0b", emoji: "⏳", desc: "Menunggu voting dimulai" },
  1: { label: "Active",    color: "#10b981", emoji: "🗳️", desc: "Sedang berlangsung" },
  2: { label: "Canceled",  color: "#6b7280", emoji: "❌", desc: "Dibatalkan" },
  3: { label: "Defeated",  color: "#ef4444", emoji: "✗",  desc: "Ditolak / Quorum tidak tercapai" },
  4: { label: "Succeeded", color: "#3b82f6", emoji: "✓",  desc: "Disetujui, siap di-queue" },
  5: { label: "Queued",    color: "#8b5cf6", emoji: "⏰", desc: "Menunggu timelock" },
  6: { label: "Expired",   color: "#6b7280", emoji: "⌛", desc: "Kadaluarsa" },
  7: { label: "Executed",  color: "#059669", emoji: "🎉", desc: "Berhasil dieksekusi!" },
};

export default function ProposalList({ dao, account, signer }) {
  const [votingStates, setVotingStates] = useState({}); // { proposalId: hasVoted }
  const [txStatus, setTxStatus] = useState({}); // { proposalId: "loading" | "success" | "error" }

  // Cek status has-voted untuk setiap proposal
  useEffect(() => {
    if (!account || !dao.proposals.length) return;
    
    const checkVotes = async () => {
      const states = {};
      for (const p of dao.proposals) {
        states[p.id] = await dao.hasVoted(p.id);
      }
      setVotingStates(states);
    };
    checkVotes();
  }, [dao.proposals, account]);

  const handleVote = async (proposalId, support) => {
    setTxStatus(prev => ({ ...prev, [proposalId]: "loading" }));
    try {
      const txHash = await dao.castVote(proposalId, support);
      setTxStatus(prev => ({ ...prev, [proposalId]: { status: "success", hash: txHash } }));
      setVotingStates(prev => ({ ...prev, [proposalId]: true }));
    } catch (err) {
      setTxStatus(prev => ({ ...prev, [proposalId]: { status: "error", msg: err.message } }));
    }
  };

  const handleQueue = async (proposal) => {
    setTxStatus(prev => ({ ...prev, [proposal.id]: "loading" }));
    try {
      await dao.queueProposal(proposal);
      setTxStatus(prev => ({ ...prev, [proposal.id]: { status: "success" } }));
    } catch (err) {
      setTxStatus(prev => ({ ...prev, [proposal.id]: { status: "error", msg: err.message } }));
    }
  };

  const handleExecute = async (proposal) => {
    setTxStatus(prev => ({ ...prev, [proposal.id]: "loading" }));
    try {
      await dao.executeProposal(proposal);
      setTxStatus(prev => ({ ...prev, [proposal.id]: { status: "success" } }));
    } catch (err) {
      setTxStatus(prev => ({ ...prev, [proposal.id]: { status: "error", msg: err.message } }));
    }
  };

  if (dao.proposals.length === 0) {
    return (
      <div className="empty-state">
        <div className="empty-icon">📋</div>
        <h3>Belum ada proposal</h3>
        <p>Jadilah yang pertama submit proposal untuk DAO ini!</p>
      </div>
    );
  }

  return (
    <div className="proposal-list">
      {dao.proposals.map((proposal) => {
        const stateConfig = STATE_CONFIG[proposal.state] || STATE_CONFIG[0];
        const totalVotes = parseFloat(proposal.forVotes) + parseFloat(proposal.againstVotes) + parseFloat(proposal.abstainVotes);
        const forPct = totalVotes > 0 ? (parseFloat(proposal.forVotes) / totalVotes * 100) : 0;
        const againstPct = totalVotes > 0 ? (parseFloat(proposal.againstVotes) / totalVotes * 100) : 0;
        const hasVotedThisProposal = votingStates[proposal.id];
        const status = txStatus[proposal.id];
        
        return (
          <div key={proposal.id} className="proposal-card">
            {/* Header */}
            <div className="proposal-header">
              <div className="proposal-state-badge" style={{ background: stateConfig.color + "20", color: stateConfig.color }}>
                {stateConfig.emoji} {stateConfig.label}
              </div>
              <span className="proposal-id">
                #{proposal.id.slice(0, 8)}...
              </span>
            </div>

            {/* Description */}
            <h3 className="proposal-title">{proposal.description}</h3>
            <p className="proposal-proposer">
              Diusulkan oleh: <span className="address">{proposal.proposer.slice(0,6)}...{proposal.proposer.slice(-4)}</span>
            </p>

            {/* Vote Bars */}
            <div className="vote-stats">
              <div className="vote-bar-container">
                <div className="vote-bar-label">
                  <span>✓ For</span>
                  <span className="vote-count">{parseFloat(proposal.forVotes).toLocaleString()} GVT</span>
                </div>
                <div className="vote-bar">
                  <div className="vote-bar-fill for" style={{ width: `${forPct}%` }} />
                </div>
              </div>
              
              <div className="vote-bar-container">
                <div className="vote-bar-label">
                  <span>✗ Against</span>
                  <span className="vote-count">{parseFloat(proposal.againstVotes).toLocaleString()} GVT</span>
                </div>
                <div className="vote-bar">
                  <div className="vote-bar-fill against" style={{ width: `${againstPct}%` }} />
                </div>
              </div>
              
              <div className="vote-bar-container">
                <div className="vote-bar-label">
                  <span>○ Abstain</span>
                  <span className="vote-count">{parseFloat(proposal.abstainVotes).toLocaleString()} GVT</span>
                </div>
              </div>
            </div>

            {/* Actions */}
            <div className="proposal-actions">
              {/* VOTING — hanya saat Active */}
              {proposal.state === 1 && !hasVotedThisProposal && (
                <div className="vote-buttons">
                  <button
                    className="btn btn-success"
                    onClick={() => handleVote(proposal.id, 1)}
                    disabled={status === "loading"}
                  >
                    ✓ Vote For
                  </button>
                  <button
                    className="btn btn-danger"
                    onClick={() => handleVote(proposal.id, 0)}
                    disabled={status === "loading"}
                  >
                    ✗ Vote Against
                  </button>
                  <button
                    className="btn btn-neutral"
                    onClick={() => handleVote(proposal.id, 2)}
                    disabled={status === "loading"}
                  >
                    ○ Abstain
                  </button>
                </div>
              )}

              {proposal.state === 1 && hasVotedThisProposal && (
                <div className="voted-badge">✅ Anda sudah vote di proposal ini</div>
              )}

              {/* QUEUE — saat Succeeded */}
              {proposal.state === 4 && (
                <button
                  className="btn btn-primary"
                  onClick={() => handleQueue(proposal)}
                  disabled={status === "loading"}
                >
                  ⏰ Queue ke Timelock
                </button>
              )}

              {/* EXECUTE — saat Queued */}
              {proposal.state === 5 && (
                <button
                  className="btn btn-primary"
                  onClick={() => handleExecute(proposal)}
                  disabled={status === "loading"}
                >
                  🚀 Execute Proposal
                </button>
              )}

              {/* Etherscan Link */}
              <a
                href={`https://sepolia.etherscan.io/address/${proposal.proposer}`}
                target="_blank"
                rel="noopener noreferrer"
                className="etherscan-link"
              >
                ↗ Etherscan
              </a>
            </div>

            {/* TX Status */}
            {status && status !== "loading" && (
              <div className={`tx-status ${status.status}`}>
                {status.status === "success" ? (
                  <>✅ Transaksi berhasil!{" "}
                    {status.hash && (
                      <a href={`https://sepolia.etherscan.io/tx/${status.hash}`} target="_blank" rel="noopener noreferrer">
                        Lihat di Etherscan ↗
                      </a>
                    )}
                  </>
                ) : (
                  <>❌ Error: {status.msg?.slice(0, 100)}</>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
