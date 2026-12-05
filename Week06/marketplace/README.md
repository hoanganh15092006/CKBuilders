# HoangAnh DOB DEX (Week 06)

Trustless, non-custodial Spore DOB marketplace on Nervos CKB Testnet powered by `@nervina-labs/ckb-dex` (`ckb-dex-sdk`).

## Key Upgrades from Week 05

- **No Server Private Key:** Removed `MARKET_PRIVATE_KEY` completely. Listed DOBs are locked directly by the on-chain DEX lock script.
- **Single-Tx Atomic Swap:** Buyers pay the seller and receive the Spore DOB in a single atomic L1 transaction.
- **On-Chain Source of Truth:** All list, buy, cancel, and sync routes read live Spore cell state from CKB Testnet and decode `OrderArgs` directly from the DEX lock script.
- **Dynamic Type ID CellDep Resolution:** Automatically resolves the latest live DEX deployment cell via `findSingletonCellByType` to avoid stale hardcoded OutPoints in `ckb-dex` 0.7.0.

## Quick Start

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.
