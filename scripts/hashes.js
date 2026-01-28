const { ethers } = require('hardhat');

const ATTESTATION_DATA =
  'uint256 badgeCount,uint256 rank,string tier,string season,string[] categories,uint256[] countPerCategory,uint256[] maxPerCategory';

const NAME_A_SCHEMA_ATTESTATION_DATA = 'bytes32 schemaId,string name';
const SCHEMA_DESCRIPTION_ATTESTATION_DATA = 'bytes32 schemaId,string description';

const EIP712DOMAIN_TYPEHASH = ethers.solidityPackedKeccak256(
  ['string'],
  ['EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)'],
);
const ATTESTATION_TYPEHASH = ethers.solidityPackedKeccak256(
  ['string'],
  [
    'TierAttestationRequest(uint256 nonce,AttestationRequest attestationRequest)AttestationRequest(bytes32 schema,AttestationRequestData data)AttestationRequestData(address recipient,uint64 expirationTime,bool revocable,bytes32 refUID,bytes data,uint256 value)',
  ],
);
const MULTI_ATTESTATION_TYPEHASH = ethers.solidityPackedKeccak256(
  ['string'],
  [
    'TierMultiAttestationRequest(uint256[] nonces,MultiAttestationRequest multiAttestationRequest)AttestationRequestData(address recipient,uint64 expirationTime,bool revocable,bytes32 refUID,bytes data,uint256 value)MultiAttestationRequest(bytes32 schema,AttestationRequestData[] data)',
  ],
);
const ATTESTATION_REQUEST_TYPEHASH = ethers.solidityPackedKeccak256(
  ['string'],
  [
    'AttestationRequest(bytes32 schema,AttestationRequestData data)AttestationRequestData(address recipient,uint64 expirationTime,bool revocable,bytes32 refUID,bytes data,uint256 value)',
  ],
);
const MULTI_ATTESTATION_REQUEST_TYPEHASH = ethers.solidityPackedKeccak256(
  ['string'],
  [
    'MultiAttestationRequest(bytes32 schema,AttestationRequestData[] data)AttestationRequestData(address recipient,uint64 expirationTime,bool revocable,bytes32 refUID,bytes data,uint256 value)',
  ],
);
const ATTESTATION_REQUEST_DATA_TYPEHASH = ethers.solidityPackedKeccak256(
  ['string'],
  ['AttestationRequestData(address recipient,uint64 expirationTime,bool revocable,bytes32 refUID,bytes data,uint256 value)'],
);
const REVOCATION_TYPEHASH = ethers.solidityPackedKeccak256(
  ['string'],
  [
    'TierRevocationRequest(uint256 nonce,address holder,RevocationRequest revocationRequest)RevocationRequest(bytes32 schema,RevocationRequestData data)RevocationRequestData(bytes32 uid,uint256 value)',
  ],
);
const MULTI_REVOCATION_TYPEHASH = ethers.solidityPackedKeccak256(
  ['string'],
  [
    'TierMultiRevocationRequest(uint256[] nonces,address[] holders,MultiRevocationRequest multiRevocationRequest)MultiRevocationRequest(bytes32 schema,RevocationRequestData[] data)RevocationRequestData(bytes32 uid,uint256 value)',
  ],
);
const REVOCATION_REQUEST_TYPEHASH = ethers.solidityPackedKeccak256(
  ['string'],
  ['RevocationRequest(bytes32 schema,RevocationRequestData data)RevocationRequestData(bytes32 uid,uint256 value)'],
);
const MULTI_REVOCATION_REQUEST_TYPEHASH = ethers.solidityPackedKeccak256(
  ['string'],
  ['MultiRevocationRequest(bytes32 schema,RevocationRequestData[] data)RevocationRequestData(bytes32 uid,uint256 value)'],
);
const REVOCATION_REQUEST_DATA_TYPEHASH = ethers.solidityPackedKeccak256(['string'], ['RevocationRequestData(bytes32 uid,uint256 value)']);

module.exports = {
  ATTESTATION_DATA,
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
  REVOCATION_REQUEST_DATA_TYPEHASH,
  NAME_A_SCHEMA_ATTESTATION_DATA,
  SCHEMA_DESCRIPTION_ATTESTATION_DATA,
};
