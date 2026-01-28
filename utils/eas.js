const { ethers } = require('hardhat');
const {
        EAS,
        SchemaRegistry,
        SchemaEncoder,
        ZERO_BYTES32,
        NO_EXPIRATION
      } = require('@ethereum-attestation-service/eas-sdk');

let EAS_ADDRESS = ethers.ZeroAddress;
let SCHEMAREGISTRY_ADDRESS = ethers.ZeroAddress;

let TIER_ATTESTATION_DOMAIN = {
    name: "",
    version: "0",
    chainId: 0,
    verifyingContract: ethers.ZeroAddress,
};

let TIER_ATTESTATION_TYPES = {
    AttestationRequestData: [
        { name: "recipient", type: "address" },
        { name: "expirationTime", type: "uint64" },
        { name: "revocable", type: "bool" },
        { name: "refUID", type: "bytes32" },
        { name: "data", type: "bytes" },
        { name: "value", type: "uint256" },
    ],
    AttestationRequest: [
        { name: "schema", type: "bytes32" },
        { name: "data", type: "AttestationRequestData" },
    ],
    TierAttestationRequest: [
        { name: "nonce", type: "uint256" },
        { name: "attestationRequest", type: "AttestationRequest" }
    ]
};

let TIER_MULTI_ATTESTATION_TYPES = {
    AttestationRequestData: [
        { name: "recipient", type: "address" },
        { name: "expirationTime", type: "uint64" },
        { name: "revocable", type: "bool" },
        { name: "refUID", type: "bytes32" },
        { name: "data", type: "bytes" },
        { name: "value", type: "uint256" },
    ],
    MultiAttestationRequest: [
        { name: "schema", type: "bytes32" },
        { name: "data", type: "AttestationRequestData[]" },
    ],
    TierMultiAttestationRequest: [
        { name: "nonces", type: "uint256[]" },
        { name: "multiAttestationRequest", type: "MultiAttestationRequest" }
    ]
};

let TIER_REVOCATION_TYPES = {
    RevocationRequestData: [
        { name: "uid", type: "bytes32" },
        { name: "value", type: "uint256" },
    ],
    RevocationRequest: [
        { name: "schema", type: "bytes32" },
        { name: "data", type: "RevocationRequestData" },
    ],
    TierRevocationRequest: [
        { name: "nonce", type: "uint256" },
        { name: "holder", type: "address" },
        { name: "revocationRequest", type: "RevocationRequest" }
    ]
};

let TIER_MULTI_REVOCATION_TYPES = {
    RevocationRequestData: [
        { name: "uid", type: "bytes32" },
        { name: "value", type: "uint256" },
    ],
    MultiRevocationRequest: [
        { name: "schema", type: "bytes32" },
        { name: "data", type: "RevocationRequestData[]" },
    ],
    TierMultiRevocationRequest: [
        { name: "nonces", type: "uint256[]" },
        { name: "holders", type: "address[]" },
        { name: "multiRevocationRequest", type: "MultiRevocationRequest" }
    ]
};

let SCHEMA_ENCODER;

function initDomain(name, version, chainId, verifyingContract) {
    TIER_ATTESTATION_DOMAIN.name = name;
    TIER_ATTESTATION_DOMAIN.version = version;
    TIER_ATTESTATION_DOMAIN.chainId = chainId;
    TIER_ATTESTATION_DOMAIN.verifyingContract = verifyingContract;
}

function initEASContracts(easAddress, schemaRegistryAddress) {
    EAS_ADDRESS = easAddress;
    SCHEMAREGISTRY_ADDRESS = schemaRegistryAddress;
}

function initSchema(schema) {
    SCHEMA_ENCODER = new SchemaEncoder(schema);
}

async function registerSchema (data, signer) {
    const dataJSON = JSON.parse(data);
    
    // Initialize the sdk with the address of the Schema contract address
    const schemaRegistry = new SchemaRegistry(SCHEMAREGISTRY_ADDRESS);
    // console.log(SCHEMAREGISTRY_ADDRESS)
    // Connects an ethers style provider/signingProvider to perform read/write functions.
    schemaRegistry.connect(signer);

    const transaction = await schemaRegistry.register({
        ...dataJSON
    });

    return await transaction.wait();
}

async function getSchema (schemaUID, signer) {
    // Initialize the sdk with the address of the Schema contract address
    const schemaRegistry = new SchemaRegistry(SCHEMAREGISTRY_ADDRESS);

    // Connects an ethers style provider/signingProvider to perform read/write functions.
    schemaRegistry.connect(signer);

    const schemaRecord = await schemaRegistry.getSchema({ uid: schemaUID});

    return schemaRecord;
}

async function createOnchainAttestation (schemaUID, data, metadata, signer) {
    const metadataJSON = JSON.parse(metadata);
        
    // Initialize the sdk with the address of the EAS Schema contract address
    const eas = new EAS(EAS_ADDRESS);

    // Connects an ethers style provider/signingProvider to perform read/write functions.
    eas.connect(signer);

    // Geting back the schema
    const schemaRecord = await getSchema(schemaUID, signer);

    const schemaEncoder = new SchemaEncoder(schemaRecord.schema);
    const encodedData = schemaEncoder.encodeData(JSON.parse(data));

    const transaction = await eas.attest({
        schema: schemaUID,
        data: {
            ...metadataJSON,
            data: encodedData,
        },
    });

    const newAttestationUID = await transaction.wait();

    return newAttestationUID;
}

function encodeData(data) {
    let formattedData = [];
    for(item of SCHEMA_ENCODER.schema) {
        if (Array.isArray(data[item.name])) {
            let values = [];
            for(value of data[item.name]) {
                if (typeof value === 'string')
                    values.push('\"' + value + '\"');
                else
                    values.push(value);
            }

            formattedData.push(JSON.parse('{ "name": "' + item.name + '", "value": [' + values + '], "type": "' + item.type + '" }'));
        } else {
            formattedData.push(JSON.parse('{ "name": "' + item.name + '", "value": "' + data[item.name] + '", "type": "' + item.type + '" }'));
        }
    }
    return SCHEMA_ENCODER.encodeData(formattedData);
};

function decodeData(data) {
    let formattedData = {};
    for(item of SCHEMA_ENCODER.decodeData(data)) {
        if (Array.isArray(item.value.value)) {
            let values = [];
            for(value of item.value.value) {
                if (typeof value === 'string')
                    values.push('\"' + value + '\"');
                else
                    values.push(value);
            }
            formattedData = {...formattedData, ...JSON.parse('{ "' + item.name + '": [' + values + '] }')};
        } else {
            if (typeof item.value.value === 'string')
                formattedData = {...formattedData, ...JSON.parse('{ "' + item.name + '": "' + item.value.value + '" }')};
            else
                formattedData = {...formattedData, ...JSON.parse('{ "' + item.name + '": ' + item.value.value + ' }')};
        }
    }

    return formattedData;
};

async function signData(data, types, signer) {
    return await signer.signTypedData(
        TIER_ATTESTATION_DOMAIN,
        types,
        data
    );
}

function verifyData(data, types, signature) {
    return ethers.verifyTypedData(
        TIER_ATTESTATION_DOMAIN,
        types,
        data,
        signature
    );
}

function getSignatureValues(signature) {
    return ethers.Signature.from(signature);
}

module.exports = {
    ZERO_BYTES32,
    NO_EXPIRATION,
    TIER_ATTESTATION_TYPES,
    TIER_MULTI_ATTESTATION_TYPES,
    TIER_REVOCATION_TYPES,
    TIER_MULTI_REVOCATION_TYPES,
    initDomain,
    initEASContracts,
    initSchema,
    registerSchema,
    createOnchainAttestation,
    encodeData,
    decodeData,
    signData,
    verifyData,
    getSignatureValues,
};
