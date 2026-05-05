// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/**
 * OpenZeppelin Governor adalah modular system.
 * Kita compose beberapa extension sesuai kebutuhan:
 *
 * Governor           → Core logic: propose, vote, execute
 * GovernorSettings   → Konfigurasi: voting delay, voting period, proposal threshold
 * GovernorCountingSimple → Metode hitung suara: For / Against / Abstain
 * GovernorVotes      → Ambil voting power dari ERC20Votes token
 * GovernorVotesQuorumFraction → Quorum = % dari total supply
 * GovernorTimelockControl → Integrasi dengan TimelockController
 */
import "@openzeppelin/contracts/governance/Governor.sol";
import "@openzeppelin/contracts/governance/extensions/GovernorSettings.sol";
import "@openzeppelin/contracts/governance/extensions/GovernorCountingSimple.sol";
import "@openzeppelin/contracts/governance/extensions/GovernorVotes.sol";
import "@openzeppelin/contracts/governance/extensions/GovernorVotesQuorumFraction.sol";
import "@openzeppelin/contracts/governance/extensions/GovernorTimelockControl.sol";

/**
 * @title DAOGovernor
 * @notice Smart contract utama yang mengelola seluruh proses governance DAO.
 *
 * ALUR LIFECYCLE PROPOSAL:
 *
 *   1. PENDING   → Proposal baru dibuat, masih dalam "voting delay"
 *                  (member yang mau vote perlu punya token SEBELUM proposal dibuat)
 *   
 *   2. ACTIVE    → Voting period berjalan, member bisa cast vote
 *   
 *   3. SUCCEEDED → Voting period selesai, quorum tercapai, For > Against
 *      atau DEFEATED → Gagal (quorum tidak tercapai atau Against >= For)
 *   
 *   4. QUEUED    → Proposal di-queue ke Timelock, menunggu delay
 *   
 *   5. EXECUTED  → Transaksi on-chain dieksekusi setelah timelock delay
 *
 * PARAMETER GOVERNANCE (bisa diubah via proposal):
 *   - Voting Delay: 1 block (di testnet, di mainnet biasanya 1-2 hari)
 *   - Voting Period: 50400 blocks ≈ 1 minggu (di mainnet ~12s/block)
 *   - Proposal Threshold: 1000 GVT (harus punya ini untuk submit proposal)
 *   - Quorum: 4% dari total supply harus vote (supaya ada partisipasi minimum)
 */
contract DAOGovernor is
    Governor,
    GovernorSettings,
    GovernorCountingSimple,
    GovernorVotes,
    GovernorVotesQuorumFraction,
    GovernorTimelockControl
{
    constructor(
        IVotes _token,           // GovernanceToken address
        TimelockController _timelock  // DAOTimelock address
    )
        Governor("DAOGovernor")
        GovernorSettings(
            1,      // votingDelay: 1 block setelah proposal dibuat sebelum voting mulai
            300,    // votingPeriod: 300 blocks ≈ 1 jam di Sepolia (12s/block)
                    // Di production: 50400 blocks ≈ 1 minggu
            1000e18 // proposalThreshold: harus punya 1000 GVT untuk submit proposal
        )
        GovernorVotes(_token)
        GovernorVotesQuorumFraction(4) // Quorum = 4% dari total supply yang di-delegate
        GovernorTimelockControl(_timelock)
    {}

    // ====== Override Functions — Solidity multiple inheritance ======
    // Karena kita inherit dari banyak contract, Solidity meminta kita
    // explicitly override fungsi yang collision, dan panggil super.

    function votingDelay()
        public view override(Governor, GovernorSettings)
        returns (uint256)
    { return super.votingDelay(); }

    function votingPeriod()
        public view override(Governor, GovernorSettings)
        returns (uint256)
    { return super.votingPeriod(); }

    function quorum(uint256 blockNumber)
        public view override(Governor, GovernorVotesQuorumFraction)
        returns (uint256)
    { return super.quorum(blockNumber); }

    function state(uint256 proposalId)
        public view override(Governor, GovernorTimelockControl)
        returns (ProposalState)
    { return super.state(proposalId); }

    function proposalNeedsQueuing(uint256 proposalId)
        public view override(Governor, GovernorTimelockControl)
        returns (bool)
    { return super.proposalNeedsQueuing(proposalId); }

    function proposalThreshold()
        public view override(Governor, GovernorSettings)
        returns (uint256)
    { return super.proposalThreshold(); }

    function _queueOperations(
        uint256 proposalId,
        address[] memory targets,
        uint256[] memory values,
        bytes[] memory calldatas,
        bytes32 descriptionHash
    ) internal override(Governor, GovernorTimelockControl) returns (uint48) {
        return super._queueOperations(proposalId, targets, values, calldatas, descriptionHash);
    }

    function _executeOperations(
        uint256 proposalId,
        address[] memory targets,
        uint256[] memory values,
        bytes[] memory calldatas,
        bytes32 descriptionHash
    ) internal override(Governor, GovernorTimelockControl) {
        super._executeOperations(proposalId, targets, values, calldatas, descriptionHash);
    }

    function _cancel(
        address[] memory targets,
        uint256[] memory values,
        bytes[] memory calldatas,
        bytes32 descriptionHash
    ) internal override(Governor, GovernorTimelockControl) returns (uint256) {
        return super._cancel(targets, values, calldatas, descriptionHash);
    }

    function _executor()
        internal view override(Governor, GovernorTimelockControl)
        returns (address)
    { return super._executor(); }
}
