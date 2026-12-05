# CKB Weekly Report - Week 6

**Reporting period:** December 2026  
**Participant:** Nguyen Hoang Anh  
**Repository:** [https://github.com/hoanganh15092006/CKBuilders/tree/main/Week06](https://github.com/hoanganh15092006/CKBuilders/tree/main/Week06)

---

## 1. Week 6 Overview

This week marks the transition from off-chain server coordination to **on-chain smart contract execution** on Nervos CKB and consists of two parts:

**Part 1: On-Chain CKB Scripts in Rust (`no_std` RISC-V).**  
I set up the CKB Rust smart contract toolchain in WSL Ubuntu, wrote two custom `no_std` RISC-V scripts under [`ckb-rust-script/`](./ckb-rust-script/), executed them with `ckb-debugger`, and verified them inside a mock chain with `ckb-testtool`:

- **`hello-hoanganh`**: Prints `Hello CKB from Nguyen Hoang Anh (CKBuilders Week 06)!` via `ckb_std::debug!` and returns `0`.
- **`inspect-args`**: Loads its own script via `ckb_std::high_level::load_script()`, logs the byte length, hex bytes, and UTF-8 representation (when valid) of `script.args`.

I also dumped the `ckb-testtool` transaction (with args `HOANGANH-W06`) into `tests/test-vectors/test_inspect_args.json` and replayed it directly with `ckb-debugger`, matching the exact output and cycle count (`43,928` cycles).

**Part 2: Trustless DOB Exchange (`HoangAnh DOB DEX`) with `@nervina-labs/ckb-dex`.**  
As planned at the end of Week 5, I upgraded the DOB Marketplace into [`marketplace/`](./marketplace/) so that listed Spore DOBs are locked directly by an **on-chain DEX lock script** instead of a server-controlled escrow wallet. The server no longer stores `MARKET_PRIVATE_KEY`; it only reads on-chain state and builds unsigned transactions (`list` / `buy` / `cancel`) using `@nervina-labs/ckb-dex`, which users sign directly from their own wallet (JoyID Passkey).

---

## 2. Environment

### Part 1 — Rust CKB Scripts
- **OS:** Windows 11 + WSL2 (Ubuntu), workspace mounted at `/mnt/d/CKBuilders/Week06/ckb-rust-script`
- **Rust Toolchain:** `rustc` / `cargo` (Edition 2024, `no_std`), target `riscv64imac-unknown-none-elf`
- **C Compiler / Binutils:** LLVM / `clang-19`, `llvm-ar-19`, `llvm-objcopy-19`, `protobuf-compiler`
- **CKB Crates & Tools:** `ckb-std` 1.1.0, `ckb-testtool` 1.1, `ckb-debugger` 1.1.2

### Part 2 — HoangAnh DOB DEX
- **Network:** CKB Testnet (`ClientPublicTestnet`)
- **Framework:** Next.js 16.5.0 (App Router, Turbopack), React 19, Tailwind CSS v4, TypeScript 5
- **CKB SDKs:** `@nervina-labs/ckb-dex` ^0.7.0, `@ckb-ccc/connector-react` ^2.2.2, `@ckb-ccc/shell` ^1.3.15
- **Database Layer:** PostgreSQL (`pg` via `DB_URL`) with automatic local JSON + binary fallback (`marketplace/data/`)

---

## 3. Evidence

### Part 1 — On-Chain Rust Scripts

| ID | Step | Screenshot |
|---|---|---|
| 01 | Build `hello-hoanganh` with `make build CONTRACT=hello-hoanganh` | [`01_build_hello_hoanganh.png`](./evidence/01_build_hello_hoanganh.png) |
| 02 | Run `hello-hoanganh` with `ckb-debugger` (`10,983` cycles) | [`02_debugger_hello_hoanganh.png`](./evidence/02_debugger_hello_hoanganh.png) |
| 03 | Build full workspace including `inspect-args` (`make build`) | [`03_build_inspect_args.png`](./evidence/03_build_inspect_args.png) |
| 04 | Run `inspect-args` directly with `ckb-debugger` (empty args, `21,912` cycles) | [`04_debugger_inspect_args_empty.png`](./evidence/04_debugger_inspect_args_empty.png) |
| 05 | Run all 3 unit tests with `ckb-testtool` (`cargo test -- --nocapture`) | [`05_testtool_inspect_args.png`](./evidence/05_testtool_inspect_args.png) |
| 06 | Inspect dumped mock transaction JSON (`test_inspect_args.json`) | [`06_dumped_tx_json.png`](./evidence/06_dumped_tx_json.png) |
| 07 | Replay dumped JSON with `ckb-debugger` (`HOANGANH-W06`, `43,928` cycles) | [`07_debugger_replay_json.png`](./evidence/07_debugger_replay_json.png) |

### Part 2 — Trustless DOB DEX (`HoangAnh DOB DEX`)

| ID | Step | Screenshot |
|---|---|---|
| 08 | Run `HoangAnh DOB DEX` & connect Seller JoyID Passkey (`220,910.95 CKB`) | [`08_dex_app_connected.png`](./evidence/08_dex_app_connected.png) |
| 09 | Mint Spore DOB **`HoangAnh Genesis #06`** (`0xa54dc5...`) on CKB Testnet | [`09_dex_dob_minted.png`](./evidence/09_dex_dob_minted.png) |
| 10 | List **`HoangAnh Genesis #06`** into on-chain DEX Lock at `100 CKB` | [`10_dex_dob_listed.png`](./evidence/10_dex_dob_listed.png) |
| 11 | Purchased Spore DOB (`#0xa54dc5...`, `14,039 CKBytes`) detail in Buyer's JoyID | [`11_dex_dob_detail_joyid.png`](./evidence/11_dex_dob_detail_joyid.png) |
| 12 | Purchased Spore DOB shown under **DOBs** tab in Buyer's JoyID (`Account#2e62`) | [`12_dex_dob_in_buyer_wallet.png`](./evidence/12_dex_dob_in_buyer_wallet.png) |

---

## 4. Part 1: Verified Results & Architecture

### Execution Results

| Run | Output | Cycles |
|---|---|---|
| `ckb-debugger --bin build/release/hello-hoanganh` | `Hello CKB from Nguyen Hoang Anh (CKBuilders Week 06)!`, exit `0` | `10,983` (10.7K) |
| `ckb-debugger --bin build/release/inspect-args` | `[HoangAnh inspect-args] Args Len: 0`, `Args Hex: []`, exit `0` | `21,912` (21.4K) |
| `cargo test -- --nocapture` (`test_hello_hoanganh`) | `Hello CKB from Nguyen Hoang Anh (CKBuilders Week 06)!`, passed | `10,983` |
| `cargo test -- --nocapture` (`test_inspect_args_empty`) | `Args Len: 0`, `Args Hex: []`, passed | `21,912` |
| `cargo test -- --nocapture` (`test_inspect_args`, args `HOANGANH-W06`) | `Args Len: 12`, `Args Hex: [48, 4f, 41, 4e, 47, 41, 4e, 48, 2d, 57, 30, 36]`, `Args UTF-8: HOANGANH-W06`, passed | `43,928` |
| `ckb-debugger --tx-file tests/test-vectors/test_inspect_args.json --script-group-type lock --cell-index 0 --cell-type input` | `Args Len: 12`, `Args UTF-8: HOANGANH-W06`, exit `0` | `43,928` (42.9K) |

Replaying the dumped transaction JSON (`code_hash`: `0x64ff52b6470634961385696b3c224441d36ca4bd2068b49107a572a7628d9f83`, `args`: `0x484f414e47414e482d573036`) with `ckb-debugger` reproduced the exact `ckb-testtool` result and cycle count (`43,928`).

### Project Structure (`ckb-rust-script/`)

| Path | Role |
|---|---|
| `contracts/hello-hoanganh` | Minimal `no_std` RISC-V script printing a personalized Week 06 greeting |
| `contracts/inspect-args` | `no_std` RISC-V script that calls `load_script()` and prints length, hex bytes, and UTF-8 preview of `args` |
| `tests/src/tests.rs` | `ckb-testtool` integration tests verifying both scripts and exporting `tests/test-vectors/test_inspect_args.json` |
| `build/release/` | Stripped RISC-V binaries compiled by `make build` for `ckb-testtool` and `ckb-debugger` |
| `Makefile`, `scripts/find_clang` | Cross-compilation flags (`+zba,+zbb,+zbc,+zbs`, `lower-atomic`) and LLVM 16+ auto-discovery |

### Problems & Fixes Encountered

| Problem | Root Cause | Resolution |
|---|---|---|
| `ckb-debugger: command not found` | `ckb-debugger` not yet installed in `~/.cargo/bin` | `cargo install ckb-debugger` |
| `Could not find protoc` when compiling `protobuf-ckb-syscalls` | Missing `protobuf-compiler` in Ubuntu WSL | `sudo apt install -y protobuf-compiler` before `cargo install ckb-debugger` |
| `Cannot find clang of version 16+` | `ckb-std` compiles C helpers requiring LLVM 16+ | Installed `clang-19` / `llvm-19` via `llvm.sh 19` |
| CRLF error running `scripts/find_clang` in WSL | Windows line endings in bash scripts | Normalized `scripts/find_clang` and `Makefile` files to Unix LF |

---

## 5. Part 2: Marketplace Upgrade (`HoangAnh DOB DEX`)

### What Changed from Week 5 to Week 6

| Aspect | Week 5 (Escrow) | Week 6 (On-Chain DEX Lock) |
|---|---|---|
| Custody of listed DOB | Server-controlled escrow wallet (`MARKET_PRIVATE_KEY`) | On-chain DEX Lock Script (`@nervina-labs/ckb-dex`) |
| Transaction signing | Server signs escrow delivery tx | **100% user-signed** (zero private keys on server) |
| Purchase flow | 2 transactions (buyer pays -> server sends DOB) | **1 atomic transaction** (pay seller + receive DOB simultaneously) |
| Cancel security | Relied on API request body | Enforced on-chain by DEX lock (requires seller's lock signature) |
| Source of truth | Local/PostgreSQL database | **CKB L1 blockchain** (DB is only an indexed cache updated by `/sync`) |

### Live Testnet Records (`HoangAnh DOB DEX`)

- **Minted, Listed (`100 CKB`), and Atomically Purchased DOB:** **`HoangAnh Genesis #06`**
  - **Spore ID:** `0xa54dc5226f7097b3152f54f34e99dac98cc66a2f427d3ff0ee617b074c771771` (`14,039 CKBytes` occupied)
  - **Mint Tx:** `0x3ba9e43c377e9bd8c9622f4fcff8afb5e004dbe18e1868cf6f995ba0ef3f69f4`
  - **Seller Wallet (JoyID Passkey):** `ckt1qrfrwcdnvssswdwpn3s9v8fp87emat306ctjwsm3nmlkjg8qyza2cqgqq8c22qavedn9hl3aztfltrxrdnfdyeyc0cy7c4up`
  - **Buyer Wallet (JoyID `Account#2e62`):** `ckt1qrfrwcdnvssswdwpn3s9v8fp87emat306ctjwsm3nmlkjg8qyza2cqgqq86544whxdfugawf2rnufv9ccqm4jrk6fy2n5u5s`

### Key Implementation Files (`marketplace/`)

| File | Role |
|---|---|
| `app/services/dexService.ts` | Builds unsigned `list`, `buy`, and `cancel` transactions via `buildMakerTx`, `buildTakerTx`, `buildCancelTx` |
| `app/services/chainService.ts` | Queries live Spore cell via `ccc.spore.findSpore`; decodes `OrderArgs` when locked by the DEX script |
| `app/api/nfts/[id]/list`, `buy`, `cancel` | Validates live on-chain state and returns unsigned `rawTx` for wallet signing |
| `app/api/nfts/[id]/sync` | Reads latest on-chain Spore ownership/listing state and updates DB cache |
| `app/lib/dexClient.ts` | Browser helper (`requestTx`, `signAndSend`, `syncUntil` with 10 retries x 1.5s for indexer lag) |

### Technical Details Handled

- **List Package Accounting:** Because a DEX order cell stores the seller's lock and asking price in `lock.args`, it requires extra CKB capacity (`listPackage`). Adding `calculateNFTMakerListPackage(seller)` into `totalValue` on listing and subtracting it in `chainService.ts` ensures the displayed price (`100 CKB`) is the exact net amount paid by the buyer and received by the seller.
- **Stale `cellDep` Patch for `ckb-dex` 0.7.0:** The hardcoded Testnet DEX deployment OutPoint in `@nervina-labs/ckb-dex` 0.7.0 is no longer live. Since the DEX lock uses a Type ID script (`0xa0bd91e5...ccc902`), `dexService.ts` dynamically fetches the current live cell via `findSingletonCellByType` and swaps the stale `cellDep` before returning `rawTx`.
- **Indexer Lag Tolerance:** `syncUntil()` polls `POST /api/nfts/[id]/sync` up to 10 times (1.5s interval) until the indexer reflects the committed state transition.

---

## 6. What I Learned

- **CKB RISC-V Scripts:** On-chain CKB contracts run in a deterministic `no_std` RISC-V VM where every byte and cycle counts. Reading `load_script().args()` lets a single deployed binary parameterize different cell rules — the exact mechanism used by the DEX lock script to encode seller lock + price.
- **Replayable Debugging:** Exporting a mock transaction with `context.dump_tx(&tx)` lets `ckb-debugger` replay the exact execution environment outside Rust tests, reproducing identical logs and cycle counts (`43,928` cycles).
- **Trustless Atomic Swaps:** Moving listing rules into an on-chain lock script eliminates custodial risk (`MARKET_PRIVATE_KEY` removed) and turns a fragile two-step purchase into a single atomic L1 transaction.

---

## 7. Next Week

Next week I plan to write a custom validating CKB lock script in Rust (checking real on-chain conditions from `script.args` and rejecting invalid transactions with custom error codes) and deploy it to CKB Testnet.
