// contracts/TierAttestationAttester.sol
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {
        IEAS,
        AttestationRequest,
        MultiAttestationRequest,
        RevocationRequest,
        MultiRevocationRequest
       } from "@ethereum-attestation-service/eas-contracts/contracts/IEAS.sol";
import {InvalidEAS} from "@ethereum-attestation-service/eas-contracts/contracts/Common.sol";
import {AOwnableInitializableContract} from "./abstracts/AOwnableInitializableContract.sol";
import {ITierAttestationAttester} from "./interfaces/ITierAttestationAttester.sol";

/**
 * @title TierAttestationAttester
 * @author Geoffrey Garcia
 * @notice Contract to request for AES attestations.
 * @dev This contract interacts with the global EAS contract.
 */
contract TierAttestationAttester is ITierAttestationAttester, AOwnableInitializableContract {

    // Storage of the resolver
    mapping(address => bool) internal _verifierAddresses;       // The allow-list of verifier contracts.
    IEAS internal _eas;                                         // The instance of the EAS contract.

    /**
     * @notice Constructor of the contract.
     * @dev See {AOwnableInitializableContract-constructor}.
     * @param easAddress The address of the global EAS contract.
     */
    constructor(address easAddress) {
        initAttester(easAddress);
    }

    /**
     * @dev See {ITierAttestationResolver-setEAS}.
     */
    function setEAS(address easAddress) external override onlyOwner {
        _setEAS(easAddress);
    }

    /**
     * @dev See {ITierAttestationAttester-addVerifier}.
     */
    function addVerifier(address verifierAddress) public override onlyOwner {
        // Checking if the verifier is not already allowed
        if(_verifierAddresses[verifierAddress]) {
            revert VerifierAlreadyAdded(verifierAddress);
        }

        _verifierAddresses[verifierAddress] = true;
        emit ModifyVerifier(verifierAddress, true);
    }

    /**
     * @dev See {ITierAttestationAttester-removeVerifier}.
     */
    function removeVerifier(address verifierAddress) public override onlyOwner {
        // Checking if the verifier is previously allowed
        if(!_verifierAddresses[verifierAddress]) {
            revert UnknownVerifier(verifierAddress);
        }

        _verifierAddresses[verifierAddress] = false;
        emit ModifyVerifier(verifierAddress, false);
    }

    /**
     * @dev See {ITierAttestationAttester-submitAttestation}.
     */
    function submitAttestation(
        AttestationRequest calldata attestationRequest
    ) public payable override returns (bytes32 uID) {
        _requireAuthorizedVerifier(_msgSender());

        return _eas.attest{ value: msg.value }(attestationRequest);
    }

    /**
     * @dev See {ITierAttestationAttester-revokeAttestation}.
     */
    function revokeAttestation(
        RevocationRequest calldata revocationRequest
    ) public payable override {
        _requireAuthorizedVerifier(_msgSender());

        _eas.revoke{ value: msg.value }(revocationRequest);
    }

    /**
     * @dev See {ITierAttestationAttester-submitAttestations}.
     */
    function submitAttestations(
        MultiAttestationRequest calldata multiAttestationRequest
    ) public payable override returns (bytes32[] memory uIDs) {
        _requireAuthorizedVerifier(_msgSender());

        MultiAttestationRequest[] memory multiRequests = new MultiAttestationRequest[](1);
        multiRequests[0] = multiAttestationRequest;

        return _eas.multiAttest{ value: msg.value }(multiRequests);
    }

    /**
     * @dev See {ITierAttestationAttester-revokeAttestations}.
     */
    function revokeAttestations(
        MultiRevocationRequest calldata multiRevocationRequest
    ) public payable override {
        _requireAuthorizedVerifier(_msgSender());

        MultiRevocationRequest[] memory multiRequests = new MultiRevocationRequest[](1);
        multiRequests[0] = multiRevocationRequest;

        _eas.multiRevoke{ value: msg.value }(multiRequests);
    }

    /**
     * @dev See {ITierAttestationAttester-initAttester}.
     */
    function initAttester(address easAddress) public override initializer {
        _setEAS(easAddress);
    }

    /**
     * @notice Internal function to update the global EAS contract.
     * @dev Emit the ModifyEAS event if it succeeds.
     * @param easAddress The address of the global EAS contract.
     */
    function _setEAS(address easAddress) internal {
        if (easAddress == address(0)) {
            revert InvalidEAS();
        }

        _eas = IEAS(easAddress);
        emit ModifyEAS(easAddress);
    }

    /**
     * @notice Evaluate if the verifier is authorized.
     * @dev If the constraints are not met the transaction will be reverted.
     * @param verifierAddress The supposed address of the verifier.
     */
    function _requireAuthorizedVerifier(address verifierAddress) internal view {
        // Checking if the verifier is allowed
        if(!_verifierAddresses[verifierAddress]) {
            revert UnauthorizedVerifier(verifierAddress);
        }
    }
}