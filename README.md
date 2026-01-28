# Smart contracts for Etherscore's attestations

EtherScore Attestations allow users to prove their onchain reputation and achievements on Base mainnet.

While the EtherScore Beta is live on Base Sepolia, users can now attest their reputation (badge count, rank, tier, etc.) on Base mainnet to become verified. These attestations will be the first step to unlocking tangible onchain integrations and benefits for the EtherScore community.

## Live contracts

The contracts are currently deployed on Base:

1. Attestation Verifier proxy: [https://basescan.org/address/0xac99010535b261a4bcd31f24521f5ad78bc6f699#code](https://basescan.org/address/0xac99010535b261a4bcd31f24521f5ad78bc6f699#code)
2. Attestation Resolver proxy: [https://basescan.org/address/0x7d20c4497fb5468eac1f041e72e952ff8665ce03#code](https://basescan.org/address/0x7d20c4497fb5468eac1f041e72e952ff8665ce03#code)
3. Attestation Attester proxy: [https://basescan.org/address/0x82b0935cbc5142b578e445e0df304275c9437c23#code](https://basescan.org/address/0x82b0935cbc5142b578e445e0df304275c9437c23#code)
4. Attestation Verifier implementation: [https://basescan.org/address/0x481bc45ab83ed0686a2169fbf7e4bcff461a563a#code](https://basescan.org/address/0x481bc45ab83ed0686a2169fbf7e4bcff461a563a#code)
5. Attestation Resolver implementation: [https://basescan.org/address/0x801e58b05c25b9c44dc3765521657ffd6726d09b#code](https://basescan.org/address/0x801e58b05c25b9c44dc3765521657ffd6726d09b#code)
6. Attestation Attester implementation: [https://basescan.org/address/0x070345f0178e52c86ed246afb726dff5c3da144b#code](https://basescan.org/address/0x070345f0178e52c86ed246afb726dff5c3da144b#code)

## Generate the documentation

1. Generate the files:

```properties
npx hardhat docgen
```

2. Visualize them:

```properties
cd ./docs
```

## Lint the contracts

Analyze all the contracts:

```properties
npx solhint './contracts/**/*.sol'
```

... or a single contract:

```properties
npx solhint ./contracts/MyContract.sol
```

## Check the contracts

1. Analyze all the contracts with Mythril:

```properties
for f in $(find ./contracts -maxdepth 1 -name '*.sol' -not -path './contracts/tests/*'); do if ! grep -Fxq "${f##*/}" .solhintignore; then echo "> myth analyze $f"; myth analyze $f --solc-json mythril.config.json || true; fi; done
```

2. Analyze all the contracts with Slither:

```properties
slither . --config-file slither.config.json
```

## Test the contracts

Run the functionnal tests with Hardhat and Chai (with estimating the gas consumption):

```properties
npx hardhat test
```

... or if you want to see the code coverage (and run the tests at the same time):

```properties
npx --node-options='--max-old-space-size=5632' hardhat coverage --solcoverjs ./.solcover.js
```

... or if you just want to check for the contract byte sizes:

```properties
npx hardhat size-contracts
```

## Verify the contracts on Etherscan

Upload the source code and try to verify it (based on the previously deployed `CONTRACT ADDESS`) on Etherscan:

```properties
npx hardhat verify --network <NETWORK ALIAS> <CONTRACT ADDESS> <CONTRACT CONSTRUCTOR PARAMETERS>
```

You can check if your `NETWORK ALIAS` is supported by running the command:

```properties
npx hardhat verify --list-networks
```
