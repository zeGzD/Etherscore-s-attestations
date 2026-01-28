// contracts/interfaces/IContractProxy.sol
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

/**
 * @title IContractProxy
 * @author Geoffrey Garcia
 * @notice Interface to use for proxies.
 * @dev The Interface functions that instanciate proxies.
 */
interface IContractProxy {

    /**
     * @notice Retrieve the address of the proxy admin.
     * @dev The address of the admin is the only one allowed to manage the proxy.
     * @return adminAddress The address of the proxy admin.
     */
    function getAdmin() external view returns (address adminAddress);

    /**
     * @notice Retrieve the address of the proxy implementation.
     * @dev The address of the admin should be the only one allowed to call this function.
     * @return implementationAddress The address of the proxy implementation.
     */
    function getImplementation() external view returns (address implementationAddress);
}