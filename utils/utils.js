const { ethers } = require('hardhat');
const { unionBy } = require('lodash/array');
const fs = require('fs');

/**
 * Merge abis.
 * - remove duplicates by object key: 'name'.
 * - on duplicates keep object of proxyArray.
 * - inject remaining objects that haven't a key: 'name'.
 */
function mergeAbis(targetArray, proxyArray) {
    flag = 'name';
    remains = proxyArray.filter((obj) => !(flag in obj) && obj.type != 'constructor');
    // return Object.assign([], unionBy(targetArray, proxyArray, flag), remains);
    return [...unionBy(targetArray, proxyArray, flag), ...remains];
}

function linkLibrary(bytecode, libraries = {}) {
    let linkedBytecode = bytecode;
    for (const [name, address] of Object.entries(libraries)) {
        const placeholder = `__\$${ethers.solidityPackedKeccak256(['string'], ['contracts/libraries/'+name+'.sol:'+name]).slice(2, 36)}\$__`;
        const formattedAddress = ethers.getAddress(address).toLowerCase().replace('0x', '');
        if (linkedBytecode.indexOf(placeholder) === -1) {
            throw new Error(`Unable to find placeholder for library ${name}`);
        }
        while (linkedBytecode.indexOf(placeholder) !== -1) {
            linkedBytecode = linkedBytecode.replace(placeholder, formattedAddress);
        }
    }
    return linkedBytecode
}

/**
 * @param {array} factoriesNames - array of strings containing the factories names.
 * @returns {Promise<ethers.ContractFactory[]>} factory - the contract factory.
 */
async function contractFactories(factoriesNames) {
    const factories = [];
    for (const factoryName of factoriesNames) {
        factories.push(await ethers.getContractFactory(factoryName));
    }
    return factories;
}

/**
 * @param {ethers.ContractFactory} factory - the contract factory.
 * @param {array} params - array of arguments for the deployement(constructor).
 * @param {*} abiParams - unsed yet.
 * @returns {ethers.Contract} - returns contract instance.
 */
async function contractDeployment(contractName, factory, params = [], abiParams) {
    let contract = await factory.deploy(...params);
    await contract.waitForDeployment();

    let receipt = await contract.deploymentTransaction().wait();

    // Identifying ProxyAdmin
    let proxyEvent = receipt.logs.find(
        event => { if(event.fragment !== undefined) return event.fragment.name === 'AdminChanged';});
    if(proxyEvent !== undefined) {
        [oldAdmin, newAdmin] = proxyEvent.args;
        await contractBackup(contractName+'Admin', newAdmin);
        // console.log("ProxyAdmin =====>", contractName);
        // if(contractName === 'BadgeTokenFactoryProxy') {
        //     console.log(receipt.logs);
        // }
    }

    // Identifying TokenIDFactory
    let iDFactoryEvent = receipt.logs.find(
        event => { if(event.fragment !== undefined) return event.fragment.name === 'NewTokenIDFactory';});
    if(iDFactoryEvent !== undefined) {
        [tokenFactoryAddress, tokenTokenIDFactoryAddress, tokenName, tokenSymbol] = iDFactoryEvent.args;
        await contractBackup(contractName+'_TokenIDFactory', tokenTokenIDFactoryAddress);
        // console.log("TokenID ========>", contractName);
    }

    await contractBackup(contractName, await contract.getAddress());
    await writeVerifyCommand(await contract.getAddress(), params);

    return abiParams && abiParams.length ? contractAbiUpdate([await contract.getAddress(), ...abiParams]) : contract;
}

function contractAbiUpdate(params) {
    return new ethers.Contract(...params);
}

async function contractLoad() {
    const fileLocation = './address.json';
    const json = await fs.promises.readFile(fileLocation, 'binary');
    return JSON.parse(Buffer.from(json).toString());
}

async function contractBackup(name, address) {
    const fileLocation = './address.json';
    const flag = /Factory|Factories/gi;
    let line = {};
    name = name.replace(flag, '');
    try {
        // file exists
        line = await contractLoad();
    } catch {} //file not exists yet
    line[name] = address;
    await fs.promises.writeFile(fileLocation, JSON.stringify(line, null, 4), { flag: 'w' });
    // console.log('    ', name, ':', address);
}

async function initVerifyCommand() {
    const fileLocation = './verify.txt';
    await fs.promises.writeFile(fileLocation, "");
}

async function writeVerifyCommand(address, params) {
    const fileLocation = './verify.txt';
    let line = "npx hardhat verify --network " + network.name + " " + address + " " + params.join(' ') + "\n";
    await fs.promises.appendFile(fileLocation, line);
}

module.exports = {
    mergeAbis,
    linkLibrary,
    contractFactories,
    contractDeployment,
    contractLoad,
    contractBackup,
    initVerifyCommand
};
