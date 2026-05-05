// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/extensions/ERC20Votes.sol";
import "@openzeppelin/contracts/token/ERC20/extensions/ERC20Permit.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title GovernanceToken (GVT)
 * @notice Token ERC-20 yang digunakan sebagai "suara" dalam DAO.
 *         Setiap 1 GVT = 1 suara saat voting proposal.
 *
 * KONSEP - ERC20Votes:
 *   Menyimpan "checkpoint" snapshot voting power per block.
 *   Governor pakai snapshot SAAT proposal dibuat, bukan saat vote.
 *   Mencegah serangan: beli token → vote → jual token.
 *
 * KONSEP - Delegation:
 *   Token HARUS di-delegate sebelum bisa voting.
 *   Self-delegate: token.delegate(msg.sender)
 */
contract GovernanceToken is ERC20Votes, ERC20Permit, Ownable {
    
    uint256 public constant INITIAL_SUPPLY = 1_000_000 * 10 ** 18;

    constructor(address initialOwner)
        ERC20("Governance Token", "GVT")
        ERC20Permit("Governance Token")
        Ownable(initialOwner)
    {
        _mint(initialOwner, INITIAL_SUPPLY);
    }

    function mint(address to, uint256 amount) external onlyOwner {
        _mint(to, amount);
    }

    function _update(address from, address to, uint256 value)
        internal
        override(ERC20, ERC20Votes)
    {
        super._update(from, to, value);
    }

    function nonces(address owner)
        public
        view
        override(ERC20Permit, Nonces)
        returns (uint256)
    {
        return super.nonces(owner);
    }
}
