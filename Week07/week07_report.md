# CKB Weekly Report - Week 7

**Reporting period:** December 2026  
**Participant:** Nguyen Hoang Anh  
**Repository:** [https://github.com/hoanganh15092006/CKBuilders/tree/main/Week07](https://github.com/hoanganh15092006/CKBuilders/tree/main/Week07)

---

## 1. Week 7 Overview

In Week 6, my Rust contracts only printed debug logs without enforcing any rules. This week (entering the **Intermediate** track of the CKBuilder Handbook), I designed, tested, and deployed my own **validating CKB Lock Script** in `no_std` Rust: **`hoanganh-hashlock`**.

The project has two parts:

1. **Custom Validating Lock Script (`ckb-rust-script/`):**
   - `hoanganh-hashlock` implements cryptographic **Blake2b-256 Hash-Lock** verification directly inside CKB-VM (`riscv64imac-unknown-none-elf`).
   - It reads a 32-byte expected hash from `script.args`, extracts the secret preimage from `WitnessArgs.lock` at `Source::GroupInput` index `0`, computes CKB's personalized `blake2b_256("ckb-default-hash")`, and returns `0` only on an exact match — otherwise rejecting the transaction with explicit custom error codes (`5`, `6`, `7`, `8`).
2. **Type ID Testnet Deployment & On-Chain Unlock (`scripts/`):**
   - Built TypeScript automation scripts with `@ckb-ccc/shell` to deploy the compiled RISC-V binary (`49,576` bytes) onto **CKB Testnet** inside an upgradeable **Type ID** cell, lock `100 CKB` under `hoanganh-hashlock`, verify live on-chain rejection (`error code 8`) with a wrong secret, and unlock the funds back with the real preimage.

---

## 2. Environment

### Part 1 — Rust CKB Lock Script
- **OS:** Windows 11 + WSL2 (Ubuntu), workspace at `/mnt/d/CKBuilders/Week07/ckb-rust-script`
- **Rust Toolchain:** `rustc 1.100.1`, target `riscv64imac-unknown-none-elf`, Edition 2024 (`no_std`)
- **LLVM / C Compiler:** `clang-19` (`19.1.7`), `llvm-ar-19`, `llvm-objcopy-19`
- **Crates & Tools:** `ckb-std` 1.1.0, `blake2b-ref` 0.3.1 (`no_std`), `ckb-testtool` 1.1.1, `ckb-debugger` 1.1.2

### Part 2 — Testnet Deployment & Interaction
- **Network:** CKB Testnet (Pudge — `ClientPublicTestnet`)
- **SDK & Runtime:** Node.js v22, TypeScript 5.7, `@ckb-ccc/shell` ^1.3.15, `tsx`

---

## 3. Evidence

### Part 1 — Local Build, `ckb-testtool`, and `ckb-debugger`

| ID | Step | Screenshot |
|---|---|---|
| 01 | Build `hoanganh-hashlock` RISC-V binary (`49,576` bytes) via `make build` | [`01_build_hashlock.png`](./evidence/01_build_hashlock.png) |
| 02 | Run all 4 `ckb-testtool` unit tests (1 pass + 3 expected rejections) | [`02_testtool_4_tests_passed.png`](./evidence/02_testtool_4_tests_passed.png) |
| 03 | Replay valid unlock (`unlock_success.json`) in `ckb-debugger` (`37,443` cycles) | [`03_debugger_unlock_success.png`](./evidence/03_debugger_unlock_success.png) |
| 04 | Replay wrong secret (`unlock_fail_mismatch.json`) in `ckb-debugger` (exit `8`, `37,010` cycles) | [`04_debugger_unlock_rejected.png`](./evidence/04_debugger_unlock_rejected.png) |

### Part 2 — Live CKB Testnet Deployment & On-Chain Verification

| ID | Step | Screenshot |
|---|---|---|
| 05 | Deploy `hoanganh-hashlock` with Type ID to CKB Testnet (`npm run deploy`) | [`05_testnet_deploy_type_id.png`](./evidence/05_testnet_deploy_type_id.png) |
| 06 | Lock `100 CKB` under `hoanganh-hashlock` (`npm run lock`) | [`06_testnet_lock_ckb.png`](./evidence/06_testnet_lock_ckb.png) |
| 07 | Live Testnet node rejects wrong preimage with `error code 8` (`npm run unlock:wrong`) | [`07_testnet_unlock_rejected.png`](./evidence/07_testnet_unlock_rejected.png) |
| 08 | Unlock `100 CKB` on CKB Testnet with valid secret (`npm run unlock`) | [`08_testnet_unlock_success.png`](./evidence/08_testnet_unlock_success.png) |

---

## 4. Contract Design & Error Codes

### Validation Flow (`contracts/hoanganh-hashlock/src/main.rs`)

1. `load_script()` reads `script.args` and checks `args.len() == 32`.
2. `load_witness_args(0, Source::GroupInput)` reads `WitnessArgs.lock` as the candidate secret preimage.
3. `Blake2bBuilder::new(32).personal(b"ckb-default-hash")` hashes the preimage inside CKB-VM.
4. Compares `computed == args`: returns `0` if equal, or `8` (`HashMismatch`) if not.

### Custom Exit Codes

| Exit Code | Error Variant | Trigger Condition |
|---|---|---|
| `0` | `Ok` | `blake2b_256(WitnessArgs.lock) == script.args` |
| `5` | `InvalidArgsLength` | `script.args` is not exactly 32 bytes |
| `6` | `MissingWitness` | Missing witness or `WitnessArgs.lock` is `None` |
| `7` | `EmptyPreimage` | `WitnessArgs.lock` is present but 0 bytes |
| `8` | `HashMismatch` | Computed Blake2b-256 hash does not match `script.args` |
| `9` | `SysError` | Failed to load script via CKB syscall |

---

## 5. Verified Results

### Local (`ckb-testtool` & `ckb-debugger`)

| Run | Result | Cycles |
|---|---|---|
| `cargo test -- --nocapture` (`test_unlock_success`) | Passed (`Preimage verified! Unlocking cell.`) | `37,443` |
| `cargo test -- --nocapture` (`test_unlock_wrong_preimage`) | Passed (rejected with `error code 8`) | — |
| `cargo test -- --nocapture` (`test_unlock_missing_witness`) | Passed (rejected with `error code 6`) | — |
| `cargo test -- --nocapture` (`test_unlock_invalid_args_len`) | Passed (rejected with `error code 5`) | — |
| `ckb-debugger --tx-file tests/test-vectors/unlock_success.json ...` | `Run result: 0` | `37,443` (36.6K) |
| `ckb-debugger --tx-file tests/test-vectors/unlock_fail_mismatch.json ...` | `Run result: 8` (`Hash mismatch! Rejecting transaction.`) | `37,010` (36.1K) |

### Live CKB Testnet Transactions (Pudge)

- **Deployer / Receiver:** `ckt1qzda0cr08m85hc8jlnfp3zer7xulejywt49kt2rr0vthywaa50xwsq2prryvze6fhufxkgjx35psh7w70k3hz7c3mtl4d`
- **Binary Size:** `49,576` bytes
- **Type ID Args:** `0xeca977b6a14ce1757a8ac97450b20f9b2f5a7c2627925899f541486c5f6973f9`
- **Contract Code Hash (`hashType: "type"`):** `0x25171816ee1490ee2b7df61c261e6e9b7e3139ac0424a3d6d4ea35fdab8d41c5`
- **Expected Hash (`ckb_hash("HOANGANH-WEEK07-SECRET")`):** `0x514a5678992515bf2c51a181c3ef4488df9566ae8ad6e864416daad995c76341`
- **Type ID Deploy Tx:** [`0x081fa2525aa77f4ce135788b69bbb262fe57dde94f6f2bb2aa8739b4f43dfc2d`](https://pudge.explorer.nervos.org/transaction/0x081fa2525aa77f4ce135788b69bbb262fe57dde94f6f2bb2aa8739b4f43dfc2d)
- **Lock `100 CKB` Tx:** [`0x246daf05b95bbf094543a55165cd818d285b45c11e9781ce0f8e99d8d9cbfa9b`](https://pudge.explorer.nervos.org/transaction/0x246daf05b95bbf094543a55165cd818d285b45c11e9781ce0f8e99d8d9cbfa9b)
- **Wrong Preimage Test (`WRONG-SECRET`):** Rejected on-chain by CKB Testnet node with `TransactionScriptError { source: Inputs[0].Lock, cause: ValidationFailure: see error code 8 }`
- **Unlock `100 CKB` Tx:** [`0x332cedceaad7b3074d8dc8acae944f939d36bbabfecd7660db44ad263a7824bf`](https://pudge.explorer.nervos.org/transaction/0x332cedceaad7b3074d8dc8acae944f939d36bbabfecd7660db44ad263a7824bf)

---

## 6. What I Learned

- **CKB Validation Model:** Unlike EVM contracts that mutate storage, a CKB lock script is a pure validator: it inspects its own `script.args` and `WitnessArgs` via syscalls (`load_script`, `load_witness_args`) and either approves (`0`) or aborts the entire transaction (non-zero exit code).
- **CKB-Compatible Hashing in `no_std`:** Using `blake2b-ref` with `default-features = false` and personalization `b"ckb-default-hash"` produces the exact same 32-byte digest as `ccc.hashCkb(...)` off-chain, keeping the contract lightweight (`37.4K` cycles).
- **Type ID Deployment:** Deploying the binary into a cell guarded by CKB's built-in `TYPE_ID` type script (`args = ccc.hashTypeId(inputs[0], 0)`) allows referencing the lock script via `hashType: "type"` so future contract upgrades keep the same `codeHash`.
- **Testing Both Paths:** Writing negative unit tests (`error code 5`, `6`, `8`), replaying both passing and failing JSON vectors in `ckb-debugger`, and observing the live Testnet node reject `WRONG-SECRET` with `error code 8` confirmed end-to-end correctness.

---

## 7. Next Week

Next week I plan to explore **Molecule serialization** in Rust contracts (encoding structured lock/type parameters instead of a single raw hash) or build a custom **Type Script** / **Nervos DAO** integration to continue through the Intermediate track of the CKBuilder Handbook.
