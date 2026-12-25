# hoanganh-ssri-token (SSRI-Compliant UDT Contract — Week 09)

Dual-mode `no_std` RISC-V smart contract for Nervos CKB implementing both **on-chain UDT conservation / owner-minting validation** and **SSRI (Script-Sourced Rich Information)** off-chain method queries (`SSRI.version`, `SSRI.get_methods`, `SSRI.has_methods`, `UDT.name`, `UDT.symbol`, `UDT.decimals`, `UDT.icon`).

## Commands (WSL Ubuntu)

```bash
make build
cargo test -- --nocapture
```
