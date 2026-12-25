use blake2b_ref::Blake2bBuilder;
use ckb_testtool::builtin::ALWAYS_SUCCESS;
use ckb_testtool::ckb_types::{bytes::Bytes, core::TransactionBuilder, packed::*, prelude::*};
use ckb_testtool::context::Context;
use std::fs;
use std::path::PathBuf;

const MAX_CYCLES: u64 = 10_000_000;

fn encode_udt(amount: u128) -> Bytes {
    Bytes::from(amount.to_le_bytes().to_vec())
}

fn ssri_method_path_hex(name: &str) -> String {
    let mut blake2b = Blake2bBuilder::new(32)
        .personal(b"ckb-default-hash")
        .build();
    blake2b.update(name.as_bytes());
    let mut hash = [0u8; 32];
    blake2b.finalize(&mut hash);
    format!(
        "0x{:02x}{:02x}{:02x}{:02x}{:02x}{:02x}{:02x}{:02x}",
        hash[0], hash[1], hash[2], hash[3], hash[4], hash[5], hash[6], hash[7]
    )
}

fn dump_vector(
    context: &Context,
    tx: &ckb_testtool::ckb_types::core::TransactionView,
    filename: &str,
) {
    let mock_tx = context.dump_tx(tx).expect("dump tx info");
    let tx_json = serde_json::to_string_pretty(&mock_tx).expect("tx format json");
    let vector_dir = PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("test-vectors");
    fs::create_dir_all(&vector_dir).expect("create test-vectors dir");
    let vector_path = vector_dir.join(filename);
    fs::write(&vector_path, tx_json).expect("write test vector json");
    println!("Dumped tx JSON to: {}", vector_path.display());
}

fn setup(context: &mut Context) -> (Script, Script, Script) {
    let lock_out = context.deploy_cell(ALWAYS_SUCCESS.clone());
    let owner_lock = context
        .build_script(&lock_out, Bytes::from_static(b"HOANGANH-OWNER"))
        .expect("owner lock");
    let user_lock = context
        .build_script(&lock_out, Bytes::from_static(b"USER-LOCK"))
        .expect("user lock");

    let token_out = context.deploy_cell_by_name("hoanganh-ssri-token");
    let owner_hash = owner_lock.calc_script_hash().raw_data();
    let token_type = context
        .build_script(&token_out, owner_hash)
        .expect("ssri token type script");
    (owner_lock, user_lock, token_type)
}

#[test]
fn test_ssri_method_paths() {
    let methods = [
        "SSRI.version",
        "SSRI.get_methods",
        "SSRI.has_methods",
        "UDT.name",
        "UDT.symbol",
        "UDT.decimals",
        "UDT.icon",
    ];
    for m in methods {
        println!("SSRI method {:<18} => {}", m, ssri_method_path_hex(m));
    }
}

#[test]
fn test_udt_owner_mint_success() {
    let mut context = Context::default();
    let (owner_lock, user_lock, token_type) = setup(&mut context);

    let owner_input = context.create_cell(
        CellOutput::new_builder()
            .capacity(1000)
            .lock(owner_lock)
            .build(),
        Bytes::new(),
    );

    let tx = TransactionBuilder::default()
        .input(CellInput::new_builder().previous_output(owner_input).build())
        .output(
            CellOutput::new_builder()
                .capacity(1000)
                .lock(user_lock)
                .type_(Some(token_type).pack())
                .build(),
        )
        .output_data(encode_udt(1_000_00000000).pack())
        .build();
    let tx = context.complete_tx(tx);
    dump_vector(&context, &tx, "mint_success.json");

    let cycles = context
        .verify_tx(&tx, MAX_CYCLES)
        .expect("owner mint must pass");
    println!("test_udt_owner_mint_success consume cycles: {}", cycles);
}

#[test]
fn test_udt_transfer_success() {
    let mut context = Context::default();
    let (_owner_lock, user_lock, token_type) = setup(&mut context);

    let token_input = context.create_cell(
        CellOutput::new_builder()
            .capacity(1000)
            .lock(user_lock.clone())
            .type_(Some(token_type.clone()).pack())
            .build(),
        encode_udt(1_000_00000000),
    );

    let tx = TransactionBuilder::default()
        .input(CellInput::new_builder().previous_output(token_input).build())
        .outputs(vec![
            CellOutput::new_builder()
                .capacity(500)
                .lock(user_lock.clone())
                .type_(Some(token_type.clone()).pack())
                .build(),
            CellOutput::new_builder()
                .capacity(500)
                .lock(user_lock)
                .type_(Some(token_type).pack())
                .build(),
        ])
        .outputs_data(vec![encode_udt(400_00000000), encode_udt(600_00000000)].pack())
        .build();
    let tx = context.complete_tx(tx);
    dump_vector(&context, &tx, "transfer_success.json");

    let cycles = context
        .verify_tx(&tx, MAX_CYCLES)
        .expect("balanced transfer must pass");
    println!("test_udt_transfer_success consume cycles: {}", cycles);
}

#[test]
fn test_udt_inflation_rejected() {
    let mut context = Context::default();
    let (_owner_lock, user_lock, token_type) = setup(&mut context);

    let token_input = context.create_cell(
        CellOutput::new_builder()
            .capacity(1000)
            .lock(user_lock.clone())
            .type_(Some(token_type.clone()).pack())
            .build(),
        encode_udt(600_00000000),
    );

    let tx = TransactionBuilder::default()
        .input(CellInput::new_builder().previous_output(token_input).build())
        .output(
            CellOutput::new_builder()
                .capacity(1000)
                .lock(user_lock)
                .type_(Some(token_type).pack())
                .build(),
        )
        .output_data(encode_udt(999_00000000).pack())
        .build();
    let tx = context.complete_tx(tx);
    dump_vector(&context, &tx, "transfer_fail_inflation.json");

    let err = context
        .verify_tx(&tx, MAX_CYCLES)
        .expect_err("non-owner inflation must be rejected");
    let msg = format!("{:?}", err);
    println!("test_udt_inflation_rejected error: {}", msg);
    assert!(msg.contains("error code 6"), "expected error code 6, got {}", msg);
}

#[test]
fn test_udt_invalid_data_rejected() {
    let mut context = Context::default();
    let (_owner_lock, user_lock, token_type) = setup(&mut context);

    let token_input = context.create_cell(
        CellOutput::new_builder()
            .capacity(1000)
            .lock(user_lock.clone())
            .type_(Some(token_type.clone()).pack())
            .build(),
        Bytes::from_static(b"SHORT"),
    );

    let tx = TransactionBuilder::default()
        .input(CellInput::new_builder().previous_output(token_input).build())
        .output(
            CellOutput::new_builder()
                .capacity(1000)
                .lock(user_lock)
                .type_(Some(token_type).pack())
                .build(),
        )
        .output_data(encode_udt(100).pack())
        .build();
    let tx = context.complete_tx(tx);

    let err = context
        .verify_tx(&tx, MAX_CYCLES)
        .expect_err("short UDT data must be rejected");
    let msg = format!("{:?}", err);
    println!("test_udt_invalid_data_rejected error: {}", msg);
    assert!(msg.contains("error code 7"), "expected error code 7, got {}", msg);
}
