const { ethers, hre } = require("hardhat");

/**
 * DEPLOYMENT SCRIPT
 * 
 * Urutan deploy SANGAT PENTING:
 * 1. GovernanceToken  → karena Governor butuh token address
 * 2. DAOTimelock      → karena Governor butuh timelock address  
 * 3. DAOGovernor      → membutuhkan token + timelock
 * 4. Setup Roles      → Grant roles ke Governor di Timelock
 * 5. DAOTreasury      → owned by Timelock
 */
async function main() {
  const [deployer] = await ethers.getSigners();
  
  console.log("=".repeat(60));
  console.log("Deploying DAO contracts...");
  console.log("Deployer:", deployer.address);
  console.log("Balance:", ethers.formatEther(await ethers.provider.getBalance(deployer.address)), "ETH");
  console.log("=".repeat(60));

  // STEP 1: GovernanceToken
  console.log("\n[1/5] Deploying GovernanceToken...");
  const GovernanceToken = await ethers.getContractFactory("GovernanceToken");
  const token = await GovernanceToken.deploy(deployer.address);
  await token.waitForDeployment();
  const tokenAddress = await token.getAddress();
  console.log("✅ GovernanceToken:", tokenAddress);

  // STEP 2: DAOTimelock
  console.log("\n[2/5] Deploying DAOTimelock...");
  const DAOTimelock = await ethers.getContractFactory("DAOTimelock");
  const minDelay = 300; // 5 menit (testing); production: 172800 = 2 hari
  const timelock = await DAOTimelock.deploy(minDelay, [], [], deployer.address);
  await timelock.waitForDeployment();
  const timelockAddress = await timelock.getAddress();
  console.log("✅ DAOTimelock:", timelockAddress);

  // STEP 3: DAOGovernor
  console.log("\n[3/5] Deploying DAOGovernor...");
  const DAOGovernor = await ethers.getContractFactory("DAOGovernor");
  const governor = await DAOGovernor.deploy(tokenAddress, timelockAddress);
  await governor.waitForDeployment();
  const governorAddress = await governor.getAddress();
  console.log("✅ DAOGovernor:", governorAddress);

  // STEP 4: Setup Roles — PALING KRITIS!
  console.log("\n[4/5] Setting up Timelock roles...");
  const PROPOSER_ROLE = await timelock.PROPOSER_ROLE();
  const EXECUTOR_ROLE = await timelock.EXECUTOR_ROLE();
  const CANCELLER_ROLE = await timelock.CANCELLER_ROLE();
  const TIMELOCK_ADMIN_ROLE = await timelock.DEFAULT_ADMIN_ROLE();

  // Hanya Governor yang bisa queue transaksi ke Timelock
  let tx = await timelock.grantRole(PROPOSER_ROLE, governorAddress);
  await tx.wait();
  console.log("  ✅ PROPOSER_ROLE → Governor");

  // Siapa saja bisa trigger eksekusi setelah delay
  tx = await timelock.grantRole(EXECUTOR_ROLE, ethers.ZeroAddress);
  await tx.wait();
  console.log("  ✅ EXECUTOR_ROLE → Everyone");

  tx = await timelock.grantRole(CANCELLER_ROLE, governorAddress);
  await tx.wait();
  console.log("  ✅ CANCELLER_ROLE → Governor");

  // Revoke admin dari deployer → FULLY DECENTRALIZED
  tx = await timelock.revokeRole(TIMELOCK_ADMIN_ROLE, deployer.address);
  await tx.wait();
  console.log("  ✅ Admin REVOKED from deployer");

  // STEP 5: Treasury
  console.log("\n[5/5] Deploying DAOTreasury...");
  const DAOTreasury = await ethers.getContractFactory("DAOTreasury");
  const treasury = await DAOTreasury.deploy(timelockAddress);
  await treasury.waitForDeployment();
  const treasuryAddress = await treasury.getAddress();
  console.log("✅ DAOTreasury:", treasuryAddress);

  // Self-delegate agar deployer bisa langsung vote
  console.log("\n[Bonus] Self-delegating voting power...");
  tx = await token.delegate(deployer.address);
  await tx.wait();
  const votes = await token.getVotes(deployer.address);
  console.log("  ✅ Voting power:", ethers.formatEther(votes), "GVT");

  // Save deployment info
  const addresses = {
    GovernanceToken: tokenAddress,
    DAOTimelock: timelockAddress,
    DAOGovernor: governorAddress,
    DAOTreasury: treasuryAddress,
  };
  
  console.log("\n" + "=".repeat(60));
  console.log("🎉 DEPLOYMENT COMPLETE!");
  Object.entries(addresses).forEach(([name, addr]) => console.log(`  ${name}: ${addr}`));

  const fs = require("fs");
  const network = await ethers.provider.getNetwork();
  fs.writeFileSync("./deployment.json", JSON.stringify({
    network: network.name,
    chainId: network.chainId.toString(),
    deployer: deployer.address,
    timestamp: new Date().toISOString(),
    contracts: addresses,
  }, null, 2));
  console.log("\n📄 Saved to deployment.json");
}

main().then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });
