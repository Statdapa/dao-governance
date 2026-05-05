import { useState } from "react";
import { ethers } from "ethers";
import deployment from "../deployment.json";

/**
 * CreateProposal Component
 * 
 * Form untuk submit proposal DAO.
 * 
 * KONSEP — Proposal Structure:
 *   Setiap proposal adalah kumpulan instruksi transaksi yang akan dieksekusi
 *   jika disetujui. Minimal 1 instruksi, bisa lebih (batch execution).
 *   
 *   Setiap instruksi punya:
 *   - target: contract address yang akan dipanggil
 *   - value: ETH yang dikirim (0 untuk function call biasa)
 *   - calldata: encoded function call (pakai ABI encoder)
 *
 * CONTOH USE CASE:
 *   - Grant treasury: target=Treasury, calldata=sendGrant(recipient, amount)
 *   - Ubah parameter: target=Governor, calldata=setVotingPeriod(newPeriod)
 *   - Transfer token: target=Token, calldata=transfer(addr, amount)
 */
export default function CreateProposal({ dao, signer, onSuccess }) {
  const [form, setForm] = useState({
    description: "",
    proposalType: "grant", // "grant" | "custom"
    // Grant fields
    grantRecipient: "",
    grantAmount: "",
    // Custom fields
    targetAddress: "",
    calldata: "0x",
    ethValue: "0",
  });
  
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setResult(null);

    try {
      let targets, values, calldatas;

      if (form.proposalType === "grant") {
        // ============================================================
        // GRANT PROPOSAL
        // Encode calldata untuk treasury.sendGrant(recipient, amount)
        // ============================================================
        if (!ethers.isAddress(form.grantRecipient)) {
          throw new Error("Alamat recipient tidak valid");
        }
        const amount = ethers.parseEther(form.grantAmount);
        
        // ABI minimal untuk encode fungsi sendGrant
        const treasuryABI = ["function sendGrant(address recipient, uint256 amount)"];
        const iface = new ethers.Interface(treasuryABI);
        const encoded = iface.encodeFunctionData("sendGrant", [
          form.grantRecipient,
          amount,
        ]);

        targets = [deployment.contracts.DAOTreasury];
        values = [0]; // Tidak mengirim ETH ke treasury
        calldatas = [encoded];
      } else {
        // ============================================================
        // CUSTOM PROPOSAL
        // User langsung input target + calldata (untuk advanced use)
        // ============================================================
        if (!ethers.isAddress(form.targetAddress)) {
          throw new Error("Target address tidak valid");
        }
        targets = [form.targetAddress];
        values = [ethers.parseEther(form.ethValue || "0")];
        calldatas = [form.calldata || "0x"];
      }

      if (!form.description.trim()) {
        throw new Error("Deskripsi proposal tidak boleh kosong");
      }

      const { txHash, proposalId } = await dao.submitProposal({
        targets,
        values,
        calldatas,
        description: form.description,
      });

      setResult({ txHash, proposalId });
      onSuccess?.();
    } catch (err) {
      // Parse error message yang user-friendly
      let msg = err.message;
      if (msg.includes("GovernorInsufficientProposerVotes")) {
        msg = "Voting power tidak cukup. Anda butuh minimal 1000 GVT yang sudah di-delegate untuk submit proposal.";
      } else if (msg.includes("user rejected")) {
        msg = "Transaksi dibatalkan oleh user.";
      }
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const canPropose = parseFloat(dao.userVotingPower) >= 1000;

  return (
    <div className="create-proposal">
      <div className="section-header">
        <h2>Buat Proposal Baru</h2>
        <p>Proposal yang disetujui akan dieksekusi otomatis on-chain setelah timelock.</p>
      </div>

      {/* Voting Power Warning */}
      {!canPropose && (
        <div className="warning-box">
          <strong>⚠️ Voting Power Tidak Cukup</strong>
          <p>
            Anda butuh minimal <strong>1,000 GVT</strong> voting power untuk submit proposal.
            Voting power Anda saat ini: <strong>{parseFloat(dao.userVotingPower).toLocaleString()} GVT</strong>.
          </p>
          {!dao.isDelegated && (
            <p>💡 Anda punya {parseFloat(dao.userTokenBalance).toLocaleString()} GVT token. 
               Delegate ke diri sendiri dulu di panel User Stats!</p>
          )}
        </div>
      )}

      <form onSubmit={handleSubmit} className="proposal-form">
        {/* Proposal Type */}
        <div className="form-group">
          <label>Tipe Proposal</label>
          <div className="radio-group">
            <label className={`radio-option ${form.proposalType === "grant" ? "radio-active" : ""}`}>
              <input
                type="radio"
                value="grant"
                checked={form.proposalType === "grant"}
                onChange={() => setForm(prev => ({ ...prev, proposalType: "grant" }))}
              />
              <div>
                <strong>💰 Treasury Grant</strong>
                <p>Kirim ETH dari treasury ke address tertentu</p>
              </div>
            </label>
            <label className={`radio-option ${form.proposalType === "custom" ? "radio-active" : ""}`}>
              <input
                type="radio"
                value="custom"
                checked={form.proposalType === "custom"}
                onChange={() => setForm(prev => ({ ...prev, proposalType: "custom" }))}
              />
              <div>
                <strong>⚙️ Custom Call</strong>
                <p>Panggil fungsi contract apapun</p>
              </div>
            </label>
          </div>
        </div>

        {/* Description */}
        <div className="form-group">
          <label htmlFor="description">Deskripsi Proposal *</label>
          <textarea
            id="description"
            value={form.description}
            onChange={(e) => setForm(prev => ({ ...prev, description: e.target.value }))}
            placeholder="Jelaskan tujuan proposal ini secara detail..."
            rows={4}
            required
          />
          <p className="form-hint">💡 Deskripsi ini di-hash dan digunakan saat queue/execute. Jangan ubah setelah submit!</p>
        </div>

        {/* Grant Fields */}
        {form.proposalType === "grant" && (
          <>
            <div className="form-group">
              <label htmlFor="recipient">Alamat Recipient *</label>
              <input
                id="recipient"
                type="text"
                value={form.grantRecipient}
                onChange={(e) => setForm(prev => ({ ...prev, grantRecipient: e.target.value }))}
                placeholder="0x..."
                required
              />
            </div>
            <div className="form-group">
              <label htmlFor="amount">Jumlah ETH *</label>
              <input
                id="amount"
                type="number"
                step="0.001"
                min="0"
                value={form.grantAmount}
                onChange={(e) => setForm(prev => ({ ...prev, grantAmount: e.target.value }))}
                placeholder="0.1"
                required
              />
              <p className="form-hint">Treasury balance saat ini perlu dicek di Etherscan</p>
            </div>
          </>
        )}

        {/* Custom Fields */}
        {form.proposalType === "custom" && (
          <>
            <div className="form-group">
              <label htmlFor="target">Target Contract Address *</label>
              <input
                id="target"
                type="text"
                value={form.targetAddress}
                onChange={(e) => setForm(prev => ({ ...prev, targetAddress: e.target.value }))}
                placeholder="0x..."
                required
              />
            </div>
            <div className="form-group">
              <label htmlFor="calldata">Calldata (hex) *</label>
              <input
                id="calldata"
                type="text"
                value={form.calldata}
                onChange={(e) => setForm(prev => ({ ...prev, calldata: e.target.value }))}
                placeholder="0x..."
              />
              <p className="form-hint">Encode dengan ethers.Interface.encodeFunctionData()</p>
            </div>
            <div className="form-group">
              <label htmlFor="ethvalue">ETH Value (opsional)</label>
              <input
                id="ethvalue"
                type="number"
                step="0.001"
                min="0"
                value={form.ethValue}
                onChange={(e) => setForm(prev => ({ ...prev, ethValue: e.target.value }))}
                placeholder="0"
              />
            </div>
          </>
        )}

        {/* Submit */}
        <button
          type="submit"
          className="btn btn-primary btn-lg"
          disabled={loading || !canPropose}
        >
          {loading ? "⏳ Submitting..." : "📤 Submit Proposal"}
        </button>
      </form>

      {/* Result */}
      {result && (
        <div className="success-box">
          <h3>🎉 Proposal Berhasil Disubmit!</h3>
          <p>Proposal ID: <code>{result.proposalId?.slice(0, 20)}...</code></p>
          <a
            href={`https://sepolia.etherscan.io/tx/${result.txHash}`}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-neutral"
          >
            Lihat Transaksi di Etherscan ↗
          </a>
          <p className="form-hint">
            Proposal sedang dalam status <strong>Pending</strong>.
            Setelah voting delay (1 block), status berubah ke <strong>Active</strong> dan member bisa vote.
          </p>
        </div>
      )}

      {error && (
        <div className="error-box">
          <strong>❌ Error</strong>
          <p>{error}</p>
        </div>
      )}
    </div>
  );
}
