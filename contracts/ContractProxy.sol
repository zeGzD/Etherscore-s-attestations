// contracts/ContractProxy.sol
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {TransparentUpgradeableProxy} from "@openzeppelin/contracts/proxy/transparent/TransparentUpgradeableProxy.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {ERC1967Utils} from "@openzeppelin/contracts/proxy/ERC1967/ERC1967Utils.sol";
import {IContractProxy} from "./interfaces/IContractProxy.sol";

/**
 * @title ContractProxy
 * @author Geoffrey Garcia
 * @notice Initializes an upgradeable proxy.
 * @dev This contract overrides a proxy that is upgradeable by an admin to make it ownable.
 */
contract ContractProxy is IContractProxy, TransparentUpgradeableProxy, Ownable {

    /**
     * @dev See {TransparentUpgradeableProxy-constructor}.
     */
    constructor(
        address logic,
        address proxyAdmin,
        bytes memory data
    ) payable Ownable(_msgSender()) TransparentUpgradeableProxy(logic, proxyAdmin, data) {
    }

    // /**
    //  * @dev Fallback function that delegates calls to the address returned by `_implementation()`.
    //  * Will run if call data is empty.
    //  */
    // receive() external payable {
    //     _fallback();
    // }

    /**
     * @notice Function to get the current admin address.
     * @dev Get the current admin address.
     * @return adminAddress The current admin address.
     */
    function getAdmin() external override view returns (address adminAddress) {
        return ERC1967Utils.getAdmin();
    }

    /**
     * @notice Function to get the current implementation address.
     * @dev Get the current implementation address if called by the proxy owner.
     * @return implementationAddress The current implementation address.
     */
    function getImplementation() external override view onlyOwner returns (address implementationAddress) {
        return ERC1967Utils.getImplementation();
    }
}