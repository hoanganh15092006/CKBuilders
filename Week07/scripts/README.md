# hoanganh-hashlock Testnet Scripts (Week 07)

TypeScript automation scripts using `@ckb-ccc/shell` to deploy `hoanganh-hashlock` with a Type ID on CKB Testnet, lock CKB inside it, verify on-chain rejection (`error code 8`) with a wrong secret, and unlock with the valid preimage.

## Setup

1. Copy `.env.example` to `.env` and set your funded CKB Testnet `PRIVATE_KEY`.
2. Run:

```bash
npm install
npm run deploy
npm run lock
npm run unlock:wrong
npm run unlock
```
