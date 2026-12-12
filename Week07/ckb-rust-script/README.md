# hoanganh-hashlock (CKB Rust Lock Script — Week 07)

Custom validating `no_std` RISC-V lock script for Nervos CKB built with `ckb-std` 1.1 and `blake2b-ref` 0.3.

## Validation Logic

1. Reads `script.args` (expects 32-byte CKB Blake2b-256 hash; otherwise returns error code `5`).
2. Loads `WitnessArgs` from `Source::GroupInput` index `0` and extracts `WitnessArgs.lock` (missing -> error code `6`, empty -> error code `7`).
3. Computes `blake2b_256(preimage)` using CKB's `"ckb-default-hash"` personalization.
4. Returns `0` if the digest matches `script.args`, or error code `8` (`HashMismatch`) otherwise.

## Commands (WSL Ubuntu)

```bash
make build
cargo test -- --nocapture
ckb-debugger --tx-file tests/test-vectors/unlock_success.json --script-group-type lock --cell-index 0 --cell-type input
ckb-debugger --tx-file tests/test-vectors/unlock_fail_mismatch.json --script-group-type lock --cell-index 0 --cell-type input
```
