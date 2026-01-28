const { ethers } = require("hardhat");
const { BigNumber } = require("bignumber");
// We import Chai to use its asserting functions here.
const { expect } = require("chai")
  .use(require('chai-as-promised'))
  .use(require('chai-bignumber')(BigNumber));
const { mergeAbis, linkLibrary, contractDeployment, initVerifyCommand } = require("../utils/utils");
const { ZERO_BYTES32, NO_EXPIRATION, TIER_ATTESTATION_TYPES, TIER_MULTI_ATTESTATION_TYPES, TIER_REVOCATION_TYPES, TIER_MULTI_REVOCATION_TYPES, initDomain, initEASContracts, initSchema, registerSchema, createOnchainAttestation, encodeData, decodeData, signData, verifyData, getSignatureValues } = require("../utils/eas");

const tierAttestationVerifierJSON = require("../artifacts/contracts/TierAttestationVerifier.sol/TierAttestationVerifier.json");
const tierAttestationAttesterJSON = require("../artifacts/contracts/TierAttestationAttester.sol/TierAttestationAttester.json");
const tierAttestationResolverJSON = require("../artifacts/contracts/TierAttestationResolver.sol/TierAttestationResolver.json");

const easv0_26JSON = require("eas-v0.26/artifacts/contracts/EAS.sol/EAS.json");
const easv1_0_0JSON = require("eas-v1.0.0/artifacts/contracts/EAS.sol/EAS.json");
const easv1_2_0JSON = require("eas-v1.2.0/artifacts/contracts/EAS.sol/EAS.json");
const easv1_3_0JSON = require("eas-v1.3.0/artifacts/contracts/EAS.sol/EAS.json");

const schemaRegistryv0_26JSON = require("eas-v0.26/artifacts/contracts/SchemaRegistry.sol/SchemaRegistry.json");
const schemaRegistryv1_0_0JSON = require("eas-v1.0.0/artifacts/contracts/SchemaRegistry.sol/SchemaRegistry.json");
const schemaRegistryv1_2_0JSON = require("eas-v1.2.0/artifacts/contracts/SchemaRegistry.sol/SchemaRegistry.json");
const schemaRegistryv1_3_0JSON = require("eas-v1.3.0/artifacts/contracts/SchemaRegistry.sol/SchemaRegistry.json");

const easVersions = [
  {version: "0.26", easJSON: easv0_26JSON, schemaRegistryJSON: schemaRegistryv0_26JSON},
  {version: "1.0.0", easJSON: easv1_0_0JSON, schemaRegistryJSON: schemaRegistryv1_0_0JSON},
  {version: "1.2.0", easJSON: easv1_2_0JSON, schemaRegistryJSON: schemaRegistryv1_2_0JSON},
  {version: "1.3.0", easJSON: easv1_3_0JSON, schemaRegistryJSON: schemaRegistryv1_3_0JSON}
]

// `describe` is a Mocha function that allows you to organize your tests. It's
// not actually needed, but having your tests organized makes debugging them
// easier. All Mocha functions are available in the global scope.
function testContracts(easVersion){
  // `describe` receives the name of a section of your test suite, and a callback.
  // The callback must define the tests of that section. This callback can't be
  // an async function.
  describe("TierAttestation contracts (with EAS contracts in version " + easVersion.version + ")", function () {
    // Mocha has four functions that let you hook into the the test runner's
    // lifecyle. These are: `before`, `beforeEach`, `after`, `afterEach`.

    // They're very useful to setup the environment for tests, and to clean it
    // up after they run.

    // A common pattern is to declare some variables, and assign them in the
    // `before` and `beforeEach` callbacks.

    let MockupSchemaRegistry, MockupEAS, TierAttestationVerifier, TierAttestationAttester, TierAttestationResolver;
    let mockupSchemaRegistry, mockupEAS, tierAttestationVerifier, tierAttestationAttester, tierAttestationResolver;
    let mockupSchemaRegistryName, mockupEASName, tierAttestationVerifierName, tierAttestationAttesterName, tierAttestationResolverName, tierAttestationName, tierAttestationDescription, domainVersion;
    let owner, issuer, user1, user2, user3, user4, user5, user6, user7, user8, user9, user10;
    let attestionFee;
    let schemaUID_NAME_A_SCHEMA, schemaUID_SCHEMA_DESCRIPTION, schemaUID;
    let EIP712DOMAIN_TYPEHASH, NAME_A_SCHEMA_ATTESTATION_DATA, SCHEMA_DESCRIPTION_ATTESTATION_DATA, ATTESTATION_DATA, ATTESTATION_TYPEHASH, ATTESTATION_REQUEST_TYPEHASH, ATTESTATION_REQUEST_DATA_TYPEHASH, REVOCATION_TYPEHASH, REVOCATION_REQUEST_TYPEHASH, REVOCATION_REQUEST_DATA_TYPEHASH;

    mockupSchemaRegistryName = "MockupSchemaRegistry";
    mockupEASName = "MockupEAS";
    tierAttestationVerifierName = "TierAttestationVerifier";
    tierAttestationAttesterName = "TierAttestationAttester";
    tierAttestationResolverName = "TierAttestationResolver";

    tierAttestationName = "EtherScore's Tier Attestation";
    tierAttestationDescription = "Attestations issued by EtherScore using this schema are used to prove the recipient EtherScore's reputation (badge count, rank, tier, ...).";

    domainVersion = "1";

    before(async function () {
      await ethers.provider.send("evm_setAutomine", [true]);
      await ethers.provider.send("evm_setIntervalMining", [0]);

      [owner, issuer, user1, user2, user3, user4, user5, user6, user7, user8, user9, user10] = await ethers.getSigners();

      NAME_A_SCHEMA_ATTESTATION_DATA = "bytes32 schemaId,string name";
      SCHEMA_DESCRIPTION_ATTESTATION_DATA = "bytes32 schemaId,string description";

      EIP712DOMAIN_TYPEHASH = ethers.solidityPackedKeccak256([ "string" ], [ "EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)" ]);
      // console.log("EIP712DOMAIN_TYPEHASH", EIP712DOMAIN_TYPEHASH);
      ATTESTATION_DATA = "uint256 badgeCount,uint256 rank,string tier,string season,string[] categories,uint256[] countPerCategory,uint256[] maxPerCategory";

      ATTESTATION_TYPEHASH = ethers.solidityPackedKeccak256([ "string" ], [ "TierAttestationRequest(uint256 nonce,AttestationRequest attestationRequest)AttestationRequest(bytes32 schema,AttestationRequestData data)AttestationRequestData(address recipient,uint64 expirationTime,bool revocable,bytes32 refUID,bytes data,uint256 value)" ]);
      // console.log("ATTESTATION_TYPEHASH", ATTESTATION_TYPEHASH);
      MULTI_ATTESTATION_TYPEHASH = ethers.solidityPackedKeccak256([ "string" ], [ "TierMultiAttestationRequest(uint256[] nonces,MultiAttestationRequest multiAttestationRequest)AttestationRequestData(address recipient,uint64 expirationTime,bool revocable,bytes32 refUID,bytes data,uint256 value)MultiAttestationRequest(bytes32 schema,AttestationRequestData[] data)" ]);
      // console.log("MULTI_ATTESTATION_TYPEHASH", MULTI_ATTESTATION_TYPEHASH);
      ATTESTATION_REQUEST_TYPEHASH = ethers.solidityPackedKeccak256([ "string" ], [ "AttestationRequest(bytes32 schema,AttestationRequestData data)AttestationRequestData(address recipient,uint64 expirationTime,bool revocable,bytes32 refUID,bytes data,uint256 value)" ]);
      // console.log("ATTESTATION_REQUEST_TYPEHASH", ATTESTATION_REQUEST_TYPEHASH);
      MULTI_ATTESTATION_REQUEST_TYPEHASH = ethers.solidityPackedKeccak256([ "string" ], [ "MultiAttestationRequest(bytes32 schema,AttestationRequestData[] data)AttestationRequestData(address recipient,uint64 expirationTime,bool revocable,bytes32 refUID,bytes data,uint256 value)" ]);
      // console.log("MULTI_ATTESTATION_REQUEST_TYPEHASH", MULTI_ATTESTATION_REQUEST_TYPEHASH);
      ATTESTATION_REQUEST_DATA_TYPEHASH = ethers.solidityPackedKeccak256([ "string" ], [ "AttestationRequestData(address recipient,uint64 expirationTime,bool revocable,bytes32 refUID,bytes data,uint256 value)" ]);
      // console.log("ATTESTATION_REQUEST_DATA_TYPEHASH", ATTESTATION_REQUEST_DATA_TYPEHASH);

      REVOCATION_TYPEHASH = ethers.solidityPackedKeccak256([ "string" ], [ "TierRevocationRequest(uint256 nonce,address holder,RevocationRequest revocationRequest)RevocationRequest(bytes32 schema,RevocationRequestData data)RevocationRequestData(bytes32 uid,uint256 value)" ]);
      // console.log("REVOCATION_TYPEHASH", REVOCATION_TYPEHASH);
      MULTI_REVOCATION_TYPEHASH = ethers.solidityPackedKeccak256([ "string" ], [ "TierMultiRevocationRequest(uint256[] nonces,address[] holders,MultiRevocationRequest multiRevocationRequest)MultiRevocationRequest(bytes32 schema,RevocationRequestData[] data)RevocationRequestData(bytes32 uid,uint256 value)" ]);
      // console.log("MULTI_REVOCATION_TYPEHASH", MULTI_REVOCATION_TYPEHASH);
      REVOCATION_REQUEST_TYPEHASH = ethers.solidityPackedKeccak256([ "string" ], [ "RevocationRequest(bytes32 schema,RevocationRequestData data)RevocationRequestData(bytes32 uid,uint256 value)" ]);
      // console.log("REVOCATION_REQUEST_TYPEHASH", REVOCATION_REQUEST_TYPEHASH);
      MULTI_REVOCATION_REQUEST_TYPEHASH = ethers.solidityPackedKeccak256([ "string" ], [ "MultiRevocationRequest(bytes32 schema,RevocationRequestData[] data)RevocationRequestData(bytes32 uid,uint256 value)" ]);
      // console.log("MULTI_REVOCATION_REQUEST_TYPEHASH", MULTI_REVOCATION_REQUEST_TYPEHASH);
      REVOCATION_REQUEST_DATA_TYPEHASH = ethers.solidityPackedKeccak256([ "string" ], [ "RevocationRequestData(bytes32 uid,uint256 value)" ]);
      // console.log("REVOCATION_REQUEST_DATA_TYPEHASH", REVOCATION_REQUEST_DATA_TYPEHASH);

      // Deploy contracts (mockups)
      MockupSchemaRegistry = await ethers.getContractFactory(
        easVersion.schemaRegistryJSON.abi,
        easVersion.schemaRegistryJSON.bytecode
      );
      mockupSchemaRegistry = await contractDeployment(
        mockupSchemaRegistryName,
        MockupSchemaRegistry,
        []
      );

      MockupEAS = await ethers.getContractFactory(
        easVersion.easJSON.abi,
        easVersion.easJSON.bytecode
      );
      mockupEAS = await contractDeployment(
        mockupEASName,
        MockupEAS,
        [
          await mockupSchemaRegistry.getAddress()
        ]
      );

      // Initialize EAS library
      initEASContracts(await mockupEAS.getAddress(), await mockupSchemaRegistry.getAddress());

      // Register the 'NAME A SCHEMA' schema
      let schemaData_NAME_A_SCHEMA = '{"schema": "'
        + NAME_A_SCHEMA_ATTESTATION_DATA
        + '", "resolverAddress": "'
        + ethers.ZeroAddress
        + '", "revocable": true}'
      ;
      schemaUID_NAME_A_SCHEMA = await registerSchema(schemaData_NAME_A_SCHEMA, issuer);

      // Register the 'SCHEMA DESCRIPTION' schema
      let schemaData_SCHEMA_DESCRIPTION = '{"schema": "'
        + SCHEMA_DESCRIPTION_ATTESTATION_DATA
        + '", "resolverAddress": "'
        + ethers.ZeroAddress
        + '", "revocable": true}'
      ;
      schemaUID_SCHEMA_DESCRIPTION = await registerSchema(schemaData_SCHEMA_DESCRIPTION, issuer);
    });

    // `beforeEach` will run before each test, re-deploying the contract every
    // time. It receives a callback, which can be async.
    beforeEach(async function () {
      initVerifyCommand();

      // Deploy contracts
      TierAttestationAttester = await ethers.getContractFactory(
        tierAttestationAttesterJSON.abi,
        tierAttestationAttesterJSON.bytecode
      );
      tierAttestationAttester = await contractDeployment(
        tierAttestationAttesterName,
        TierAttestationAttester,
        [
          await mockupEAS.getAddress()
        ]
      );

      TierAttestationResolver = await ethers.getContractFactory(
        tierAttestationResolverJSON.abi,
        tierAttestationResolverJSON.bytecode
      );
      tierAttestationResolver = await contractDeployment(
        tierAttestationResolverName,
        TierAttestationResolver,
        [
          await mockupEAS.getAddress(),
          await tierAttestationAttester.getAddress()
        ]
      );

      TierAttestationVerifier = await ethers.getContractFactory(
        mergeAbis(tierAttestationVerifierJSON.abi, easVersion.easJSON.abi),
        tierAttestationVerifierJSON.bytecode
      );
      tierAttestationVerifier = await contractDeployment(
        tierAttestationVerifierName,
        TierAttestationVerifier,
        [
          tierAttestationVerifierName,
          domainVersion,
          await issuer.getAddress(),
          await tierAttestationAttester.getAddress(),
          EIP712DOMAIN_TYPEHASH,
          ATTESTATION_TYPEHASH,
          MULTI_ATTESTATION_TYPEHASH,
          ATTESTATION_REQUEST_TYPEHASH,
          MULTI_ATTESTATION_REQUEST_TYPEHASH,
          ATTESTATION_REQUEST_DATA_TYPEHASH,
          REVOCATION_TYPEHASH,
          MULTI_REVOCATION_TYPEHASH,
          REVOCATION_REQUEST_TYPEHASH,
          MULTI_REVOCATION_REQUEST_TYPEHASH,
          REVOCATION_REQUEST_DATA_TYPEHASH
        ]
      );

      // Initialize EAS library
      initDomain(
        tierAttestationVerifierName,
        domainVersion,
        (await ethers.provider.getNetwork()).chainId,
        await tierAttestationVerifier.getAddress()
      );
      initSchema(ATTESTATION_DATA);

      // Register the schema
      let schemaData = '{"schema": "'
        + ATTESTATION_DATA
        + '", "resolverAddress": "'
        + await tierAttestationResolver.getAddress()
        + '", "revocable": true}'
      ;
      schemaUID = await registerSchema(schemaData, issuer);

      // Register the schema name
      let data_NAME_A_SCHEMA = '[{ "name": "schemaId", "value": "'
        + schemaUID
        + '", "type": "bytes32" }, { "name": "name", "value": "'
        + tierAttestationName
        + '", "type": "string" }]';
      let metadata_NAME_A_SCHEMA = '{"recipient": "'
        + ethers.ZeroAddress
        + '", "expirationTime": 0, "revocable": true, "refUID": "'
        + ZERO_BYTES32
        + '"}'
      ;
      await createOnchainAttestation(schemaUID_NAME_A_SCHEMA, data_NAME_A_SCHEMA, metadata_NAME_A_SCHEMA, owner);

      // Register the schema description
      let data_SCHEMA_DESCRIPTION = '[{ "name": "schemaId", "value": "'
        + schemaUID
        + '", "type": "bytes32" }, { "name": "description", "value": "'
        + tierAttestationDescription
        + '", "type": "string" }]';
      let metadata_SCHEMA_DESCRIPTION = '{"recipient": "'
        + ethers.ZeroAddress
        + '", "expirationTime": 0, "revocable": true, "refUID": "'
        + ZERO_BYTES32
        + '"}'
      ;
      await createOnchainAttestation(schemaUID_SCHEMA_DESCRIPTION, data_SCHEMA_DESCRIPTION, metadata_SCHEMA_DESCRIPTION, issuer);

      attestionFee = ethers.parseEther("0.001");
    });

    // You can nest describe calls to create subsections.
    describe("Deployment (with EAS contracts in version " + easVersion.version + ")", function () {
      // `it` is another Mocha function. This is the one you use to define your
      // tests. It receives the test name, and a callback function.

      // If the callback function is async, Mocha will `await` it.
      it("Should set the right owner", async function () {
        // Expect receives a value, and wraps it in an Assertion object. These
        // objects have a lot of utility methods to assert values.

        // This test expects the owner variable stored in the contract to be equal
        // to our Signer's owner.
        expect(await tierAttestationVerifier.owner()).to.equal(await owner.getAddress());
        expect(await tierAttestationAttester.owner()).to.equal(await owner.getAddress());
        expect(await tierAttestationResolver.owner()).to.equal(await owner.getAddress());
      });

    });

    describe("Register verifier with attester (with EAS contracts in version " + easVersion.version + ")", function () {

      it("Should succeed to be registered", async function () {
        // Try to register issuer
        let tx = await tierAttestationVerifier.setIssuer(await user2.getAddress());
        let registerVerifier = await tx.wait();
        let event = registerVerifier.logs.find(
          event => { if(event.fragment !== undefined) return event.fragment.name === 'ModifyIssuer';});
        let [issuerAddress] = event.args;

        // console.log('       Register Issuer:', issuerAddress);
        expect(issuerAddress).to.be.equal(await user2.getAddress());
      });

      it("Should fail to be registered (NOT owner)", async function () {
        // Try to unregister verifier
        await expect(tierAttestationVerifier.connect(user2).setIssuer(await user2.getAddress())).to.be.revertedWithCustomError(tierAttestationVerifier, "OwnableUnauthorizedAccount").withArgs(await user2.getAddress());
      });

    });

    describe("Register verifier with attester (with EAS contracts in version " + easVersion.version + ")", function () {

      it("Should succeed to be registered", async function () {
        // Try to register verifier
        let tx = await tierAttestationAttester.addVerifier(await tierAttestationVerifier.getAddress());
        let registerVerifier = await tx.wait();
        let event = registerVerifier.logs.find(
          event => { if(event.fragment !== undefined) return event.fragment.name === 'ModifyVerifier';});
        let [verifierAddress, status] = event.args;

        // console.log('       Register Verifier:', verifierAddress, status);
        expect(verifierAddress).to.be.equal(await tierAttestationVerifier.getAddress());
        expect(status).to.be.true;
      });

      it("Should succeed to be unregistered", async function () {
        // Register verifier
        let tx = await tierAttestationAttester.addVerifier(await tierAttestationVerifier.getAddress());
        let registerVerifier = await tx.wait();
        let event = registerVerifier.logs.find(
          event => { if(event.fragment !== undefined) return event.fragment.name === 'ModifyVerifier';});
        let [verifierAddress, status] = event.args;

        // console.log('       Register Verifier:', verifierAddress, status);
        expect(verifierAddress).to.be.equal(await tierAttestationVerifier.getAddress());
        expect(status).to.be.true;

        // Try to unregister verifier
        tx = await tierAttestationAttester.removeVerifier(await tierAttestationVerifier.getAddress());
        let unregisterVerifier = await tx.wait();
        event = unregisterVerifier.logs.find(
          event => { if(event.fragment !== undefined) return event.fragment.name === 'ModifyVerifier';});
        [verifierAddress, status] = event.args;

        // console.log('       Unregister Verifier:', verifierAddress, status);
        expect(verifierAddress).to.be.equal(await tierAttestationVerifier.getAddress());
        expect(status).to.be.false;
      });

      it("Should fail to be registered (already registered)", async function () {
        // Register verifier
        let tx = await tierAttestationAttester.addVerifier(await tierAttestationVerifier.getAddress());
        let registerVerifier = await tx.wait();
        let event = registerVerifier.logs.find(
          event => { if(event.fragment !== undefined) return event.fragment.name === 'ModifyVerifier';});
        let [verifierAddress, status] = event.args;

        // console.log('       Register Verifier:', verifierAddress, status);
        expect(verifierAddress).to.be.equal(await tierAttestationVerifier.getAddress());
        expect(status).to.be.true;

        // Try to register verifier
        await expect(tierAttestationAttester.addVerifier(await tierAttestationVerifier.getAddress())).to.be.revertedWithCustomError(tierAttestationAttester, "VerifierAlreadyAdded").withArgs(await tierAttestationVerifier.getAddress());
      });

      it("Should fail to be unregistered (never registered)", async function () {
        // Try to unregister verifier
        await expect(tierAttestationAttester.removeVerifier(await tierAttestationVerifier.getAddress())).to.be.revertedWithCustomError(tierAttestationAttester, "UnknownVerifier").withArgs(await tierAttestationVerifier.getAddress());
      });

      it("Should fail to be unregistered (already unregistered)", async function () {
        // Register verifier
        let tx = await tierAttestationAttester.addVerifier(await tierAttestationVerifier.getAddress());
        let registerVerifier = await tx.wait();
        let event = registerVerifier.logs.find(
          event => { if(event.fragment !== undefined) return event.fragment.name === 'ModifyVerifier';});
        let [verifierAddress, status] = event.args;

        // console.log('       Register Verifier:', verifierAddress, status);
        expect(verifierAddress).to.be.equal(await tierAttestationVerifier.getAddress());
        expect(status).to.be.true;

        // Unregister verifier
        tx = await tierAttestationAttester.removeVerifier(await tierAttestationVerifier.getAddress());
        let unregisterVerifier = await tx.wait();
        event = unregisterVerifier.logs.find(
          event => { if(event.fragment !== undefined) return event.fragment.name === 'ModifyVerifier';});
        [verifierAddress, status] = event.args;

        // console.log('       Unregister Verifier:', verifierAddress, status);
        expect(verifierAddress).to.be.equal(await tierAttestationVerifier.getAddress());
        expect(status).to.be.false;

        // Try to unregister verifier
        await expect(tierAttestationAttester.removeVerifier(await tierAttestationVerifier.getAddress())).to.be.revertedWithCustomError(tierAttestationAttester, "UnknownVerifier").withArgs(await tierAttestationVerifier.getAddress());
      });

      it("Should succeed to be registered again", async function () {
        // Register verifier
        let tx = await tierAttestationAttester.addVerifier(await tierAttestationVerifier.getAddress());
        let registerVerifier = await tx.wait();
        let event = registerVerifier.logs.find(
          event => { if(event.fragment !== undefined) return event.fragment.name === 'ModifyVerifier';});
        let [verifierAddress, status] = event.args;

        // console.log('       Register Verifier:', verifierAddress, status);
        expect(verifierAddress).to.be.equal(await tierAttestationVerifier.getAddress());
        expect(status).to.be.true;

        // Unregister verifier
        tx = await tierAttestationAttester.removeVerifier(await tierAttestationVerifier.getAddress());
        let unregisterVerifier = await tx.wait();
        event = unregisterVerifier.logs.find(
          event => { if(event.fragment !== undefined) return event.fragment.name === 'ModifyVerifier';});
        [verifierAddress, status] = event.args;

        // console.log('       Unregister Verifier:', verifierAddress, status);
        expect(verifierAddress).to.be.equal(await tierAttestationVerifier.getAddress());
        expect(status).to.be.false;

        // Try to register verifier
        tx = await tierAttestationAttester.addVerifier(await tierAttestationVerifier.getAddress());
        let registerVerifier2 = await tx.wait();
        event = registerVerifier2.logs.find(
          event => { if(event.fragment !== undefined) return event.fragment.name === 'ModifyVerifier';});
        [verifierAddress, status] = event.args;

        // console.log('       Register Verifier:', verifierAddress, status);
        expect(verifierAddress).to.be.equal(await tierAttestationVerifier.getAddress());
        expect(status).to.be.true;
      });

      it("Should fail to be registered (NOT owner)", async function () {
        // Try to unregister verifier
        await expect(tierAttestationAttester.connect(user1).addVerifier(await tierAttestationVerifier.getAddress())).to.be.revertedWithCustomError(tierAttestationAttester, "OwnableUnauthorizedAccount").withArgs(await user1.getAddress());
      });

      it("Should fail to be unregistered (NOT owner)", async function () {
        // Try to unregister verifier
        await expect(tierAttestationAttester.connect(user1).removeVerifier(await tierAttestationVerifier.getAddress())).to.be.revertedWithCustomError(tierAttestationAttester, "OwnableUnauthorizedAccount").withArgs(await user1.getAddress());
      });

    });

    describe("Register attester with resolver (with EAS contracts in version " + easVersion.version + ")", function () {

      it("Should succeed to be registered", async function () {
        // Try to register attester
        let tx = await tierAttestationResolver.setAttester(await tierAttestationAttester.getAddress());
        let registerAttester = await tx.wait();
        let event = registerAttester.logs.find(
          event => { if(event.fragment !== undefined) return event.fragment.name === 'ModifyAttester';});
        let [attesterAddress] = event.args;

        // console.log('       Register Attester:', registerAttester);
        expect(attesterAddress).to.be.equal(await tierAttestationAttester.getAddress());

        // Check onchain data
        expect(attesterAddress).to.be.equal(await tierAttestationResolver.getAttester());
        await expect(tierAttestationResolver.connect(user1).getAttester()).to.be.revertedWithCustomError(tierAttestationResolver, "OwnableUnauthorizedAccount").withArgs(await user1.getAddress());
      });

      it("Should fail to be registered (NOT owner)", async function () {
        // Try to unregister attester
        await expect(tierAttestationResolver.connect(user1).setAttester(await tierAttestationAttester.getAddress())).to.be.revertedWithCustomError(tierAttestationResolver, "OwnableUnauthorizedAccount").withArgs(await user1.getAddress());
      });

    });

    describe("Link EAS global contract (with EAS contracts in version " + easVersion.version + ")", function () {

      it("Should succeed to be linked with resolver", async function () {
        // Try to tink EAS global contract
        let tx = await tierAttestationResolver.setEAS(await user2.getAddress());
        let linkEAS = await tx.wait();
        let event = linkEAS.logs.find(
          event => { if(event.fragment !== undefined) return event.fragment.name === 'ModifyEAS';});
        let [easAddress] = event.args;

        // console.log('       Link EAS:', easAddress);
        expect(easAddress).to.be.equal(await user2.getAddress());
      });

      it("Should succeed to be linked with attester", async function () {
        // Try to tink EAS global contract
        let tx = await tierAttestationAttester.setEAS(await user2.getAddress());
        let linkEAS = await tx.wait();
        let event = linkEAS.logs.find(
          event => { if(event.fragment !== undefined) return event.fragment.name === 'ModifyEAS';});
        let [easAddress] = event.args;

        // console.log('       Link EAS:', easAddress);
        expect(easAddress).to.be.equal(await user2.getAddress());
      });

      it("Should fail to be linked with resolver (null address)", async function () {
        // Try to tink EAS global contract
        await expect(tierAttestationResolver.setEAS(ethers.ZeroAddress)).to.be.revertedWithCustomError(tierAttestationResolver, "InvalidEAS");
      });

      it("Should fail to be linked with attester (null address)", async function () {
        // Try to tink EAS global contract
        await expect(tierAttestationAttester.setEAS(ethers.ZeroAddress)).to.be.revertedWithCustomError(tierAttestationAttester, "InvalidEAS");
      });

      it("Should fail to be linked with resolver (NOT owner)", async function () {
        // Try to tink EAS global contract
        await expect(tierAttestationResolver.connect(user1).setEAS(await user1.getAddress())).to.be.revertedWithCustomError(tierAttestationResolver, "OwnableUnauthorizedAccount").withArgs(await user1.getAddress());
      });

      it("Should fail to be linked with attester (NOT owner)", async function () {
        // Try to tink EAS global contract
        await expect(tierAttestationAttester.connect(user1).setEAS(await user1.getAddress())).to.be.revertedWithCustomError(tierAttestationAttester, "OwnableUnauthorizedAccount").withArgs(await user1.getAddress());
      });

    });

    describe("Create attestation (with EAS contracts in version " + easVersion.version + ")", function () {

      it("Should succeed to be attested", async function () {
        // Register verifier
        let tx0 = await tierAttestationAttester.addVerifier(await tierAttestationVerifier.getAddress());
        let registerVerifier = await tx0.wait();
        let event0 = registerVerifier.logs.find(
          event => { if(event.fragment !== undefined) return event.fragment.name === 'ModifyVerifier';});
        let [verifierAddress, status] = event0.args;

        // console.log('       Register Verifier:', verifierAddress, status);
        expect(verifierAddress).to.be.equal(await tierAttestationVerifier.getAddress());
        expect(status).to.be.true;

        // Setting data for attestation
        let tierAttestationRequest = {
          nonce: await tierAttestationVerifier.getNonce(await user1.getAddress(), schemaUID),
          attestationRequest: {
            schema: schemaUID,
            data: {
              recipient: await user1.getAddress(),
              expirationTime: NO_EXPIRATION,
              revocable: true,
              refUID: ZERO_BYTES32,
              data: encodeData({
                badgeCount: 25,
                rank: 1565,
                tier: "Silver",
                season: "Beta (MVP3)",
                categories: [
                  "Airdrop",
                  "Bridge",
                  "Credential",
                  "DAO",
                  "DEX",
                  "Lending",
                  "LP",
                  "NFT",
                  "Public goods",
                  "Social",
                  "Staking"
                ],
                countPerCategory: [
                  1,
                  2,
                  3,
                  4,
                  0,
                  5,
                  0,
                  6,
                  0,
                  2,
                  2
                ],
                maxPerCategory: [
                  21,
                  20,
                  19,
                  18,
                  17,
                  16,
                  15,
                  14,
                  13,
                  12,
                  11
                ]
              }),
              value: attestionFee
            }
          }
        };

        // Sign data for attestation
        let signature = await signData(tierAttestationRequest, TIER_ATTESTATION_TYPES, issuer);
        expect(await issuer.getAddress()).to.equal(verifyData(tierAttestationRequest, TIER_ATTESTATION_TYPES, signature));
        const splitSignature = getSignatureValues(signature);

        // Try to verify and attest the attestation
        let tx1 = await tierAttestationVerifier.connect(user1).verifyAndAttest(splitSignature.v, splitSignature.r, splitSignature.s, tierAttestationRequest, {value: attestionFee});
        let verifyAndAttest = await tx1.wait();
        let event1 = verifyAndAttest.logs.find(
          event => { if(event.fragment !== undefined) return event.fragment.name === 'Attested';});
        let [chain_recipient, chain_attester, chain_attestationUID, chain_schemaUID] = event1.args;
        expect(await user1.getAddress()).to.equal(chain_recipient);
        expect(await tierAttestationAttester.getAddress()).to.equal(chain_attester);
        expect(schemaUID).to.equal(chain_schemaUID);

        // Assess onchain data
        let attestationUID = await tierAttestationVerifier.getAttestationUID(await user1.getAddress(), schemaUID);
        expect(attestationUID).to.equal(chain_attestationUID);
        let [uid, schema, time, expirationTime, revocationTime, refUID, recipient, attester, revocable, data] = await mockupEAS.getAttestation(attestationUID);
        expect(revocationTime).to.equal(0);
        expect(decodeData(data).badgeCount).to.equal(25);
        expect(decodeData(data).rank).to.equal(1565);
        expect(decodeData(data).tier).to.equal("Silver");
        expect(decodeData(data).season).to.equal("Beta (MVP3)");
        expect(decodeData(data).categories).to.deep.equal([
          "Airdrop",
          "Bridge",
          "Credential",
          "DAO",
          "DEX",
          "Lending",
          "LP",
          "NFT",
          "Public goods",
          "Social",
          "Staking"
        ]);
        expect(decodeData(data).countPerCategory).to.deep.equal([
          1,
          2,
          3,
          4,
          0,
          5,
          0,
          6,
          0,
          2,
          2
        ]);
        expect(decodeData(data).maxPerCategory).to.deep.equal([
          21,
          20,
          19,
          18,
          17,
          16,
          15,
          14,
          13,
          12,
          11
        ]);
      });

      it("Should succeed to be attested (several times)", async function () {
        // Register verifier
        await tierAttestationAttester.addVerifier(await tierAttestationVerifier.getAddress());

        // Setting data for attestation
        let tierAttestationRequest = {
          nonce: await tierAttestationVerifier.getNonce(await user1.getAddress(), schemaUID),
          attestationRequest: {
            schema: schemaUID,
            data: {
              recipient: await user1.getAddress(),
              expirationTime: NO_EXPIRATION,
              revocable: true,
              refUID: ZERO_BYTES32,
              data: encodeData({
                badgeCount: 25,
                rank: 1565,
                tier: "Silver",
                season: "Beta (MVP3)",
                categories: [
                  "Airdrop",
                  "Bridge",
                  "Credential",
                  "DAO",
                  "DEX",
                  "Lending",
                  "LP",
                  "NFT",
                  "Public goods",
                  "Social",
                  "Staking"
                ],
                countPerCategory: [
                  1,
                  2,
                  3,
                  4,
                  0,
                  5,
                  0,
                  6,
                  0,
                  2,
                  2
                ],
                maxPerCategory: [
                  21,
                  20,
                  19,
                  18,
                  17,
                  16,
                  15,
                  14,
                  13,
                  12,
                  11
                ]
              }),
              value: attestionFee
            }
          }
        };

        // Sign data for attestation
        let signature = await signData(tierAttestationRequest, TIER_ATTESTATION_TYPES, issuer);
        expect(await issuer.getAddress()).to.equal(verifyData(tierAttestationRequest, TIER_ATTESTATION_TYPES, signature));
        const splitSignature = getSignatureValues(signature);

        // Try to verify and attest the attestation
        let tx1 = await tierAttestationVerifier.connect(user1).verifyAndAttest(splitSignature.v, splitSignature.r, splitSignature.s, tierAttestationRequest, {value: attestionFee});
        let verifyAndAttest = await tx1.wait();
        let event1 = verifyAndAttest.logs.find(
          event => { if(event.fragment !== undefined) return event.fragment.name === 'Attested';});
        let [chain_recipient, chain_attester, chain_attestationUID, chain_schemaUID] = event1.args;
        expect(await user1.getAddress()).to.equal(chain_recipient);
        expect(await tierAttestationAttester.getAddress()).to.equal(chain_attester);
        expect(schemaUID).to.equal(chain_schemaUID);

        // Setting data for attestation (again)
        let tierAttestationRequest2 = {
          nonce: await tierAttestationVerifier.getNonce(await user1.getAddress(), schemaUID),
          attestationRequest: {
            schema: schemaUID,
            data: {
              recipient: await user1.getAddress(),
              expirationTime: NO_EXPIRATION,
              revocable: true,
              refUID: ZERO_BYTES32,
              data: encodeData({
                badgeCount: 26,
                rank: 1345,
                tier: "Silver",
                season: "Beta (MVP3)",
                categories: [
                  "Airdrop",
                  "Bridge",
                  "Credential",
                  "DAO",
                  "DEX",
                  "Lending",
                  "LP",
                  "NFT",
                  "Public goods",
                  "Social",
                  "Staking"
                ],
                countPerCategory: [
                  1,
                  2,
                  3,
                  4,
                  0,
                  5,
                  0,
                  6,
                  0,
                  2,
                  2
                ],
                maxPerCategory: [
                  21,
                  20,
                  19,
                  18,
                  17,
                  16,
                  15,
                  14,
                  13,
                  12,
                  11
                ]
              }),
              value: attestionFee
            }
          }
        };

        // Sign data for attestation (again)
        let signature2 = await signData(tierAttestationRequest2, TIER_ATTESTATION_TYPES, issuer);
        expect(await issuer.getAddress()).to.equal(verifyData(tierAttestationRequest2, TIER_ATTESTATION_TYPES, signature2));
        const splitSignature2 = getSignatureValues(signature2);

        // Try to verify and attest the attestation (again)
        let tx2 = await tierAttestationVerifier.connect(user1).verifyAndAttest(splitSignature2.v, splitSignature2.r, splitSignature2.s, tierAttestationRequest2, {value: attestionFee});
        let verifyAndAttest2 = await tx2.wait();
        let event2 = verifyAndAttest2.logs.find(
          event => { if(event.fragment !== undefined) return event.fragment.name === 'Attested';});
        let [chain_recipient2, chain_attester2, chain_attestationUID2, chain_schemaUID2] = event2.args;
        expect(await user1.getAddress()).to.equal(chain_recipient2);
        expect(await tierAttestationAttester.getAddress()).to.equal(chain_attester2);
        expect(schemaUID).to.equal(chain_schemaUID2);
        expect(chain_attestationUID).not.to.equal(chain_attestationUID2);

        // Assess onchain data
        let attestationUID2 = await tierAttestationVerifier.getAttestationUID(await user1.getAddress(), schemaUID);
        expect(attestationUID2).to.equal(chain_attestationUID2);
        let [uid2, schema2, time2, expirationTime2, revocationTime2, refUID2, recipient2, attester2, revocable2, data2] = await mockupEAS.getAttestation(attestationUID2);
        expect(revocationTime2).to.equal(0);

        let attestationUID1 = await tierAttestationVerifier.getAttestationUIDByNonce(
          await user1.getAddress(),
          schemaUID,
          await tierAttestationVerifier.getNonce(await user1.getAddress(), schemaUID) - BigInt(1)
        );
        expect(attestationUID1).to.equal(chain_attestationUID);
        expect(attestationUID1).not.to.equal(attestationUID2);
        let [uid1, schema1, time1, expirationTime1, revocationTime1, refUID1, recipient1, attester1, revocable1, data1] = await mockupEAS.getAttestation(attestationUID1);
        expect(revocationTime1).to.equal(0);
      });

      it("Should succeed to be attested (no fee - free)", async function () {
        // Register verifier
        await tierAttestationAttester.addVerifier(await tierAttestationVerifier.getAddress());

        // Setting data for attestation
        let tierAttestationRequest = {
          nonce: await tierAttestationVerifier.getNonce(await user1.getAddress(), schemaUID),
          attestationRequest: {
            schema: schemaUID,
            data: {
              recipient: await user1.getAddress(),
              expirationTime: NO_EXPIRATION,
              revocable: true,
              refUID: ZERO_BYTES32,
              data: encodeData({
                badgeCount: 25,
                rank: 1565,
                tier: "Silver",
                season: "Beta (MVP3)",
                categories: [
                  "Airdrop",
                  "Bridge",
                  "Credential",
                  "DAO",
                  "DEX",
                  "Lending",
                  "LP",
                  "NFT",
                  "Public goods",
                  "Social",
                  "Staking"
                ],
                countPerCategory: [
                  1,
                  2,
                  3,
                  4,
                  0,
                  5,
                  0,
                  6,
                  0,
                  2,
                  2
                ],
                maxPerCategory: [
                  21,
                  20,
                  19,
                  18,
                  17,
                  16,
                  15,
                  14,
                  13,
                  12,
                  11
                ]
              }),
              value: 0
            }
          }
        };

        // Sign data for attestation
        let signature = await signData(tierAttestationRequest, TIER_ATTESTATION_TYPES, issuer);
        expect(await issuer.getAddress()).to.equal(verifyData(tierAttestationRequest, TIER_ATTESTATION_TYPES, signature));
        const splitSignature = getSignatureValues(signature);

        // Try to verify and attest the attestation
        let tx1 = await tierAttestationVerifier.connect(user1).verifyAndAttest(splitSignature.v, splitSignature.r, splitSignature.s, tierAttestationRequest);
        let verifyAndAttest = await tx1.wait();
        let event1 = verifyAndAttest.logs.find(
          event => { if(event.fragment !== undefined) return event.fragment.name === 'Attested';});
        let [chain_recipient, chain_attester, chain_attestationUID, chain_schemaUID] = event1.args;
        expect(await user1.getAddress()).to.equal(chain_recipient);
        expect(await tierAttestationAttester.getAddress()).to.equal(chain_attester);
        expect(schemaUID).to.equal(chain_schemaUID);
      });

      it("Should succeed to be attested (refunding excess fees)", async function () {
        // Register verifier
        await tierAttestationAttester.addVerifier(await tierAttestationVerifier.getAddress());

        // Setting data for attestation
        let tierAttestationRequest = {
          nonce: await tierAttestationVerifier.getNonce(await user1.getAddress(), schemaUID),
          attestationRequest: {
            schema: schemaUID,
            data: {
              recipient: await user1.getAddress(),
              expirationTime: NO_EXPIRATION,
              revocable: true,
              refUID: ZERO_BYTES32,
              data: encodeData({
                badgeCount: 25,
                rank: 1565,
                tier: "Silver",
                season: "Beta (MVP3)",
                categories: [
                  "Airdrop",
                  "Bridge",
                  "Credential",
                  "DAO",
                  "DEX",
                  "Lending",
                  "LP",
                  "NFT",
                  "Public goods",
                  "Social",
                  "Staking"
                ],
                countPerCategory: [
                  1,
                  2,
                  3,
                  4,
                  0,
                  5,
                  0,
                  6,
                  0,
                  2,
                  2
                ],
                maxPerCategory: [
                  21,
                  20,
                  19,
                  18,
                  17,
                  16,
                  15,
                  14,
                  13,
                  12,
                  11
                ]
              }),
              value: attestionFee
            }
          }
        };

        // Sign data for attestation
        let signature = await signData(tierAttestationRequest, TIER_ATTESTATION_TYPES, issuer);
        expect(await issuer.getAddress()).to.equal(verifyData(tierAttestationRequest, TIER_ATTESTATION_TYPES, signature));
        const splitSignature = getSignatureValues(signature);

        // Try to verify and attest the attestation
        let tx1 = await tierAttestationVerifier.connect(user1).verifyAndAttest(splitSignature.v, splitSignature.r, splitSignature.s, tierAttestationRequest, {value: BigInt(2)*attestionFee});
        let verifyAndAttest = await tx1.wait();
        let event1 = verifyAndAttest.logs.find(
          event => { if(event.fragment !== undefined) return event.fragment.name === 'Attested';});
        let [chain_recipient, chain_attester, chain_attestationUID, chain_schemaUID] = event1.args;
        expect(await user1.getAddress()).to.equal(chain_recipient);
        expect(await tierAttestationAttester.getAddress()).to.equal(chain_attester);
        expect(schemaUID).to.equal(chain_schemaUID);

        // Try to withdraw the resolver
        expect(await ethers.provider.getBalance(await tierAttestationVerifier.getAddress())).to.be.equal(0);
        expect(await ethers.provider.getBalance(await tierAttestationAttester.getAddress())).to.be.equal(0);
        expect(await ethers.provider.getBalance(await tierAttestationResolver.getAddress())).to.be.equal(attestionFee);
        await expect(tierAttestationResolver.connect(user1).withdrawAll()).to.be.revertedWithCustomError(tierAttestationResolver, "OwnableUnauthorizedAccount").withArgs(await user1.getAddress());
        await tierAttestationResolver.withdrawAll();
        expect(await ethers.provider.getBalance(await tierAttestationResolver.getAddress())).to.be.equal(0);
      });
    
      it("Should fail to be attested (invalid nonce)", async function () {
        // Register verifier
        await tierAttestationAttester.addVerifier(await tierAttestationVerifier.getAddress());

        // Setting data for attestation
        let tierAttestationRequest = {
          nonce: await tierAttestationVerifier.getNonce(await user1.getAddress(), schemaUID)+BigInt(1),
          attestationRequest: {
            schema: schemaUID,
            data: {
              recipient: await user1.getAddress(),
              expirationTime: NO_EXPIRATION,
              revocable: true,
              refUID: ZERO_BYTES32,
              data: encodeData({
                badgeCount: 25,
                rank: 1565,
                tier: "Silver",
                season: "Beta (MVP3)",
                categories: [
                  "Airdrop",
                  "Bridge",
                  "Credential",
                  "DAO",
                  "DEX",
                  "Lending",
                  "LP",
                  "NFT",
                  "Public goods",
                  "Social",
                  "Staking"
                ],
                countPerCategory: [
                  1,
                  2,
                  3,
                  4,
                  0,
                  5,
                  0,
                  6,
                  0,
                  2,
                  2
                ],
                maxPerCategory: [
                  21,
                  20,
                  19,
                  18,
                  17,
                  16,
                  15,
                  14,
                  13,
                  12,
                  11
                ]
              }),
              value: attestionFee
            }
          }
        };

        // Sign data for attestation
        let signature = await signData(tierAttestationRequest, TIER_ATTESTATION_TYPES, issuer);
        expect(await issuer.getAddress()).to.equal(verifyData(tierAttestationRequest, TIER_ATTESTATION_TYPES, signature));
        const splitSignature = getSignatureValues(signature);

        // Try to verify and attest the attestation
        await expect(tierAttestationVerifier.connect(user1).verifyAndAttest(splitSignature.v, splitSignature.r, splitSignature.s, tierAttestationRequest, {value: attestionFee})).to.be.revertedWithCustomError(tierAttestationVerifier, "InvalidNonce").withArgs(await user1.getAddress(), await tierAttestationVerifier.getNonce(await user1.getAddress(), schemaUID));
      });

      it("Should fail to be attested (not enough fund)", async function () {
        // Register verifier
        await tierAttestationAttester.addVerifier(await tierAttestationVerifier.getAddress());

        // Setting data for attestation
        let tierAttestationRequest = {
          nonce: await tierAttestationVerifier.getNonce(await user1.getAddress(), schemaUID),
          attestationRequest: {
            schema: schemaUID,
            data: {
              recipient: await user1.getAddress(),
              expirationTime: NO_EXPIRATION,
              revocable: true,
              refUID: ZERO_BYTES32,
              data: encodeData({
                badgeCount: 25,
                rank: 1565,
                tier: "Silver",
                season: "Beta (MVP3)",
                categories: [
                  "Airdrop",
                  "Bridge",
                  "Credential",
                  "DAO",
                  "DEX",
                  "Lending",
                  "LP",
                  "NFT",
                  "Public goods",
                  "Social",
                  "Staking"
                ],
                countPerCategory: [
                  1,
                  2,
                  3,
                  4,
                  0,
                  5,
                  0,
                  6,
                  0,
                  2,
                  2
                ],
                maxPerCategory: [
                  21,
                  20,
                  19,
                  18,
                  17,
                  16,
                  15,
                  14,
                  13,
                  12,
                  11
                ]
              }),
              value: attestionFee
            }
          }
        };

        // Sign data for attestation
        let signature = await signData(tierAttestationRequest, TIER_ATTESTATION_TYPES, issuer);
        expect(await issuer.getAddress()).to.equal(verifyData(tierAttestationRequest, TIER_ATTESTATION_TYPES, signature));
        const splitSignature = getSignatureValues(signature);

        // Try to verify and attest the attestation
        await expect(tierAttestationVerifier.connect(user1).verifyAndAttest(splitSignature.v, splitSignature.r, splitSignature.s, tierAttestationRequest)).to.be.revertedWithCustomError(mockupEAS, "InsufficientValue");
      });

      it("Should fail to be attested (wrong issuer)", async function () {
        // Register verifier
        await tierAttestationAttester.addVerifier(await tierAttestationVerifier.getAddress());

        // Setting data for attestation
        let tierAttestationRequest = {
          nonce: await tierAttestationVerifier.getNonce(await user1.getAddress(), schemaUID),
          attestationRequest: {
            schema: schemaUID,
            data: {
              recipient: await user1.getAddress(),
              expirationTime: NO_EXPIRATION,
              revocable: true,
              refUID: ZERO_BYTES32,
              data: encodeData({
                badgeCount: 25,
                rank: 1565,
                tier: "Silver",
                season: "Beta (MVP3)",
                categories: [
                  "Airdrop",
                  "Bridge",
                  "Credential",
                  "DAO",
                  "DEX",
                  "Lending",
                  "LP",
                  "NFT",
                  "Public goods",
                  "Social",
                  "Staking"
                ],
                countPerCategory: [
                  1,
                  2,
                  3,
                  4,
                  0,
                  5,
                  0,
                  6,
                  0,
                  2,
                  2
                ],
                maxPerCategory: [
                  21,
                  20,
                  19,
                  18,
                  17,
                  16,
                  15,
                  14,
                  13,
                  12,
                  11
                ]
              }),
              value: attestionFee
            }
          }
        };

        // Sign data for attestation
        let signature = await signData(tierAttestationRequest, TIER_ATTESTATION_TYPES, user2);
        expect(await user2.getAddress()).to.equal(verifyData(tierAttestationRequest, TIER_ATTESTATION_TYPES, signature));
        const splitSignature = getSignatureValues(signature);

        // Try to verify and attest the attestation
        await expect(tierAttestationVerifier.connect(user1).verifyAndAttest(splitSignature.v, splitSignature.r, splitSignature.s, tierAttestationRequest, {value: attestionFee})).to.be.revertedWithCustomError(tierAttestationVerifier, "InvalidSignature");
      });

      it("Should succeed to be attested (multiple attestations)", async function () {
        // Register verifier
        await tierAttestationAttester.addVerifier(await tierAttestationVerifier.getAddress());

        // Setting data for 3 attestations
        let tierMultiAttestationRequest = {
          nonces: [
            await tierAttestationVerifier.getNonce(await user1.getAddress(), schemaUID),
            await tierAttestationVerifier.getNonce(await user2.getAddress(), schemaUID),
            await tierAttestationVerifier.getNonce(await user3.getAddress(), schemaUID)
          ],
          multiAttestationRequest: {
            schema: schemaUID,
            data: [
              {
                recipient: await user1.getAddress(),
                expirationTime: NO_EXPIRATION,
                revocable: true,
                refUID: ZERO_BYTES32,
                data: encodeData({
                  badgeCount: 25,
                  rank: 1565,
                  tier: "Silver",
                  season: "Beta (MVP3)",
                  categories: [
                    "Airdrop",
                    "Bridge",
                    "Credential",
                    "DAO",
                    "DEX",
                    "Lending",
                    "LP",
                    "NFT",
                    "Public goods",
                    "Social",
                    "Staking"
                  ],
                  countPerCategory: [
                    1,
                    2,
                    3,
                    4,
                    0,
                    5,
                    0,
                    6,
                    0,
                    2,
                    2
                  ],
                  maxPerCategory: [
                    21,
                    20,
                    19,
                    18,
                    17,
                    16,
                    15,
                    14,
                    13,
                    12,
                    11
                  ]
                }),
                value: attestionFee
              },
              {
                recipient: await user2.getAddress(),
                expirationTime: NO_EXPIRATION,
                revocable: true,
                refUID: ZERO_BYTES32,
                data: encodeData({
                  badgeCount: 92,
                  rank: 15,
                  tier: "Diamond",
                  season: "Beta (MVP3)",
                  categories: [
                    "Airdrop",
                    "Bridge",
                    "Credential",
                    "DAO",
                    "DEX",
                    "Lending",
                    "LP",
                    "NFT",
                    "Public goods",
                    "Social",
                    "Staking"
                  ],
                  countPerCategory: [
                    8,
                    9,
                    3,
                    12,
                    15,
                    5,
                    10,
                    3,
                    8,
                    13,
                    6
                  ],
                  maxPerCategory: [
                    21,
                    20,
                    19,
                    18,
                    17,
                    16,
                    15,
                    14,
                    13,
                    12,
                    11
                  ]
                }),
                value: attestionFee
              },
              {
                recipient: await user3.getAddress(),
                expirationTime: NO_EXPIRATION,
                revocable: true,
                refUID: ZERO_BYTES32,
                data: encodeData({
                  badgeCount: 59,
                  rank: 684,
                  tier: "Gold",
                  season: "Beta (MVP3)",
                  categories: [
                    "Airdrop",
                    "Bridge",
                    "Credential",
                    "DAO",
                    "DEX",
                    "Lending",
                    "LP",
                    "NFT",
                    "Public goods",
                    "Social",
                    "Staking"
                  ],
                  countPerCategory: [
                    1,
                    8,
                    3,
                    7,
                    5,
                    5,
                    11,
                    5,
                    8,
                    0,
                    6
                  ],
                  maxPerCategory: [
                    21,
                    20,
                    19,
                    18,
                    17,
                    16,
                    15,
                    14,
                    13,
                    12,
                    11
                  ]
                }),
                value: attestionFee
              }
            ]
          }
        };

        // Sign data for attestations
        let signature = await signData(tierMultiAttestationRequest, TIER_MULTI_ATTESTATION_TYPES, issuer);
        expect(await issuer.getAddress()).to.equal(verifyData(tierMultiAttestationRequest, TIER_MULTI_ATTESTATION_TYPES, signature));
        const splitSignature = getSignatureValues(signature);

        // Try to verify and attest the 3 attestations
        let tx1 = await tierAttestationVerifier.connect(user1).multiVerifyAndAttest(splitSignature.v, splitSignature.r, splitSignature.s, tierMultiAttestationRequest, {value: BigInt(3)*attestionFee});
        let multiVerifyAndAttest = await tx1.wait();
        let event1 = multiVerifyAndAttest.logs.filter(
          event => { if(event.fragment !== undefined) return event.fragment.name === 'Attested';});
        let [chain_recipient1, chain_attester1, chain_attestationUID1, chain_schemaUID1] = event1[0].args;
        expect(await user1.getAddress()).to.equal(chain_recipient1);
        expect(await tierAttestationAttester.getAddress()).to.equal(chain_attester1);
        expect(schemaUID).to.equal(chain_schemaUID1);
        let [chain_recipient2, chain_attester2, chain_attestationUID2, chain_schemaUID2] = event1[1].args;
        expect(await user2.getAddress()).to.equal(chain_recipient2);
        expect(await tierAttestationAttester.getAddress()).to.equal(chain_attester2);
        expect(schemaUID).to.equal(chain_schemaUID2);
        let [chain_recipient3, chain_attester3, chain_attestationUID3, chain_schemaUID3] = event1[2].args;
        expect(await user3.getAddress()).to.equal(chain_recipient3);
        expect(await tierAttestationAttester.getAddress()).to.equal(chain_attester3);
        expect(schemaUID).to.equal(chain_schemaUID3);
        expect(chain_attestationUID1).not.to.equal(chain_attestationUID3);
        expect(chain_attestationUID2).not.to.equal(chain_attestationUID3);
      });

      it("Should succeed to be attested (multiple attestations without fee - free)", async function () {
        // Register verifier
        await tierAttestationAttester.addVerifier(await tierAttestationVerifier.getAddress());

        // Setting data for 3 attestations
        let tierMultiAttestationRequest = {
          nonces: [
            await tierAttestationVerifier.getNonce(await user1.getAddress(), schemaUID),
            await tierAttestationVerifier.getNonce(await user2.getAddress(), schemaUID),
            await tierAttestationVerifier.getNonce(await user3.getAddress(), schemaUID)
          ],
          multiAttestationRequest: {
            schema: schemaUID,
            data: [
              {
                recipient: await user1.getAddress(),
                expirationTime: NO_EXPIRATION,
                revocable: true,
                refUID: ZERO_BYTES32,
                data: encodeData({
                  badgeCount: 25,
                  rank: 1565,
                  tier: "Silver",
                  season: "Beta (MVP3)",
                  categories: [
                    "Airdrop",
                    "Bridge",
                    "Credential",
                    "DAO",
                    "DEX",
                    "Lending",
                    "LP",
                    "NFT",
                    "Public goods",
                    "Social",
                    "Staking"
                  ],
                  countPerCategory: [
                    1,
                    2,
                    3,
                    4,
                    0,
                    5,
                    0,
                    6,
                    0,
                    2,
                    2
                  ],
                  maxPerCategory: [
                    21,
                    20,
                    19,
                    18,
                    17,
                    16,
                    15,
                    14,
                    13,
                    12,
                    11
                  ]
                }),
                value: 0
              },
              {
                recipient: await user2.getAddress(),
                expirationTime: NO_EXPIRATION,
                revocable: true,
                refUID: ZERO_BYTES32,
                data: encodeData({
                  badgeCount: 92,
                  rank: 15,
                  tier: "Diamond",
                  season: "Beta (MVP3)",
                  categories: [
                    "Airdrop",
                    "Bridge",
                    "Credential",
                    "DAO",
                    "DEX",
                    "Lending",
                    "LP",
                    "NFT",
                    "Public goods",
                    "Social",
                    "Staking"
                  ],
                  countPerCategory: [
                    8,
                    9,
                    3,
                    12,
                    15,
                    5,
                    10,
                    3,
                    8,
                    13,
                    6
                  ],
                  maxPerCategory: [
                    21,
                    20,
                    19,
                    18,
                    17,
                    16,
                    15,
                    14,
                    13,
                    12,
                    11
                  ]
                }),
                value: 0
              },
              {
                recipient: await user3.getAddress(),
                expirationTime: NO_EXPIRATION,
                revocable: true,
                refUID: ZERO_BYTES32,
                data: encodeData({
                  badgeCount: 59,
                  rank: 684,
                  tier: "Gold",
                  season: "Beta (MVP3)",
                  categories: [
                    "Airdrop",
                    "Bridge",
                    "Credential",
                    "DAO",
                    "DEX",
                    "Lending",
                    "LP",
                    "NFT",
                    "Public goods",
                    "Social",
                    "Staking"
                  ],
                  countPerCategory: [
                    1,
                    8,
                    3,
                    7,
                    5,
                    5,
                    11,
                    5,
                    8,
                    0,
                    6
                  ],
                  maxPerCategory: [
                    21,
                    20,
                    19,
                    18,
                    17,
                    16,
                    15,
                    14,
                    13,
                    12,
                    11
                  ]
                }),
                value: 0
              }
            ]
          }
        };

        // Sign data for attestations
        let signature = await signData(tierMultiAttestationRequest, TIER_MULTI_ATTESTATION_TYPES, issuer);
        expect(await issuer.getAddress()).to.equal(verifyData(tierMultiAttestationRequest, TIER_MULTI_ATTESTATION_TYPES, signature));
        const splitSignature = getSignatureValues(signature);

        // Try to verify and attest the 3 attestations
        let tx1 = await tierAttestationVerifier.connect(user1).multiVerifyAndAttest(splitSignature.v, splitSignature.r, splitSignature.s, tierMultiAttestationRequest);
        let multiVerifyAndAttest = await tx1.wait();
        let event1 = multiVerifyAndAttest.logs.filter(
          event => { if(event.fragment !== undefined) return event.fragment.name === 'Attested';});
        let [chain_recipient1, chain_attester1, chain_attestationUID1, chain_schemaUID1] = event1[0].args;
        expect(await user1.getAddress()).to.equal(chain_recipient1);
        expect(await tierAttestationAttester.getAddress()).to.equal(chain_attester1);
        expect(schemaUID).to.equal(chain_schemaUID1);
        let [chain_recipient2, chain_attester2, chain_attestationUID2, chain_schemaUID2] = event1[1].args;
        expect(await user2.getAddress()).to.equal(chain_recipient2);
        expect(await tierAttestationAttester.getAddress()).to.equal(chain_attester2);
        expect(schemaUID).to.equal(chain_schemaUID2);
        let [chain_recipient3, chain_attester3, chain_attestationUID3, chain_schemaUID3] = event1[2].args;
        expect(await user3.getAddress()).to.equal(chain_recipient3);
        expect(await tierAttestationAttester.getAddress()).to.equal(chain_attester3);
        expect(schemaUID).to.equal(chain_schemaUID3);
        expect(chain_attestationUID1).not.to.equal(chain_attestationUID3);
        expect(chain_attestationUID2).not.to.equal(chain_attestationUID3);
      });

      it("Should succeed to be attested (multiple attestations with refunding excess fees)", async function () {
        // Register verifier
        await tierAttestationAttester.addVerifier(await tierAttestationVerifier.getAddress());

        // Setting data for 3 attestations
        let tierMultiAttestationRequest = {
          nonces: [
            await tierAttestationVerifier.getNonce(await user1.getAddress(), schemaUID),
            await tierAttestationVerifier.getNonce(await user2.getAddress(), schemaUID),
            await tierAttestationVerifier.getNonce(await user3.getAddress(), schemaUID)
          ],
          multiAttestationRequest: {
            schema: schemaUID,
            data: [
              {
                recipient: await user1.getAddress(),
                expirationTime: NO_EXPIRATION,
                revocable: true,
                refUID: ZERO_BYTES32,
                data: encodeData({
                  badgeCount: 25,
                  rank: 1565,
                  tier: "Silver",
                  season: "Beta (MVP3)",
                  categories: [
                    "Airdrop",
                    "Bridge",
                    "Credential",
                    "DAO",
                    "DEX",
                    "Lending",
                    "LP",
                    "NFT",
                    "Public goods",
                    "Social",
                    "Staking"
                  ],
                  countPerCategory: [
                    1,
                    2,
                    3,
                    4,
                    0,
                    5,
                    0,
                    6,
                    0,
                    2,
                    2
                  ],
                  maxPerCategory: [
                    21,
                    20,
                    19,
                    18,
                    17,
                    16,
                    15,
                    14,
                    13,
                    12,
                    11
                  ]
                }),
                value: attestionFee
              },
              {
                recipient: await user2.getAddress(),
                expirationTime: NO_EXPIRATION,
                revocable: true,
                refUID: ZERO_BYTES32,
                data: encodeData({
                  badgeCount: 92,
                  rank: 15,
                  tier: "Diamond",
                  season: "Beta (MVP3)",
                  categories: [
                    "Airdrop",
                    "Bridge",
                    "Credential",
                    "DAO",
                    "DEX",
                    "Lending",
                    "LP",
                    "NFT",
                    "Public goods",
                    "Social",
                    "Staking"
                  ],
                  countPerCategory: [
                    8,
                    9,
                    3,
                    12,
                    15,
                    5,
                    10,
                    3,
                    8,
                    13,
                    6
                  ],
                  maxPerCategory: [
                    21,
                    20,
                    19,
                    18,
                    17,
                    16,
                    15,
                    14,
                    13,
                    12,
                    11
                  ]
                }),
                value: attestionFee
              },
              {
                recipient: await user3.getAddress(),
                expirationTime: NO_EXPIRATION,
                revocable: true,
                refUID: ZERO_BYTES32,
                data: encodeData({
                  badgeCount: 59,
                  rank: 684,
                  tier: "Gold",
                  season: "Beta (MVP3)",
                  categories: [
                    "Airdrop",
                    "Bridge",
                    "Credential",
                    "DAO",
                    "DEX",
                    "Lending",
                    "LP",
                    "NFT",
                    "Public goods",
                    "Social",
                    "Staking"
                  ],
                  countPerCategory: [
                    1,
                    8,
                    3,
                    7,
                    5,
                    5,
                    11,
                    5,
                    8,
                    0,
                    6
                  ],
                  maxPerCategory: [
                    21,
                    20,
                    19,
                    18,
                    17,
                    16,
                    15,
                    14,
                    13,
                    12,
                    11
                  ]
                }),
                value: attestionFee
              }
            ]
          }
        };

        // Sign data for attestations
        let signature = await signData(tierMultiAttestationRequest, TIER_MULTI_ATTESTATION_TYPES, issuer);
        expect(await issuer.getAddress()).to.equal(verifyData(tierMultiAttestationRequest, TIER_MULTI_ATTESTATION_TYPES, signature));
        const splitSignature = getSignatureValues(signature);

        // Try to verify and attest the 3 attestations
        let tx1 = await tierAttestationVerifier.connect(user1).multiVerifyAndAttest(splitSignature.v, splitSignature.r, splitSignature.s, tierMultiAttestationRequest, {value: BigInt(4)*attestionFee});
        let multiVerifyAndAttest = await tx1.wait();
        let event1 = multiVerifyAndAttest.logs.filter(
          event => { if(event.fragment !== undefined) return event.fragment.name === 'Attested';});
        let [chain_recipient1, chain_attester1, chain_attestationUID1, chain_schemaUID1] = event1[0].args;
        expect(await user1.getAddress()).to.equal(chain_recipient1);
        expect(await tierAttestationAttester.getAddress()).to.equal(chain_attester1);
        expect(schemaUID).to.equal(chain_schemaUID1);
        let [chain_recipient2, chain_attester2, chain_attestationUID2, chain_schemaUID2] = event1[1].args;
        expect(await user2.getAddress()).to.equal(chain_recipient2);
        expect(await tierAttestationAttester.getAddress()).to.equal(chain_attester2);
        expect(schemaUID).to.equal(chain_schemaUID2);
        let [chain_recipient3, chain_attester3, chain_attestationUID3, chain_schemaUID3] = event1[2].args;
        expect(await user3.getAddress()).to.equal(chain_recipient3);
        expect(await tierAttestationAttester.getAddress()).to.equal(chain_attester3);
        expect(schemaUID).to.equal(chain_schemaUID3);
        expect(chain_attestationUID1).not.to.equal(chain_attestationUID3);
        expect(chain_attestationUID2).not.to.equal(chain_attestationUID3);

        // Try to withdraw the resolver
        expect(await ethers.provider.getBalance(await tierAttestationVerifier.getAddress())).to.be.equal(0);
        expect(await ethers.provider.getBalance(await tierAttestationAttester.getAddress())).to.be.equal(0);
        expect(await ethers.provider.getBalance(await tierAttestationResolver.getAddress())).to.be.equal(BigInt(3)*attestionFee);
        await expect(tierAttestationResolver.connect(user1).withdrawAll()).to.be.revertedWithCustomError(tierAttestationResolver, "OwnableUnauthorizedAccount").withArgs(await user1.getAddress());
        await tierAttestationResolver.withdrawAll();
        expect(await ethers.provider.getBalance(await tierAttestationResolver.getAddress())).to.be.equal(0);
      });

      it("Should fail to be attested (multiple attestations with invalid nonce)", async function () {
        // Register verifier
        await tierAttestationAttester.addVerifier(await tierAttestationVerifier.getAddress());

        // Setting data for 3 attestations
        let tierMultiAttestationRequest = {
          nonces: [
            await tierAttestationVerifier.getNonce(await user1.getAddress(), schemaUID),
            await tierAttestationVerifier.getNonce(await user2.getAddress(), schemaUID)+BigInt(1),
            await tierAttestationVerifier.getNonce(await user3.getAddress(), schemaUID)
          ],
          multiAttestationRequest: {
            schema: schemaUID,
            data: [
              {
                recipient: await user1.getAddress(),
                expirationTime: NO_EXPIRATION,
                revocable: true,
                refUID: ZERO_BYTES32,
                data: encodeData({
                  badgeCount: 25,
                  rank: 1565,
                  tier: "Silver",
                  season: "Beta (MVP3)",
                  categories: [
                    "Airdrop",
                    "Bridge",
                    "Credential",
                    "DAO",
                    "DEX",
                    "Lending",
                    "LP",
                    "NFT",
                    "Public goods",
                    "Social",
                    "Staking"
                  ],
                  countPerCategory: [
                    1,
                    2,
                    3,
                    4,
                    0,
                    5,
                    0,
                    6,
                    0,
                    2,
                    2
                  ],
                  maxPerCategory: [
                    21,
                    20,
                    19,
                    18,
                    17,
                    16,
                    15,
                    14,
                    13,
                    12,
                    11
                  ]
                }),
                value: attestionFee
              },
              {
                recipient: await user2.getAddress(),
                expirationTime: NO_EXPIRATION,
                revocable: true,
                refUID: ZERO_BYTES32,
                data: encodeData({
                  badgeCount: 92,
                  rank: 15,
                  tier: "Diamond",
                  season: "Beta (MVP3)",
                  categories: [
                    "Airdrop",
                    "Bridge",
                    "Credential",
                    "DAO",
                    "DEX",
                    "Lending",
                    "LP",
                    "NFT",
                    "Public goods",
                    "Social",
                    "Staking"
                  ],
                  countPerCategory: [
                    8,
                    9,
                    3,
                    12,
                    15,
                    5,
                    10,
                    3,
                    8,
                    13,
                    6
                  ],
                  maxPerCategory: [
                    21,
                    20,
                    19,
                    18,
                    17,
                    16,
                    15,
                    14,
                    13,
                    12,
                    11
                  ]
                }),
                value: attestionFee
              },
              {
                recipient: await user3.getAddress(),
                expirationTime: NO_EXPIRATION,
                revocable: true,
                refUID: ZERO_BYTES32,
                data: encodeData({
                  badgeCount: 59,
                  rank: 684,
                  tier: "Gold",
                  season: "Beta (MVP3)",
                  categories: [
                    "Airdrop",
                    "Bridge",
                    "Credential",
                    "DAO",
                    "DEX",
                    "Lending",
                    "LP",
                    "NFT",
                    "Public goods",
                    "Social",
                    "Staking"
                  ],
                  countPerCategory: [
                    1,
                    8,
                    3,
                    7,
                    5,
                    5,
                    11,
                    5,
                    8,
                    0,
                    6
                  ],
                  maxPerCategory: [
                    21,
                    20,
                    19,
                    18,
                    17,
                    16,
                    15,
                    14,
                    13,
                    12,
                    11
                  ]
                }),
                value: attestionFee
              }
            ]
          }
        };

        // Sign data for attestations
        let signature = await signData(tierMultiAttestationRequest, TIER_MULTI_ATTESTATION_TYPES, issuer);
        expect(await issuer.getAddress()).to.equal(verifyData(tierMultiAttestationRequest, TIER_MULTI_ATTESTATION_TYPES, signature));
        const splitSignature = getSignatureValues(signature);

        // Try to verify and attest the 3 attestations
        await expect(tierAttestationVerifier.connect(user1).multiVerifyAndAttest(splitSignature.v, splitSignature.r, splitSignature.s, tierMultiAttestationRequest, {value: BigInt(3)*attestionFee})).to.be.revertedWithCustomError(tierAttestationVerifier, "InvalidNonce").withArgs(await user2.getAddress(), await tierAttestationVerifier.getNonce(await user2.getAddress(), schemaUID));
      });

      it("Should fail to be attested (multiple attestations without enough fund)", async function () {
        // Register verifier
        await tierAttestationAttester.addVerifier(await tierAttestationVerifier.getAddress());

        // Setting data for 3 attestations
        let tierMultiAttestationRequest = {
          nonces: [
            await tierAttestationVerifier.getNonce(await user1.getAddress(), schemaUID),
            await tierAttestationVerifier.getNonce(await user2.getAddress(), schemaUID),
            await tierAttestationVerifier.getNonce(await user3.getAddress(), schemaUID)
          ],
          multiAttestationRequest: {
            schema: schemaUID,
            data: [
              {
                recipient: await user1.getAddress(),
                expirationTime: NO_EXPIRATION,
                revocable: true,
                refUID: ZERO_BYTES32,
                data: encodeData({
                  badgeCount: 25,
                  rank: 1565,
                  tier: "Silver",
                  season: "Beta (MVP3)",
                  categories: [
                    "Airdrop",
                    "Bridge",
                    "Credential",
                    "DAO",
                    "DEX",
                    "Lending",
                    "LP",
                    "NFT",
                    "Public goods",
                    "Social",
                    "Staking"
                  ],
                  countPerCategory: [
                    1,
                    2,
                    3,
                    4,
                    0,
                    5,
                    0,
                    6,
                    0,
                    2,
                    2
                  ],
                  maxPerCategory: [
                    21,
                    20,
                    19,
                    18,
                    17,
                    16,
                    15,
                    14,
                    13,
                    12,
                    11
                  ]
                }),
                value: attestionFee
              },
              {
                recipient: await user2.getAddress(),
                expirationTime: NO_EXPIRATION,
                revocable: true,
                refUID: ZERO_BYTES32,
                data: encodeData({
                  badgeCount: 92,
                  rank: 15,
                  tier: "Diamond",
                  season: "Beta (MVP3)",
                  categories: [
                    "Airdrop",
                    "Bridge",
                    "Credential",
                    "DAO",
                    "DEX",
                    "Lending",
                    "LP",
                    "NFT",
                    "Public goods",
                    "Social",
                    "Staking"
                  ],
                  countPerCategory: [
                    8,
                    9,
                    3,
                    12,
                    15,
                    5,
                    10,
                    3,
                    8,
                    13,
                    6
                  ],
                  maxPerCategory: [
                    21,
                    20,
                    19,
                    18,
                    17,
                    16,
                    15,
                    14,
                    13,
                    12,
                    11
                  ]
                }),
                value: attestionFee
              },
              {
                recipient: await user3.getAddress(),
                expirationTime: NO_EXPIRATION,
                revocable: true,
                refUID: ZERO_BYTES32,
                data: encodeData({
                  badgeCount: 59,
                  rank: 684,
                  tier: "Gold",
                  season: "Beta (MVP3)",
                  categories: [
                    "Airdrop",
                    "Bridge",
                    "Credential",
                    "DAO",
                    "DEX",
                    "Lending",
                    "LP",
                    "NFT",
                    "Public goods",
                    "Social",
                    "Staking"
                  ],
                  countPerCategory: [
                    1,
                    8,
                    3,
                    7,
                    5,
                    5,
                    11,
                    5,
                    8,
                    0,
                    6
                  ],
                  maxPerCategory: [
                    21,
                    20,
                    19,
                    18,
                    17,
                    16,
                    15,
                    14,
                    13,
                    12,
                    11
                  ]
                }),
                value: attestionFee
              }
            ]
          }
        };

        // Sign data for attestations
        let signature = await signData(tierMultiAttestationRequest, TIER_MULTI_ATTESTATION_TYPES, issuer);
        expect(await issuer.getAddress()).to.equal(verifyData(tierMultiAttestationRequest, TIER_MULTI_ATTESTATION_TYPES, signature));
        const splitSignature = getSignatureValues(signature);

        // Try to verify and attest the 3 attestations
        await expect(tierAttestationVerifier.connect(user1).multiVerifyAndAttest(splitSignature.v, splitSignature.r, splitSignature.s, tierMultiAttestationRequest)).to.be.revertedWithCustomError(mockupEAS, "InsufficientValue");
      });

      it("Should fail to be attested (multiple attestations without wrong issuer)", async function () {
        // Register verifier
        await tierAttestationAttester.addVerifier(await tierAttestationVerifier.getAddress());

        // Setting data for 3 attestations
        let tierMultiAttestationRequest = {
          nonces: [
            await tierAttestationVerifier.getNonce(await user1.getAddress(), schemaUID),
            await tierAttestationVerifier.getNonce(await user2.getAddress(), schemaUID),
            await tierAttestationVerifier.getNonce(await user3.getAddress(), schemaUID)
          ],
          multiAttestationRequest: {
            schema: schemaUID,
            data: [
              {
                recipient: await user1.getAddress(),
                expirationTime: NO_EXPIRATION,
                revocable: true,
                refUID: ZERO_BYTES32,
                data: encodeData({
                  badgeCount: 25,
                  rank: 1565,
                  tier: "Silver",
                  season: "Beta (MVP3)",
                  categories: [
                    "Airdrop",
                    "Bridge",
                    "Credential",
                    "DAO",
                    "DEX",
                    "Lending",
                    "LP",
                    "NFT",
                    "Public goods",
                    "Social",
                    "Staking"
                  ],
                  countPerCategory: [
                    1,
                    2,
                    3,
                    4,
                    0,
                    5,
                    0,
                    6,
                    0,
                    2,
                    2
                  ],
                  maxPerCategory: [
                    21,
                    20,
                    19,
                    18,
                    17,
                    16,
                    15,
                    14,
                    13,
                    12,
                    11
                  ]
                }),
                value: attestionFee
              },
              {
                recipient: await user2.getAddress(),
                expirationTime: NO_EXPIRATION,
                revocable: true,
                refUID: ZERO_BYTES32,
                data: encodeData({
                  badgeCount: 92,
                  rank: 15,
                  tier: "Diamond",
                  season: "Beta (MVP3)",
                  categories: [
                    "Airdrop",
                    "Bridge",
                    "Credential",
                    "DAO",
                    "DEX",
                    "Lending",
                    "LP",
                    "NFT",
                    "Public goods",
                    "Social",
                    "Staking"
                  ],
                  countPerCategory: [
                    8,
                    9,
                    3,
                    12,
                    15,
                    5,
                    10,
                    3,
                    8,
                    13,
                    6
                  ],
                  maxPerCategory: [
                    21,
                    20,
                    19,
                    18,
                    17,
                    16,
                    15,
                    14,
                    13,
                    12,
                    11
                  ]
                }),
                value: attestionFee
              },
              {
                recipient: await user3.getAddress(),
                expirationTime: NO_EXPIRATION,
                revocable: true,
                refUID: ZERO_BYTES32,
                data: encodeData({
                  badgeCount: 59,
                  rank: 684,
                  tier: "Gold",
                  season: "Beta (MVP3)",
                  categories: [
                    "Airdrop",
                    "Bridge",
                    "Credential",
                    "DAO",
                    "DEX",
                    "Lending",
                    "LP",
                    "NFT",
                    "Public goods",
                    "Social",
                    "Staking"
                  ],
                  countPerCategory: [
                    1,
                    8,
                    3,
                    7,
                    5,
                    5,
                    11,
                    5,
                    8,
                    0,
                    6
                  ],
                  maxPerCategory: [
                    21,
                    20,
                    19,
                    18,
                    17,
                    16,
                    15,
                    14,
                    13,
                    12,
                    11
                  ]
                }),
                value: attestionFee
              }
            ]
          }
        };

        // Sign data for attestations
        let signature = await signData(tierMultiAttestationRequest, TIER_MULTI_ATTESTATION_TYPES, user2);
        expect(await user2.getAddress()).to.equal(verifyData(tierMultiAttestationRequest, TIER_MULTI_ATTESTATION_TYPES, signature));
        const splitSignature = getSignatureValues(signature);

        // Try to verify and attest the 3 attestations
        await expect(tierAttestationVerifier.connect(user1).multiVerifyAndAttest(splitSignature.v, splitSignature.r, splitSignature.s, tierMultiAttestationRequest, {value: BigInt(3)*attestionFee})).to.be.revertedWithCustomError(tierAttestationVerifier, "InvalidSignature");
      });

    });

    describe("Revoke attestation (with EAS contracts in version " + easVersion.version + ")", function () {

      it("Should succeed to be revoked", async function () {
        // Register verifier
        await tierAttestationAttester.addVerifier(await tierAttestationVerifier.getAddress());

        // Setting data for attestation
        let tierAttestationRequest = {
          nonce: await tierAttestationVerifier.getNonce(await user1.getAddress(), schemaUID),
          attestationRequest: {
            schema: schemaUID,
            data: {
              recipient: await user1.getAddress(),
              expirationTime: NO_EXPIRATION,
              revocable: true,
              refUID: ZERO_BYTES32,
              data: encodeData({
                badgeCount: 25,
                rank: 1565,
                tier: "Silver",
                season: "Beta (MVP3)",
                categories: [
                  "Airdrop",
                  "Bridge",
                  "Credential",
                  "DAO",
                  "DEX",
                  "Lending",
                  "LP",
                  "NFT",
                  "Public goods",
                  "Social",
                  "Staking"
                ],
                countPerCategory: [
                  1,
                  2,
                  3,
                  4,
                  0,
                  5,
                  0,
                  6,
                  0,
                  2,
                  2
                ],
                maxPerCategory: [
                  21,
                  20,
                  19,
                  18,
                  17,
                  16,
                  15,
                  14,
                  13,
                  12,
                  11
                ]
              }),
              value: attestionFee
            }
          }
        };

        // Sign data for attestation
        let signature = await signData(tierAttestationRequest, TIER_ATTESTATION_TYPES, issuer);
        expect(await issuer.getAddress()).to.equal(verifyData(tierAttestationRequest, TIER_ATTESTATION_TYPES, signature));
        let splitSignature = getSignatureValues(signature);

        // Verify and attest the attestation
        let tx1 = await tierAttestationVerifier.connect(user1).verifyAndAttest(splitSignature.v, splitSignature.r, splitSignature.s, tierAttestationRequest, {value: attestionFee});
        let verifyAndAttest = await tx1.wait();
        let event1 = verifyAndAttest.logs.find(
          event => { if(event.fragment !== undefined) return event.fragment.name === 'Attested';});
        let [chain_recipient, chain_attester, chain_attestationUID, chain_schemaUID] = event1.args;
        expect(await user1.getAddress()).to.equal(chain_recipient);
        expect(await tierAttestationAttester.getAddress()).to.equal(chain_attester);
        expect(schemaUID).to.equal(chain_schemaUID);

        // Setting data for revocation
        let tierRevocationRequest = {
          nonce: await tierAttestationVerifier.getNonce(await user1.getAddress(), schemaUID),
          holder: await user1.getAddress(),
          revocationRequest: {
            schema: schemaUID,
            data: {
              uid: chain_attestationUID,
              value: attestionFee
            }
          }
        };

        // Sign data for revocation
        let signature2 = await signData(tierRevocationRequest, TIER_REVOCATION_TYPES, issuer);
        expect(await issuer.getAddress()).to.equal(verifyData(tierRevocationRequest, TIER_REVOCATION_TYPES, signature2));
        let splitSignature2 = getSignatureValues(signature2);

        // Try to verify and revoke the attestation
        let tx2 = await tierAttestationVerifier.connect(user1).verifyAndRevoke(splitSignature2.v, splitSignature2.r, splitSignature2.s, tierRevocationRequest, {value: attestionFee});
        let verifyAndRevoke = await tx2.wait();
        let event2 = verifyAndRevoke.logs.find(
          event => { if(event.fragment !== undefined) return event.fragment.name === 'Revoked';});
        let [chain_holder, chain_revoker, chain_attestationUID2, chain_schemaUID2] = event2.args;
        expect(await user1.getAddress()).to.equal(chain_holder);
        expect(await tierAttestationAttester.getAddress()).to.equal(chain_revoker);
        expect(chain_attestationUID).to.equal(chain_attestationUID2);
        expect(schemaUID).to.equal(chain_schemaUID2);

        // Assess onchain data
        let attestationUID = await tierAttestationVerifier.getAttestationUID(await user1.getAddress(), schemaUID);
        expect(attestationUID).to.equal(chain_attestationUID);
        let [uid1, schema1, time1, expirationTime1, revocationTime1, refUID1, recipient1, attester1, revocable1, data1] = await mockupEAS.getAttestation(attestationUID);
        expect(revocationTime1).not.to.equal(0);
      });

      it("Should succeed to be revoked (no fee - free)", async function () {
        // Register verifier
        await tierAttestationAttester.addVerifier(await tierAttestationVerifier.getAddress());

        // Setting data for attestation
        let tierAttestationRequest = {
          nonce: await tierAttestationVerifier.getNonce(await user1.getAddress(), schemaUID),
          attestationRequest: {
            schema: schemaUID,
            data: {
              recipient: await user1.getAddress(),
              expirationTime: NO_EXPIRATION,
              revocable: true,
              refUID: ZERO_BYTES32,
              data: encodeData({
                badgeCount: 25,
                rank: 1565,
                tier: "Silver",
                season: "Beta (MVP3)",
                categories: [
                  "Airdrop",
                  "Bridge",
                  "Credential",
                  "DAO",
                  "DEX",
                  "Lending",
                  "LP",
                  "NFT",
                  "Public goods",
                  "Social",
                  "Staking"
                ],
                countPerCategory: [
                  1,
                  2,
                  3,
                  4,
                  0,
                  5,
                  0,
                  6,
                  0,
                  2,
                  2
                ],
                maxPerCategory: [
                  21,
                  20,
                  19,
                  18,
                  17,
                  16,
                  15,
                  14,
                  13,
                  12,
                  11
                ]
              }),
              value: attestionFee
            }
          }
        };

        // Sign data for attestation
        let signature = await signData(tierAttestationRequest, TIER_ATTESTATION_TYPES, issuer);
        expect(await issuer.getAddress()).to.equal(verifyData(tierAttestationRequest, TIER_ATTESTATION_TYPES, signature));
        const splitSignature = getSignatureValues(signature);

        // Try to verify and attest the attestation
        let tx1 = await tierAttestationVerifier.connect(user1).verifyAndAttest(splitSignature.v, splitSignature.r, splitSignature.s, tierAttestationRequest, {value: attestionFee});
        let verifyAndAttest = await tx1.wait();
        let event1 = verifyAndAttest.logs.find(
          event => { if(event.fragment !== undefined) return event.fragment.name === 'Attested';});
        let [chain_recipient, chain_attester, chain_attestationUID, chain_schemaUID] = event1.args;
        expect(await user1.getAddress()).to.equal(chain_recipient);
        expect(await tierAttestationAttester.getAddress()).to.equal(chain_attester);
        expect(schemaUID).to.equal(chain_schemaUID);

        // Setting data for revocation
        let tierRevocationRequest = {
          nonce: await tierAttestationVerifier.getNonce(await user1.getAddress(), schemaUID),
          holder: await user1.getAddress(),
          revocationRequest: {
            schema: schemaUID,
            data: {
              uid: chain_attestationUID,
              value: 0
            }
          }
        };

        // Sign data for revocation
        let signature2 = await signData(tierRevocationRequest, TIER_REVOCATION_TYPES, issuer);
        // console.log(signature2);
        expect(await issuer.getAddress()).to.equal(verifyData(tierRevocationRequest, TIER_REVOCATION_TYPES, signature2));
        let splitSignature2 = getSignatureValues(signature2);

        // Try to verify and revoke the attestation
        let tx2 = await tierAttestationVerifier.connect(user1).verifyAndRevoke(splitSignature2.v, splitSignature2.r, splitSignature2.s, tierRevocationRequest, {value: BigInt(1)});
        let verifyAndRevoke = await tx2.wait();
        let event2 = verifyAndRevoke.logs.find(
          event => { if(event.fragment !== undefined) return event.fragment.name === 'Revoked';});
        let [chain_holder, chain_revoker, chain_attestationUID2, chain_schemaUID2] = event2.args;
        expect(await user1.getAddress()).to.equal(chain_holder);
        expect(await tierAttestationAttester.getAddress()).to.equal(chain_revoker);
        expect(chain_attestationUID).to.equal(chain_attestationUID2);
        expect(schemaUID).to.equal(chain_schemaUID2);
      });

      it("Should succeed to be revoked (refunding excess fees)", async function () {
        // Register verifier
        await tierAttestationAttester.addVerifier(await tierAttestationVerifier.getAddress());

        // Setting data for attestation
        let tierAttestationRequest = {
          nonce: await tierAttestationVerifier.getNonce(await user1.getAddress(), schemaUID),
          attestationRequest: {
            schema: schemaUID,
            data: {
              recipient: await user1.getAddress(),
              expirationTime: NO_EXPIRATION,
              revocable: true,
              refUID: ZERO_BYTES32,
              data: encodeData({
                badgeCount: 25,
                rank: 1565,
                tier: "Silver",
                season: "Beta (MVP3)",
                categories: [
                  "Airdrop",
                  "Bridge",
                  "Credential",
                  "DAO",
                  "DEX",
                  "Lending",
                  "LP",
                  "NFT",
                  "Public goods",
                  "Social",
                  "Staking"
                ],
                countPerCategory: [
                  1,
                  2,
                  3,
                  4,
                  0,
                  5,
                  0,
                  6,
                  0,
                  2,
                  2
                ],
                maxPerCategory: [
                  21,
                  20,
                  19,
                  18,
                  17,
                  16,
                  15,
                  14,
                  13,
                  12,
                  11
                ]
              }),
              value: attestionFee
            }
          }
        };

        // Sign data for attestation
        let signature = await signData(tierAttestationRequest, TIER_ATTESTATION_TYPES, issuer);
        expect(await issuer.getAddress()).to.equal(verifyData(tierAttestationRequest, TIER_ATTESTATION_TYPES, signature));
        const splitSignature = getSignatureValues(signature);

        // Try to verify and attest the attestation
        let tx1 = await tierAttestationVerifier.connect(user1).verifyAndAttest(splitSignature.v, splitSignature.r, splitSignature.s, tierAttestationRequest, {value: attestionFee});
        let verifyAndAttest = await tx1.wait();
        let event1 = verifyAndAttest.logs.find(
          event => { if(event.fragment !== undefined) return event.fragment.name === 'Attested';});
        let [chain_recipient, chain_attester, chain_attestationUID, chain_schemaUID] = event1.args;
        expect(await user1.getAddress()).to.equal(chain_recipient);
        expect(await tierAttestationAttester.getAddress()).to.equal(chain_attester);
        expect(schemaUID).to.equal(chain_schemaUID);

        // Setting data for revocation
        let tierRevocationRequest = {
          nonce: await tierAttestationVerifier.getNonce(await user1.getAddress(), schemaUID),
          holder: await user1.getAddress(),
          revocationRequest: {
            schema: schemaUID,
            data: {
              uid: chain_attestationUID,
              value: attestionFee
            }
          }
        };

        // Sign data for revocation
        let signature2 = await signData(tierRevocationRequest, TIER_REVOCATION_TYPES, issuer);
        // console.log(signature2);
        expect(await issuer.getAddress()).to.equal(verifyData(tierRevocationRequest, TIER_REVOCATION_TYPES, signature2));
        let splitSignature2 = getSignatureValues(signature2);

        // Try to verify and revoke the attestation
        let tx2 = await tierAttestationVerifier.connect(user1).verifyAndRevoke(splitSignature2.v, splitSignature2.r, splitSignature2.s, tierRevocationRequest, {value: BigInt(2)*attestionFee});
        let verifyAndRevoke = await tx2.wait();
        let event2 = verifyAndRevoke.logs.find(
          event => { if(event.fragment !== undefined) return event.fragment.name === 'Revoked';});
        let [chain_holder, chain_revoker, chain_attestationUID2, chain_schemaUID2] = event2.args;
        expect(await user1.getAddress()).to.equal(chain_holder);
        expect(await tierAttestationAttester.getAddress()).to.equal(chain_revoker);
        expect(chain_attestationUID).to.equal(chain_attestationUID2);
        expect(schemaUID).to.equal(chain_schemaUID2);

        // Try to withdraw the resolver
        expect(await ethers.provider.getBalance(await tierAttestationVerifier.getAddress())).to.be.equal(0);
        expect(await ethers.provider.getBalance(await tierAttestationAttester.getAddress())).to.be.equal(0);
        expect(await ethers.provider.getBalance(await tierAttestationResolver.getAddress())).to.be.equal(BigInt(2)*attestionFee);
        await expect(tierAttestationResolver.connect(user1).withdrawAll()).to.be.revertedWithCustomError(tierAttestationResolver, "OwnableUnauthorizedAccount").withArgs(await user1.getAddress());
        await tierAttestationResolver.withdrawAll();
        expect(await ethers.provider.getBalance(await tierAttestationResolver.getAddress())).to.be.equal(0);
      });
    
      it("Should fail to be revoked (invalid nonce)", async function () {
        // Register verifier
        await tierAttestationAttester.addVerifier(await tierAttestationVerifier.getAddress());

        // Setting data for attestation
        let tierAttestationRequest = {
          nonce: await tierAttestationVerifier.getNonce(await user1.getAddress(), schemaUID),
          attestationRequest: {
            schema: schemaUID,
            data: {
              recipient: await user1.getAddress(),
              expirationTime: NO_EXPIRATION,
              revocable: true,
              refUID: ZERO_BYTES32,
              data: encodeData({
                badgeCount: 25,
                rank: 1565,
                tier: "Silver",
                season: "Beta (MVP3)",
                categories: [
                  "Airdrop",
                  "Bridge",
                  "Credential",
                  "DAO",
                  "DEX",
                  "Lending",
                  "LP",
                  "NFT",
                  "Public goods",
                  "Social",
                  "Staking"
                ],
                countPerCategory: [
                  1,
                  2,
                  3,
                  4,
                  0,
                  5,
                  0,
                  6,
                  0,
                  2,
                  2
                ],
                maxPerCategory: [
                  21,
                  20,
                  19,
                  18,
                  17,
                  16,
                  15,
                  14,
                  13,
                  12,
                  11
                ]
              }),
              value: attestionFee
            }
          }
        };

        // Sign data for attestation
        let signature = await signData(tierAttestationRequest, TIER_ATTESTATION_TYPES, issuer);
        expect(await issuer.getAddress()).to.equal(verifyData(tierAttestationRequest, TIER_ATTESTATION_TYPES, signature));
        let splitSignature = getSignatureValues(signature);

        // Verify and attest the attestation
        let tx1 = await tierAttestationVerifier.connect(user1).verifyAndAttest(splitSignature.v, splitSignature.r, splitSignature.s, tierAttestationRequest, {value: attestionFee});
        let verifyAndAttest = await tx1.wait();
        let event1 = verifyAndAttest.logs.find(
          event => { if(event.fragment !== undefined) return event.fragment.name === 'Attested';});
        let [chain_recipient, chain_attester, chain_attestationUID, chain_schemaUID] = event1.args;
        expect(await user1.getAddress()).to.equal(chain_recipient);
        expect(await tierAttestationAttester.getAddress()).to.equal(chain_attester);
        expect(schemaUID).to.equal(chain_schemaUID);

        // Setting data for revocation
        let tierRevocationRequest = {
          nonce: await tierAttestationVerifier.getNonce(await user1.getAddress(), schemaUID)+BigInt(1),
          holder: await user1.getAddress(),
          revocationRequest: {
            schema: schemaUID,
            data: {
              uid: chain_attestationUID,
              value: attestionFee
            }
          }
        };

        // Sign data for revocation
        let signature2 = await signData(tierRevocationRequest, TIER_REVOCATION_TYPES, issuer);
        expect(await issuer.getAddress()).to.equal(verifyData(tierRevocationRequest, TIER_REVOCATION_TYPES, signature2));
        let splitSignature2 = getSignatureValues(signature2);
        
        // Try to verify and revoke the attestation
        await expect(tierAttestationVerifier.connect(user1).verifyAndRevoke(splitSignature2.v, splitSignature2.r, splitSignature2.s, tierRevocationRequest, {value: attestionFee})).to.be.revertedWithCustomError(tierAttestationVerifier, "InvalidNonce").withArgs(await user1.getAddress(), await tierAttestationVerifier.getNonce(await user1.getAddress(), schemaUID));
      });

      it("Should fail to be revoked (not enough fund)", async function () {
        // Register verifier
        await tierAttestationAttester.addVerifier(await tierAttestationVerifier.getAddress());

        // Setting data for attestation
        let tierAttestationRequest = {
          nonce: await tierAttestationVerifier.getNonce(await user1.getAddress(), schemaUID),
          attestationRequest: {
            schema: schemaUID,
            data: {
              recipient: await user1.getAddress(),
              expirationTime: NO_EXPIRATION,
              revocable: true,
              refUID: ZERO_BYTES32,
              data: encodeData({
                badgeCount: 25,
                rank: 1565,
                tier: "Silver",
                season: "Beta (MVP3)",
                categories: [
                  "Airdrop",
                  "Bridge",
                  "Credential",
                  "DAO",
                  "DEX",
                  "Lending",
                  "LP",
                  "NFT",
                  "Public goods",
                  "Social",
                  "Staking"
                ],
                countPerCategory: [
                  1,
                  2,
                  3,
                  4,
                  0,
                  5,
                  0,
                  6,
                  0,
                  2,
                  2
                ],
                maxPerCategory: [
                  21,
                  20,
                  19,
                  18,
                  17,
                  16,
                  15,
                  14,
                  13,
                  12,
                  11
                ]
              }),
              value: attestionFee
            }
          }
        };

        // Sign data for attestation
        let signature = await signData(tierAttestationRequest, TIER_ATTESTATION_TYPES, issuer);
        expect(await issuer.getAddress()).to.equal(verifyData(tierAttestationRequest, TIER_ATTESTATION_TYPES, signature));
        let splitSignature = getSignatureValues(signature);

        // Verify and attest the attestation
        let tx1 = await tierAttestationVerifier.connect(user1).verifyAndAttest(splitSignature.v, splitSignature.r, splitSignature.s, tierAttestationRequest, {value: attestionFee});
        let verifyAndAttest = await tx1.wait();
        let event1 = verifyAndAttest.logs.find(
          event => { if(event.fragment !== undefined) return event.fragment.name === 'Attested';});
        let [chain_recipient, chain_attester, chain_attestationUID, chain_schemaUID] = event1.args;
        expect(await user1.getAddress()).to.equal(chain_recipient);
        expect(await tierAttestationAttester.getAddress()).to.equal(chain_attester);
        expect(schemaUID).to.equal(chain_schemaUID);

        // Setting data for revocation
        let tierRevocationRequest = {
          nonce: await tierAttestationVerifier.getNonce(await user1.getAddress(), schemaUID),
          holder: await user1.getAddress(),
          revocationRequest: {
            schema: schemaUID,
            data: {
              uid: chain_attestationUID,
              value: attestionFee
            }
          }
        };

        // Sign data for revocation
        let signature2 = await signData(tierRevocationRequest, TIER_REVOCATION_TYPES, issuer);
        expect(await issuer.getAddress()).to.equal(verifyData(tierRevocationRequest, TIER_REVOCATION_TYPES, signature2));
        let splitSignature2 = getSignatureValues(signature2);

        // Try to verify and revoke the attestation
        await expect(tierAttestationVerifier.connect(user1).verifyAndRevoke(splitSignature2.v, splitSignature2.r, splitSignature2.s, tierRevocationRequest)).to.be.revertedWithCustomError(mockupEAS, "InsufficientValue");
      });

      it("Should fail to be revoked (wrong issuer)", async function () {
        // Register verifier
        await tierAttestationAttester.addVerifier(await tierAttestationVerifier.getAddress());

        // Setting data for attestation
        let tierAttestationRequest = {
          nonce: await tierAttestationVerifier.getNonce(await user1.getAddress(), schemaUID),
          attestationRequest: {
            schema: schemaUID,
            data: {
              recipient: await user1.getAddress(),
              expirationTime: NO_EXPIRATION,
              revocable: true,
              refUID: ZERO_BYTES32,
              data: encodeData({
                badgeCount: 25,
                rank: 1565,
                tier: "Silver",
                season: "Beta (MVP3)",
                categories: [
                  "Airdrop",
                  "Bridge",
                  "Credential",
                  "DAO",
                  "DEX",
                  "Lending",
                  "LP",
                  "NFT",
                  "Public goods",
                  "Social",
                  "Staking"
                ],
                countPerCategory: [
                  1,
                  2,
                  3,
                  4,
                  0,
                  5,
                  0,
                  6,
                  0,
                  2,
                  2
                ],
                maxPerCategory: [
                  21,
                  20,
                  19,
                  18,
                  17,
                  16,
                  15,
                  14,
                  13,
                  12,
                  11
                ]
              }),
              value: attestionFee
            }
          }
        };

        // Sign data for attestation
        let signature = await signData(tierAttestationRequest, TIER_ATTESTATION_TYPES, issuer);
        expect(await issuer.getAddress()).to.equal(verifyData(tierAttestationRequest, TIER_ATTESTATION_TYPES, signature));
        let splitSignature = getSignatureValues(signature);

        // Verify and attest the attestation
        let tx1 = await tierAttestationVerifier.connect(user1).verifyAndAttest(splitSignature.v, splitSignature.r, splitSignature.s, tierAttestationRequest, {value: attestionFee});
        let verifyAndAttest = await tx1.wait();
        let event1 = verifyAndAttest.logs.find(
          event => { if(event.fragment !== undefined) return event.fragment.name === 'Attested';});
        let [chain_recipient, chain_attester, chain_attestationUID, chain_schemaUID] = event1.args;
        expect(await user1.getAddress()).to.equal(chain_recipient);
        expect(await tierAttestationAttester.getAddress()).to.equal(chain_attester);
        expect(schemaUID).to.equal(chain_schemaUID);

        // Setting data for revocation
        let tierRevocationRequest = {
          nonce: await tierAttestationVerifier.getNonce(await user1.getAddress(), schemaUID),
          holder: await user1.getAddress(),
          revocationRequest: {
            schema: schemaUID,
            data: {
              uid: chain_attestationUID,
              value: attestionFee
            }
          }
        };

        // Sign data for revocation
        let signature2 = await signData(tierRevocationRequest, TIER_REVOCATION_TYPES, user2);
        expect(await user2.getAddress()).to.equal(verifyData(tierRevocationRequest, TIER_REVOCATION_TYPES, signature2));
        let splitSignature2 = getSignatureValues(signature2);

        // Try to verify and revoke the attestation
        await expect(tierAttestationVerifier.connect(user1).verifyAndRevoke(splitSignature2.v, splitSignature2.r, splitSignature2.s, tierRevocationRequest, {value: attestionFee})).to.be.revertedWithCustomError(tierAttestationVerifier, "InvalidSignature");
      });

      it("Should succeed to be revoked (multiple attestations)", async function () {
        // Register verifier
        await tierAttestationAttester.addVerifier(await tierAttestationVerifier.getAddress());

        // Setting data for 3 attestations
        let tierMultiAttestationRequest = {
          nonces: [
            await tierAttestationVerifier.getNonce(await user1.getAddress(), schemaUID),
            await tierAttestationVerifier.getNonce(await user2.getAddress(), schemaUID),
            await tierAttestationVerifier.getNonce(await user3.getAddress(), schemaUID)
          ],
          multiAttestationRequest: {
            schema: schemaUID,
            data: [
              {
                recipient: await user1.getAddress(),
                expirationTime: NO_EXPIRATION,
                revocable: true,
                refUID: ZERO_BYTES32,
                data: encodeData({
                  badgeCount: 25,
                  rank: 1565,
                  tier: "Silver",
                  season: "Beta (MVP3)",
                  categories: [
                    "Airdrop",
                    "Bridge",
                    "Credential",
                    "DAO",
                    "DEX",
                    "Lending",
                    "LP",
                    "NFT",
                    "Public goods",
                    "Social",
                    "Staking"
                  ],
                  countPerCategory: [
                    1,
                    2,
                    3,
                    4,
                    0,
                    5,
                    0,
                    6,
                    0,
                    2,
                    2
                  ],
                  maxPerCategory: [
                    21,
                    20,
                    19,
                    18,
                    17,
                    16,
                    15,
                    14,
                    13,
                    12,
                    11
                  ]
                }),
                value: attestionFee
              },
              {
                recipient: await user2.getAddress(),
                expirationTime: NO_EXPIRATION,
                revocable: true,
                refUID: ZERO_BYTES32,
                data: encodeData({
                  badgeCount: 92,
                  rank: 15,
                  tier: "Diamond",
                  season: "Beta (MVP3)",
                  categories: [
                    "Airdrop",
                    "Bridge",
                    "Credential",
                    "DAO",
                    "DEX",
                    "Lending",
                    "LP",
                    "NFT",
                    "Public goods",
                    "Social",
                    "Staking"
                  ],
                  countPerCategory: [
                    8,
                    9,
                    3,
                    12,
                    15,
                    5,
                    10,
                    3,
                    8,
                    13,
                    6
                  ],
                  maxPerCategory: [
                    21,
                    20,
                    19,
                    18,
                    17,
                    16,
                    15,
                    14,
                    13,
                    12,
                    11
                  ]
                }),
                value: attestionFee
              },
              {
                recipient: await user3.getAddress(),
                expirationTime: NO_EXPIRATION,
                revocable: true,
                refUID: ZERO_BYTES32,
                data: encodeData({
                  badgeCount: 59,
                  rank: 684,
                  tier: "Gold",
                  season: "Beta (MVP3)",
                  categories: [
                    "Airdrop",
                    "Bridge",
                    "Credential",
                    "DAO",
                    "DEX",
                    "Lending",
                    "LP",
                    "NFT",
                    "Public goods",
                    "Social",
                    "Staking"
                  ],
                  countPerCategory: [
                    1,
                    8,
                    3,
                    7,
                    5,
                    5,
                    11,
                    5,
                    8,
                    0,
                    6
                  ],
                  maxPerCategory: [
                    21,
                    20,
                    19,
                    18,
                    17,
                    16,
                    15,
                    14,
                    13,
                    12,
                    11
                  ]
                }),
                value: attestionFee
              }
            ]
          }
        };

        // Sign data for attestations
        let signature = await signData(tierMultiAttestationRequest, TIER_MULTI_ATTESTATION_TYPES, issuer);
        expect(await issuer.getAddress()).to.equal(verifyData(tierMultiAttestationRequest, TIER_MULTI_ATTESTATION_TYPES, signature));
        const splitSignature = getSignatureValues(signature);

        // Verify and attest the 3 attestations
        let tx1 = await tierAttestationVerifier.connect(user1).multiVerifyAndAttest(splitSignature.v, splitSignature.r, splitSignature.s, tierMultiAttestationRequest, {value: BigInt(3)*attestionFee});
        let multiVerifyAndAttest = await tx1.wait();
        let event1 = multiVerifyAndAttest.logs.filter(
          event => { if(event.fragment !== undefined) return event.fragment.name === 'Attested';});
        let [chain_recipient1, chain_attester1, chain_attestationUID1, chain_schemaUID1] = event1[0].args;
        expect(await user1.getAddress()).to.equal(chain_recipient1);
        expect(await tierAttestationAttester.getAddress()).to.equal(chain_attester1);
        expect(schemaUID).to.equal(chain_schemaUID1);
        let [chain_recipient2, chain_attester2, chain_attestationUID2, chain_schemaUID2] = event1[1].args;
        expect(await user2.getAddress()).to.equal(chain_recipient2);
        expect(await tierAttestationAttester.getAddress()).to.equal(chain_attester2);
        expect(schemaUID).to.equal(chain_schemaUID2);
        let [chain_recipient3, chain_attester3, chain_attestationUID3, chain_schemaUID3] = event1[2].args;
        expect(await user3.getAddress()).to.equal(chain_recipient3);
        expect(await tierAttestationAttester.getAddress()).to.equal(chain_attester3);
        expect(schemaUID).to.equal(chain_schemaUID3);
        expect(chain_attestationUID1).not.to.equal(chain_attestationUID3);
        expect(chain_attestationUID2).not.to.equal(chain_attestationUID3);

        // Setting data for 2 revocations
        let tierMultiRevocationRequest = {
          nonces: [
            await tierAttestationVerifier.getNonce(await user1.getAddress(), schemaUID),
            await tierAttestationVerifier.getNonce(await user3.getAddress(), schemaUID)
          ],
          holders: [
            await user1.getAddress(),
            await user3.getAddress()
          ],
          multiRevocationRequest: {
            schema: schemaUID,
            data: [
              {
                uid: chain_attestationUID1,
                value: attestionFee
              },
              {
                uid: chain_attestationUID3,
                value: attestionFee
              }
            ]
          }
        };

        // Sign data for revocations
        let signature2 = await signData(tierMultiRevocationRequest, TIER_MULTI_REVOCATION_TYPES, issuer);
        expect(await issuer.getAddress()).to.equal(verifyData(tierMultiRevocationRequest, TIER_MULTI_REVOCATION_TYPES, signature2));
        let splitSignature2 = getSignatureValues(signature2);

        // Try to verify and revoke the 2 attestations
        let tx2 = await tierAttestationVerifier.connect(user1).multiVerifyAndRevoke(splitSignature2.v, splitSignature2.r, splitSignature2.s, tierMultiRevocationRequest, {value: BigInt(2)*attestionFee});
        let verifyAndRevoke = await tx2.wait();
        let event2 = verifyAndRevoke.logs.filter(
          event => { if(event.fragment !== undefined) return event.fragment.name === 'Revoked';});
        let [chain_holder4, chain_revoker4, chain_attestationUID4, chain_schemaUID4] = event2[0].args;
        expect(await user1.getAddress()).to.equal(chain_holder4);
        expect(await tierAttestationAttester.getAddress()).to.equal(chain_revoker4);
        expect(chain_attestationUID1).to.equal(chain_attestationUID4);
        expect(schemaUID).to.equal(chain_schemaUID4);
        let [chain_holder5, chain_revoker5, chain_attestationUID5, chain_schemaUID5] = event2[1].args;
        expect(await user3.getAddress()).to.equal(chain_holder5);
        expect(await tierAttestationAttester.getAddress()).to.equal(chain_revoker5);
        expect(chain_attestationUID3).to.equal(chain_attestationUID5);
        expect(schemaUID).to.equal(chain_schemaUID5);
      });

      it("Should succeed to be revoked (multiple attestations without fee - free)", async function () {
        // Register verifier
        await tierAttestationAttester.addVerifier(await tierAttestationVerifier.getAddress());

        // Setting data for 3 attestations
        let tierMultiAttestationRequest = {
          nonces: [
            await tierAttestationVerifier.getNonce(await user1.getAddress(), schemaUID),
            await tierAttestationVerifier.getNonce(await user2.getAddress(), schemaUID),
            await tierAttestationVerifier.getNonce(await user3.getAddress(), schemaUID)
          ],
          multiAttestationRequest: {
            schema: schemaUID,
            data: [
              {
                recipient: await user1.getAddress(),
                expirationTime: NO_EXPIRATION,
                revocable: true,
                refUID: ZERO_BYTES32,
                data: encodeData({
                  badgeCount: 25,
                  rank: 1565,
                  tier: "Silver",
                  season: "Beta (MVP3)",
                  categories: [
                    "Airdrop",
                    "Bridge",
                    "Credential",
                    "DAO",
                    "DEX",
                    "Lending",
                    "LP",
                    "NFT",
                    "Public goods",
                    "Social",
                    "Staking"
                  ],
                  countPerCategory: [
                    1,
                    2,
                    3,
                    4,
                    0,
                    5,
                    0,
                    6,
                    0,
                    2,
                    2
                  ],
                  maxPerCategory: [
                    21,
                    20,
                    19,
                    18,
                    17,
                    16,
                    15,
                    14,
                    13,
                    12,
                    11
                  ]
                }),
                value: attestionFee
              },
              {
                recipient: await user2.getAddress(),
                expirationTime: NO_EXPIRATION,
                revocable: true,
                refUID: ZERO_BYTES32,
                data: encodeData({
                  badgeCount: 92,
                  rank: 15,
                  tier: "Diamond",
                  season: "Beta (MVP3)",
                  categories: [
                    "Airdrop",
                    "Bridge",
                    "Credential",
                    "DAO",
                    "DEX",
                    "Lending",
                    "LP",
                    "NFT",
                    "Public goods",
                    "Social",
                    "Staking"
                  ],
                  countPerCategory: [
                    8,
                    9,
                    3,
                    12,
                    15,
                    5,
                    10,
                    3,
                    8,
                    13,
                    6
                  ],
                  maxPerCategory: [
                    21,
                    20,
                    19,
                    18,
                    17,
                    16,
                    15,
                    14,
                    13,
                    12,
                    11
                  ]
                }),
                value: attestionFee
              },
              {
                recipient: await user3.getAddress(),
                expirationTime: NO_EXPIRATION,
                revocable: true,
                refUID: ZERO_BYTES32,
                data: encodeData({
                  badgeCount: 59,
                  rank: 684,
                  tier: "Gold",
                  season: "Beta (MVP3)",
                  categories: [
                    "Airdrop",
                    "Bridge",
                    "Credential",
                    "DAO",
                    "DEX",
                    "Lending",
                    "LP",
                    "NFT",
                    "Public goods",
                    "Social",
                    "Staking"
                  ],
                  countPerCategory: [
                    1,
                    8,
                    3,
                    7,
                    5,
                    5,
                    11,
                    5,
                    8,
                    0,
                    6
                  ],
                  maxPerCategory: [
                    21,
                    20,
                    19,
                    18,
                    17,
                    16,
                    15,
                    14,
                    13,
                    12,
                    11
                  ]
                }),
                value: attestionFee
              }
            ]
          }
        };

        // Sign data for attestations
        let signature = await signData(tierMultiAttestationRequest, TIER_MULTI_ATTESTATION_TYPES, issuer);
        expect(await issuer.getAddress()).to.equal(verifyData(tierMultiAttestationRequest, TIER_MULTI_ATTESTATION_TYPES, signature));
        const splitSignature = getSignatureValues(signature);

        // Verify and attest the 3 attestations
        let tx1 = await tierAttestationVerifier.connect(user1).multiVerifyAndAttest(splitSignature.v, splitSignature.r, splitSignature.s, tierMultiAttestationRequest, {value: BigInt(3)*attestionFee});
        let multiVerifyAndAttest = await tx1.wait();
        let event1 = multiVerifyAndAttest.logs.filter(
          event => { if(event.fragment !== undefined) return event.fragment.name === 'Attested';});
        let [chain_recipient1, chain_attester1, chain_attestationUID1, chain_schemaUID1] = event1[0].args;
        expect(await user1.getAddress()).to.equal(chain_recipient1);
        expect(await tierAttestationAttester.getAddress()).to.equal(chain_attester1);
        expect(schemaUID).to.equal(chain_schemaUID1);
        let [chain_recipient2, chain_attester2, chain_attestationUID2, chain_schemaUID2] = event1[1].args;
        expect(await user2.getAddress()).to.equal(chain_recipient2);
        expect(await tierAttestationAttester.getAddress()).to.equal(chain_attester2);
        expect(schemaUID).to.equal(chain_schemaUID2);
        let [chain_recipient3, chain_attester3, chain_attestationUID3, chain_schemaUID3] = event1[2].args;
        expect(await user3.getAddress()).to.equal(chain_recipient3);
        expect(await tierAttestationAttester.getAddress()).to.equal(chain_attester3);
        expect(schemaUID).to.equal(chain_schemaUID3);
        expect(chain_attestationUID1).not.to.equal(chain_attestationUID3);
        expect(chain_attestationUID2).not.to.equal(chain_attestationUID3);

        // Setting data for 2 revocations
        let tierMultiRevocationRequest = {
          nonces: [
            await tierAttestationVerifier.getNonce(await user1.getAddress(), schemaUID),
            await tierAttestationVerifier.getNonce(await user3.getAddress(), schemaUID)
          ],
          holders: [
            await user1.getAddress(),
            await user3.getAddress()
          ],
          multiRevocationRequest: {
            schema: schemaUID,
            data: [
              {
                uid: chain_attestationUID1,
                value: 0
              },
              {
                uid: chain_attestationUID3,
                value: 0
              }
            ]
          }
        };

        // Sign data for revocations
        let signature2 = await signData(tierMultiRevocationRequest, TIER_MULTI_REVOCATION_TYPES, issuer);
        expect(await issuer.getAddress()).to.equal(verifyData(tierMultiRevocationRequest, TIER_MULTI_REVOCATION_TYPES, signature2));
        let splitSignature2 = getSignatureValues(signature2);

        // Try to verify and revoke the 2 attestations
        let tx2 = await tierAttestationVerifier.connect(user1).multiVerifyAndRevoke(splitSignature2.v, splitSignature2.r, splitSignature2.s, tierMultiRevocationRequest);
        let verifyAndRevoke = await tx2.wait();
        let event2 = verifyAndRevoke.logs.filter(
          event => { if(event.fragment !== undefined) return event.fragment.name === 'Revoked';});
        let [chain_holder4, chain_revoker4, chain_attestationUID4, chain_schemaUID4] = event2[0].args;
        expect(await user1.getAddress()).to.equal(chain_holder4);
        expect(await tierAttestationAttester.getAddress()).to.equal(chain_revoker4);
        expect(chain_attestationUID1).to.equal(chain_attestationUID4);
        expect(schemaUID).to.equal(chain_schemaUID4);
        let [chain_holder5, chain_revoker5, chain_attestationUID5, chain_schemaUID5] = event2[1].args;
        expect(await user3.getAddress()).to.equal(chain_holder5);
        expect(await tierAttestationAttester.getAddress()).to.equal(chain_revoker5);
        expect(chain_attestationUID3).to.equal(chain_attestationUID5);
        expect(schemaUID).to.equal(chain_schemaUID5);
      });

      it("Should succeed to be revoked (multiple attestations with refunding excess fees)", async function () {
        // Register verifier
        await tierAttestationAttester.addVerifier(await tierAttestationVerifier.getAddress());

        // Setting data for 3 attestations
        let tierMultiAttestationRequest = {
          nonces: [
            await tierAttestationVerifier.getNonce(await user1.getAddress(), schemaUID),
            await tierAttestationVerifier.getNonce(await user2.getAddress(), schemaUID),
            await tierAttestationVerifier.getNonce(await user3.getAddress(), schemaUID)
          ],
          multiAttestationRequest: {
            schema: schemaUID,
            data: [
              {
                recipient: await user1.getAddress(),
                expirationTime: NO_EXPIRATION,
                revocable: true,
                refUID: ZERO_BYTES32,
                data: encodeData({
                  badgeCount: 25,
                  rank: 1565,
                  tier: "Silver",
                  season: "Beta (MVP3)",
                  categories: [
                    "Airdrop",
                    "Bridge",
                    "Credential",
                    "DAO",
                    "DEX",
                    "Lending",
                    "LP",
                    "NFT",
                    "Public goods",
                    "Social",
                    "Staking"
                  ],
                  countPerCategory: [
                    1,
                    2,
                    3,
                    4,
                    0,
                    5,
                    0,
                    6,
                    0,
                    2,
                    2
                  ],
                  maxPerCategory: [
                    21,
                    20,
                    19,
                    18,
                    17,
                    16,
                    15,
                    14,
                    13,
                    12,
                    11
                  ]
                }),
                value: attestionFee
              },
              {
                recipient: await user2.getAddress(),
                expirationTime: NO_EXPIRATION,
                revocable: true,
                refUID: ZERO_BYTES32,
                data: encodeData({
                  badgeCount: 92,
                  rank: 15,
                  tier: "Diamond",
                  season: "Beta (MVP3)",
                  categories: [
                    "Airdrop",
                    "Bridge",
                    "Credential",
                    "DAO",
                    "DEX",
                    "Lending",
                    "LP",
                    "NFT",
                    "Public goods",
                    "Social",
                    "Staking"
                  ],
                  countPerCategory: [
                    8,
                    9,
                    3,
                    12,
                    15,
                    5,
                    10,
                    3,
                    8,
                    13,
                    6
                  ],
                  maxPerCategory: [
                    21,
                    20,
                    19,
                    18,
                    17,
                    16,
                    15,
                    14,
                    13,
                    12,
                    11
                  ]
                }),
                value: attestionFee
              },
              {
                recipient: await user3.getAddress(),
                expirationTime: NO_EXPIRATION,
                revocable: true,
                refUID: ZERO_BYTES32,
                data: encodeData({
                  badgeCount: 59,
                  rank: 684,
                  tier: "Gold",
                  season: "Beta (MVP3)",
                  categories: [
                    "Airdrop",
                    "Bridge",
                    "Credential",
                    "DAO",
                    "DEX",
                    "Lending",
                    "LP",
                    "NFT",
                    "Public goods",
                    "Social",
                    "Staking"
                  ],
                  countPerCategory: [
                    1,
                    8,
                    3,
                    7,
                    5,
                    5,
                    11,
                    5,
                    8,
                    0,
                    6
                  ],
                  maxPerCategory: [
                    21,
                    20,
                    19,
                    18,
                    17,
                    16,
                    15,
                    14,
                    13,
                    12,
                    11
                  ]
                }),
                value: attestionFee
              }
            ]
          }
        };

        // Sign data for attestations
        let signature = await signData(tierMultiAttestationRequest, TIER_MULTI_ATTESTATION_TYPES, issuer);
        expect(await issuer.getAddress()).to.equal(verifyData(tierMultiAttestationRequest, TIER_MULTI_ATTESTATION_TYPES, signature));
        const splitSignature = getSignatureValues(signature);

        // Verify and attest the 3 attestations
        let tx1 = await tierAttestationVerifier.connect(user1).multiVerifyAndAttest(splitSignature.v, splitSignature.r, splitSignature.s, tierMultiAttestationRequest, {value: BigInt(3)*attestionFee});
        let multiVerifyAndAttest = await tx1.wait();
        let event1 = multiVerifyAndAttest.logs.filter(
          event => { if(event.fragment !== undefined) return event.fragment.name === 'Attested';});
        let [chain_recipient1, chain_attester1, chain_attestationUID1, chain_schemaUID1] = event1[0].args;
        expect(await user1.getAddress()).to.equal(chain_recipient1);
        expect(await tierAttestationAttester.getAddress()).to.equal(chain_attester1);
        expect(schemaUID).to.equal(chain_schemaUID1);
        let [chain_recipient2, chain_attester2, chain_attestationUID2, chain_schemaUID2] = event1[1].args;
        expect(await user2.getAddress()).to.equal(chain_recipient2);
        expect(await tierAttestationAttester.getAddress()).to.equal(chain_attester2);
        expect(schemaUID).to.equal(chain_schemaUID2);
        let [chain_recipient3, chain_attester3, chain_attestationUID3, chain_schemaUID3] = event1[2].args;
        expect(await user3.getAddress()).to.equal(chain_recipient3);
        expect(await tierAttestationAttester.getAddress()).to.equal(chain_attester3);
        expect(schemaUID).to.equal(chain_schemaUID3);
        expect(chain_attestationUID1).not.to.equal(chain_attestationUID3);
        expect(chain_attestationUID2).not.to.equal(chain_attestationUID3);

        // Setting data for 2 revocations
        let tierMultiRevocationRequest = {
          nonces: [
            await tierAttestationVerifier.getNonce(await user1.getAddress(), schemaUID),
            await tierAttestationVerifier.getNonce(await user3.getAddress(), schemaUID)
          ],
          holders: [
            await user1.getAddress(),
            await user3.getAddress()
          ],
          multiRevocationRequest: {
            schema: schemaUID,
            data: [
              {
                uid: chain_attestationUID1,
                value: attestionFee
              },
              {
                uid: chain_attestationUID3,
                value: attestionFee
              }
            ]
          }
        };

        // Sign data for revocations
        let signature2 = await signData(tierMultiRevocationRequest, TIER_MULTI_REVOCATION_TYPES, issuer);
        expect(await issuer.getAddress()).to.equal(verifyData(tierMultiRevocationRequest, TIER_MULTI_REVOCATION_TYPES, signature2));
        let splitSignature2 = getSignatureValues(signature2);

        // Try to verify and revoke the 2 attestations
        let tx2 = await tierAttestationVerifier.connect(user1).multiVerifyAndRevoke(splitSignature2.v, splitSignature2.r, splitSignature2.s, tierMultiRevocationRequest, {value: BigInt(3)*attestionFee});
        let verifyAndRevoke = await tx2.wait();
        let event2 = verifyAndRevoke.logs.filter(
          event => { if(event.fragment !== undefined) return event.fragment.name === 'Revoked';});
        let [chain_holder4, chain_revoker4, chain_attestationUID4, chain_schemaUID4] = event2[0].args;
        expect(await user1.getAddress()).to.equal(chain_holder4);
        expect(await tierAttestationAttester.getAddress()).to.equal(chain_revoker4);
        expect(chain_attestationUID1).to.equal(chain_attestationUID4);
        expect(schemaUID).to.equal(chain_schemaUID4);
        let [chain_holder5, chain_revoker5, chain_attestationUID5, chain_schemaUID5] = event2[1].args;
        expect(await user3.getAddress()).to.equal(chain_holder5);
        expect(await tierAttestationAttester.getAddress()).to.equal(chain_revoker5);
        expect(chain_attestationUID3).to.equal(chain_attestationUID5);
        expect(schemaUID).to.equal(chain_schemaUID5);

        // Try to withdraw the resolver
        expect(await ethers.provider.getBalance(await tierAttestationVerifier.getAddress())).to.be.equal(0);
        expect(await ethers.provider.getBalance(await tierAttestationAttester.getAddress())).to.be.equal(0);
        expect(await ethers.provider.getBalance(await tierAttestationResolver.getAddress())).to.be.equal(BigInt(5)*attestionFee);
        await expect(tierAttestationResolver.connect(user1).withdrawAll()).to.be.revertedWithCustomError(tierAttestationResolver, "OwnableUnauthorizedAccount").withArgs(await user1.getAddress());
        await tierAttestationResolver.withdrawAll();
        expect(await ethers.provider.getBalance(await tierAttestationResolver.getAddress())).to.be.equal(0);
      });

      it("Should fail to be revoked (multiple attestations with invalid nonce)", async function () {
        // Register verifier
        await tierAttestationAttester.addVerifier(await tierAttestationVerifier.getAddress());

        // Setting data for 3 attestations
        let tierMultiAttestationRequest = {
          nonces: [
            await tierAttestationVerifier.getNonce(await user1.getAddress(), schemaUID),
            await tierAttestationVerifier.getNonce(await user2.getAddress(), schemaUID),
            await tierAttestationVerifier.getNonce(await user3.getAddress(), schemaUID)
          ],
          multiAttestationRequest: {
            schema: schemaUID,
            data: [
              {
                recipient: await user1.getAddress(),
                expirationTime: NO_EXPIRATION,
                revocable: true,
                refUID: ZERO_BYTES32,
                data: encodeData({
                  badgeCount: 25,
                  rank: 1565,
                  tier: "Silver",
                  season: "Beta (MVP3)",
                  categories: [
                    "Airdrop",
                    "Bridge",
                    "Credential",
                    "DAO",
                    "DEX",
                    "Lending",
                    "LP",
                    "NFT",
                    "Public goods",
                    "Social",
                    "Staking"
                  ],
                  countPerCategory: [
                    1,
                    2,
                    3,
                    4,
                    0,
                    5,
                    0,
                    6,
                    0,
                    2,
                    2
                  ],
                  maxPerCategory: [
                    21,
                    20,
                    19,
                    18,
                    17,
                    16,
                    15,
                    14,
                    13,
                    12,
                    11
                  ]
                }),
                value: attestionFee
              },
              {
                recipient: await user2.getAddress(),
                expirationTime: NO_EXPIRATION,
                revocable: true,
                refUID: ZERO_BYTES32,
                data: encodeData({
                  badgeCount: 92,
                  rank: 15,
                  tier: "Diamond",
                  season: "Beta (MVP3)",
                  categories: [
                    "Airdrop",
                    "Bridge",
                    "Credential",
                    "DAO",
                    "DEX",
                    "Lending",
                    "LP",
                    "NFT",
                    "Public goods",
                    "Social",
                    "Staking"
                  ],
                  countPerCategory: [
                    8,
                    9,
                    3,
                    12,
                    15,
                    5,
                    10,
                    3,
                    8,
                    13,
                    6
                  ],
                  maxPerCategory: [
                    21,
                    20,
                    19,
                    18,
                    17,
                    16,
                    15,
                    14,
                    13,
                    12,
                    11
                  ]
                }),
                value: attestionFee
              },
              {
                recipient: await user3.getAddress(),
                expirationTime: NO_EXPIRATION,
                revocable: true,
                refUID: ZERO_BYTES32,
                data: encodeData({
                  badgeCount: 59,
                  rank: 684,
                  tier: "Gold",
                  season: "Beta (MVP3)",
                  categories: [
                    "Airdrop",
                    "Bridge",
                    "Credential",
                    "DAO",
                    "DEX",
                    "Lending",
                    "LP",
                    "NFT",
                    "Public goods",
                    "Social",
                    "Staking"
                  ],
                  countPerCategory: [
                    1,
                    8,
                    3,
                    7,
                    5,
                    5,
                    11,
                    5,
                    8,
                    0,
                    6
                  ],
                  maxPerCategory: [
                    21,
                    20,
                    19,
                    18,
                    17,
                    16,
                    15,
                    14,
                    13,
                    12,
                    11
                  ]
                }),
                value: attestionFee
              }
            ]
          }
        };

        // Sign data for attestations
        let signature = await signData(tierMultiAttestationRequest, TIER_MULTI_ATTESTATION_TYPES, issuer);
        expect(await issuer.getAddress()).to.equal(verifyData(tierMultiAttestationRequest, TIER_MULTI_ATTESTATION_TYPES, signature));
        const splitSignature = getSignatureValues(signature);

        // Verify and attest the 3 attestations
        let tx1 = await tierAttestationVerifier.connect(user1).multiVerifyAndAttest(splitSignature.v, splitSignature.r, splitSignature.s, tierMultiAttestationRequest, {value: BigInt(3)*attestionFee});
        let multiVerifyAndAttest = await tx1.wait();
        let event1 = multiVerifyAndAttest.logs.filter(
          event => { if(event.fragment !== undefined) return event.fragment.name === 'Attested';});
        let [chain_recipient1, chain_attester1, chain_attestationUID1, chain_schemaUID1] = event1[0].args;
        expect(await user1.getAddress()).to.equal(chain_recipient1);
        expect(await tierAttestationAttester.getAddress()).to.equal(chain_attester1);
        expect(schemaUID).to.equal(chain_schemaUID1);
        let [chain_recipient2, chain_attester2, chain_attestationUID2, chain_schemaUID2] = event1[1].args;
        expect(await user2.getAddress()).to.equal(chain_recipient2);
        expect(await tierAttestationAttester.getAddress()).to.equal(chain_attester2);
        expect(schemaUID).to.equal(chain_schemaUID2);
        let [chain_recipient3, chain_attester3, chain_attestationUID3, chain_schemaUID3] = event1[2].args;
        expect(await user3.getAddress()).to.equal(chain_recipient3);
        expect(await tierAttestationAttester.getAddress()).to.equal(chain_attester3);
        expect(schemaUID).to.equal(chain_schemaUID3);
        expect(chain_attestationUID1).not.to.equal(chain_attestationUID3);
        expect(chain_attestationUID2).not.to.equal(chain_attestationUID3);

        // Setting data for 2 revocations
        let tierMultiRevocationRequest = {
          nonces: [
            await tierAttestationVerifier.getNonce(await user1.getAddress(), schemaUID),
            await tierAttestationVerifier.getNonce(await user3.getAddress(), schemaUID)+BigInt(1)
          ],
          holders: [
            await user1.getAddress(),
            await user3.getAddress()
          ],
          multiRevocationRequest: {
            schema: schemaUID,
            data: [
              {
                uid: chain_attestationUID1,
                value: attestionFee
              },
              {
                uid: chain_attestationUID3,
                value: attestionFee
              }
            ]
          }
        };

        // Sign data for revocations
        let signature2 = await signData(tierMultiRevocationRequest, TIER_MULTI_REVOCATION_TYPES, issuer);
        expect(await issuer.getAddress()).to.equal(verifyData(tierMultiRevocationRequest, TIER_MULTI_REVOCATION_TYPES, signature2));
        let splitSignature2 = getSignatureValues(signature2);

        // Try to verify and revoke the 2 attestations
        await expect(tierAttestationVerifier.connect(user1).multiVerifyAndRevoke(splitSignature2.v, splitSignature2.r, splitSignature2.s, tierMultiRevocationRequest, {value: BigInt(2)*attestionFee})).to.be.revertedWithCustomError(tierAttestationVerifier, "InvalidNonce").withArgs(await user3.getAddress(), await tierAttestationVerifier.getNonce(await user3.getAddress(), schemaUID));
      });

      it("Should fail to be revoked (multiple attestations without enough fund)", async function () {
        // Register verifier
        await tierAttestationAttester.addVerifier(await tierAttestationVerifier.getAddress());

        // Setting data for 3 attestations
        let tierMultiAttestationRequest = {
          nonces: [
            await tierAttestationVerifier.getNonce(await user1.getAddress(), schemaUID),
            await tierAttestationVerifier.getNonce(await user2.getAddress(), schemaUID),
            await tierAttestationVerifier.getNonce(await user3.getAddress(), schemaUID)
          ],
          multiAttestationRequest: {
            schema: schemaUID,
            data: [
              {
                recipient: await user1.getAddress(),
                expirationTime: NO_EXPIRATION,
                revocable: true,
                refUID: ZERO_BYTES32,
                data: encodeData({
                  badgeCount: 25,
                  rank: 1565,
                  tier: "Silver",
                  season: "Beta (MVP3)",
                  categories: [
                    "Airdrop",
                    "Bridge",
                    "Credential",
                    "DAO",
                    "DEX",
                    "Lending",
                    "LP",
                    "NFT",
                    "Public goods",
                    "Social",
                    "Staking"
                  ],
                  countPerCategory: [
                    1,
                    2,
                    3,
                    4,
                    0,
                    5,
                    0,
                    6,
                    0,
                    2,
                    2
                  ],
                  maxPerCategory: [
                    21,
                    20,
                    19,
                    18,
                    17,
                    16,
                    15,
                    14,
                    13,
                    12,
                    11
                  ]
                }),
                value: attestionFee
              },
              {
                recipient: await user2.getAddress(),
                expirationTime: NO_EXPIRATION,
                revocable: true,
                refUID: ZERO_BYTES32,
                data: encodeData({
                  badgeCount: 92,
                  rank: 15,
                  tier: "Diamond",
                  season: "Beta (MVP3)",
                  categories: [
                    "Airdrop",
                    "Bridge",
                    "Credential",
                    "DAO",
                    "DEX",
                    "Lending",
                    "LP",
                    "NFT",
                    "Public goods",
                    "Social",
                    "Staking"
                  ],
                  countPerCategory: [
                    8,
                    9,
                    3,
                    12,
                    15,
                    5,
                    10,
                    3,
                    8,
                    13,
                    6
                  ],
                  maxPerCategory: [
                    21,
                    20,
                    19,
                    18,
                    17,
                    16,
                    15,
                    14,
                    13,
                    12,
                    11
                  ]
                }),
                value: attestionFee
              },
              {
                recipient: await user3.getAddress(),
                expirationTime: NO_EXPIRATION,
                revocable: true,
                refUID: ZERO_BYTES32,
                data: encodeData({
                  badgeCount: 59,
                  rank: 684,
                  tier: "Gold",
                  season: "Beta (MVP3)",
                  categories: [
                    "Airdrop",
                    "Bridge",
                    "Credential",
                    "DAO",
                    "DEX",
                    "Lending",
                    "LP",
                    "NFT",
                    "Public goods",
                    "Social",
                    "Staking"
                  ],
                  countPerCategory: [
                    1,
                    8,
                    3,
                    7,
                    5,
                    5,
                    11,
                    5,
                    8,
                    0,
                    6
                  ],
                  maxPerCategory: [
                    21,
                    20,
                    19,
                    18,
                    17,
                    16,
                    15,
                    14,
                    13,
                    12,
                    11
                  ]
                }),
                value: attestionFee
              }
            ]
          }
        };

        // Sign data for attestations
        let signature = await signData(tierMultiAttestationRequest, TIER_MULTI_ATTESTATION_TYPES, issuer);
        expect(await issuer.getAddress()).to.equal(verifyData(tierMultiAttestationRequest, TIER_MULTI_ATTESTATION_TYPES, signature));
        const splitSignature = getSignatureValues(signature);

        // Verify and attest the 3 attestations
        let tx1 = await tierAttestationVerifier.connect(user1).multiVerifyAndAttest(splitSignature.v, splitSignature.r, splitSignature.s, tierMultiAttestationRequest, {value: BigInt(3)*attestionFee});
        let multiVerifyAndAttest = await tx1.wait();
        let event1 = multiVerifyAndAttest.logs.filter(
          event => { if(event.fragment !== undefined) return event.fragment.name === 'Attested';});
        let [chain_recipient1, chain_attester1, chain_attestationUID1, chain_schemaUID1] = event1[0].args;
        expect(await user1.getAddress()).to.equal(chain_recipient1);
        expect(await tierAttestationAttester.getAddress()).to.equal(chain_attester1);
        expect(schemaUID).to.equal(chain_schemaUID1);
        let [chain_recipient2, chain_attester2, chain_attestationUID2, chain_schemaUID2] = event1[1].args;
        expect(await user2.getAddress()).to.equal(chain_recipient2);
        expect(await tierAttestationAttester.getAddress()).to.equal(chain_attester2);
        expect(schemaUID).to.equal(chain_schemaUID2);
        let [chain_recipient3, chain_attester3, chain_attestationUID3, chain_schemaUID3] = event1[2].args;
        expect(await user3.getAddress()).to.equal(chain_recipient3);
        expect(await tierAttestationAttester.getAddress()).to.equal(chain_attester3);
        expect(schemaUID).to.equal(chain_schemaUID3);
        expect(chain_attestationUID1).not.to.equal(chain_attestationUID3);
        expect(chain_attestationUID2).not.to.equal(chain_attestationUID3);

        // Setting data for 2 revocations
        let tierMultiRevocationRequest = {
          nonces: [
            await tierAttestationVerifier.getNonce(await user1.getAddress(), schemaUID),
            await tierAttestationVerifier.getNonce(await user3.getAddress(), schemaUID)
          ],
          holders: [
            await user1.getAddress(),
            await user3.getAddress()
          ],
          multiRevocationRequest: {
            schema: schemaUID,
            data: [
              {
                uid: chain_attestationUID1,
                value: attestionFee
              },
              {
                uid: chain_attestationUID3,
                value: attestionFee
              }
            ]
          }
        };

        // Sign data for revocations
        let signature2 = await signData(tierMultiRevocationRequest, TIER_MULTI_REVOCATION_TYPES, issuer);
        expect(await issuer.getAddress()).to.equal(verifyData(tierMultiRevocationRequest, TIER_MULTI_REVOCATION_TYPES, signature2));
        let splitSignature2 = getSignatureValues(signature2);

        // Try to verify and revoke the 2 attestations
        await expect(tierAttestationVerifier.connect(user1).multiVerifyAndRevoke(splitSignature2.v, splitSignature2.r, splitSignature2.s, tierMultiRevocationRequest)).to.be.revertedWithCustomError(mockupEAS, "InsufficientValue");
      });

      it("Should fail to be revoked (multiple attestations without wrong issuer)", async function () {
        // Register verifier
        await tierAttestationAttester.addVerifier(await tierAttestationVerifier.getAddress());

        // Setting data for 3 attestations
        let tierMultiAttestationRequest = {
          nonces: [
            await tierAttestationVerifier.getNonce(await user1.getAddress(), schemaUID),
            await tierAttestationVerifier.getNonce(await user2.getAddress(), schemaUID),
            await tierAttestationVerifier.getNonce(await user3.getAddress(), schemaUID)
          ],
          multiAttestationRequest: {
            schema: schemaUID,
            data: [
              {
                recipient: await user1.getAddress(),
                expirationTime: NO_EXPIRATION,
                revocable: true,
                refUID: ZERO_BYTES32,
                data: encodeData({
                  badgeCount: 25,
                  rank: 1565,
                  tier: "Silver",
                  season: "Beta (MVP3)",
                  categories: [
                    "Airdrop",
                    "Bridge",
                    "Credential",
                    "DAO",
                    "DEX",
                    "Lending",
                    "LP",
                    "NFT",
                    "Public goods",
                    "Social",
                    "Staking"
                  ],
                  countPerCategory: [
                    1,
                    2,
                    3,
                    4,
                    0,
                    5,
                    0,
                    6,
                    0,
                    2,
                    2
                  ],
                  maxPerCategory: [
                    21,
                    20,
                    19,
                    18,
                    17,
                    16,
                    15,
                    14,
                    13,
                    12,
                    11
                  ]
                }),
                value: attestionFee
              },
              {
                recipient: await user2.getAddress(),
                expirationTime: NO_EXPIRATION,
                revocable: true,
                refUID: ZERO_BYTES32,
                data: encodeData({
                  badgeCount: 92,
                  rank: 15,
                  tier: "Diamond",
                  season: "Beta (MVP3)",
                  categories: [
                    "Airdrop",
                    "Bridge",
                    "Credential",
                    "DAO",
                    "DEX",
                    "Lending",
                    "LP",
                    "NFT",
                    "Public goods",
                    "Social",
                    "Staking"
                  ],
                  countPerCategory: [
                    8,
                    9,
                    3,
                    12,
                    15,
                    5,
                    10,
                    3,
                    8,
                    13,
                    6
                  ],
                  maxPerCategory: [
                    21,
                    20,
                    19,
                    18,
                    17,
                    16,
                    15,
                    14,
                    13,
                    12,
                    11
                  ]
                }),
                value: attestionFee
              },
              {
                recipient: await user3.getAddress(),
                expirationTime: NO_EXPIRATION,
                revocable: true,
                refUID: ZERO_BYTES32,
                data: encodeData({
                  badgeCount: 59,
                  rank: 684,
                  tier: "Gold",
                  season: "Beta (MVP3)",
                  categories: [
                    "Airdrop",
                    "Bridge",
                    "Credential",
                    "DAO",
                    "DEX",
                    "Lending",
                    "LP",
                    "NFT",
                    "Public goods",
                    "Social",
                    "Staking"
                  ],
                  countPerCategory: [
                    1,
                    8,
                    3,
                    7,
                    5,
                    5,
                    11,
                    5,
                    8,
                    0,
                    6
                  ],
                  maxPerCategory: [
                    21,
                    20,
                    19,
                    18,
                    17,
                    16,
                    15,
                    14,
                    13,
                    12,
                    11
                  ]
                }),
                value: attestionFee
              }
            ]
          }
        };

        // Sign data for attestations
        let signature = await signData(tierMultiAttestationRequest, TIER_MULTI_ATTESTATION_TYPES, issuer);
        expect(await issuer.getAddress()).to.equal(verifyData(tierMultiAttestationRequest, TIER_MULTI_ATTESTATION_TYPES, signature));
        const splitSignature = getSignatureValues(signature);

        // Verify and attest the 3 attestations
        let tx1 = await tierAttestationVerifier.connect(user1).multiVerifyAndAttest(splitSignature.v, splitSignature.r, splitSignature.s, tierMultiAttestationRequest, {value: BigInt(3)*attestionFee});
        let multiVerifyAndAttest = await tx1.wait();
        let event1 = multiVerifyAndAttest.logs.filter(
          event => { if(event.fragment !== undefined) return event.fragment.name === 'Attested';});
        let [chain_recipient1, chain_attester1, chain_attestationUID1, chain_schemaUID1] = event1[0].args;
        expect(await user1.getAddress()).to.equal(chain_recipient1);
        expect(await tierAttestationAttester.getAddress()).to.equal(chain_attester1);
        expect(schemaUID).to.equal(chain_schemaUID1);
        let [chain_recipient2, chain_attester2, chain_attestationUID2, chain_schemaUID2] = event1[1].args;
        expect(await user2.getAddress()).to.equal(chain_recipient2);
        expect(await tierAttestationAttester.getAddress()).to.equal(chain_attester2);
        expect(schemaUID).to.equal(chain_schemaUID2);
        let [chain_recipient3, chain_attester3, chain_attestationUID3, chain_schemaUID3] = event1[2].args;
        expect(await user3.getAddress()).to.equal(chain_recipient3);
        expect(await tierAttestationAttester.getAddress()).to.equal(chain_attester3);
        expect(schemaUID).to.equal(chain_schemaUID3);
        expect(chain_attestationUID1).not.to.equal(chain_attestationUID3);
        expect(chain_attestationUID2).not.to.equal(chain_attestationUID3);

        // Setting data for 2 revocations
        let tierMultiRevocationRequest = {
          nonces: [
            await tierAttestationVerifier.getNonce(await user1.getAddress(), schemaUID),
            await tierAttestationVerifier.getNonce(await user3.getAddress(), schemaUID)
          ],
          holders: [
            await user1.getAddress(),
            await user3.getAddress()
          ],
          multiRevocationRequest: {
            schema: schemaUID,
            data: [
              {
                uid: chain_attestationUID1,
                value: attestionFee
              },
              {
                uid: chain_attestationUID3,
                value: attestionFee
              }
            ]
          }
        };

        // Sign data for revocations
        let signature2 = await signData(tierMultiRevocationRequest, TIER_MULTI_REVOCATION_TYPES, user2);
        expect(await user2.getAddress()).to.equal(verifyData(tierMultiRevocationRequest, TIER_MULTI_REVOCATION_TYPES, signature2));
        let splitSignature2 = getSignatureValues(signature2);

        // Try to verify and revoke the 2 attestations
        await expect(tierAttestationVerifier.connect(user1).multiVerifyAndRevoke(splitSignature2.v, splitSignature2.r, splitSignature2.s, tierMultiRevocationRequest, {value: attestionFee})).to.be.revertedWithCustomError(tierAttestationVerifier, "InvalidSignature");
      });

    });

    describe("Hack attester (with EAS contracts in version " + easVersion.version + ")", function () {

      it("Should fail to be attested (NOT verifier)", async function () {
        // Register verifier
        await tierAttestationAttester.addVerifier(await tierAttestationVerifier.getAddress());

        // Setting data for attestation
        let tierAttestationRequest = {
          nonce: await tierAttestationVerifier.getNonce(await user1.getAddress(), schemaUID),
          attestationRequest: {
            schema: schemaUID,
            data: {
              recipient: await user1.getAddress(),
              expirationTime: NO_EXPIRATION,
              revocable: true,
              refUID: ZERO_BYTES32,
              data: encodeData({
                badgeCount: 25,
                rank: 1565,
                tier: "Silver",
                season: "Beta (MVP3)",
                categories: [
                  "Airdrop",
                  "Bridge",
                  "Credential",
                  "DAO",
                  "DEX",
                  "Lending",
                  "LP",
                  "NFT",
                  "Public goods",
                  "Social",
                  "Staking"
                ],
                countPerCategory: [
                  1,
                  2,
                  3,
                  4,
                  0,
                  5,
                  0,
                  6,
                  0,
                  2,
                  2
                ],
                maxPerCategory: [
                  21,
                  20,
                  19,
                  18,
                  17,
                  16,
                  15,
                  14,
                  13,
                  12,
                  11
                ]
              }),
              value: attestionFee
            }
          }
        };

        // Try to directly attest the attestation
        await expect(tierAttestationAttester.submitAttestation(tierAttestationRequest.attestationRequest)).to.be.revertedWithCustomError(tierAttestationAttester, "UnauthorizedVerifier").withArgs(await owner.getAddress());
        await expect(tierAttestationAttester.connect(user1).submitAttestation(tierAttestationRequest.attestationRequest)).to.be.revertedWithCustomError(tierAttestationAttester, "UnauthorizedVerifier").withArgs(await user1.getAddress());
      });

      it("Should fail to be revoked (NOT verifier)", async function () {
        // Register verifier
        await tierAttestationAttester.addVerifier(await tierAttestationVerifier.getAddress());

        // Setting data for attestation
        let tierAttestationRequest = {
          nonce: await tierAttestationVerifier.getNonce(await user1.getAddress(), schemaUID),
          attestationRequest: {
            schema: schemaUID,
            data: {
              recipient: await user1.getAddress(),
              expirationTime: NO_EXPIRATION,
              revocable: true,
              refUID: ZERO_BYTES32,
              data: encodeData({
                badgeCount: 25,
                rank: 1565,
                tier: "Silver",
                season: "Beta (MVP3)",
                categories: [
                  "Airdrop",
                  "Bridge",
                  "Credential",
                  "DAO",
                  "DEX",
                  "Lending",
                  "LP",
                  "NFT",
                  "Public goods",
                  "Social",
                  "Staking"
                ],
                countPerCategory: [
                  1,
                  2,
                  3,
                  4,
                  0,
                  5,
                  0,
                  6,
                  0,
                  2,
                  2
                ],
                maxPerCategory: [
                  21,
                  20,
                  19,
                  18,
                  17,
                  16,
                  15,
                  14,
                  13,
                  12,
                  11
                ]
              }),
              value: attestionFee
            }
          }
        };

        // Sign data for attestation
        let signature = await signData(tierAttestationRequest, TIER_ATTESTATION_TYPES, issuer);
        expect(await issuer.getAddress()).to.equal(verifyData(tierAttestationRequest, TIER_ATTESTATION_TYPES, signature));
        let splitSignature = getSignatureValues(signature);

        // Verify and attest the attestation
        let tx1 = await tierAttestationVerifier.connect(user1).verifyAndAttest(splitSignature.v, splitSignature.r, splitSignature.s, tierAttestationRequest, {value: attestionFee});
        let verifyAndAttest = await tx1.wait();
        let event1 = verifyAndAttest.logs.find(
          event => { if(event.fragment !== undefined) return event.fragment.name === 'Attested';});
        let [chain_recipient, chain_attester, chain_attestationUID, chain_schemaUID] = event1.args;
        expect(await user1.getAddress()).to.equal(chain_recipient);
        expect(await tierAttestationAttester.getAddress()).to.equal(chain_attester);
        expect(schemaUID).to.equal(chain_schemaUID);

        // Setting data for revocation
        let tierRevocationRequest = {
          nonce: await tierAttestationVerifier.getNonce(await user1.getAddress(), schemaUID),
          holder: await user1.getAddress(),
          revocationRequest: {
            schema: schemaUID,
            data: {
              uid: chain_attestationUID,
              value: 0
            }
          }
        };

        // Try to directly revoke the attestation
        await expect(tierAttestationAttester.revokeAttestation(tierRevocationRequest.revocationRequest)).to.be.revertedWithCustomError(tierAttestationAttester, "UnauthorizedVerifier").withArgs(await owner.getAddress());
        await expect(tierAttestationAttester.connect(user1).revokeAttestation(tierRevocationRequest.revocationRequest)).to.be.revertedWithCustomError(tierAttestationAttester, "UnauthorizedVerifier").withArgs(await user1.getAddress());
      });

    });

    describe("Hack resolver (with EAS contracts in version " + easVersion.version + ")", function () {

      it("Should fail to call 'attest' (NOT from EAS global contract)", async function () {
        // Register verifier
        await tierAttestationAttester.addVerifier(await tierAttestationVerifier.getAddress());

        // Setting data for attestation
        let hackedAttestation = {
          uid: schemaUID,
          schema: schemaUID,
          time: Math.round(Date.now()/1000),
          expirationTime: 0,
          revocationTime: 0,
          refUID: "0x0000000000000000000000000000000000000000000000000000000000000000",
          recipient: await user1.getAddress(),
          attester: await tierAttestationAttester.getAddress(),
          revocable: true,
          data: encodeData({
            badgeCount: 25,
            rank: 1565,
            tier: "Silver",
            season: "Beta (MVP3)",
            categories: [
              "Airdrop",
              "Bridge",
              "Credential",
              "DAO",
              "DEX",
              "Lending",
              "LP",
              "NFT",
              "Public goods",
              "Social",
              "Staking"
            ],
            countPerCategory: [
              1,
              2,
              3,
              4,
              0,
              5,
              0,
              6,
              0,
              2,
              2
            ],
            maxPerCategory: [
              21,
              20,
              19,
              18,
              17,
              16,
              15,
              14,
              13,
              12,
              11
            ]
          })
        };

        // Try to directly attest the attestation
        await expect(tierAttestationResolver.attest(hackedAttestation)).to.be.revertedWithCustomError(tierAttestationResolver, "AccessDenied");
        await expect(tierAttestationResolver.connect(user1).attest(hackedAttestation)).to.be.revertedWithCustomError(tierAttestationResolver, "AccessDenied");
      });

      it("Should fail to call 'multiAttest' (NOT from attester)", async function () {
        // Register verifier
        await tierAttestationAttester.addVerifier(await tierAttestationVerifier.getAddress());

        // Set owner as able to directly interact with the resolver
        await tierAttestationResolver.setEAS(await owner.getAddress());

        // Setting data for attestation
        let attestationData = encodeData({
          badgeCount: 25,
          rank: 1565,
          tier: "Silver",
          season: "Beta (MVP3)",
          categories: [
            "Airdrop",
            "Bridge",
            "Credential",
            "DAO",
            "DEX",
            "Lending",
            "LP",
            "NFT",
            "Public goods",
            "Social",
            "Staking"
          ],
          countPerCategory: [
            1,
            2,
            3,
            4,
            0,
            5,
            0,
            6,
            0,
            2,
            2
          ],
          maxPerCategory: [
            21,
            20,
            19,
            18,
            17,
            16,
            15,
            14,
            13,
            12,
            11
          ]
        });

        let attestation1 = {
          uid: "0x0000000000000000000000000000000000000000000000000000000000000001",
          schema: schemaUID,
          time: Math.round(Date.now()/1000),
          expirationTime: 0,
          revocationTime: 0,
          refUID: "0x0000000000000000000000000000000000000000000000000000000000000000",
          recipient: await user1.getAddress(),
          // attester: await tierAttestationAttester.getAddress(),
          attester: await owner.getAddress(),
          revocable: true,
          data: attestationData
        }

        let attestation2 = {
          uid: "0x0000000000000000000000000000000000000000000000000000000000000002",
          schema: schemaUID,
          time: Math.round(Date.now()/1000),
          expirationTime: 0,
          revocationTime: 0,
          refUID: "0x0000000000000000000000000000000000000000000000000000000000000000",
          recipient: await user1.getAddress(),
          // attester: await tierAttestationAttester.getAddress(),
          attester: await owner.getAddress(),
          revocable: true,
          data: attestationData
        }

        // Try to directly attest the attestation
        expect(await tierAttestationResolver.multiAttest.staticCall([attestation1, attestation2], [1, 1])).to.be.false;
        await expect(tierAttestationResolver.connect(user1).multiAttest([attestation1, attestation2], [1, 1])).to.be.revertedWithCustomError(tierAttestationResolver, "AccessDenied");
      });

      it("Should fail to call 'multiAttest' (NOT all payments)", async function () {
        // Register verifier
        await tierAttestationAttester.addVerifier(await tierAttestationVerifier.getAddress());

        // Set owner as able to directly interact with the resolver
        await tierAttestationResolver.setEAS(await owner.getAddress());

        // Setting data for attestation
        let attestationData = encodeData({
          badgeCount: 25,
          rank: 1565,
          tier: "Silver",
          season: "Beta (MVP3)",
          categories: [
            "Airdrop",
            "Bridge",
            "Credential",
            "DAO",
            "DEX",
            "Lending",
            "LP",
            "NFT",
            "Public goods",
            "Social",
            "Staking"
          ],
          countPerCategory: [
            1,
            2,
            3,
            4,
            0,
            5,
            0,
            6,
            0,
            2,
            2
          ],
          maxPerCategory: [
            21,
            20,
            19,
            18,
            17,
            16,
            15,
            14,
            13,
            12,
            11
          ]
        });

        let attestation1 = {
          uid: "0x0000000000000000000000000000000000000000000000000000000000000001",
          schema: schemaUID,
          time: Math.round(Date.now()/1000),
          expirationTime: 0,
          revocationTime: 0,
          refUID: "0x0000000000000000000000000000000000000000000000000000000000000000",
          recipient: await user1.getAddress(),
          attester: await tierAttestationAttester.getAddress(),
          revocable: true,
          data: attestationData
        }

        let attestation2 = {
          uid: "0x0000000000000000000000000000000000000000000000000000000000000002",
          schema: schemaUID,
          time: Math.round(Date.now()/1000),
          expirationTime: 0,
          revocationTime: 0,
          refUID: "0x0000000000000000000000000000000000000000000000000000000000000000",
          recipient: await user1.getAddress(),
          attester: await tierAttestationAttester.getAddress(),
          revocable: true,
          data: attestationData
        }

        // Try to directly attest the attestation
        await expect(tierAttestationResolver.multiAttest([attestation1, attestation2], [1])).to.be.revertedWithCustomError(tierAttestationResolver, "InvalidLength");
        await expect(tierAttestationResolver.connect(user1).multiAttest([attestation1, attestation2], [1])).to.be.revertedWithCustomError(tierAttestationResolver, "AccessDenied");
      });

      it("Should fail to call 'revoke' (NOT from EAS global contract)", async function () {
        // Register verifier
        await tierAttestationAttester.addVerifier(await tierAttestationVerifier.getAddress());

        // Setting data for internal attestation
        let tierAttestationRequest = {
          nonce: await tierAttestationVerifier.getNonce(await user1.getAddress(), schemaUID),
          attestationRequest: {
            schema: schemaUID,
            data: {
              recipient: await user1.getAddress(),
              expirationTime: NO_EXPIRATION,
              revocable: true,
              refUID: ZERO_BYTES32,
              data: encodeData({
                badgeCount: 25,
                rank: 1565,
                tier: "Silver",
                season: "Beta (MVP3)",
                categories: [
                  "Airdrop",
                  "Bridge",
                  "Credential",
                  "DAO",
                  "DEX",
                  "Lending",
                  "LP",
                  "NFT",
                  "Public goods",
                  "Social",
                  "Staking"
                ],
                countPerCategory: [
                  1,
                  2,
                  3,
                  4,
                  0,
                  5,
                  0,
                  6,
                  0,
                  2,
                  2
                ],
                maxPerCategory: [
                  21,
                  20,
                  19,
                  18,
                  17,
                  16,
                  15,
                  14,
                  13,
                  12,
                  11
                ]
              }),
              value: attestionFee
            }
          }
        };

        // Sign data for attestation
        let signature = await signData(tierAttestationRequest, TIER_ATTESTATION_TYPES, issuer);
        expect(await issuer.getAddress()).to.equal(verifyData(tierAttestationRequest, TIER_ATTESTATION_TYPES, signature));
        let splitSignature = getSignatureValues(signature);

        // Verify and attest the attestation
        let tx1 = await tierAttestationVerifier.connect(user1).verifyAndAttest(splitSignature.v, splitSignature.r, splitSignature.s, tierAttestationRequest, {value: attestionFee});
        let verifyAndAttest = await tx1.wait();
        let event1 = verifyAndAttest.logs.find(
          event => { if(event.fragment !== undefined) return event.fragment.name === 'Attested';});
        let [chain_recipient, chain_attester, chain_attestationUID, chain_schemaUID] = event1.args;
        expect(await user1.getAddress()).to.equal(chain_recipient);
        expect(await tierAttestationAttester.getAddress()).to.equal(chain_attester);
        expect(schemaUID).to.equal(chain_schemaUID);

        // Setting data for internal attestation
        let hackedAttestation = {
          uid: chain_attestationUID,
          schema: schemaUID,
          time: Math.round(Date.now()/1000),
          expirationTime: 0,
          revocationTime: 0,
          refUID: "0x0000000000000000000000000000000000000000000000000000000000000000",
          recipient: await user1.getAddress(),
          attester: await tierAttestationAttester.getAddress(),
          revocable: true,
          data: encodeData({
            badgeCount: 25,
            rank: 1565,
            tier: "Silver",
            season: "Beta (MVP3)",
            categories: [
              "Airdrop",
              "Bridge",
              "Credential",
              "DAO",
              "DEX",
              "Lending",
              "LP",
              "NFT",
              "Public goods",
              "Social",
              "Staking"
            ],
            countPerCategory: [
              1,
              2,
              3,
              4,
              0,
              5,
              0,
              6,
              0,
              2,
              2
            ],
            maxPerCategory: [
              21,
              20,
              19,
              18,
              17,
              16,
              15,
              14,
              13,
              12,
              11
            ]
          })
        };

        // Try to directly revoke the attestation
        await expect(tierAttestationResolver.revoke(hackedAttestation)).to.be.revertedWithCustomError(tierAttestationResolver, "AccessDenied");
        await expect(tierAttestationResolver.connect(user1).revoke(hackedAttestation)).to.be.revertedWithCustomError(tierAttestationResolver, "AccessDenied");
      });

      it("Should fail to call 'multiRevoke' (NOT from attester)", async function () {
        // Register verifier
        await tierAttestationAttester.addVerifier(await tierAttestationVerifier.getAddress());

        // Set owner as able to directly interact with the resolver
        await tierAttestationResolver.setEAS(await owner.getAddress());

        // Setting data for attestation
        let attestationData = encodeData({
          badgeCount: 25,
          rank: 1565,
          tier: "Silver",
          season: "Beta (MVP3)",
          categories: [
            "Airdrop",
            "Bridge",
            "Credential",
            "DAO",
            "DEX",
            "Lending",
            "LP",
            "NFT",
            "Public goods",
            "Social",
            "Staking"
          ],
          countPerCategory: [
            1,
            2,
            3,
            4,
            0,
            5,
            0,
            6,
            0,
            2,
            2
          ],
          maxPerCategory: [
            21,
            20,
            19,
            18,
            17,
            16,
            15,
            14,
            13,
            12,
            11
          ]
        });

        let attestation1 = {
          uid: "0x0000000000000000000000000000000000000000000000000000000000000001",
          schema: schemaUID,
          time: Math.round(Date.now()/1000),
          expirationTime: 0,
          revocationTime: Math.round(Date.now()/1000),
          refUID: "0x0000000000000000000000000000000000000000000000000000000000000000",
          recipient: await user1.getAddress(),
          attester: await owner.getAddress(),
          revocable: true,
          data: attestationData
        }

        let attestation2 = {
          uid: "0x0000000000000000000000000000000000000000000000000000000000000002",
          schema: schemaUID,
          time: Math.round(Date.now()/1000),
          expirationTime: 0,
          revocationTime: Math.round(Date.now()/1000),
          refUID: "0x0000000000000000000000000000000000000000000000000000000000000000",
          recipient: await user1.getAddress(),
          attester: await owner.getAddress(),
          revocable: true,
          data: attestationData
        }

        // Try to directly revoke the attestation
        expect(await tierAttestationResolver.multiRevoke.staticCall([attestation1, attestation2], [1, 1])).to.be.false;
        await expect(tierAttestationResolver.connect(user1).multiRevoke([attestation1, attestation2], [1, 1])).to.be.revertedWithCustomError(tierAttestationResolver, "AccessDenied");
      });

      it("Should fail to call 'multiRevoke' (NOT all payments)", async function () {
        // Register verifier
        await tierAttestationAttester.addVerifier(await tierAttestationVerifier.getAddress());

        // Set owner as able to directly interact with the resolver
        await tierAttestationResolver.setEAS(await owner.getAddress());

        // Setting data for attestation
        let attestationData = encodeData({
          badgeCount: 25,
          rank: 1565,
          tier: "Silver",
          season: "Beta (MVP3)",
          categories: [
            "Airdrop",
            "Bridge",
            "Credential",
            "DAO",
            "DEX",
            "Lending",
            "LP",
            "NFT",
            "Public goods",
            "Social",
            "Staking"
          ],
          countPerCategory: [
            1,
            2,
            3,
            4,
            0,
            5,
            0,
            6,
            0,
            2,
            2
          ],
          maxPerCategory: [
            21,
            20,
            19,
            18,
            17,
            16,
            15,
            14,
            13,
            12,
            11
          ]
        });

        let attestation1 = {
          uid: "0x0000000000000000000000000000000000000000000000000000000000000001",
          schema: schemaUID,
          time: Math.round(Date.now()/1000),
          expirationTime: 0,
          revocationTime: Math.round(Date.now()/1000),
          refUID: "0x0000000000000000000000000000000000000000000000000000000000000000",
          recipient: await user1.getAddress(),
          attester: await tierAttestationAttester.getAddress(),
          revocable: true,
          data: attestationData
        }

        let attestation2 = {
          uid: "0x0000000000000000000000000000000000000000000000000000000000000002",
          schema: schemaUID,
          time: Math.round(Date.now()/1000),
          expirationTime: 0,
          revocationTime: Math.round(Date.now()/1000),
          refUID: "0x0000000000000000000000000000000000000000000000000000000000000000",
          recipient: await user1.getAddress(),
          attester: await tierAttestationAttester.getAddress(),
          revocable: true,
          data: attestationData
        }

        // Try to directly revoke the attestation
        await expect(tierAttestationResolver.multiRevoke([attestation1, attestation2], [1])).to.be.revertedWithCustomError(tierAttestationResolver, "InvalidLength");
        await expect(tierAttestationResolver.connect(user1).multiRevoke([attestation1, attestation2], [1])).to.be.revertedWithCustomError(tierAttestationResolver, "AccessDenied");
      });

    });

  });
}

for(easVersion of easVersions){
  testContracts(easVersion);
}
