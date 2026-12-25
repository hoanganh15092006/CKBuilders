# CKB Weekly Report - Week 9

**Reporting period:** December 2026  
**Participant:** Nguyen Hoang Anh  
**Repository:** [https://github.com/hoanganh15092006/CKBuilders/tree/main/Week09](https://github.com/hoanganh15092006/CKBuilders/tree/main/Week09)

---

## 1. Week 9 Overview

Entering the **Advanced** track of the CKBuilder Handbook (Page 6), this week I built, tested, and deployed an **SSRI (Script-Sourced Rich Information)** compliant smart contract in `no_std` Rust: **`hoanganh-ssri-token`** (**HoangAnh SSRI Token — `HAT`**).

SSRI enables a single CKB RISC-V contract binary to serve **two roles simultaneously**:
1. **On-Chain L1 Validator (`argv.is_empty()`):** Enforces UDT token conservation (`sum(inputs) >= sum(outputs)`), 16-byte `u128` LE payload validation, and owner-mode minting/burning via `owner_lock_hash` in `script.args`.
2. **Off-Chain Self-Describing SSRI Method Provider (`!argv.is_empty()`):** Dispatches 8-byte little-endian Blake2b-256 `method_path` calls via `ckb_std::env::argv()` to expose `SSRI.version`, `SSRI.get_methods`, `SSRI.has_methods`, `UDT.name`, `UDT.symbol`, `UDT.decimals`, and `UDT.icon` directly from the contract binary itself (with optional `ssri-syscall` feature for `SYS_SET_CONTENT = 2103`).

---

## 2. Environment

### Part 1 — SSRI Rust Contract (`ckb-rust-script/`)
- **OS:** Windows 11 + WSL2 (Ubuntu), workspace at `/mnt/d/CKBuilders/Week09/ckb-rust-script`
- **Rust Toolchain:** `rustc 1.100.1`, target `riscv64imac-unknown-none-elf`, Edition 2024 (`no_std`)
- **LLVM / C Compiler:** `clang-19` (`19.1.7`), `llvm-ar-19`, `llvm-objcopy-19`
- **Crates & Tools:** `ckb-std` 1.1.0, `blake2b-ref` 0.3.1 (`no_std`), `ckb-testtool` 1.1.1, `ckb-debugger` 1.1.2

### Part 2 — CKB Testnet Deployment & SSRI Inspection (`scripts/`)
- **Network:** CKB Testnet (Pudge — `ClientPublicTestnet`)
- **SDK & Runtime:** Node.js v22, TypeScript 5.7, `@ckb-ccc/shell` ^1.3.15, `tsx`

---

## 3. Evidence

### Part 1 — Build, `ckb-testtool`, and SSRI `ckb-debugger` Calls

| ID | Step | Screenshot |
|---|---|---|
| 01 | Build `hoanganh-ssri-token` RISC-V binary (`58,224` bytes) via `make build` | [`01_build_ssri_token.png`](./evidence/01_build_ssri_token.png) |
| 02 | Run all 5 `ckb-testtool` unit tests (SSRI paths + mint + transfer + inflation reject) | [`02_testtool_5_tests_passed.png`](./evidence/02_testtool_5_tests_passed.png) |
| 03 | Invoke `SSRI.version`, `UDT.name`, `UDT.symbol`, `UDT.decimals` via `ckb-debugger` | [`03_debugger_ssri_metadata.png`](./evidence/03_debugger_ssri_metadata.png) |
| 04 | Invoke `SSRI.get_methods(0, 0)` (7 methods, 60-byte Molecule `Uint64Vec`) via `ckb-debugger` | [`04_debugger_ssri_get_methods.png`](./evidence/04_debugger_ssri_get_methods.png) |
| 05 | Replay non-owner inflation rejection (`transfer_fail_inflation.json`, exit `6`, `35,170` cycles) | [`05_debugger_inflation_rejected.png`](./evidence/05_debugger_inflation_rejected.png) |

### Part 2 — Live CKB Testnet Deployment, Mint, Transfer & SSRI Inspection

| ID | Step | Screenshot |
|---|---|---|
| 06 | Deploy `hoanganh-ssri-token` with Type ID to CKB Testnet (`npm run deploy`) | [`06_testnet_deploy_type_id.png`](./evidence/06_testnet_deploy_type_id.png) |
| 07 | Owner mints `1,000 HAT` on CKB Testnet (`npm run mint`) | [`07_testnet_mint_hat.png`](./evidence/07_testnet_mint_hat.png) |
| 08 | Balanced split transfer (`1,000 HAT -> 400 + 600 HAT`) (`npm run transfer`) | [`08_testnet_transfer_hat.png`](./evidence/08_testnet_transfer_hat.png) |
| 09 | Verify live on-chain SSRI contract cell & method paths (`npm run ssri:inspect`) | [`09_testnet_ssri_inspect.png`](./evidence/09_testnet_ssri_inspect.png) |

---

## 4. Verified Results

### Exposed SSRI Methods (8-byte LE `blake2b_256("ckb-default-hash")`)

| Method Name | Method Path (`argv[0]`) | Return Value | Cycles (`ckb-debugger`) |
|---|---|---|---|
| `SSRI.version` | `0x6f2a4642323106f8` | `0` (`[00]`) | `78,172` (76.3K) |
| `SSRI.get_methods` | `0x58f02409de9de7b1` | 7 methods (60-byte `Uint64Vec`) | `123,427` (120.5K) |
| `SSRI.has_methods` | `0xb43d1128f8726c19` | `ByteVec` (`0`/`1` flags) | — |
| `UDT.name` | `0xc78a67cec2fcc54f` | `"HoangAnh SSRI Token"` (19 bytes) | `93,017` (90.8K) |
| `UDT.symbol` | `0x35fa711c8c918aad` | `"HAT"` (3 bytes) | `79,147` (77.3K) |
| `UDT.decimals` | `0x2f87f08056af234d` | `8` (`[08]`) | `78,013` (76.2K) |
| `UDT.icon` | `0xa306f89e40893737` | `"https://github.com/hoanganh15092006/CKBuilders"` | — |

### On-Chain UDT Validation Results (`ckb-testtool` & `ckb-debugger`)

- **Compiled Stripped Binary:** `build/release/hoanganh-ssri-token` (`58,224` bytes)
- `test_udt_owner_mint_success`: Passed (`Owner mode authorized`), **`32,197`** cycles
- `test_udt_transfer_success`: Passed (`input=100000000000 >= output=100000000000`), **`38,481`** cycles
- `test_udt_inflation_rejected`: Passed (rejected with `error code 6`; `ckb-debugger` replay: **`35,170`** cycles)
- `test_udt_invalid_data_rejected`: Passed (rejected with `error code 7`)

### Live CKB Testnet Transactions (Pudge)

- **Deployer / Owner:** `ckt1qzda0cr08m85hc8jlnfp3zer7xulejywt49kt2rr0vthywaa50xwsq2prryvze6fhufxkgjx35psh7w70k3hz7c3mtl4d`
- **Owner LockHash:** `0x4472b33b4e1845ebe82f2ce5f511bbe012f144c5f3d7b539909adffc83ccda61`
- **Type ID Args:** `0x6135e762ad2d4ec264714025eba2f5a90b397f05e43a96de17f5827938c36062`
- **SSRI Token Code Hash (`hashType: "type"`):** `0x98c0e3785b30d83b1c9d1243d79d7998714433c945d531e162de6a6f4f34fd70`
- **Type ID Deploy Tx:** [`0xe1fc8d5434158f7684b3be06d25a8340b28cc5da7bd586b0051f28e5592f3744`](https://pudge.explorer.nervos.org/transaction/0xe1fc8d5434158f7684b3be06d25a8340b28cc5da7bd586b0051f28e5592f3744)
- **Owner Mint (`1,000 HAT`) Tx:** [`0xa8e7b4a1260847723cf3818e2b41e06a702b334a788f7b59d195fa5b327abf98`](https://pudge.explorer.nervos.org/transaction/0xa8e7b4a1260847723cf3818e2b41e06a702b334a788f7b59d195fa5b327abf98)
- **Balanced Split Transfer (`1,000 -> 400 + 600 HAT`) Tx:** [`0x5c318df6264b83202a1866ab155103a36ac74db38b731e745436b64ae583c3d2`](https://pudge.explorer.nervos.org/transaction/0x5c318df6264b83202a1866ab155103a36ac74db38b731e745436b64ae583c3d2)

---

## 5. What I Learned

- **Self-Describing Contracts with SSRI:** Instead of relying on centralized off-chain token registries for token `name`, `symbol`, or `decimals`, SSRI binds that metadata directly into the on-chain RISC-V binary and exposes it via deterministic Blake2b-256 8-byte method paths.
- **Dual-Mode CKB-VM Execution:** Inspecting `ckb_std::env::argv()` cleanly separates on-chain consensus verification (`argv.is_empty()`) from off-chain SSRI queries (`!argv.is_empty()`), without adding any extra on-chain verification cost when `argv` is empty.
- **Syscall Boundaries:** Standard `ckb-debugger --bin` enforces CKB-VM2 syscalls and rejects custom `ssri-server` syscalls (`2103`) unless hosted by `ssri-server`, so gating `SYS_SET_CONTENT` behind an optional Cargo feature (`ssri-syscall`) makes the contract cleanly debuggable in both standalone `ckb-debugger` and `ssri-server`.

---

## 6. Next Week

Next week I plan to continue the **Advanced** track by exploring **xUDT Custom Extension Scripts** or **RGB++** (Bitcoin ↔ CKB isomorphic asset binding).
