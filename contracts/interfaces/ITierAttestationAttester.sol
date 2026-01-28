// contracts/interfaces/ITierAttestationAttester.sol
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {
        AttestationRequest,
        MultiAttestationRequest,
        RevocationRequest,
        MultiRevocationRequest
       } from "@ethereum-attestation-service/eas-contracts/contracts/IEAS.sol";

/**
 * @title ITierAttestationAttester
 * @author Geoffrey Garcia
 * @notice Interface to request for AES attestations.
 * @dev This contract interacts with the global EAS contract.
 */
interface ITierAttestationAttester {

    /**
     * @notice Event emitted when the global EAS contract is set.
     * @dev Event emitted at instanciation and when the owner changes it.
     * @param eas The address of the global EAS contract.
     */
    event ModifyEAS(address eas);

    /**
     * @notice Event emitted when a verifier is moved in/out the allow-list.
     * @dev Event emitted when the owner changes it.
     * @param verifier The address of the verifier contract.
     * @param status The status of the verifier (true -> approved; false -> refused).
     */
    event ModifyVerifier(address verifier, bool status);

    /**
     * @notice Error emitted when an already allowed verifier is attempted to be allowed again.
     * @param verifier The already allowed address of the verifier contract.
     */
    error VerifierAlreadyAdded(address verifier);

    /**
     * @notice Error emitted when an unknown verifier is attempted to be unallowed.
     * @param verifier The unknown address of the potential verifier contract.
     */
    error UnknownVerifier(address verifier);

    /**
     * @notice Error emitted when verifier-restricted functions are attempted to be called by an unallowed address.
     * @param verifier The unallowed address of the potential verifier contract.
     */
    error UnauthorizedVerifier(address verifier);

    /**
     * @notice Initialize the attester contract.
     * @dev Such initialization can be triggered by the constructor or a proxy.
     * @param easAddress The address of the global EAS contract.
     */
    function initAttester(address easAddress) external;

    /**
     * @notice Function to update the global EAS contract.
     * @dev Sets the address of the EAS contract.
     * @param easAddress The address of the global EAS contract.
     */
    function setEAS(address easAddress) external;

    /**
     * @notice Function to add an authorized attester.
     * @dev Adds a verifier to the allow-list.
     * @param verifierAddress The address of the verifier to add.
     */
    function addVerifier(address verifierAddress) external;

    /**
     * @notice Function to remove an authorized attester.
     * @dev Removes a verifier from the allow-list.
     * @param verifierAddress The address of the verifier to remove.
     */
    function removeVerifier(address verifierAddress) external;

    /**
     * @notice Function to submit attestation.
     * @dev Adds EtherScore's tier related information for the user.
     * @param attestationRequest The structures containing the information of the attestation.
     * @return uID The UID of the new attestation.
     */
    function submitAttestation(
        AttestationRequest calldata attestationRequest
    ) external payable returns (bytes32 uID);

    /**
     * @notice Function to revoke attestation.
     * @dev Revoke attestation by schema and uid
     * @param revocationRequest The structures containing the attestation to revoke.
     */
    function revokeAttestation(
        RevocationRequest calldata revocationRequest
    ) external payable;

    /**
     * @notice Function to submit several attestations.
     * @dev Adds EtherScore's tiers related information for the users.
     * @param multiAttestationRequest The structures containing the information of the attestations.
     * @return uIDs The UIDs of the new attestations.
     */
    function submitAttestations(
        MultiAttestationRequest calldata multiAttestationRequest
    ) external payable returns (bytes32[] memory uIDs);

    /**
     * @notice Function to revoke several attestations.
     * @dev Revoke attestations by schema and uids
     * @param multiRevocationRequest The structures containing the attestations to revoke.
     */
    function revokeAttestations(
        MultiRevocationRequest calldata multiRevocationRequest
    ) external payable;
}