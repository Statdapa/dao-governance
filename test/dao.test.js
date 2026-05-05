const { expect } = require("chai");
const { ethers } = require("hardhat");
const { time, loadFixture } = require("@nomicfoundation/hardhat-network-helpers");

/**
 * TEST SUITE untuk DAO Governance
 * 
 * Kita test keseluruhan lifecycle proposal:
 * Deploy → Delegate → Propose → Vote → Queue → Execute
 */
describe("DAO Governance System", function () {
  
  // Fixture: deploy semua contract sekali, reuse antar test
  async function deployDAOFixture() {
    const [owner, voter1, voter2, voter3, grantRecipient] = await ethers.getSigners();

    // Deploy Token
    const GovernanceToken = await ethers.getContractFactory("GovernanceToken");
    const token = await GovernanceToken.deploy(owner.address);

    // Deploy Timelock (minDelay = 1 detik untuk testing)
    const DAOTimelock = await ethers.getContractFactory("DAOTimelock");
    const timelock = await DAOTimelock.deploy(1, [], [], owner.address);

    // Deploy Governor
    const DAOGovernor = await ethers.getContractFactory("DAOGovernor");
    const governor = await DAOGovernor.deploy(
      await token.getAddress(),
      await timelock.getAddress()
    );

    // Setup Roles
    const PROPOSER_ROLE = await timelock.PROPOSER_ROLE();
    const EXECUTOR_ROLE = await timelock.EXECUTOR_ROLE();
    const ADMIN_ROLE = await timelock.DEFAULT_ADMIN_ROLE();
    
    await timelock.grantRole(PROPOSER_ROLE, await governor.getAddress());
    await timelock.grantRole(EXECUTOR_ROLE, ethers.ZeroAddress);
    await timelock.revokeRole(ADMIN_ROLE, owner.address);

    // Deploy Treasury (owned by timelock)
    const DAOTreasury = await ethers.getContractFactory("DAOTreasury");
    const treasury = await DAOTreasury.deploy(await timelock.getAddress());

    // Distribusi token ke voters
    await token.transfer(voter1.address, ethers.parseEther("10000"));
    await token.transfer(voter2.address, ethers.parseEther("20000"));
    await token.transfer(voter3.address, ethers.parseEther("5000"));

    // Fund treasury
    await owner.sendTransaction({
      to: await treasury.getAddress(),
      value: ethers.parseEther("10"),
    });

    return { token, timelock, governor, treasury, owner, voter1, voter2, voter3, grantRecipient };
  }

  describe("Deployment", function () {
    it("Token: supply awal 1 juta GVT", async function () {
      const { token, owner } = await loadFixture(deployDAOFixture);
      // Owner punya: 1juta - (10000+20000+5000) = 965000
      const balance = await token.balanceOf(owner.address);
      expect(balance).to.equal(ethers.parseEther("965000"));
    });

    it("Governor: nama benar", async function () {
      const { governor } = await loadFixture(deployDAOFixture);
      expect(await governor.name()).to.equal("DAOGovernor");
    });

    it("Treasury: balance ETH benar", async function () {
      const { treasury } = await loadFixture(deployDAOFixture);
      expect(await treasury.getBalance()).to.equal(ethers.parseEther("10"));
    });
  });

  describe("Delegation", function () {
    it("Sebelum delegate, voting power = 0", async function () {
      const { token, voter1 } = await loadFixture(deployDAOFixture);
      // voter1 punya token tapi belum delegate
      expect(await token.getVotes(voter1.address)).to.equal(0);
    });

    it("Setelah self-delegate, voting power = balance", async function () {
      const { token, voter1 } = await loadFixture(deployDAOFixture);
      await token.connect(voter1).delegate(voter1.address);
      expect(await token.getVotes(voter1.address)).to.equal(ethers.parseEther("10000"));
    });
  });

  describe("Full Governance Lifecycle", function () {
    it("Lifecycle lengkap: Propose → Vote → Queue → Execute", async function () {
      const { token, governor, treasury, owner, voter1, voter2, voter3, grantRecipient } =
        await loadFixture(deployDAOFixture);

      // === SETUP: Semua voter delegate ke diri sendiri ===
      await token.connect(owner).delegate(owner.address);
      await token.connect(voter1).delegate(voter1.address);
      await token.connect(voter2).delegate(voter2.address);
      await token.connect(voter3).delegate(voter3.address);

      // === PROPOSE ===
      const treasuryAddress = await treasury.getAddress();
      const grantAmount = ethers.parseEther("1");
      
      // Encode function call: treasury.sendGrant(recipient, amount)
      const calldata = treasury.interface.encodeFunctionData("sendGrant", [
        grantRecipient.address,
        grantAmount,
      ]);

      const description = "Proposal #1: Grant 1 ETH untuk development frontend";
      
      // Owner punya 965000 GVT > threshold 1000 GVT, bisa propose
      const proposeTx = await governor.connect(owner).propose(
        [treasuryAddress],   // targets
        [0],                 // values (ETH)
        [calldata],          // calldatas
        description
      );
      const receipt = await proposeTx.wait();
      
      // Ambil proposalId dari event
      const event = receipt.logs.find(log => {
        try { return governor.interface.parseLog(log).name === "ProposalCreated"; }
        catch { return false; }
      });
      const proposalId = governor.interface.parseLog(event).args.proposalId;
      
      console.log("     ProposalId:", proposalId.toString().slice(0, 20) + "...");

      // State = 0 (Pending) karena masih dalam voting delay
      expect(await governor.state(proposalId)).to.equal(0); // Pending

      // === SKIP VOTING DELAY ===
      await time.advanceBlock ? await time.advanceBlock(2) : await ethers.provider.send("hardhat_mine", ["0x2"]);

      // State = 1 (Active) — voting bisa dimulai
      expect(await governor.state(proposalId)).to.equal(1); // Active

      // === VOTE ===
      // Support values: 0 = Against, 1 = For, 2 = Abstain
      await governor.connect(voter1).castVote(proposalId, 1); // For
      await governor.connect(voter2).castVote(proposalId, 1); // For
      await governor.connect(voter3).castVote(proposalId, 0); // Against (minority)
      
      const votes = await governor.proposalVotes(proposalId);
      console.log("     For votes:", ethers.formatEther(votes.forVotes), "GVT");
      console.log("     Against votes:", ethers.formatEther(votes.againstVotes), "GVT");

      // === SKIP VOTING PERIOD ===
      await ethers.provider.send("hardhat_mine", ["0x200"]); // mine 512 blocks

      // State = 4 (Succeeded) karena For > Against dan quorum tercapai
      expect(await governor.state(proposalId)).to.equal(4); // Succeeded

      // === QUEUE ke Timelock ===
      const descriptionHash = ethers.id(description);
      await governor.queue([treasuryAddress], [0], [calldata], descriptionHash);
      
      expect(await governor.state(proposalId)).to.equal(5); // Queued

      // === SKIP TIMELOCK DELAY ===
      await time.increase(2); // 2 detik (minDelay = 1 detik di test)

      // === EXECUTE ===
      const balanceBefore = await ethers.provider.getBalance(grantRecipient.address);
      
      await governor.execute([treasuryAddress], [0], [calldata], descriptionHash);
      
      const balanceAfter = await ethers.provider.getBalance(grantRecipient.address);
      
      // Recipient harus dapat 1 ETH
      expect(balanceAfter - balanceBefore).to.equal(ethers.parseEther("1"));
      expect(await governor.state(proposalId)).to.equal(7); // Executed
      
      console.log("     ✅ Grant terkirim! Lifecycle selesai.");
    });

    it("Proposal gagal jika quorum tidak tercapai", async function () {
      const { token, governor, treasury, owner, voter3 } = await loadFixture(deployDAOFixture);

      await token.connect(owner).delegate(owner.address);
      await token.connect(voter3).delegate(voter3.address);

      const calldata = treasury.interface.encodeFunctionData("sendGrant", [
        owner.address, ethers.parseEther("1"),
      ]);

      const proposeTx = await governor.connect(owner).propose(
        [await treasury.getAddress()], [0], [calldata],
        "Test proposal quorum"
      );
      const receipt = await proposeTx.wait();
      const event = receipt.logs.find(log => {
        try { return governor.interface.parseLog(log).name === "ProposalCreated"; } catch { return false; }
      });
      const proposalId = governor.interface.parseLog(event).args.proposalId;

      await ethers.provider.send("hardhat_mine", ["0x2"]);

      // Hanya voter3 vote (5000 GVT < 4% dari 1juta = 40000 GVT → quorum tidak tercapai)
      await governor.connect(voter3).castVote(proposalId, 1);

      await ethers.provider.send("hardhat_mine", ["0x200"]);

      // State = 3 (Defeated) karena quorum tidak tercapai
      expect(await governor.state(proposalId)).to.equal(3); // Defeated
      console.log("     ✅ Proposal defeated karena quorum tidak tercapai");
    });
  });
});
