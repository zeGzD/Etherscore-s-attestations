const { ethers } = require('hardhat');
const { contractDeployment } = require('./utils');

//https://docs.chain.link/docs/link-token-contracts/

const CHAIN_ID_LINK_ADDRESS /* : { [key: string]: string } */ = {
  1: '0x514910771AF9Ca656af840dff83E8264EcF986CA', // mainnet
  4: '0x01BE23585060835E02B77ef475b0Cc51aA1e0709', // rinkeby testnet
  5: '0x326C977E6efc84E512bB9C30f76E30c160eD06FB', // goerli testnet
  // TODO ADD for OPT (sepolia ?)
};

exports.deployContractLink = async function deployContractLink(chainId /* : string */) /*  :Promise<string> */ {
  if (chainId in CHAIN_ID_LINK_ADDRESS) {
    return { LINK: CHAIN_ID_LINK_ADDRESS[chainId] };
  }
  const LinkToken = await ethers.getContractFactory('LinkToken');
  const link = await contractDeployment(LinkToken);
  return await link.getAddress();
};
