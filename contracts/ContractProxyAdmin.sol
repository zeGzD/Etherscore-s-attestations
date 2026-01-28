// contracts/ContractProxyAdmin.sol
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {ProxyAdmin} from "@openzeppelin/contracts/proxy/transparent/ProxyAdmin.sol";

/**
 * @title ContractProxyAdmin
 * @author Geoffrey Garcia
 * @notice Initializes a proxy admin.
 * @dev This is an auxiliary contract meant to be assigned as the admin.
 */
contract ContractProxyAdmin is ProxyAdmin {

    /**
     * @dev See {ProxyAdmin-constructor}.
     */
    constructor() ProxyAdmin(_msgSender()) {
    }
}
