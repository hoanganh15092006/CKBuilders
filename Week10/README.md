# CKB Weekly Report - Week 10

**Reporting period:** January 2027  
**Participant:** Nguyen Hoang Anh  
**Repository:** [https://github.com/hoanganh15092006/CKBuilders/tree/main/Week10](https://github.com/hoanganh15092006/CKBuilders/tree/main/Week10)

---

## 1. Week 10 Overview

Continuing the **Advanced** track of the CKBuilder Handbook (Pages 6–7 — **xUDT: Extensible User Defined Token standard**), this week I built, tested, and deployed **`hoanganh-xudt-cap`**, a programmable xUDT Type Script in `no_std` Rust that extends standard sUDT conservation rules with flag-driven governance extensions:

- **`flags = 0` (`FLAG_PLAIN_XUDT`):** Standard xUDT conservation (`sum(inputs) >= sum(outputs)`) + Owner Mode.
- **`flags = 1` (`FLAG_MAX_TRANSFER_CAP`):** Reads a trailing 16-byte `u128` LE transfer cap from `args[36..52]` and enforces `output_amount <= max_per_output` on every non-owner output cell (anti-whale / transfer-limit rule, rejecting violations with **`error code 9`**).
- **`flags = 2` (`FLAG_PAUSED`):** Emergency pause mode rejecting all non-owner transfers with **`error code 10`** while preserving Owner Mode administrative control.

On **CKB Testnet**, I deployed `hoanganh-xudt-cap` via **Type ID**, minted `1,000 HAX` (with a `500 HAX` per-output cap) from the Owner wallet to a separate **Non-Owner User wallet**, proved that the live Testnet node rejects an over-cap `700 + 300 HAX` transfer with `error code 9`, and confirmed a valid `400 + 400 + 200 HAX` transfer.

---

## 2. Environment

### Part 1 — Rust Extensible xUDT Contract (`ckb-rust-script/`)
- **OS:** Windows 11 + WSL2 (Ubuntu), workspace at `/mnt/d/CKBuilders/Week10/ckb-rust-script`
- **Rust Toolchain:** `rustc 1.100.1`, target `riscv64imac-unknown-none-elf`, Edition 2024 (`no_std`)
- **LLVM / C Compiler:** `clang-19` (`19.1.7`), `llvm-ar-19`, `llvm-objcopy-19`
- **Crates & Tools:** `ckb-std` 1.1.0, `ckb-testtool` 1.1.1, `ckb-debugger` 1.1.2

### Part 2 — CKB Testnet Deployment & Dual-Wallet Verification (`scripts/`)
- **Network:** CKB Testnet (Pudge — `ClientPublicTestnet`)
- **SDK & Runtime:** Node.js v22, TypeScript 5.7, `@ckb-ccc/shell` ^1.3.15, `tsx`

---

## 3. Evidence

### Part 1 — Local Build, `ckb-testtool`, and `ckb-debugger`

| ID | Step | Screenshot |
|---|---|---|
| 01 | Build `hoanganh-xudt-cap` RISC-V binary (`44,120` bytes) via `make build` | [`01_build_xudt_cap.png`](./evidence/01_build_xudt_cap.png) |
| 02 | Run all 6 `ckb-testtool` unit tests (2 pass + 4 expected rejections) | [`02_testtool_6_tests_passed.png`](./evidence/02_testtool_6_tests_passed.png) |
| 03 | Replay valid transfer within cap (`transfer_within_cap.json`, `34,827` cycles) | [`03_debugger_transfer_within_cap.png`](./evidence/03_debugger_transfer_within_cap.png) |
| 04 | Replay over-cap transfer (`transfer_over_cap.json`, exit `9`, `30,879` cycles) | [`04_debugger_transfer_over_cap.png`](./evidence/04_debugger_transfer_over_cap.png) |

### Part 2 — Live CKB Testnet Deployment & Cap Enforcement

| ID | Step | Screenshot |
|---|---|---|
| 05 | Deploy `hoanganh-xudt-cap` with Type ID to CKB Testnet (`npm run deploy`) | [`05_testnet_deploy_type_id.png`](./evidence/05_testnet_deploy_type_id.png) |
| 06 | Owner mints `1,000 HAX` (`cap = 500 HAX`) to Non-Owner User (`npm run mint`) | [`06_testnet_mint_to_user.png`](./evidence/06_testnet_mint_to_user.png) |
| 07 | Live Testnet node rejects non-owner `700 + 300 HAX` with `error code 9` (`npm run transfer:overcap`) | [`07_testnet_transfer_overcap_rejected.png`](./evidence/07_testnet_transfer_overcap_rejected.png) |
| 08 | Non-owner transfers `400 + 400 + 200 HAX` within cap (`npm run transfer`) | [`08_testnet_transfer_within_cap.png`](./evidence/08_testnet_transfer_within_cap.png) |

---

## 4. xUDT Args Layout & Exit Codes

### Args Layout (`52` bytes when `flags = 1`)
- `args[0..32]`: `owner_lock_hash` (`[u8; 32]`)
- `args[32..36]`: `flags` (`u32` Little-Endian: `0` = Plain, `1` = Max Transfer Cap, `2` = Paused)
- `args[36..52]`: `max_per_output` (`u128` Little-Endian, required when `flags = 1`)

### Custom Exit Codes

| Exit Code | Error Variant | Trigger Condition |
|---|---|---|
| `0` | `Ok` | Owner Mode authorized, or balanced transfer obeying flag rules |
| `5` | `InvalidArgsLength` | `args.len() < 36` or missing 16-byte cap for `flags = 1` |
| `6` | `InflationDetected` | `sum(outputs) > sum(inputs)` in non-owner mode |
| `7` | `InvalidUdtData` | Cell data shorter than 16 bytes |
| `8` | `UnsupportedFlags` | `flags` not in `{0, 1, 2}` |
| `9` | `TransferCapExceeded` | Any non-owner output exceeds `max_per_output` when `flags = 1` |
| `10` | `TokenPaused` | Non-owner transfer attempted while `flags = 2` |

---

## 5. Verified Local Results (`ckb-testtool` & `ckb-debugger`)

- **Compiled Stripped Binary:** `build/release/hoanganh-xudt-cap` (`44,120` bytes)

| Run | Result | Cycles |
|---|---|---|
| `cargo test` (`test_owner_mint_with_cap_flag`) | Passed (`Owner mode authorized (flags=1)`) | `28,558` |
| `cargo test` (`test_transfer_within_cap_success`) | Passed (`400 + 400 + 200 <= 500 cap`) | `36,934` |
| `cargo test` (`test_transfer_exceeds_cap_rejected`) | Passed (rejected with `error code 9`) | — |
| `cargo test` (`test_transfer_paused_rejected`) | Passed (rejected with `error code 10`) | — |
| `cargo test` (`test_inflation_rejected`) | Passed (rejected with `error code 6`) | — |
| `cargo test` (`test_unsupported_flags_rejected`) | Passed (rejected with `error code 8`) | — |
| `ckb-debugger` (`transfer_within_cap.json`) | `Run result: 0` | `34,827` (34.0K) |
| `ckb-debugger` (`transfer_over_cap.json`) | `Run result: 9` (`Transfer cap exceeded`) | `30,879` (30.2K) |

### Live CKB Testnet Transactions (Pudge)

- **Owner / Deployer:** `ckt1qzda0cr08m85hc8jlnfp3zer7xulejywt49kt2rr0vthywaa50xwsq2prryvze6fhufxkgjx35psh7w70k3hz7c3mtl4d`
- **Non-Owner User Wallet:** `ckt1qzda0cr08m85hc8jlnfp3zer7xulejywt49kt2rr0vthywaa50xwsqvahmynpg2s0pnm6068q9wumlzyy8p8u7ccxdfhl`
- **Type ID Args:** `0x6ba20b10c90fbf515bd5da4a5c1aca06cb0278b05f65f0bd1e70d2a30ac35ecc`
- **xUDT Cap Code Hash (`hashType: "type"`):** `0xf463d7830b2894b47b83763d42b11bc3131fa38c2a215af1b5cc0c0f3ef202aa`
- **xUDT Args (52 bytes — owner + `flags=1` + `cap=500 HAX`):** `0x4472b33b4e1845ebe82f2ce5f511bbe012f144c5f3d7b539909adffc83ccda610100000000743ba40b0000000000000000000000`
- **Type ID Deploy Tx:** [`0xb8fb24a79a1336c272875762eb80a1e3ee1c17e51c19ce8dcb3fdcedaebd5e35`](https://pudge.explorer.nervos.org/transaction/0xb8fb24a79a1336c272875762eb80a1e3ee1c17e51c19ce8dcb3fdcedaebd5e35)
- **Owner Mint (`1,000 HAX` to User) Tx:** [`0x67885d1fd8711280bd329655ac07b9fea9bd3e035d76a4a769f82bfb7310d74a`](https://pudge.explorer.nervos.org/transaction/0x67885d1fd8711280bd329655ac07b9fea9bd3e035d76a4a769f82bfb7310d74a)
- **Over-Cap Test (`700 + 300 HAX`):** Rejected on-chain by CKB Testnet node with `TransactionScriptError { source: Inputs[0].Type, cause: ValidationFailure: see error code 9 }`
- **Valid Cap-Enforced Transfer (`400 + 400 + 200 HAX`) Tx:** [`0x68339eab983f08026cf8b3c3ba8ee9d62d7666ffdf4435e71dc4240028edae77`](https://pudge.explorer.nervos.org/transaction/0x68339eab983f08026cf8b3c3ba8ee9d62d7666ffdf4435e71dc4240028edae77)

---

## 6. What I Learned

- **Extensible Token Architecture:** Extending `sUDT`'s 32-byte `owner_lock_hash` with a 4-byte `flags` field and trailing extension parameters lets a single deployed Type Script support multiple token governance policies (`plain`, `capped`, `paused`).
- **Testing Real Non-Owner Paths on Testnet:** Because Owner Mode intentionally bypasses transfer caps and pause locks for minting and emergency governance, testing cap enforcement on live Testnet requires minting to a separate `USER_PRIVATE_KEY` wallet and submitting transfers signed solely by that non-owner wallet.

---

## 7. Next Week

Next week I plan to explore **RGB++** (Bitcoin ↔ CKB isomorphic binding) or **iCKB** (liquid Nervos DAO staking) to complete the remaining **Advanced** topics in the CKBuilder Handbook.
