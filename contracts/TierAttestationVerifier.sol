// contracts/TierAttestationVerifier.sol
// SPDX-License-Identifier: MIT
pragma solidity 0.8.27;

import {Math} from "@openzeppelin/contracts/utils/math/Math.sol";
import {ECDSA} from "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {MessageHashUtils} from "@openzeppelin/contracts/utils/cryptography/MessageHashUtils.sol";
import {AOwnableInitializableContract} from "./abstracts/AOwnableInitializableContract.sol";
import {ITierAttestationVerifier} from "./interfaces/ITierAttestationVerifier.sol";
import {TierAttestationAttester} from "./TierAttestationAttester.sol";

/**
 * @title TierAttestationVerifier
 * @author Geoffrey Garcia
 * @notice Contract to verify AES attestations.
 * @dev This contract verifies the attestations before passing them to the attester contract.
 */
contract TierAttestationVerifier is ITierAttestationVerifier, AOwnableInitializableContract, ReentrancyGuard {

    // Storage of the verifier
    TierAttestationAttester internal _attesterContract;             // The instance of the attester contract
    address internal _issuerAddress;                                // The address of the issuer of the attestations
    mapping(
        address recipientAddress => mapping(
            bytes32 schemaUID => uint256 nonce
        )
    ) internal _nonces;                                             // The nonces for each recipient address
    mapping(
        address recipientAddress => mapping(
            bytes32 schemaUID => mapping(
                uint256 nonce => bytes32 attestationUID
            )
        )
    ) private _attestationsByRecipient;                             // The attestation UIDs for each recipient address

    // The hashes
    bytes32 internal _domainSeparator;
    bytes32 internal _attestationTypehash;
    bytes32 internal _multiAttestationTypehash;
    bytes32 internal _attestationRequestTypehash;
    bytes32 internal _multiAttestationRequestTypehash;
    bytes32 internal _attestationRequestDataTypehash;
    bytes32 internal _revocationTypehash;
    bytes32 internal _multiRevocationTypehash;
    bytes32 internal _revocationRequestTypehash;
    bytes32 internal _multiRevocationRequestTypehash;
    bytes32 internal _revocationRequestDataTypehash;

    /**
     * @notice Constructor of the contract.
     * @dev See {AOwnableInitializableContract-constructor}.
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
    constructor(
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
    ) {
        initializeVerifier(
            {
                contractName: contractName,
                domainVersion: domainVersion,
                issuerAddress: issuerAddress,
                attesterAddress: attesterAddress,
                eip712domainTypehash: eip712domainTypehash,
                attestationTypehash: attestationTypehash,
                multiAttestationTypehash: multiAttestationTypehash,
                attestationRequestTypehash: attestationRequestTypehash,
                multiAttestationRequestTypehash: multiAttestationRequestTypehash,
                attestationRequestDataTypehash: attestationRequestDataTypehash,
                revocationTypehash: revocationTypehash,
                multiRevocationTypehash: multiRevocationTypehash,
                revocationRequestTypehash: revocationRequestTypehash,
                multiRevocationRequestTypehash: multiRevocationRequestTypehash,
                revocationRequestDataTypehash: revocationRequestDataTypehash
            }
        );
    }

    /**
     * @dev See {ITierAttestationVerifier-setIssuer}.
     */
    function setIssuer(address issuerAddress) external override onlyOwner {
        _setIssuer(issuerAddress);
    }

    /**
     * @dev See {ITierAttestationVerifier-getNonce}.
     */
    function getNonce(address recipientAddress, bytes32 schemaUID) external view override returns (uint256 nonce) {
        return _nonces[recipientAddress][schemaUID];
    }

    /**
     * @dev See {ITierAttestationVerifier-getAttestationUID}.
     */
    function getAttestationUID(
        address recipientAddress,
        bytes32 schemaUID
    ) external view override returns (bytes32 uID) {
        return getAttestationUIDByNonce(recipientAddress, schemaUID, _nonces[recipientAddress][schemaUID]);
    }

    /**
     * @dev See {ITierAttestationVerifier-initializeVerifier}.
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
    ) public override initializer {
        _setIssuer(issuerAddress);
        _attesterContract = TierAttestationAttester(attesterAddress);

        uint256 chainId;
        assembly {
            chainId := chainid()
        }

        _domainSeparator = keccak256(
            abi.encode(
                eip712domainTypehash,
                keccak256(bytes(contractName)),
                keccak256(bytes(domainVersion)),
                chainId,
                address(this)
            )
        );

        _attestationTypehash = attestationTypehash;
        _multiAttestationTypehash = multiAttestationTypehash;
        _attestationRequestTypehash = attestationRequestTypehash;
        _multiAttestationRequestTypehash= multiAttestationRequestTypehash;
        _attestationRequestDataTypehash = attestationRequestDataTypehash;
        _revocationTypehash = revocationTypehash;
        _multiRevocationTypehash = multiRevocationTypehash;
        _revocationRequestTypehash = revocationRequestTypehash;
        _multiRevocationRequestTypehash = multiRevocationRequestTypehash;
        _revocationRequestDataTypehash = revocationRequestDataTypehash;
    }

    /**
     * @dev See {ITierAttestationVerifier-verifyAndAttest}.
     */
    function verifyAndAttest(
        uint8 v,
        bytes32 r,
        bytes32 s,
        TierAttestationRequest calldata tierAttestationRequest
    ) public payable override nonReentrant returns (bytes32 uID) {
        address recipientAddress = tierAttestationRequest.attestationRequest.data.recipient;
        bytes32 schemaUID = tierAttestationRequest.attestationRequest.schema;

        // Verifying the nonce
        if (tierAttestationRequest.nonce != _nonces[recipientAddress][schemaUID]) {
            revert InvalidNonce(recipientAddress, _nonces[recipientAddress][schemaUID]);
        }
        ++(_nonces[recipientAddress][schemaUID]);

        // Verifying the signer
        bytes32 digest = MessageHashUtils.toTypedDataHash(_domainSeparator, _hashAttestation(tierAttestationRequest));
        if (ECDSA.recover(digest, v, r, s) != _issuerAddress) {
            revert InvalidSignature();
        }

        // Refunding excesses
        if (msg.value > tierAttestationRequest.attestationRequest.data.value) {
            payable(_msgSender()).transfer(msg.value - tierAttestationRequest.attestationRequest.data.value);
        }

        // Requesting attestation
        uID = _attesterContract.submitAttestation{
            value: Math.min(tierAttestationRequest.attestationRequest.data.value, msg.value)
        }(tierAttestationRequest.attestationRequest);
        _attestationsByRecipient[recipientAddress][schemaUID][_nonces[recipientAddress][schemaUID]] = uID;
        return uID;
    }

    /**
     * @dev See {ITierAttestationVerifier-verifyAndRevoke}.
     */
    function verifyAndRevoke(
        uint8 v,
        bytes32 r,
        bytes32 s,
        TierRevocationRequest calldata tierRevocationRequest
    ) public payable override nonReentrant {
        address holderAddress = tierRevocationRequest.holder;
        bytes32 schemaUID = tierRevocationRequest.revocationRequest.schema;

        // Verifying the nonce
        if (tierRevocationRequest.nonce != _nonces[holderAddress][schemaUID]) {
            revert InvalidNonce(holderAddress, _nonces[holderAddress][schemaUID]);
        }

        // Verifying the signer
        bytes32 digest = MessageHashUtils.toTypedDataHash(_domainSeparator, _hashRevocation(tierRevocationRequest));
        if (ECDSA.recover(digest, v, r, s) != _issuerAddress) {
            revert InvalidSignature();
        }

        // Refunding excesses
        if (msg.value > tierRevocationRequest.revocationRequest.data.value) {
            payable(_msgSender()).transfer(msg.value - tierRevocationRequest.revocationRequest.data.value);
        }

        // Revoking attestation
        _attesterContract.revokeAttestation{
            value: Math.min(tierRevocationRequest.revocationRequest.data.value, msg.value)
        }(tierRevocationRequest.revocationRequest);
    }

    /**
     * @dev See {ITierAttestationVerifier-multiVerifyAndAttest}.
     */
    function multiVerifyAndAttest(
        uint8 v,
        bytes32 r,
        bytes32 s,
        TierMultiAttestationRequest calldata tierMultiAttestationRequest
    ) public payable override nonReentrant returns (bytes32[] memory uIDs) {
        address recipientAddress;
        uint256 totalValue;
        bytes32 schemaUID = tierMultiAttestationRequest.multiAttestationRequest.schema;

        for (uint8 i; i < tierMultiAttestationRequest.multiAttestationRequest.data.length; ++i) {
            recipientAddress = tierMultiAttestationRequest.multiAttestationRequest.data[i].recipient;

            // Verifying the nonce
            if (tierMultiAttestationRequest.nonces[i] != _nonces[recipientAddress][schemaUID]) {
                revert InvalidNonce(recipientAddress, _nonces[recipientAddress][schemaUID]);
            }
            ++(_nonces[recipientAddress][schemaUID]);

            totalValue += tierMultiAttestationRequest.multiAttestationRequest.data[i].value;
        }

        // Verifying the signer
        bytes32 digest = MessageHashUtils.toTypedDataHash(
            _domainSeparator,
            _hashAttestations(tierMultiAttestationRequest)
        );
        if (ECDSA.recover(digest, v, r, s) != _issuerAddress) {
            revert InvalidSignature();
        }

        // Refunding excesses
        if (msg.value > totalValue) {
            payable(_msgSender()).transfer(msg.value - totalValue);
        }

        // Requesting attestation
        uIDs = _attesterContract.submitAttestations{
            value: Math.min(totalValue, msg.value)
        }(tierMultiAttestationRequest.multiAttestationRequest);
        for (uint8 i; i < tierMultiAttestationRequest.multiAttestationRequest.data.length; ++i) {
            recipientAddress = tierMultiAttestationRequest.multiAttestationRequest.data[i].recipient;

            _attestationsByRecipient[recipientAddress][schemaUID][_nonces[recipientAddress][schemaUID]] = uIDs[i];
        }
        return uIDs;
    }

    /**
     * @dev See {ITierAttestationVerifier-multiVerifyAndRevoke}.
     */
    function multiVerifyAndRevoke(
        uint8 v,
        bytes32 r,
        bytes32 s,
        TierMultiRevocationRequest calldata tierMultiRevocationRequest
    ) public payable override nonReentrant {
        address holderAddress;
        uint256 totalValue;
        bytes32 schemaUID = tierMultiRevocationRequest.multiRevocationRequest.schema;

        for (uint8 i; i < tierMultiRevocationRequest.multiRevocationRequest.data.length; ++i) {
            holderAddress = tierMultiRevocationRequest.holders[i];

            // Verifying the nonce
            if (tierMultiRevocationRequest.nonces[i] != _nonces[holderAddress][schemaUID]) {
                revert InvalidNonce(holderAddress, _nonces[holderAddress][schemaUID]);
            }

            totalValue += tierMultiRevocationRequest.multiRevocationRequest.data[i].value;
        }

        // Verifying the signer
        bytes32 digest = MessageHashUtils.toTypedDataHash(
            _domainSeparator,
            _hashRevocations(tierMultiRevocationRequest)
        );
        if (ECDSA.recover(digest, v, r, s) != _issuerAddress) {
            revert InvalidSignature();
        }

        // Refunding excesses
        if (msg.value > totalValue) {
            payable(_msgSender()).transfer(msg.value - totalValue);
        }

        // Revoking attestation
        _attesterContract.revokeAttestations{
            value: Math.min(totalValue, msg.value)
        }(tierMultiRevocationRequest.multiRevocationRequest);
    }

    /**
     * @dev See {ITierAttestationVerifier-getAttestationUIDByNonce}.
     */
    function getAttestationUIDByNonce(
        address recipientAddress,
        bytes32 schemaUID,
        uint256 nonce
    ) public view override returns (bytes32 uID) {
        return _attestationsByRecipient[recipientAddress][schemaUID][nonce];
    }

    /**
     * @notice Internal function to update the authorized issuer.
     * @dev Emit the ModifyIssuer event if it succeeds.
     * @param issuerAddress The address of the authorized issuer.
     */
    function _setIssuer(address issuerAddress) internal {
        _issuerAddress = issuerAddress;

        emit ModifyIssuer(issuerAddress);
    }

    /**
     * @dev Creates a hash of an attestation.
     * @param tierAttestationRequest The TierAttestationRequest that will be hashed.
     * @return bytes32 The keccak256 hash of the TierAttestationRequest.
     */
    function _hashAttestation(
        TierAttestationRequest calldata tierAttestationRequest
    ) internal view returns (bytes32) {
        bytes32 attestationRequestDataHash = keccak256(
            abi.encode(
                _attestationRequestDataTypehash,
                tierAttestationRequest.attestationRequest.data.recipient,
                tierAttestationRequest.attestationRequest.data.expirationTime,
                tierAttestationRequest.attestationRequest.data.revocable,
                tierAttestationRequest.attestationRequest.data.refUID,
                keccak256(tierAttestationRequest.attestationRequest.data.data),
                tierAttestationRequest.attestationRequest.data.value
            )
        );

        bytes32 attestationRequestHash = keccak256(
            abi.encode(
                _attestationRequestTypehash,
                tierAttestationRequest.attestationRequest.schema,
                attestationRequestDataHash
            )
        );

        return keccak256(
            abi.encode(
                _attestationTypehash,
                tierAttestationRequest.nonce,
                attestationRequestHash
            )
        );
    }

    /**
     * @dev Creates a hash of several attestations.
     * @param tierMultiAttestationRequest The TierMultiAttestationRequest that will be hashed.
     * @return bytes32 The keccak256 hash of the TierMultiAttestationRequest.
     */
    function _hashAttestations(
        TierMultiAttestationRequest calldata tierMultiAttestationRequest
    ) internal view returns (bytes32) {
        bytes32[] memory attestationRequestDataHashes = new bytes32[](
            tierMultiAttestationRequest.multiAttestationRequest.data.length
        );

        for (uint8 i; i < tierMultiAttestationRequest.multiAttestationRequest.data.length; ++i) {
            attestationRequestDataHashes[i] = keccak256(
                abi.encode(
                    _attestationRequestDataTypehash,
                    tierMultiAttestationRequest.multiAttestationRequest.data[i].recipient,
                    tierMultiAttestationRequest.multiAttestationRequest.data[i].expirationTime,
                    tierMultiAttestationRequest.multiAttestationRequest.data[i].revocable,
                    tierMultiAttestationRequest.multiAttestationRequest.data[i].refUID,
                    keccak256(tierMultiAttestationRequest.multiAttestationRequest.data[i].data),
                    tierMultiAttestationRequest.multiAttestationRequest.data[i].value
                )
            );
        }

        bytes32 multiAttestationRequestHash = keccak256(
            abi.encode(
                _multiAttestationRequestTypehash,
                tierMultiAttestationRequest.multiAttestationRequest.schema,
                keccak256(abi.encodePacked(attestationRequestDataHashes))
            )
        );

        return keccak256(
            abi.encode(
                _multiAttestationTypehash,
                keccak256(abi.encodePacked(tierMultiAttestationRequest.nonces)),
                multiAttestationRequestHash
            )
        );
    }

    /**
     * @dev Creates a hash of a revocation.
     * @param tierRevocationRequest The TierRevocationRequest that will be hashed.
     * @return bytes32 The keccak256 hash of the TierRevocationRequest.
     */
    function _hashRevocation(
        TierRevocationRequest calldata tierRevocationRequest
    ) internal view returns (bytes32) {
        bytes32 revocationRequestDataHash = keccak256(
            abi.encode(
                _revocationRequestDataTypehash,
                tierRevocationRequest.revocationRequest.data.uid,
                tierRevocationRequest.revocationRequest.data.value
            )
        );

        bytes32 revocationRequestHash = keccak256(
            abi.encode(
                _revocationRequestTypehash,
                tierRevocationRequest.revocationRequest.schema,
                revocationRequestDataHash
            )
        );

        return keccak256(
            abi.encode(
                _revocationTypehash,
                tierRevocationRequest.nonce,
                tierRevocationRequest.holder,
                revocationRequestHash
            )
        );
    }

    /**
    * @dev Creates a hash of several revocations.
    * @param tierMultiRevocationRequest The TierMultiRevocationRequest that will be hashed.
    * @return bytes32 The keccak256 hash of the TierMultiRevocationRequest.
    */
    function _hashRevocations(
        TierMultiRevocationRequest calldata tierMultiRevocationRequest
    ) internal view returns (bytes32) {
        bytes32[] memory revocationRequestDataHashes = new bytes32[](
            tierMultiRevocationRequest.multiRevocationRequest.data.length
        );
        for (uint8 i; i < tierMultiRevocationRequest.multiRevocationRequest.data.length; ++i) {
            revocationRequestDataHashes[i] = keccak256(
                abi.encode(
                    _revocationRequestDataTypehash,
                    tierMultiRevocationRequest.multiRevocationRequest.data[i].uid,
                    tierMultiRevocationRequest.multiRevocationRequest.data[i].value
                )
            );
        }

        bytes32 revocationRequestHash = keccak256(
            abi.encode(
                _multiRevocationRequestTypehash,
                tierMultiRevocationRequest.multiRevocationRequest.schema,
                keccak256(abi.encodePacked(revocationRequestDataHashes))
            )
        );

        return keccak256(
            abi.encode(
                _multiRevocationTypehash,
                keccak256(abi.encodePacked(tierMultiRevocationRequest.nonces)),
                keccak256(abi.encodePacked(tierMultiRevocationRequest.holders)),
                revocationRequestHash
            )
        );
    }
}