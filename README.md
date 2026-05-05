# ⬡ DAO Governance System

> Sistem governance DAO on-chain dengan voting berbasis token ERC-20, timelock, dan frontend React — dibangun di atas OpenZeppelin Governor framework dan di-deploy di Sepolia Testnet.

[![Solidity](https://img.shields.io/badge/Solidity-0.8.20-blue?style=flat-square)](https://soliditylang.org/)
[![OpenZeppelin](https://img.shields.io/badge/OpenZeppelin-5.0-purple?style=flat-square)](https://openzeppelin.com/)
[![Hardhat](https://img.shields.io/badge/Hardhat-2.19-yellow?style=flat-square)](https://hardhat.org/)
[![React](https://img.shields.io/badge/React-18-blue?style=flat-square)](https://react.dev/)
[![Ethers.js](https://img.shields.io/badge/Ethers.js-6.9-green?style=flat-square)](https://ethers.org/)
[![Network](https://img.shields.io/badge/Network-Sepolia-orange?style=flat-square)](https://sepolia.etherscan.io/)

## 📋 Deskripsi

Proyek ini adalah implementasi lengkap sistem **DAO (Decentralized Autonomous Organization)** dengan:

- **Smart Contracts** Solidity menggunakan OpenZeppelin Governor pattern
- **Token ERC-20** dengan voting power (ERC20Votes) dan delegation
- **Timelock** sebagai safety mechanism — proposal harus menunggu sebelum dieksekusi
- **Treasury** on-chain yang hanya bisa dikendalikan melalui governance
- **Frontend React** untuk berinteraksi dengan DAO tanpa perlu command line

## 🏗️ Arsitektur Sistem

```
┌─────────────────────────────────────────────────────────────────┐
│                         MEMBER DAO                              │
│  Punya GVT Token → Delegate → Submit Proposal → Vote           │
└────────────────────────────┬────────────────────────────────────┘
                             │
                             ▼
┌─────────────────────────────────────────────────────────────────┐
│                      DAOGovernor.sol                            │
│  - propose()      → Buat proposal baru                         │
│  - castVote()     → Vote For/Against/Abstain                    │
│  - queue()        → Kirim ke Timelock setelah disetujui        │
│  - execute()      → Eksekusi setelah timelock delay             │
└──────────────┬─────────────────────┬───────────────────────────┘
               │                     │
               ▼                     ▼
┌──────────────────────┐   ┌─────────────────────────────────────┐
│  GovernanceToken.sol │   │         DAOTimelock.sol             │
│  - ERC20Votes        │   │  - minDelay: 5 menit (testing)      │
│  - Delegation        │   │  - Proposer: DAOGovernor            │
│  - Checkpointing     │   │  - Executor: Anyone                 │
└──────────────────────┘   └──────────────────┬──────────────────┘
                                              │
                                              ▼
                                ┌─────────────────────────┐
                                │     DAOTreasury.sol     │
                                │  - Owner: DAOTimelock   │
                                │  - sendGrant()          │
                                │  - receive() ETH        │
                                └─────────────────────────┘
```

## 📁 Struktur Proyek

```
dao-governance/
├── contracts/
│   ├── GovernanceToken.sol   # ERC-20 + Voting power
│   ├── TimelockController.sol # Safety delay
│   ├── DAOGovernor.sol       # Core governance logic
│   └── Treasury.sol          # Kas DAO
├── scripts/
│   └── deploy.js             # Script deployment
├── test/
│   └── dao.test.js           # Test lifecycle lengkap
├── frontend/
│   ├── src/
│   │   ├── App.jsx            # Root component
│   │   ├── App.css            # Styling
│   │   ├── hooks/
│   │   │   └── useDAO.js      # Logic interaksi contract
│   │   ├── components/
│   │   │   ├── ProposalList.jsx    # Tampilan proposal + voting
│   │   │   ├── CreateProposal.jsx  # Form submit proposal
│   │   │   └── UserStats.jsx       # Info wallet + delegate
│   │   ├── abis/              # ABI JSON (copy dari artifacts/)
│   │   └── deployment.json    # Alamat contract post-deploy
│   └── package.json
├── hardhat.config.js
├── package.json
├── .env.example
└── README.md
```

## 🔄 Lifecycle Proposal

```
PENDING (0)    → Proposal dibuat, dalam voting delay (1 block)
     ↓
ACTIVE (1)     → Voting berlangsung (300 blocks ≈ 1 jam di Sepolia)
     ↓
SUCCEEDED (4)  → Disetujui (quorum ≥ 4%, For > Against)
  atau
DEFEATED (3)   → Ditolak
     ↓
QUEUED (5)     → Di-queue ke Timelock, menunggu delay (5 menit)
     ↓
EXECUTED (7)   → Transaksi on-chain dieksekusi ✅
```

## ⚙️ Parameter Governance

| Parameter | Nilai (Testing) | Nilai (Production Recommended) |
|-----------|----------------|--------------------------------|
| Voting Delay | 1 block | 7200 blocks (~1 hari) |
| Voting Period | 300 blocks (~1 jam) | 50400 blocks (~1 minggu) |
| Proposal Threshold | 1,000 GVT | ~1% total supply |
| Quorum | 4% dari supply | 4-10% dari supply |
| Timelock Delay | 5 menit | 172800 detik (2 hari) |

## 🚀 Setup & Deployment

### Prerequisites

- Node.js v18+
- MetaMask dengan Sepolia ETH (dari [Sepolia Faucet](https://sepoliafaucet.com/))
- Akun [Alchemy](https://alchemy.com) atau [Infura](https://infura.io) untuk RPC
- Akun [Etherscan](https://etherscan.io) untuk verify contract

### 1. Clone & Install

```bash
git clone https://github.com/YOUR_USERNAME/dao-governance
cd dao-governance

# Install Hardhat dependencies
npm install

# Install frontend dependencies
cd frontend && npm install && cd ..
```

### 2. Konfigurasi Environment

```bash
cp .env.example .env
```

Edit `.env`:

```env
PRIVATE_KEY=private_key_wallet_kamu_tanpa_0x
SEPOLIA_RPC_URL=https://eth-sepolia.g.alchemy.com/v2/API_KEY_KAMU
ETHERSCAN_API_KEY=api_key_etherscan_kamu
```

### 3. Compile Contracts

```bash
npx hardhat compile
```

### 4. Jalankan Tests

```bash
npx hardhat test
```

Output yang diharapkan:
```
DAO Governance System
  Deployment
    ✓ Token: supply awal 1 juta GVT
    ✓ Governor: nama benar
    ✓ Treasury: balance ETH benar
  Delegation
    ✓ Sebelum delegate, voting power = 0
    ✓ Setelah self-delegate, voting power = balance
  Full Governance Lifecycle
    ✓ Lifecycle lengkap: Propose → Vote → Queue → Execute
    ✓ Proposal gagal jika quorum tidak tercapai
```

### 5. Deploy ke Sepolia

```bash
npx hardhat run scripts/deploy.js --network sepolia
```

Catat semua address yang tampil. File `deployment.json` akan otomatis dibuat.

### 6. Verify Contracts di Etherscan

```bash
# GovernanceToken
npx hardhat verify --network sepolia GOVERNANCE_TOKEN_ADDRESS "DEPLOYER_ADDRESS"

# DAOTimelock
npx hardhat verify --network sepolia TIMELOCK_ADDRESS 300 "[]" "[]" "DEPLOYER_ADDRESS"

# DAOGovernor
npx hardhat verify --network sepolia GOVERNOR_ADDRESS "TOKEN_ADDRESS" "TIMELOCK_ADDRESS"

# Treasury
npx hardhat verify --network sepolia TREASURY_ADDRESS "TIMELOCK_ADDRESS"
```

### 7. Setup Frontend

```bash
# Copy deployment.json ke frontend
cp deployment.json frontend/src/deployment.json

# Copy ABIs dari artifacts ke frontend
# Cari file JSON di artifacts/contracts/
cp artifacts/contracts/DAOGovernor.sol/DAOGovernor.json frontend/src/abis/
cp artifacts/contracts/GovernanceToken.sol/GovernanceToken.json frontend/src/abis/
cp artifacts/contracts/TimelockController.sol/DAOTimelock.json frontend/src/abis/
cp artifacts/contracts/Treasury.sol/DAOTreasury.json frontend/src/abis/
```

**Penting:** Frontend hanya butuh field `abi` dari file JSON. Anda bisa biarkan full JSON atau buat file terpisah yang hanya berisi array ABI.

### 8. Jalankan Frontend

```bash
cd frontend
npm run dev
```

Buka `http://localhost:5173`

## 🎯 Cara Menggunakan dApp

### Sebagai Member Pertama

1. **Connect MetaMask** ke Sepolia Testnet
2. **Delegate** voting power ke diri sendiri (tombol muncul otomatis jika punya GVT)
3. **Buat Proposal** di tab "Buat Proposal"
4. **Tunggu 1 block** (voting delay) — proposal jadi Active
5. **Vote** For/Against/Abstain
6. **Tunggu 300 blocks** — jika menang, status jadi Succeeded
7. **Queue** proposal ke Timelock
8. **Tunggu 5 menit** timelock delay
9. **Execute** — transaksi on-chain dieksekusi!

### Distribusi Token ke Member Lain

```javascript
// Dari script Hardhat atau Etherscan:
await token.transfer("0xALAMAT_MEMBER", ethers.parseEther("10000"));

// Member harus delegate setelah menerima token
await token.connect(member).delegate(member.address);
```

## 🔐 Konsep Keamanan

### Mengapa Delegation Diperlukan?

ERC20Votes tidak otomatis menghitung voting power dari balance. Token harus di-**delegate** agar voting power aktif. Ini memungkinkan **liquid democracy**: pemegang token bisa delegate voting power ke expert tanpa transfer token.

### Mengapa Ada Timelock?

Timelock memberikan **exit window** — jika proposal jahat lolos voting, member tidak setuju punya waktu untuk merespons sebelum proposal dieksekusi.

### Snapshot Voting Power

Governor mengambil snapshot voting power **saat proposal dibuat** (bukan saat vote). Ini mencegah serangan: beli token → vote → jual token.

### Role-Based Access

- `PROPOSER_ROLE` → hanya Governor yang bisa schedule transaksi ke Timelock
- `EXECUTOR_ROLE` → siapapun bisa trigger eksekusi (setelah delay)
- Deployer me-revoke `ADMIN_ROLE` → tidak ada "back door"

## 📄 Contract Addresses (Sepolia)

> Update bagian ini setelah deploy

| Contract | Address |
|----------|---------|
| GovernanceToken | `0x...` |
| DAOTimelock | `0x...` |
| DAOGovernor | `0x...` |
| DAOTreasury | `0x...` |

## 🛠️ Tech Stack

| Layer | Technology |
|-------|-----------|
| Smart Contract | Solidity 0.8.20 |
| Framework | OpenZeppelin Contracts v5 |
| Dev Tooling | Hardhat, Hardhat Toolbox |
| Testing | Mocha, Chai, Hardhat Network Helpers |
| Frontend | React 18 + Vite |
| Web3 Library | Ethers.js v6 |
| Network | Ethereum Sepolia Testnet |

## 📚 Referensi

- [OpenZeppelin Governor Docs](https://docs.openzeppelin.com/contracts/5.x/governance)
- [EIP-6372: Contract Clock](https://eips.ethereum.org/EIPS/eip-6372)
- [Compound Governor Bravo](https://compound.finance/docs/governance)
- [Ethers.js v6 Docs](https://docs.ethers.org/v6/)

## 📝 Lisensi

MIT License — bebas digunakan untuk pembelajaran dan proyek portfolio.

---

*Dibuat dengan ❤️ sebagai portofolio Web3 — DAO + On-chain Governance*
