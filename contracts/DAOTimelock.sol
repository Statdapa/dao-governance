// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

// TimelockController sudah built-in di OpenZeppelin!
// Kita hanya perlu import dan deploy dengan konfigurasi yang tepat.
import "@openzeppelin/contracts/governance/TimelockController.sol";

/**
 * @title DAOTimelock
 * @notice Timelock adalah "pengaman waktu" antara proposal disetujui dan dieksekusi.
 *
 * KONSEP - Mengapa Timelock penting?
 *   Bayangkan proposal jahat lolos voting (misal: drain treasury).
 *   Tanpa timelock → langsung dieksekusi, uang hilang.
 *   Dengan timelock → ada jendela waktu (misal 2 hari) sebelum eksekusi.
 *   Dalam 2 hari itu, member yang keberatan bisa:
 *     1. Keluar dari DAO (jual token)
 *     2. Buat counter-proposal
 *     3. Koordinasi untuk cancel
 *
 * ROLES dalam TimelockController:
 *   - PROPOSER_ROLE  → hanya Governor yang bisa schedule transaksi
 *   - EXECUTOR_ROLE  → siapa yang bisa eksekusi (address(0) = siapa saja)
 *   - CANCELLER_ROLE → siapa yang bisa cancel (biasanya multisig guardian)
 *   - TIMELOCK_ADMIN_ROLE → admin (sebaiknya renounce setelah setup)
 */
contract DAOTimelock is TimelockController {
    /**
     * @param minDelay Waktu minimum (detik) sebelum proposal bisa dieksekusi
     * @param proposers Array address yang boleh schedule (akan diisi Governor)
     * @param executors Array address yang boleh eksekusi (address(0) = siapa saja)
     * @param admin Address admin awal (akan di-renounce setelah setup)
     */
    constructor(
        uint256 minDelay,
        address[] memory proposers,
        address[] memory executors,
        address admin
    ) TimelockController(minDelay, proposers, executors, admin) {}
}
