# Week 10 Testnet Scripts (Extensible xUDT with Transfer Cap)

TypeScript scripts using `@ckb-ccc/shell` to deploy `hoanganh-xudt-cap` with a Type ID on CKB Testnet, mint `1,000 HAX` to a non-owner user wallet, verify live on-chain rejection (`error code 9`) on an over-cap `700 + 300 HAX` transfer, and execute a valid `400 + 400 + 200 HAX` transfer.

## Commands

```bash
npm install
npm run deploy
npm run mint
npm run transfer:overcap
npm run transfer
```
