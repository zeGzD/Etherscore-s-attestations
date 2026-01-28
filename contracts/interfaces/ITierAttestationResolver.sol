// contracts/interfaces/ITierAttestationResolver.sol
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

/**
 * @title ITierAttestationResolver
 * @author Geoffrey Garcia
 * @notice Interface to resolve AES attestations.
 * @dev This contract checks whether the attestation is from a specific attester contract.
 */
interface ITierAttestationResolver {

    /**
     * @notice Event emitted when the global EAS contract is set.
     * @dev Event emitted at instanciation and when the owner changes it.
     * @param eas The address of the global EAS contract.
     */
    event ModifyEAS(address eas);

    /**
     * @notice Event emitted when the authorized attester contract is set.
     * @dev Event emitted at instanciation and when the owner changes it.
     * @param attesterAddress The address of the authorized attester contract.
     */
    event ModifyAttester(address attesterAddress);

    /**
     * @notice Withdraw all the ETH stored in the contract.
     * @dev Such withdrawal should only be called by the contract owner.
     */
    function withdrawAll() external;

    /**
     * @notice Initialize the resolver contract.
     * @dev Such initialization can be triggered by the constructor or a proxy.
     * @param easAddress The address of the global EAS contract.
     * @param attesterAddress The address of the authorized attester contract.
     */
    function initResolver(address easAddress, address attesterAddress) external;

    /**
     * @notice Function to update the global EAS contract.
     * @dev Sets the address of the EAS contract.
     * @param easAddress The address of the global EAS contract.
     */
    function setEAS(address easAddress) external;

    /**
     * @notice Function to update the authorized attester.
     * @dev Updates & store the authorized attester address.
     * @param attesterAddress The address of the authorized attester.
     */
    function setAttester(address attesterAddress) external;

    /**
     * @notice Function to retrieve the authorized attester.
     * @dev Return the authorized attester address.
     * @return attesterAddress The address of the authorized attester.
     */
    function getAttester() external view returns (address attesterAddress);
}