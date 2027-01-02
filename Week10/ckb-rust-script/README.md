# hoanganh-xudt-cap (Extensible xUDT with Transfer Cap & Pause Flags — Week 10)

Custom `no_std` RISC-V xUDT Type Script implementing `owner_lock_hash[32] + flags[4] + extension_args`:
- `flags = 0`: Plain xUDT (owner mode + conservation).
- `flags = 1`: Max-Transfer-Cap Extension (`max_per_output: u128` LE in `args[36..52]`, rejects over-cap with `error code 9`).
- `flags = 2`: Emergency Pause Extension (rejects non-owner transfers with `error code 10`).

## Commands (WSL Ubuntu)

```bash
make build
cargo test -- --nocapture
ckb-debugger --tx-file tests/test-vectors/transfer_within_cap.json --script-group-type type --cell-index 0 --cell-type input
ckb-debugger --tx-file tests/test-vectors/transfer_over_cap.json --script-group-type type --cell-index 0 --cell-type input
```
