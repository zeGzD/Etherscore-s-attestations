// contracts/interfaces/ITierAttestationVerifier.sol
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {
        AttestationRequest,
        MultiAttestationRequest,
        RevocationRequest,
        MultiRevocationRequest
       } from "@ethereum-attestation-service/eas-contracts/contracts/IEAS.sol";

/**
 * @title ITierAttestationVerifier
 * @author Geoffrey Garcia
 * @notice Interface to verify AES attestations.
 * @dev This contract verifies the attestations before passing them to the attester contract.
 */
interface ITierAttestationVerifier {

    /**
    * @dev EIP712Domain represents the domain separator struct for EIP-712 typed data hashing.
    */
    struct EIP712Domain {
        string name;
        string version;
        uint256 chainId;
        address verifyingContract;
    }

    /**
    * @dev TierAttestationRequest represents a signed data structure that once verified will attested by EAS.
    */
    struct TierAttestationRequest {
        uint256 nonce;
        AttestationRequest attestationRequest;
    }

    /**
    * @dev TierRevocationRequest represents a signed data structure that once verified will be revoked by EAS.
    */
    struct TierRevocationRequest {
        uint256 nonce;
        address holder;
        RevocationRequest revocationRequest;
    }

    /**
    * @dev TierMultiAttestationRequest represents a signed data structure that once verified will attested by EAS.
    */
    struct TierMultiAttestationRequest {
        uint256[] nonces;
        MultiAttestationRequest multiAttestationRequest;
    }

    /**
    * @dev TierMultiRevocationRequest represents a signed data structure that once verified will be revoked by EAS.
    */
    struct TierMultiRevocationRequest {
        uint256[] nonces;
        address[] holders;
        MultiRevocationRequest multiRevocationRequest;
    }

    /**
     * @notice Event emitted when the authorized issuer is set.
     * @dev Event emitted at instanciation and when the owner changes it.
     * @param issuerAddress The address of the authorized issuer.
     */
    event ModifyIssuer(address issuerAddress);

    /**
     * @notice Error emitted when the given nonce is invalid (not the current one).
     * @param user The address of the potential recipient.
     * @param currentNonce The current nonce for this user address (and for a given schema).
     */
    error InvalidNonce(address user, uint256 currentNonce);

    /**
     * @notice Error emitted when the signature is not from the authorized issuer address.
     */
    error InvalidSignature();

    /**
     * @notice Initialize the verifier contract.
     * @dev The contractName and domainVersion are used by the EIP712Domain signature system.
     * @param contractName The name of the verifier contract.
     * @param domainVersion The version of the EIP712 domain.
     * @param issuerAddress The address of the authorized issuer.
     * @param attesterAddress The address of the authorized attester contract.
     * @param eip712domainTypehash The hash of the EIP712Domain.
     * @param attestationTypehash The hash of the attestation type.
     * @param multiAttestationTypehash The hash of the multi attestation type.
     * @param attestationRequestTypehash The hash of the attestation request type.
     * @param multiAttestationRequestTypehash The hash of the multi attestation request type.
     * @param attestationRequestDataTypehash The hash of the multi attestation request data type.
     * @param revocationTypehash The hash of the revocation type.
     * @param multiRevocationTypehash The hash of the multi revocation type.
     * @param revocationRequestTypehash The hash of the revocation request type.
     * @param multiRevocationRequestTypehash The hash of the multi revocation request type.
     * @param revocationRequestDataTypehash The hash of the multi revocation request data type.
     */
    function initializeVerifier(
        string memory contractName,
        string memory domainVersion,
        address issuerAddress,
        address attesterAddress,
        bytes32 eip712domainTypehash,
        bytes32 attestationTypehash,
        bytes32 multiAttestationTypehash,
        bytes32 attestationRequestTypehash,
        bytes32 multiAttestationRequestTypehash,
        bytes32 attestationRequestDataTypehash,
        bytes32 revocationTypehash,
        bytes32 multiRevocationTypehash,
        bytes32 revocationRequestTypehash,
        bytes32 multiRevocationRequestTypehash,
        bytes32 revocationRequestDataTypehash
    ) external;

    /**
     * @notice Function to update the authorized issuer.
     * @dev Sets the address of the authorized issuer.
     * @param issuerAddress The address of the authorized issuer.
     */
    function setIssuer(address issuerAddress) external;

    /**
     * @notice Function to verify and attest an attestation.
     * @dev Send the attestation to the attester contract if the signature is verified.
     * @param v The v component of the signature.
     * @param r The r component of the signature.
     * @param s The s component of the signature.
     * @param tierAttestationRequest The TierAttestationRequest to verify and attest.
     */
    function verifyAndAttest(
        uint8 v,
        bytes32 r,
        bytes32 s,
        TierAttestationRequest calldata tierAttestationRequest
    ) external payable returns (bytes32 uID);

    /**
     * @notice Function to verify and revoke an attestation.
     * @dev Send the revocation to the attester contract if the signature is verified.
     * @param v The v component of the signature.
     * @param r The r component of the signature.
     * @param s The s component of the signature.
     * @param tierRevocationRequest The TierAttestationRequest to verify and revoke.
     */
    function verifyAndRevoke(
        uint8 v,
        bytes32 r,
        bytes32 s,
        TierRevocationRequest calldata tierRevocationRequest
    ) external payable;

    /**
     * @notice Function to verify and attest several attestations.
     * @dev Send the attestations to the attester contract if the signature is verified.
     * @param v The v component of the signature.
     * @param r The r component of the signature.
     * @param s The s component of the signature.
     * @param tierMultiAttestationRequest The TierMultiAttestationRequest to verify and attest.
     */
    function multiVerifyAndAttest(
        uint8 v,
        bytes32 r,
        bytes32 s,
        TierMultiAttestationRequest calldata tierMultiAttestationRequest
    ) external payable returns (bytes32[] memory uIDs);

    /**
     * @notice Function to verify and revoke several attestations.
     * @dev Send the revocations to the attester contract if the signature is verified.
     * @param v The v component of the signature.
     * @param r The r component of the signature.
     * @param s The s component of the signature.
     * @param tierMultiRevocationRequest The TierMultiRevocationRequest to verify and revoke.
     */
    function multiVerifyAndRevoke(
        uint8 v,
        bytes32 r,
        bytes32 s,
        TierMultiRevocationRequest calldata tierMultiRevocationRequest
    ) external payable;

    /**
     * @notice Function to get the current nonce of a given recipient address and schema.
     * @dev Get the current nonce of a given recipient address and pass it into a new attestation.
     * @param recipientAddress The address of the recipient.
     * @param schemaUID The UID of the schema of attestation.
     * @return nonce The current nonce of the given recipient address and schema.
     */
    function getNonce(address recipientAddress, bytes32 schemaUID) external view returns (uint256 nonce);

    /**
     * @notice Function to get the EAS attestation unique identifier by the recipient and schema.
     * @dev The attestation unique identifier can be used to retrieve the full attestation from EAS.
     * @param recipientAddress The address of the recipient.
     * @param schemaUID The UID of the schema of attestation.
     * @return uID The unique identifier of the indexed attestation matching the given recipient and schema.
     */
    function getAttestationUID(
        address recipientAddress,
        bytes32 schemaUID
    ) external view returns (bytes32 uID);

    /**
     * @notice Function to get the EAS attestation unique identifier by the recipient, schema and nonce.
     * @dev The attestation unique identifier can be used to retrieve the full attestation from EAS.
     * @param recipientAddress The address of the recipient.
     * @param schemaUID The UID of the schema of attestation.
     * @param nonce The current nonce of the given recipient address and schema.
     * @return uID The unique identifier of the indexed attestation matching the given recipient, schema and nonce.
     */
    function getAttestationUIDByNonce(
        address recipientAddress,
        bytes32 schemaUID,
        uint256 nonce
    ) external view returns (bytes32 uID);
}