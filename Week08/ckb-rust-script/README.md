# hoanganh-counter (Molecule + CKB Type Script — Week 08)

Custom validating `no_std` RISC-V Type Script for Nervos CKB using Molecule binary serialization (`schemas/counter.mol`).

## State Machine Rules

- **Molecule Struct (`CounterState`, 16 bytes):** `count: Uint64` (LE) + `step: Uint64` (LE).
- **Genesis (0 inputs, 1 output):** `count == 0` and `step > 0`.
- **Increment (1 input, 1 output):** `output.step == input.step` and `output.count == input.count + input.step`.
- **Burn (1 input, 0 outputs):** Allowed (`0`).

## Commands (WSL Ubuntu)

```bash
make build
cargo test -- --nocapture
ckb-debugger --tx-file tests/test-vectors/increment_success.json --script-group-type type --cell-index 0 --cell-type input
ckb-debugger --tx-file tests/test-vectors/increment_fail_count.json --script-group-type type --cell-index 0 --cell-type input
```
