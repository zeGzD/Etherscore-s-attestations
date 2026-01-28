// contracts/abstracts/AOwnableInitializableContract.sol
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {Initializable} from "@openzeppelin/contracts/proxy/utils/Initializable.sol";

/**
 * @title AOwnableInitializableContract
 * @author Geoffrey Garcia
 * @notice Abstract contract to implement in order to create ownable and initializable contracts.
 * @dev The AOwnableInitializableContract contract provides only a constructor.
 */
abstract contract AOwnableInitializableContract is Ownable, Initializable {

    /**
     * @notice Instanciate the contract.
     * @dev See {Initializable-constructor} and {Ownable-constructor}.
     */
    constructor() Ownable(_msgSender()) {
    }
}