// For base sepolia
const hashes = require('./hashes');
const { ethers } = require('hardhat');
const easJSON = require('../abis/eas.json');
const schemaRegistryJSON = require('../abis/schemaRegistry.json');
const { mergeAbis, contractDeployment, contractBackup, initVerifyCommand } = require('../utils/utils');
const { initDomain, initEASContracts, initSchema, registerSchema, createOnchainAttestation, ZERO_BYTES32 } = require('../utils/eas');
const tierAttestationVerifierJSON = require('../artifacts/contracts/TierAttestationVerifier.sol/TierAttestationVerifier.json');
const tierAttestationAttesterJSON = require('../artifacts/contracts/TierAttestationAttester.sol/TierAttestationAttester.json');
const tierAttestationResolverJSON = require('../artifacts/contracts/TierAttestationResolver.sol/TierAttestationResolver.json');
const contractProxyJSON = require('../artifacts/contracts/ContractProxy.sol/ContractProxy.json');
const contractProxyAdminJSON = require('../artifacts/contracts/ContractProxyAdmin.sol/ContractProxyAdmin.json');

(async () => {
  // Version 1.2.0: (not the proxy one) https://github.com/ethereum-attestation-service/eas-contracts?tab=readme-ov-file#base-sepolia
  const version = '1.0.2'; // op-sepolia:'1.0.2';  // base-sepolia: '1.2.0';
  const domainVersion = '1';
  const [owner, issuer] = await ethers.getSigners();
  const tierAttestationVerifierName = 'TierAttestationVerifier';
  const tierAttestationAttesterName = 'TierAttestationAttester';
  const tierAttestationResolverName = 'TierAttestationResolver';
  const tierAttestationName = "EtherScore's Tier Attestation";
  const tierAttestationDescription =
    "Attestations issued by EtherScore using this schema are used to prove the recipient EtherScore's reputation (badge count, rank, tier, ...).";
  const schemaUidNameASchema = '0x44d562ac1d7cd77e232978687fea027ace48f719cf1d58c7888e509663bb87fc';
  const schemaUidSchemaDescription = '0x21cbc60aac46ba22125ff85dd01882ebe6e87eb4fc46628589931ccbef9b8c94';

  const ContractProxy = await ethers.getContractFactory(contractProxyJSON.abi, contractProxyJSON.bytecode);

  // init eas contract
  const easContract = new ethers.Contract(easJSON.address, easJSON.abi, ethers.provider);
  const easVersion = await easContract.version();
  if (easVersion != version) {
    console.log(easVersion);
    throw new Error('Bad version eas contract');
  }
  // init schema registry contract
  const schemaRegistryContract = new ethers.Contract(schemaRegistryJSON.address, schemaRegistryJSON.abi, ethers.provider);
  const schemaRegistryVersion = await schemaRegistryContract.version();
  if (schemaRegistryVersion != version) {
    console/log(schemaRegistryVersion);
    throw new Error('Bad version schema registry contract');
  }

  // init verify command list
  initVerifyCommand();

  // deploy TierAttestationAttester contract
  const TierAttestationAttester = await ethers.getContractFactory(tierAttestationAttesterJSON.abi, tierAttestationAttesterJSON.bytecode);
  const tierAttestationAttester = await contractDeployment(tierAttestationAttesterName, TierAttestationAttester, [easJSON.address]);
  // deploy Proxy TierAttestationAttester contract
  const tierAttestationAttesterProxyJSONABI = mergeAbis(tierAttestationAttesterJSON.abi, contractProxyJSON.abi);
  const tierAttestationAttesterProxyInterface = new ethers.Interface(tierAttestationAttesterProxyJSONABI);
  const tierAttestationAttesterProxyInit = tierAttestationAttesterProxyInterface.encodeFunctionData('initAttester', [await easContract.getAddress()]);
  const tierAttestationAttesterProxy = await contractDeployment(
    tierAttestationAttesterName + 'Proxy',
    ContractProxy,
    [await tierAttestationAttester.getAddress(), await owner.getAddress(), tierAttestationAttesterProxyInit],
    [tierAttestationAttesterProxyJSONABI, owner],
  );

  // deploy TierAttestationResolver contract
  const TierAttestationResolver = await ethers.getContractFactory(tierAttestationResolverJSON.abi, tierAttestationResolverJSON.bytecode);
  const tierAttestationResolver = await contractDeployment(tierAttestationResolverName, TierAttestationResolver, [
    easJSON.address,
    await tierAttestationAttester.getAddress(),
  ]);
  // deploy Proxy TierAttestationResolver contract
  const tierAttestationResolverProxyJSONABI = mergeAbis(tierAttestationResolverJSON.abi, contractProxyJSON.abi);
  const tierAttestationResolverProxyInterface = new ethers.Interface(tierAttestationResolverProxyJSONABI);
  const tierAttestationResolverProxyInit = tierAttestationResolverProxyInterface.encodeFunctionData('initResolver', [
    await easContract.getAddress(),
    await tierAttestationAttesterProxy.getAddress(),
  ]);
  const tierAttestationResolverProxy = await contractDeployment(
    tierAttestationResolverName + 'Proxy',
    ContractProxy,
    [await tierAttestationResolver.getAddress(), await owner.getAddress(), tierAttestationResolverProxyInit],
    [tierAttestationResolverProxyJSONABI, owner],
  );

  // deploy TierAttestationVerifier contract
  const TierAttestationVerifier = await ethers.getContractFactory(
    mergeAbis(tierAttestationVerifierJSON.abi, easJSON.abi),
    tierAttestationVerifierJSON.bytecode,
  );
  const tierAttestationVerifier = await contractDeployment(tierAttestationVerifierName, TierAttestationVerifier, [
    tierAttestationVerifierName,
    domainVersion,
    await issuer.getAddress(),
    await tierAttestationAttester.getAddress(),
    hashes.EIP712DOMAIN_TYPEHASH,
    hashes.ATTESTATION_TYPEHASH,
    hashes.MULTI_ATTESTATION_TYPEHASH,
    hashes.ATTESTATION_REQUEST_TYPEHASH,
    hashes.MULTI_ATTESTATION_REQUEST_TYPEHASH,
    hashes.ATTESTATION_REQUEST_DATA_TYPEHASH,
    hashes.REVOCATION_TYPEHASH,
    hashes.MULTI_REVOCATION_TYPEHASH,
    hashes.REVOCATION_REQUEST_TYPEHASH,
    hashes.MULTI_REVOCATION_REQUEST_TYPEHASH,
    hashes.REVOCATION_REQUEST_DATA_TYPEHASH,
  ]);
  // deploy Proxy TierAttestationVerifier contract
  const tierAttestationVerifierProxyJSONABI = mergeAbis(mergeAbis(tierAttestationVerifierJSON.abi, contractProxyJSON.abi), easJSON.abi);
  const tierAttestationVerifierProxyInterface = new ethers.Interface(tierAttestationVerifierProxyJSONABI);
  const tierAttestationVerifierProxyInit = tierAttestationVerifierProxyInterface.encodeFunctionData('initializeVerifier', [
    tierAttestationVerifierName,
    domainVersion,
    await issuer.getAddress(),
    await tierAttestationAttesterProxy.getAddress(),
    hashes.EIP712DOMAIN_TYPEHASH,
    hashes.ATTESTATION_TYPEHASH,
    hashes.MULTI_ATTESTATION_TYPEHASH,
    hashes.ATTESTATION_REQUEST_TYPEHASH,
    hashes.MULTI_ATTESTATION_REQUEST_TYPEHASH,
    hashes.ATTESTATION_REQUEST_DATA_TYPEHASH,
    hashes.REVOCATION_TYPEHASH,
    hashes.MULTI_REVOCATION_TYPEHASH,
    hashes.REVOCATION_REQUEST_TYPEHASH,
    hashes.MULTI_REVOCATION_REQUEST_TYPEHASH,
    hashes.REVOCATION_REQUEST_DATA_TYPEHASH,
  ]);
  const tierAttestationVerifierProxy = await contractDeployment(
    tierAttestationVerifierName + 'Proxy',
    ContractProxy,
    [await tierAttestationVerifier.getAddress(), await owner.getAddress(), tierAttestationVerifierProxyInit],
    [tierAttestationVerifierProxyJSONABI, owner],
  );

  // init
  initEASContracts(easJSON.address, schemaRegistryJSON.address);
  initDomain(
    tierAttestationVerifierName,
    domainVersion,
    (await ethers.provider.getNetwork()).chainId,
    await tierAttestationVerifierProxy.getAddress(),
  );
  initSchema(hashes.ATTESTATION_DATA);

  // Register the schema of tier attestation
  const schemaData =
    '{"schema": "' +
    hashes.ATTESTATION_DATA +
    '", "resolverAddress": "' +
    (await tierAttestationResolverProxy.getAddress()) +
    '", "revocable": true}';
  const schemaUID = await registerSchema(schemaData, issuer);
  await contractBackup('schemaUID', schemaUID);

  //Register the schema name
  let data_NAME_A_SCHEMA =
    '[{ "name": "schemaId", "value": "' +
    schemaUID +
    '", "type": "bytes32" }, { "name": "name", "value": "' +
    tierAttestationName +
    '", "type": "string" }]';
  let metadata_NAME_A_SCHEMA =
    '{"recipient": "' + ethers.ZeroAddress + '", "expirationTime": 0, "revocable": true, "refUID": "' + ZERO_BYTES32 + '"}';
  await createOnchainAttestation(schemaUidNameASchema, data_NAME_A_SCHEMA, metadata_NAME_A_SCHEMA, issuer);

  // Register the schema description
  let data_SCHEMA_DESCRIPTION =
    '[{ "name": "schemaId", "value": "' +
    schemaUID +
    '", "type": "bytes32" }, { "name": "description", "value": "' +
    tierAttestationDescription +
    '", "type": "string" }]';
  let metadata_SCHEMA_DESCRIPTION =
    '{"recipient": "' + ethers.ZeroAddress + '", "expirationTime": 0, "revocable": true, "refUID": "' + ZERO_BYTES32 + '"}';
  await createOnchainAttestation(schemaUidSchemaDescription, data_SCHEMA_DESCRIPTION, metadata_SCHEMA_DESCRIPTION, issuer);

  let tx0 = await tierAttestationAttesterProxy.addVerifier(await tierAttestationVerifierProxy.getAddress());
  let receipt = await tx0.wait();
  if (receipt.status != 1) {
    throw new Error('Add verifier went wrong');
  }

  console.log('>>> To verify the various contracts on Etherscan consider running the commands in the file `verify.txt`');
})();
