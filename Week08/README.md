# CKB Weekly Report - Week 8

**Reporting period:** December 2026  
**Participant:** Nguyen Hoang Anh  
**Repository:** [https://github.com/hoanganh15092006/CKBuilders/tree/main/Week08](https://github.com/hoanganh15092006/CKBuilders/tree/main/Week08)

---

## 1. Week 8 Overview

Continuing through the **Intermediate** track of the CKBuilder Handbook, this week completes the remaining core Intermediate modules: **Molecule Binary Serialization**, **Custom Validating Type Scripts**, and **Nervos DAO**.

The project consists of two parts:

1. **Molecule + Custom Validating Rust Type Script (`ckb-rust-script/`):**
   - Defined a Molecule schema ([`schemas/counter.mol`](./ckb-rust-script/schemas/counter.mol)) for a 16-byte fixed-layout `CounterState { count: Uint64, step: Uint64 }`.
   - Built **`hoanganh-counter`** (`no_std` RISC-V Type Script) using `ckb-std` 1.1 and `molecule` 0.9 to enforce deterministic on-chain state transitions across `Source::GroupInput` and `Source::GroupOutput`:
     - **Genesis (`0 -> 1`):** `count == 0`, `step > 0`, valid 16-byte Molecule encoding.
     - **Increment (`1 -> 1`):** `output.step == input.step` (immutable) and `output.count == input.count + input.step`.
     - **Burn (`1 -> 0`):** Cleanly allowed to reclaim CKB capacity.
   - Verified 5 unit tests in `ckb-testtool` (genesis, valid increment, tampered count `error code 7`, tampered step `error code 8`, malformed Molecule bytes `error code 5`) and replayed both passing and failing JSON vectors in `ckb-debugger`.
2. **Live CKB Testnet Type Script State Machine & Nervos DAO (`scripts/`):**
   - Deployed `hoanganh-counter` to **CKB Testnet** via **Type ID**, created a live Molecule counter cell (`count=0, step=5`), verified live Testnet rejection (`error code 7`) on an invalid jump (`0 -> 999`), executed a valid transition (`0 -> 5`), and deposited **`102 CKB`** into **Nervos DAO** on Testnet.

---

## 2. Environment

### Part 1 — Rust Type Script & Molecule
- **OS:** Windows 11 + WSL2 (Ubuntu), workspace at `/mnt/d/CKBuilders/Week08/ckb-rust-script`
- **Rust Toolchain:** `rustc 1.100.1`, target `riscv64imac-unknown-none-elf`, Edition 2024 (`no_std`)
- **LLVM / C Compiler:** `clang-19` (`19.1.7`), `llvm-ar-19`, `llvm-objcopy-19`
- **Crates & Tools:** `ckb-std` 1.1.0, `molecule` 0.9.2 (`no_std`), `ckb-testtool` 1.1.1, `ckb-debugger` 1.1.2

### Part 2 — Testnet Scripts & Nervos DAO
- **Network:** CKB Testnet (Pudge — `ClientPublicTestnet`)
- **SDK & Runtime:** Node.js v22, TypeScript 5.7, `@ckb-ccc/shell` ^1.3.15, `tsx`

---

## 3. Evidence

### Part 1 — Molecule + Custom Type Script (`ckb-rust-script/`)

| ID | Step | Screenshot |
|---|---|---|
| 01 | Build `hoanganh-counter` RISC-V binary (`28,136` bytes) via `make build` | [`01_build_counter_type.png`](./evidence/01_build_counter_type.png) |
| 02 | Run all 5 `ckb-testtool` unit tests (2 pass + 3 expected rejections) | [`02_testtool_5_tests_passed.png`](./evidence/02_testtool_5_tests_passed.png) |
| 03 | Replay valid increment (`increment_success.json`) in `ckb-debugger` (`23,917` cycles) | [`03_debugger_increment_success.png`](./evidence/03_debugger_increment_success.png) |
| 04 | Replay tampered count (`increment_fail_count.json`) in `ckb-debugger` (exit `7`, `23,141` cycles) | [`04_debugger_increment_rejected.png`](./evidence/04_debugger_increment_rejected.png) |

### Part 2 — Live CKB Testnet State Machine & Nervos DAO

| ID | Step | Screenshot |
|---|---|---|
| 05 | Deploy `hoanganh-counter` Type Script with Type ID (`npm run deploy`) | [`05_testnet_deploy_type_id.png`](./evidence/05_testnet_deploy_type_id.png) |
| 06 | Create Molecule Counter Cell (`count=0, step=5`) (`npm run create`) | [`06_testnet_create_counter.png`](./evidence/06_testnet_create_counter.png) |
| 07 | Live Testnet node rejects invalid jump `0 -> 999` with `error code 7` (`npm run increment:wrong`) | [`07_testnet_increment_rejected.png`](./evidence/07_testnet_increment_rejected.png) |
| 08 | Valid on-chain state transition `0 -> 5` confirmed (`npm run increment`) | [`08_testnet_increment_success.png`](./evidence/08_testnet_increment_success.png) |
| 09 | Deposit `102 CKB` into **Nervos DAO** on CKB Testnet (`npm run dao:deposit`) | [`09_testnet_nervos_dao_deposit.png`](./evidence/09_testnet_nervos_dao_deposit.png) |

---

## 4. Molecule Schema & Type Script Error Codes

### Molecule Schema (`schemas/counter.mol`)

```molecule
array Uint64 [byte; 8];

struct CounterState {
    count: Uint64,
    step: Uint64,
}
```

### Custom Exit Codes

| Exit Code | Error Variant | Trigger Condition |
|---|---|---|
| `0` | `Ok` | Valid genesis (`0, step > 0`), valid increment (`count + step`), or clean burn |
| `5` | `InvalidMoleculeData` | Cell data fails Molecule 16-byte `CounterStateReader::verify` check |
| `6` | `InvalidGenesisState` | Initial cell has `count != 0` or `step == 0` |
| `7` | `InvalidCountTransition` | `output.count != input.count + input.step` (or overflow) |
| `8` | `ImmutableStepChanged` | `output.step != input.step` |
| `9` | `InvalidCellCount` | Invalid input/output cell count in the Type Script group |

---

## 5. Verified Results

### Local (`ckb-testtool` & `ckb-debugger`)

- **Compiled Stripped Binary:** `build/release/hoanganh-counter` (`28,136` bytes)

| Run | Result | Cycles |
|---|---|---|
| `cargo test` (`test_genesis_success`) | Passed (`Genesis verified: count=0, step=5`) | `23,090` |
| `cargo test` (`test_increment_success`) | Passed (`State transition verified: 0 -> 5 (step=5)`) | `26,024` |
| `cargo test` (`test_increment_wrong_count`) | Passed (rejected with `error code 7`) | — |
| `cargo test` (`test_immutable_step_changed`) | Passed (rejected with `error code 8`) | — |
| `cargo test` (`test_invalid_molecule_data`) | Passed (rejected with `error code 5`) | — |
| `ckb-debugger` (`increment_success.json`) | `Run result: 0` | `23,917` (23.4K) |
| `ckb-debugger` (`increment_fail_count.json`) | `Run result: 7` (`Invalid transition: expected 5, got 999`) | `23,141` (22.6K) |

### Live CKB Testnet Transactions (Pudge)

- **Deployer / Owner / Depositor:** `ckt1qzda0cr08m85hc8jlnfp3zer7xulejywt49kt2rr0vthywaa50xwsq2prryvze6fhufxkgjx35psh7w70k3hz7c3mtl4d`
- **Type ID Args:** `0x33aec1def4c5ace1776837d3f11429bcfcfac9d6042879db6db8890c4302d5e8`
- **Type Script Code Hash (`hashType: "type"`):** `0x74970e9c687d34920d601c858653b4cb050a70603a499eb94ad253e0cc31e012`
- **Type ID Deploy Tx:** [`0x5d86df1f69274766eec7f3b7ab5cf6cb9894e5a84b0a7428cbc230e3d5e316b3`](https://pudge.explorer.nervos.org/transaction/0x5d86df1f69274766eec7f3b7ab5cf6cb9894e5a84b0a7428cbc230e3d5e316b3)
- **Create Counter Cell (`{ count: 0, step: 5 }`, `0x00000000000000000500000000000000`):** [`0x822ce859ed55e3ae12ea75062c2d1434298ddfc7475fa22a0e344e4dc3aa45eb`](https://pudge.explorer.nervos.org/transaction/0x822ce859ed55e3ae12ea75062c2d1434298ddfc7475fa22a0e344e4dc3aa45eb)
- **Invalid Transition Test (`0 -> 999`):** Rejected on-chain by CKB Testnet node with `TransactionScriptError { source: Inputs[0].Type, cause: ValidationFailure: see error code 7 }`
- **Valid Increment Tx (`0 -> 5`, `0x05000000000000000500000000000000`):** [`0x2333af1cd4a30bf6367d139943a582deddf044db75452b87907dfd91e9c78857`](https://pudge.explorer.nervos.org/transaction/0x2333af1cd4a30bf6367d139943a582deddf044db75452b87907dfd91e9c78857)
- **Nervos DAO Deposit (`102 CKB`):** [`0x6dfe7967f85970a2e1b4c51ac58e5ed9670af3c80a4735a7c73ab0da6f9eff10`](https://pudge.explorer.nervos.org/transaction/0x6dfe7967f85970a2e1b4c51ac58e5ed9670af3c80a4735a7c73ab0da6f9eff10)

---

## 6. What I Learned

- **Lock Script vs. Type Script:** Whereas Week 7's Lock Script (`hoanganh-hashlock`) only ran on inputs to authorize spending, Week 8's Type Script (`hoanganh-counter`) executes on both creation (`GroupOutput`) and updates (`GroupInput` + `GroupOutput`), turning a CKB cell into a deterministic on-chain state machine.
- **Molecule Zero-Copy Serialization:** Using Molecule's fixed-width little-endian `struct` layout allows `CounterStateReader::from_slice` to validate and decode state directly from cell bytes in `no_std` without heap-heavy parsers (`23.9K` cycles).
- **Nervos DAO Integration:** Depositing into Nervos DAO via `ccc.KnownScript.NervosDao` requires attaching the official DAO Type Script (`0x82d76d...13f2e`), setting `outputsData` to 8 zero bytes (`0x0000000000000000`), and adding the DAO `cellDep`.

---

## 7. Next Week

With the **Intermediate** track of the CKBuilder Handbook completed, next week I plan to enter the **Advanced** track — exploring **SSRI (Script-Sourced Rich Information)** or **RGB++** (Bitcoin ↔ CKB isomorphic asset binding).
