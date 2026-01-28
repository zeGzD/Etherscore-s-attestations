// contracts/TierAttestationResolver.sol
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {ISchemaResolver} from "@ethereum-attestation-service/eas-contracts/contracts/resolver/ISchemaResolver.sol";
import {IEAS, Attestation} from "@ethereum-attestation-service/eas-contracts/contracts/IEAS.sol";
import {
        AccessDenied,
        InvalidEAS,
        InvalidLength
       } from "@ethereum-attestation-service/eas-contracts/contracts/Common.sol";
import {Semver} from "@ethereum-attestation-service/eas-contracts/contracts/Semver.sol";
import {AOwnableInitializableContract} from "./abstracts/AOwnableInitializableContract.sol";
import {ITierAttestationResolver} from "./interfaces/ITierAttestationResolver.sol";

/**
 * @title TierAttestationResolver
 * @author Geoffrey Garcia
 * @notice Contract to resolve AES attestations.
 * @dev This contract checks whether the attestation is from a specific attester contract.
 */
contract TierAttestationResolver is ITierAttestationResolver, AOwnableInitializableContract, ISchemaResolver, Semver {

    // Storage of the resolver
    address internal _attesterAddress;           // The address of the attester contract
    IEAS internal _eas;                          // The instance of the EAS contract

    /**
     * @notice Constructor of the contract.
     * @dev See {Semver-constructor} and {AOwnableInitializableContract-constructor}.
     * @param easAddress The address of the global EAS contract.
     * @param attesterAddress The address of initial attester contract.
     */
    constructor(address easAddress, address attesterAddress) Semver(1, 3, 0) payable {
        initResolver(easAddress, attesterAddress);
    }

    /**
     * @dev See {ITierAttestationResolver-withdrawAll}.
     */
    function withdrawAll() external onlyOwner override {
        payable(_msgSender()).transfer(address(this).balance);
    }

    /**
     * @dev See {ITierAttestationResolver-setEAS}.
     */
    function setEAS(address easAddress) external override onlyOwner {
        _setEAS(easAddress);
    }

    /**
     * @dev See {ITierAttestationResolver-setAttester}.
     */
    function setAttester(address attesterAddress) external override onlyOwner {
        _setAttester(attesterAddress);
    }

    /**
     * @dev See {ISchemaResolver-attest}.
     */
    function attest(Attestation calldata attestation) external payable override returns (bool) {
        _onlyEAS();
        // Checking if the attester is allowed
        return (attestation.attester == _attesterAddress);
    }

    /**
     * @dev See {ISchemaResolver-multiAttest}.
     */
    function multiAttest(
        Attestation[] calldata attestations,
        uint256[] calldata values
    ) external payable override returns (bool) {
        _onlyEAS();
        uint256 length = attestations.length;

        // Checking if all attestations are accompanied by payment 
        if (length != values.length) {
            revert InvalidLength();
        }

        uint256 remainingValue = msg.value;
        for (uint256 i; i < length; ++i) {
            uint256 value = values[i];
            // Checking if the attester is allowed
            if (!(attestations[i].attester == _attesterAddress)) {
                return false;
            }

            unchecked {
                remainingValue -= value;
            }
        }

        return true;
    }

    /**
     * @dev See {ISchemaResolver-revoke}.
     */
    function revoke(Attestation calldata attestation) external payable override returns (bool) {
        _onlyEAS();
        // Checking if the attester is allowed
        return (attestation.attester == _attesterAddress);
    }

    /**
     * @dev See {ISchemaResolver-multiRevoke}.
     */
    function multiRevoke(
        Attestation[] calldata attestations,
        uint256[] calldata values
    ) external payable override returns (bool) {
        _onlyEAS();
        uint256 length = attestations.length;

        // Checking if all attestations are accompanied by payment 
        if (length != values.length) {
            revert InvalidLength();
        }

        uint256 remainingValue = msg.value;
        for (uint256 i; i < length; ++i) {
            uint256 value = values[i];
            // Checking if the attester is allowed
            if (!(attestations[i].attester == _attesterAddress)) {
                return false;
            }

            unchecked {
                remainingValue -= value;
            }
        }

        return true;
    }

    /**
     * @dev See {ITierAttestationResolver-getAttester}.
     */
    function getAttester() external view override onlyOwner returns (address attesterAddress) {
        return _attesterAddress;
    }

    /**
     * @dev See {ISchemaResolver-isPayable}.
     */
    function isPayable() external pure override returns (bool) {
        return true;
    }

    /**
     * @dev See {ITierAttestationResolver-initResolver}.
     */
    function initResolver(address easAddress, address attesterAddress) public override initializer {
        _setEAS(easAddress);
        _setAttester(attesterAddress);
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
     * @notice Internal function to update the attester contract.
     * @dev Emit the ModifyAttester event if it succeeds.
     * @param attesterAddress The address of the attester contract.
     */
    function _setAttester(address attesterAddress) internal {
        _attesterAddress = attesterAddress;

        emit ModifyAttester(attesterAddress);
    }

    /**
     * @notice Ensures that only the EAS global contract can make this call.
     * @dev If the condition is not met the transaction will be reverted.
     */
    function _onlyEAS() internal view {
        if (_msgSender() != address(_eas)) {
            revert AccessDenied();
        }
    }
}