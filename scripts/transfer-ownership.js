// For base sepolia
const hashes = require('./hashes');
const { ethers } = require('hardhat');
const easJSON = require('../abis/eas.json');
const schemaRegistryJSON = require('../abis/schemaRegistry.json');
const { mergeAbis, contractDeployment, contractBackup } = require('../utils/utils');
const { initDomain, initEASContracts, initSchema, registerSchema, createOnchainAttestation, ZERO_BYTES32 } = require('../utils/eas');
const tierAttestationResolverJSON = require('../artifacts/contracts/TierAttestationResolver.sol/TierAttestationResolver.json');

(async () => {
  const [issuer] = await ethers.getSigners();
  const resolverAddr = '0x5A3f4ad298D70501dD0379163e760E3781c53685';
  const resolver = new ethers.Contract(resolverAddr, tierAttestationResolverJSON.abi, issuer);
  const tx = await resolver.transferOwnership('0x307D547DB9FFDEd58974a199fAe80084Ec6C2260');
  const receipt = await tx.wait();
  if (receipt.status != 1) {
    throw new Error('Add verifier went wrong');
  }
})();
