import { useState, useEffect } from "react";
import { ethers } from "ethers";
import { useDAO } from "./hooks/useDAO";
import ProposalList from "./components/ProposalList";
import CreateProposal from "./components/CreateProposal";
import UserStats from "./components/UserStats";
import "./App.css";

/**
 * App.jsx — Root Component
 * 
 * Mengelola koneksi wallet dan routing antar halaman.
 * Pattern: lift state up — wallet/provider di sini, dipass ke children.
 */
function App() {
  const [account, setAccount] = useState(null);
  const [provider, setProvider] = useState(null);
  const [signer, setSigner] = useState(null);
  const [chainId, setChainId] = useState(null);
  const [activeTab, setActiveTab] = useState("proposals");

  // Hook kustom yang encapsulate semua interaksi dengan contract DAO
  const dao = useDAO(provider, signer, account);

  // ============================================================
  // WALLET CONNECTION
  // ============================================================
  const connectWallet = async () => {
    if (!window.ethereum) {
      alert("MetaMask tidak ditemukan! Install MetaMask dulu.");
      return;
    }

    try {
      // Request akses wallet
      const accounts = await window.ethereum.request({
        method: "eth_requestAccounts",
      });

      // BrowserProvider adalah cara Ethers v6 untuk wrap MetaMask
      const web3Provider = new ethers.BrowserProvider(window.ethereum);
      const web3Signer = await web3Provider.getSigner();
      const network = await web3Provider.getNetwork();

      setProvider(web3Provider);
      setSigner(web3Signer);
      setAccount(accounts[0]);
      setChainId(Number(network.chainId));
    } catch (err) {
      console.error("Gagal connect wallet:", err);
    }
  };

  // Listen event: ganti account atau network
  useEffect(() => {
    if (!window.ethereum) return;

    const handleAccountsChanged = (accounts) => {
      if (accounts.length === 0) {
        // User disconnect
        setAccount(null);
        setSigner(null);
      } else {
        setAccount(accounts[0]);
        // Re-init signer dengan account baru
        const web3Provider = new ethers.BrowserProvider(window.ethereum);
        web3Provider.getSigner().then(setSigner);
      }
    };

    const handleChainChanged = (chainIdHex) => {
      setChainId(parseInt(chainIdHex, 16));
      window.location.reload(); // Refresh saat ganti network
    };

    window.ethereum.on("accountsChanged", handleAccountsChanged);
    window.ethereum.on("chainChanged", handleChainChanged);

    // Cek apakah sudah terhubung sebelumnya
    window.ethereum.request({ method: "eth_accounts" }).then((accounts) => {
      if (accounts.length > 0) connectWallet();
    });

    return () => {
      window.ethereum.removeListener("accountsChanged", handleAccountsChanged);
      window.ethereum.removeListener("chainChanged", handleChainChanged);
    };
  }, []);

  const isSepoliaNetwork = chainId === 11155111;

  return (
    <div className="app">
      {/* HEADER */}
      <header className="header">
        <div className="header-content">
          <div className="logo">
            <span className="logo-icon">⬡</span>
            <div>
              <h1>DAO Governance</h1>
              <p className="logo-sub">Decentralized Autonomous Organization</p>
            </div>
          </div>

          <div className="header-right">
            {/* Network Warning */}
            {account && !isSepoliaNetwork && (
              <div className="network-warning">
                ⚠ Ganti ke Sepolia Testnet
              </div>
            )}

            {/* Wallet Button */}
            {account ? (
              <div className="wallet-connected">
                <span className="wallet-dot" />
                <span className="wallet-address">
                  {account.slice(0, 6)}...{account.slice(-4)}
                </span>
              </div>
            ) : (
              <button className="btn btn-primary" onClick={connectWallet}>
                Connect Wallet
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="main">
        {!account ? (
          // Landing state — belum connect
          <div className="hero">
            <div className="hero-badge">On-Chain Governance</div>
            <h2 className="hero-title">Vote. Propose. Govern.</h2>
            <p className="hero-desc">
              Bergabunglah dalam pengambilan keputusan DAO secara transparan dan terdesentralisasi.
              Gunakan GVT token Anda untuk submit proposal dan vote.
            </p>
            <button className="btn btn-primary btn-lg" onClick={connectWallet}>
              Connect Wallet untuk Mulai
            </button>
            <div className="hero-stats">
              <div className="hero-stat">
                <span className="hero-stat-num">{dao.stats?.totalProposals ?? "—"}</span>
                <span className="hero-stat-label">Total Proposals</span>
              </div>
              <div className="hero-stat">
                <span className="hero-stat-num">4%</span>
                <span className="hero-stat-label">Quorum</span>
              </div>
              <div className="hero-stat">
                <span className="hero-stat-num">300</span>
                <span className="hero-stat-label">Voting Period (blocks)</span>
              </div>
            </div>
          </div>
        ) : !isSepoliaNetwork ? (
          // Wrong network
          <div className="wrong-network">
            <div className="wrong-network-icon">⚡</div>
            <h2>Network Salah</h2>
            <p>Aplikasi ini berjalan di Sepolia Testnet.</p>
            <button
              className="btn btn-primary"
              onClick={() =>
                window.ethereum.request({
                  method: "wallet_switchEthereumChain",
                  params: [{ chainId: "0xaa36a7" }],
                })
              }
            >
              Ganti ke Sepolia
            </button>
          </div>
        ) : (
          // Main App
          <>
            {/* User Stats Bar */}
            <UserStats dao={dao} account={account} />

            {/* Tab Navigation */}
            <div className="tabs">
              <button
                className={`tab ${activeTab === "proposals" ? "tab-active" : ""}`}
                onClick={() => setActiveTab("proposals")}
              >
                📋 Proposals
                {dao.proposals?.length > 0 && (
                  <span className="tab-badge">{dao.proposals.length}</span>
                )}
              </button>
              <button
                className={`tab ${activeTab === "create" ? "tab-active" : ""}`}
                onClick={() => setActiveTab("create")}
              >
                ✏️ Buat Proposal
              </button>
            </div>

            {/* Tab Content */}
            <div className="tab-content">
              {activeTab === "proposals" && (
                <ProposalList dao={dao} account={account} signer={signer} />
              )}
              {activeTab === "create" && (
                <CreateProposal
                  dao={dao}
                  signer={signer}
                  onSuccess={() => setActiveTab("proposals")}
                />
              )}
            </div>
          </>
        )}
      </main>
    </div>
  );
}

export default App;
