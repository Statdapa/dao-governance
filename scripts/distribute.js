const { ethers } = require("hardhat");
const deployment = require("../deployment.json");

async function main() {
  const [deployer] = await ethers.getSigners();
  
  const token = await ethers.getContractAt(
    "GovernanceToken",
    deployment.contracts.GovernanceToken
  );

  // Ganti dengan address wallet MetaMask Anda yang terlihat di UI
  const recipient = "0x44c0a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6b7cf"; // ← GANTI dengan address lengkap Anda

  const amount = ethers.parseEther("10000");
  const tx = await token.transfer(recipient, amount);
  await tx.wait();
  
  console.log(`✅ Berhasil kirim 10,000 GVT ke ${recipient}`);
  console.log(`TX: https://sepolia.etherscan.io/tx/${tx.hash}`);
}

main().catch(console.error);