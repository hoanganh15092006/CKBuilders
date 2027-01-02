use ckb_testtool::builtin::ALWAYS_SUCCESS;
use ckb_testtool::ckb_types::{bytes::Bytes, core::TransactionBuilder, packed::*, prelude::*};
use ckb_testtool::context::Context;
use std::fs;
use std::path::PathBuf;

const MAX_CYCLES: u64 = 10_000_000;
const UNIT: u128 = 100_000_000;

fn encode_u128(val: u128) -> Bytes {
    Bytes::from(val.to_le_bytes().to_vec())
}

fn build_xudt_args(owner_hash: &[u8], flags: u32, cap: Option<u128>) -> Bytes {
    let mut out = Vec::new();
    out.extend_from_slice(owner_hash);
    out.extend_from_slice(&flags.to_le_bytes());
    if let Some(limit) = cap {
        out.extend_from_slice(&limit.to_le_bytes());
    }
    Bytes::from(out)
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

fn setup(context: &mut Context, flags: u32, cap: Option<u128>) -> (Script, Script, Script) {
    let lock_out = context.deploy_cell(ALWAYS_SUCCESS.clone());
    let owner_lock = context
        .build_script(&lock_out, Bytes::from_static(b"HOANGANH-OWNER"))
        .expect("owner lock");
    let user_lock = context
        .build_script(&lock_out, Bytes::from_static(b"USER-LOCK"))
        .expect("user lock");

    let xudt_out = context.deploy_cell_by_name("hoanganh-xudt-cap");
    let owner_hash = owner_lock.calc_script_hash().raw_data();
    let args = build_xudt_args(&owner_hash, flags, cap);
    let xudt_type = context
        .build_script(&xudt_out, args)
        .expect("xudt type script");
    (owner_lock, user_lock, xudt_type)
}

#[test]
fn test_owner_mint_with_cap_flag() {
    let mut context = Context::default();
    let (owner_lock, user_lock, xudt_type) = setup(&mut context, 1, Some(500 * UNIT));

    let owner_in = context.create_cell(
        CellOutput::new_builder()
            .capacity(1000)
            .lock(owner_lock)
            .build(),
        Bytes::new(),
    );

    let tx = TransactionBuilder::default()
        .input(CellInput::new_builder().previous_output(owner_in).build())
        .output(
            CellOutput::new_builder()
                .capacity(1000)
                .lock(user_lock)
                .type_(Some(xudt_type).pack())
                .build(),
        )
        .output_data(encode_u128(1000 * UNIT).pack())
        .build();
    let tx = context.complete_tx(tx);

    let cycles = context
        .verify_tx(&tx, MAX_CYCLES)
        .expect("owner mint above cap must pass");
    println!("test_owner_mint_with_cap_flag consume cycles: {}", cycles);
}

#[test]
fn test_transfer_within_cap_success() {
    let mut context = Context::default();
    let (_owner_lock, user_lock, xudt_type) = setup(&mut context, 1, Some(500 * UNIT));

    let token_in = context.create_cell(
        CellOutput::new_builder()
            .capacity(1500)
            .lock(user_lock.clone())
            .type_(Some(xudt_type.clone()).pack())
            .build(),
        encode_u128(1000 * UNIT),
    );

    let tx = TransactionBuilder::default()
        .input(CellInput::new_builder().previous_output(token_in).build())
        .outputs(vec![
            CellOutput::new_builder()
                .capacity(500)
                .lock(user_lock.clone())
                .type_(Some(xudt_type.clone()).pack())
                .build(),
            CellOutput::new_builder()
                .capacity(500)
                .lock(user_lock.clone())
                .type_(Some(xudt_type.clone()).pack())
                .build(),
            CellOutput::new_builder()
                .capacity(500)
                .lock(user_lock)
                .type_(Some(xudt_type).pack())
                .build(),
        ])
        .outputs_data(
            vec![
                encode_u128(400 * UNIT),
                encode_u128(400 * UNIT),
                encode_u128(200 * UNIT),
            ]
            .pack(),
        )
        .build();
    let tx = context.complete_tx(tx);
    dump_vector(&context, &tx, "transfer_within_cap.json");

    let cycles = context
        .verify_tx(&tx, MAX_CYCLES)
        .expect("transfer within cap must pass");
    println!("test_transfer_within_cap_success consume cycles: {}", cycles);
}

#[test]
fn test_transfer_exceeds_cap_rejected() {
    let mut context = Context::default();
    let (_owner_lock, user_lock, xudt_type) = setup(&mut context, 1, Some(500 * UNIT));

    let token_in = context.create_cell(
        CellOutput::new_builder()
            .capacity(1000)
            .lock(user_lock.clone())
            .type_(Some(xudt_type.clone()).pack())
            .build(),
        encode_u128(1000 * UNIT),
    );

    let tx = TransactionBuilder::default()
        .input(CellInput::new_builder().previous_output(token_in).build())
        .outputs(vec![
            CellOutput::new_builder()
                .capacity(500)
                .lock(user_lock.clone())
                .type_(Some(xudt_type.clone()).pack())
                .build(),
            CellOutput::new_builder()
                .capacity(500)
                .lock(user_lock)
                .type_(Some(xudt_type).pack())
                .build(),
        ])
        .outputs_data(vec![encode_u128(700 * UNIT), encode_u128(300 * UNIT)].pack())
        .build();
    let tx = context.complete_tx(tx);
    dump_vector(&context, &tx, "transfer_over_cap.json");

    let err = context
        .verify_tx(&tx, MAX_CYCLES)
        .expect_err("transfer over cap must be rejected");
    let msg = format!("{:?}", err);
    println!("test_transfer_exceeds_cap_rejected error: {}", msg);
    assert!(msg.contains("error code 9"), "expected error code 9, got {}", msg);
}

#[test]
fn test_transfer_paused_rejected() {
    let mut context = Context::default();
    let (_owner_lock, user_lock, xudt_type) = setup(&mut context, 2, None);

    let token_in = context.create_cell(
        CellOutput::new_builder()
            .capacity(1000)
            .lock(user_lock.clone())
            .type_(Some(xudt_type.clone()).pack())
            .build(),
        encode_u128(100 * UNIT),
    );

    let tx = TransactionBuilder::default()
        .input(CellInput::new_builder().previous_output(token_in).build())
        .output(
            CellOutput::new_builder()
                .capacity(1000)
                .lock(user_lock)
                .type_(Some(xudt_type).pack())
                .build(),
        )
        .output_data(encode_u128(100 * UNIT).pack())
        .build();
    let tx = context.complete_tx(tx);

    let err = context
        .verify_tx(&tx, MAX_CYCLES)
        .expect_err("paused token transfer must be rejected");
    let msg = format!("{:?}", err);
    println!("test_transfer_paused_rejected error: {}", msg);
    assert!(msg.contains("error code 10"), "expected error code 10, got {}", msg);
}

#[test]
fn test_inflation_rejected() {
    let mut context = Context::default();
    let (_owner_lock, user_lock, xudt_type) = setup(&mut context, 1, Some(500 * UNIT));

    let token_in = context.create_cell(
        CellOutput::new_builder()
            .capacity(1000)
            .lock(user_lock.clone())
            .type_(Some(xudt_type.clone()).pack())
            .build(),
        encode_u128(300 * UNIT),
    );

    let tx = TransactionBuilder::default()
        .input(CellInput::new_builder().previous_output(token_in).build())
        .output(
            CellOutput::new_builder()
                .capacity(1000)
                .lock(user_lock)
                .type_(Some(xudt_type).pack())
                .build(),
        )
        .output_data(encode_u128(400 * UNIT).pack())
        .build();
    let tx = context.complete_tx(tx);

    let err = context
        .verify_tx(&tx, MAX_CYCLES)
        .expect_err("inflation must be rejected");
    let msg = format!("{:?}", err);
    println!("test_inflation_rejected error: {}", msg);
    assert!(msg.contains("error code 6"), "expected error code 6, got {}", msg);
}

#[test]
fn test_unsupported_flags_rejected() {
    let mut context = Context::default();
    let (_owner_lock, user_lock, xudt_type) = setup(&mut context, 99, None);

    let token_in = context.create_cell(
        CellOutput::new_builder()
            .capacity(1000)
            .lock(user_lock.clone())
            .type_(Some(xudt_type.clone()).pack())
            .build(),
        encode_u128(100 * UNIT),
    );

    let tx = TransactionBuilder::default()
        .input(CellInput::new_builder().previous_output(token_in).build())
        .output(
            CellOutput::new_builder()
                .capacity(1000)
                .lock(user_lock)
                .type_(Some(xudt_type).pack())
                .build(),
        )
        .output_data(encode_u128(100 * UNIT).pack())
        .build();
    let tx = context.complete_tx(tx);

    let err = context
        .verify_tx(&tx, MAX_CYCLES)
        .expect_err("unsupported flags must be rejected");
    let msg = format!("{:?}", err);
    println!("test_unsupported_flags_rejected error: {}", msg);
    assert!(msg.contains("error code 8"), "expected error code 8, got {}", msg);
}
