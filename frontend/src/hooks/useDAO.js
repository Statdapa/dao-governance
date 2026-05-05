import { useState, useEffect, useCallback } from "react";
import { ethers } from "ethers";

// Import ABI dari artifacts Hardhat (sudah di-copy ke folder abis/)
import GovernorJSON from "../abis/DAOGovernor.json";
import TokenJSON from "../abis/GovernanceToken.json";
import TimelockJSON from "../abis/DAOTimelock.json";
import deployment from "../deployment.json";

// Ambil hanya array ABI dari file JSON
const GovernorABI = GovernorJSON.abi;
const TokenABI = TokenJSON.abi;
const TimelockABI = TimelockJSON.abi;

/**
 * useDAO — Custom Hook utama
 */
export function useDAO(provider, signer, account) {
  const [proposals, setProposals] = useState([]);
  const [userVotingPower, setUserVotingPower] = useState("0");
  const [userTokenBalance, setUserTokenBalance] = useState("0");
  const [isDelegated, setIsDelegated] = useState(false);
  const [stats, setStats] = useState({ totalProposals: 0 });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const getContracts = useCallback((signerOrProvider) => {
    if (!signerOrProvider) return null;
    return {
      governor: new ethers.Contract(
        deployment.contracts.DAOGovernor,
        GovernorABI,
        signerOrProvider
      ),
      token: new ethers.Contract(
        deployment.contracts.GovernanceToken,
        TokenABI,
        signerOrProvider
      ),
      timelock: new ethers.Contract(
        deployment.contracts.DAOTimelock,
        TimelockABI,
        signerOrProvider
      ),
    };
  }, []);

  const loadProposals = useCallback(async () => {
    if (!provider) return;
    try {
      const { governor } = getContracts(provider);
      const filter = governor.filters.ProposalCreated();
      const events = await governor.queryFilter(filter, -10000);

      const proposalData = await Promise.all(
        events.map(async (event) => {
          const args = event.args;
          const proposalId = args.proposalId;
          const state = await governor.state(proposalId);
          const votes = await governor.proposalVotes(proposalId);
          const deadline = await governor.proposalDeadline(proposalId);
          const snapshot = await governor.proposalSnapshot(proposalId);

          return {
            id: proposalId.toString(),
            proposer: args.proposer,
            description: args.description,
            targets: args.targets,
            calldatas: args.calldatas,
            values: args.values.map(v => v.toString()),
            state: Number(state),
            forVotes: ethers.formatEther(votes.forVotes),
            againstVotes: ethers.formatEther(votes.againstVotes),
            abstainVotes: ethers.formatEther(votes.abstainVotes),
            deadline: Number(deadline),
            snapshot: Number(snapshot),
            blockNumber: event.blockNumber,
          };
        })
      );

      proposalData.sort((a, b) => b.blockNumber - a.blockNumber);
      setProposals(proposalData);
      setStats({ totalProposals: proposalData.length });
    } catch (err) {
      console.error("Error loading proposals:", err);
      setError("Gagal load proposals");
    }
  }, [provider, getContracts]);

  const loadUserData = useCallback(async () => {
    if (!provider || !account) return;
    try {
      const { token } = getContracts(provider);
      const balance = await token.balanceOf(account);
      const votes = await token.getVotes(account);
      const delegate = await token.delegates(account);

      setUserTokenBalance(ethers.formatEther(balance));
      setUserVotingPower(ethers.formatEther(votes));
      setIsDelegated(delegate !== ethers.ZeroAddress);
    } catch (err) {
      console.error("Error loading user data:", err);
    }
  }, [provider, account, getContracts]);

  const delegate = useCallback(async (delegateTo = null) => {
    if (!signer) throw new Error("Wallet tidak terhubung");
    const { token } = getContracts(signer);
    const target = delegateTo || account;
    const tx = await token.delegate(target);
    await tx.wait();
    await loadUserData();
    return tx.hash;
  }, [signer, account, getContracts, loadUserData]);

  const castVote = useCallback(async (proposalId, support) => {
    if (!signer) throw new Error("Wallet tidak terhubung");
    const { governor } = getContracts(signer);
    const tx = await governor.castVote(proposalId, support);
    await tx.wait();
    await loadProposals();
    return tx.hash;
  }, [signer, getContracts, loadProposals]);

  const submitProposal = useCallback(async ({ targets, values, calldatas, description }) => {
    if (!signer) throw new Error("Wallet tidak terhubung");
    const { governor } = getContracts(signer);
    const tx = await governor.propose(targets, values, calldatas, description);
    const receipt = await tx.wait();
    const event = receipt.logs
      .map(log => {
        try { return governor.interface.parseLog(log); } catch { return null; }
      })
      .find(log => log?.name === "ProposalCreated");
    await loadProposals();
    return { txHash: tx.hash, proposalId: event?.args?.proposalId?.toString() };
  }, [signer, getContracts, loadProposals]);

  const queueProposal = useCallback(async (proposal) => {
    if (!signer) throw new Error("Wallet tidak terhubung");
    const { governor } = getContracts(signer);
    const descriptionHash = ethers.id(proposal.description);
    const tx = await governor.queue(
      proposal.targets, proposal.values, proposal.calldatas, descriptionHash
    );
    await tx.wait();
    await loadProposals();
    return tx.hash;
  }, [signer, getContracts, loadProposals]);

  const executeProposal = useCallback(async (proposal) => {
    if (!signer) throw new Error("Wallet tidak terhubung");
    const { governor } = getContracts(signer);
    const descriptionHash = ethers.id(proposal.description);
    const tx = await governor.execute(
      proposal.targets, proposal.values, proposal.calldatas, descriptionHash
    );
    await tx.wait();
    await loadProposals();
    return tx.hash;
  }, [signer, getContracts, loadProposals]);

  const hasVoted = useCallback(async (proposalId) => {
    if (!provider || !account) return false;
    const { governor } = getContracts(provider);
    return await governor.hasVoted(proposalId, account);
  }, [provider, account, getContracts]);

  useEffect(() => {
    if (provider) {
      loadProposals();
      if (account) loadUserData();
    }
  }, [provider, account, loadProposals, loadUserData]);

  return {
    proposals,
    userVotingPower,
    userTokenBalance,
    isDelegated,
    stats,
    loading,
    error,
    delegate,
    castVote,
    submitProposal,
    queueProposal,
    executeProposal,
    hasVoted,
    refresh: () => { loadProposals(); loadUserData(); },
  };
}