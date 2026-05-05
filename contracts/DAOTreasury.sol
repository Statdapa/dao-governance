// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title DAOTreasury
 * @notice Kontrak kas DAO. Hanya bisa dikendalikan oleh Timelock (= DAO).
 *
 * KONSEP:
 *   Treasury adalah "target" dari proposal DAO.
 *   Contoh proposal: "Kirim 1 ETH dari Treasury ke address X untuk grant"
 *   
 *   Owner = DAOTimelock address → hanya keputusan governance yang bisa eksekusi
 *
 * Contoh calldata untuk proposal grant:
 *   target  = treasury.address
 *   value   = 0
 *   calldata = treasury.interface.encodeFunctionData("sendGrant", [recipient, amount])
 */
contract DAOTreasury is Ownable {
    
    event GrantSent(address indexed recipient, uint256 amount);
    event Deposit(address indexed sender, uint256 amount);

    constructor(address timelockAddress) Ownable(timelockAddress) {}

    // Terima ETH (untuk dana treasury)
    receive() external payable {
        emit Deposit(msg.sender, msg.value);
    }

    /**
     * @notice Kirim grant ETH ke recipient — hanya bisa dipanggil via proposal DAO
     * @dev onlyOwner = hanya DAOTimelock yang bisa panggil ini
     */
    function sendGrant(address payable recipient, uint256 amount) external onlyOwner {
        require(address(this).balance >= amount, "Treasury: insufficient balance");
        (bool success, ) = recipient.call{value: amount}("");
        require(success, "Treasury: transfer failed");
        emit GrantSent(recipient, amount);
    }

    function getBalance() external view returns (uint256) {
        return address(this).balance;
    }
}
