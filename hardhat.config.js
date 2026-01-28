const { HardhatUserConfig, extendEnvironment } = require('hardhat/config');
const { JsonRpcProvider } = require('@ethersproject/providers');
require('solidity-docgen');
require('@openzeppelin/hardhat-upgrades');
require('@nomicfoundation/hardhat-chai-matchers');
require('@nomicfoundation/hardhat-network-helpers');
require('@nomicfoundation/hardhat-verify');
require('solidity-coverage');
require('hardhat-contract-sizer');
require('hardhat-gas-reporter');
require('dotenv').config();

const LOCAL_WALLET_PRIVATE_KEY_ADDR0 = '0x4f3edf983ac636a65a842ce7c78d9aa706d3b113bce9c46f30d7d21715b23b1d';
const LOCAL_WALLET_PRIVATE_KEY_ADDR1 = '0x6cbed15c793ce57650b9877cf6fa156fbef513c4e6134f022a85b1ffdd59b2a1';
const LOCAL_WALLET_PRIVATE_KEY_ADDR2 = '0x6370fd033278c143179d81c5526140625662b8daa446c22ee2d73db3707e620c';
const LOCAL_WALLET_PRIVATE_KEY_ADDR3 = '0x646f1ce2fdad0e6deeeb5c7e8e5543bdde65e86029e2fd9fc169899c440a7913';
const LOCAL_WALLET_PRIVATE_KEY_ADDR4 = '0xadd53f9a7e588d003326d1cbf9e4a43c061aadd9bc938c843a79e7b4fd2ad743';
const LOCAL_WALLET_PRIVATE_KEY_ADDR5 = '0x395df67f0c2d2d9fe1ad08d1bc8b6627011959b79c53d7dd6a3536a33ab8a4fd';
const LOCAL_WALLET_PRIVATE_KEY_ADDR6 = '0xe485d098507f54e7733a205420dfddbe58db035fa577fc294ebd14db90767a52';
const LOCAL_WALLET_PRIVATE_KEY_ADDR7 = '0xa453611d9419d0e56f499079478fd72c37b251a94bfde4d19872c44cf65386e3';
const LOCAL_WALLET_PRIVATE_KEY_ADDR8 = '0x829e924fdf021ba3dbbc4225edfece9aca04b929d6e75613329ca6f1d31c0bb4';
const LOCAL_WALLET_PRIVATE_KEY_ADDR9 = '0xb0057716d5917badaf911b193b12b910811c1497b5bada8d7711f758981c3773';

const SHARED_WALLET_PRIVATE_KEY_ADDR0 = '0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80';
const SHARED_WALLET_PRIVATE_KEY_ADDR1 = '0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d';
const SHARED_WALLET_PRIVATE_KEY_ADDR2 = '0x5de4111afa1a4b94908f83103eb1f1706367c2e68ca870fc3fb9a804cdab365a';
const SHARED_WALLET_PRIVATE_KEY_ADDR3 = '0x7c852118294e51e653712a81e05800f419141751be58f605c371e15141b007a6';
const SHARED_WALLET_PRIVATE_KEY_ADDR4 = '0x47e179ec197488593b187f80a00eb0da91f1b9d0b13f8733639f19c30a34926a';
const SHARED_WALLET_PRIVATE_KEY_ADDR5 = '0x8b3a350cf5c34c9194ca85829a2df0ec3153be0318b5e2d3348e872092edffba';
const SHARED_WALLET_PRIVATE_KEY_ADDR6 = '0x92db14e403b83dfe3df233f83dfa3a0d7096f21ca9b0d6d6b8d88b2b4ec1564e';
const SHARED_WALLET_PRIVATE_KEY_ADDR7 = '0x4bbbf85ce3377467afe5d46f804f221813b2bb87f24d81f60f1fcdbf7cbf4356';
const SHARED_WALLET_PRIVATE_KEY_ADDR8 = '0xdbda1821b80551c9d65939329250298aa3472ba22feea921c0cf5d620ea67b97';
const SHARED_WALLET_PRIVATE_KEY_ADDR9 = '0x2a871d0798f97d79848a013d4936a73bf4cc922c825d33c1cf7073dff6d409c6';

const config = {
  solidity: {
    compilers: [
      {
        version: '0.8.28',
        settings: {
          viaIR: true,
          optimizer: {
            enabled: true,
            runs: 800,
            details: {
              deduplicate: true,
              yul: true,
            },
          },
        },
      },
      {
        version: '0.8.27',
        settings: {
          viaIR: true,
          optimizer: {
            enabled: true,
            runs: 800,
            details: {
              deduplicate: true,
              yul: true,
            },
          },
        },
      },
      {
        version: '0.8.19',
        settings: {
          viaIR: true,
          optimizer: {
            enabled: true,
            runs: 800,
            details: {
              deduplicate: true,
              yul: true,
            },
          },
        },
      },
    ],
  },
  defaultNetwork: 'hardhat',
  networks: {
    hardhat: {
      /* Workaround for a Metamask configuration issue */
      chainId: 1337,
      gas: 30000000,
      blockGasLimit: 0x1fffffffffffff,
      initialBaseFeePerGas: 20000000000,
      gasPrice: 'auto',
      mining: {
        auto: false,
        interval: 1000,
      },
    },
    local_hardhat_node: {
      url: `http://127.0.0.1:8545`,
      chainId: 1337,
      accounts: [
        `${SHARED_WALLET_PRIVATE_KEY_ADDR0}`,
        `${SHARED_WALLET_PRIVATE_KEY_ADDR1}`,
        `${SHARED_WALLET_PRIVATE_KEY_ADDR2}`,
        `${SHARED_WALLET_PRIVATE_KEY_ADDR3}`,
        `${SHARED_WALLET_PRIVATE_KEY_ADDR4}`,
        `${SHARED_WALLET_PRIVATE_KEY_ADDR5}`,
        `${SHARED_WALLET_PRIVATE_KEY_ADDR6}`,
        `${SHARED_WALLET_PRIVATE_KEY_ADDR7}`,
        `${SHARED_WALLET_PRIVATE_KEY_ADDR8}`,
        `${SHARED_WALLET_PRIVATE_KEY_ADDR9}`,
      ],
    },
    localhost: {
      url: `http://localhost:8545`,
      chainId: 1337,
      accounts: [
        `${LOCAL_WALLET_PRIVATE_KEY_ADDR0}`,
        `${LOCAL_WALLET_PRIVATE_KEY_ADDR1}`,
        `${LOCAL_WALLET_PRIVATE_KEY_ADDR2}`,
        `${LOCAL_WALLET_PRIVATE_KEY_ADDR3}`,
        `${LOCAL_WALLET_PRIVATE_KEY_ADDR4}`,
        `${LOCAL_WALLET_PRIVATE_KEY_ADDR5}`,
        `${LOCAL_WALLET_PRIVATE_KEY_ADDR6}`,
        `${LOCAL_WALLET_PRIVATE_KEY_ADDR7}`,
        `${LOCAL_WALLET_PRIVATE_KEY_ADDR8}`,
        `${LOCAL_WALLET_PRIVATE_KEY_ADDR9}`,
      ],
    },
  },
  etherscan: {
    apiKey: {
      op_sepolia: process.env.ETHERSCAN_API_KEY,
      base: process.env.ETHERSCAN_API_KEY,
    },
    customChains: [
      {
        network: 'op_sepolia',
        chainId: 11155420,
        urls: {
          apiURL: 'https://api-sepolia-optimism.etherscan.io/api',
          browserURL: 'https://sepolia-optimism.etherscan.io',
        },
      },
    ],
  },
  sourcify: {
    enabled: false,
  },
  mocha: {
    asyncOnly: true,
    jobs: 0,
    timeout: 1000000000,
  },
  gasReporter: {
    enabled: true,
    L1: 'ethereum',
    L2: 'optimism',
    showMethodSig: true,
    outputJSON: true,
    outputJSONFile: './coverage/gasReporterOutput.json',
  },
  docgen: {
    pages: 'items',
  },
};

module.exports = config;
