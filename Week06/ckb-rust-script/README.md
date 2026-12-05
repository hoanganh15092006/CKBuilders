# CKB Rust Scripts (Nguyen Hoang Anh — Week 06)

Minimal `no_std` RISC-V smart contracts for Nervos CKB built with `ckb-std` 1.1 and tested with `ckb-testtool` 1.1 and `ckb-debugger`.

## Contracts

- `contracts/hello-hoanganh`: Prints `Hello CKB from Nguyen Hoang Anh (CKBuilders Week 06)!` and returns `0`.
- `contracts/inspect-args`: Loads its own script via `ckb_std::high_level::load_script()`, prints the byte length, hex bytes, and UTF-8 preview of `args`, and returns `0`.

## Commands (WSL Ubuntu)

```bash
make build
ckb-debugger --bin build/release/hello-hoanganh
ckb-debugger --bin build/release/inspect-args
cargo test -- --nocapture
ckb-debugger --tx-file tests/test-vectors/test_inspect_args.json --script-group-type lock --cell-index 0 --cell-type input
```
