use ckb_testtool::builtin::ALWAYS_SUCCESS;
use ckb_testtool::ckb_types::{bytes::Bytes, core::TransactionBuilder, packed::*, prelude::*};
use ckb_testtool::context::Context;
use std::fs;
use std::path::PathBuf;

const MAX_CYCLES: u64 = 10_000_000;

fn encode_counter_state(count: u64, step: u64) -> Bytes {
    let mut buf = Vec::with_capacity(16);
    buf.extend_from_slice(&count.to_le_bytes());
    buf.extend_from_slice(&step.to_le_bytes());
    Bytes::from(buf)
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

fn setup_scripts(context: &mut Context) -> (Script, Script) {
    let lock_out_point = context.deploy_cell(ALWAYS_SUCCESS.clone());
    let lock_script = context
        .build_script(&lock_out_point, Bytes::new())
        .expect("always success lock");
    let type_out_point = context.deploy_cell_by_name("hoanganh-counter");
    let type_script = context
        .build_script(&type_out_point, Bytes::from_static(b"HOANGANH-W08"))
        .expect("counter type script");
    (lock_script, type_script)
}

#[test]
fn test_genesis_success() {
    let mut context = Context::default();
    let (lock_script, type_script) = setup_scripts(&mut context);

    let funding_input = context.create_cell(
        CellOutput::new_builder()
            .capacity(1000)
            .lock(lock_script.clone())
            .build(),
        Bytes::new(),
    );

    let tx = TransactionBuilder::default()
        .input(CellInput::new_builder().previous_output(funding_input).build())
        .output(
            CellOutput::new_builder()
                .capacity(1000)
                .lock(lock_script)
                .type_(Some(type_script).pack())
                .build(),
        )
        .output_data(encode_counter_state(0, 5).pack())
        .build();
    let tx = context.complete_tx(tx);

    let cycles = context.verify_tx(&tx, MAX_CYCLES).expect("genesis must pass");
    println!("test_genesis_success consume cycles: {}", cycles);
}

#[test]
fn test_increment_success() {
    let mut context = Context::default();
    let (lock_script, type_script) = setup_scripts(&mut context);

    let counter_input = context.create_cell(
        CellOutput::new_builder()
            .capacity(1000)
            .lock(lock_script.clone())
            .type_(Some(type_script.clone()).pack())
            .build(),
        encode_counter_state(0, 5),
    );

    let tx = TransactionBuilder::default()
        .input(CellInput::new_builder().previous_output(counter_input).build())
        .output(
            CellOutput::new_builder()
                .capacity(1000)
                .lock(lock_script)
                .type_(Some(type_script).pack())
                .build(),
        )
        .output_data(encode_counter_state(5, 5).pack())
        .build();
    let tx = context.complete_tx(tx);
    dump_vector(&context, &tx, "increment_success.json");

    let cycles = context
        .verify_tx(&tx, MAX_CYCLES)
        .expect("valid increment 0 -> 5 must pass");
    println!("test_increment_success consume cycles: {}", cycles);
}

#[test]
fn test_increment_wrong_count() {
    let mut context = Context::default();
    let (lock_script, type_script) = setup_scripts(&mut context);

    let counter_input = context.create_cell(
        CellOutput::new_builder()
            .capacity(1000)
            .lock(lock_script.clone())
            .type_(Some(type_script.clone()).pack())
            .build(),
        encode_counter_state(0, 5),
    );

    let tx = TransactionBuilder::default()
        .input(CellInput::new_builder().previous_output(counter_input).build())
        .output(
            CellOutput::new_builder()
                .capacity(1000)
                .lock(lock_script)
                .type_(Some(type_script).pack())
                .build(),
        )
        .output_data(encode_counter_state(999, 5).pack())
        .build();
    let tx = context.complete_tx(tx);
    dump_vector(&context, &tx, "increment_fail_count.json");

    let err = context
        .verify_tx(&tx, MAX_CYCLES)
        .expect_err("wrong count jump must be rejected");
    let msg = format!("{:?}", err);
    println!("test_increment_wrong_count error: {}", msg);
    assert!(msg.contains("error code 7"), "expected error code 7, got {}", msg);
}

#[test]
fn test_immutable_step_changed() {
    let mut context = Context::default();
    let (lock_script, type_script) = setup_scripts(&mut context);

    let counter_input = context.create_cell(
        CellOutput::new_builder()
            .capacity(1000)
            .lock(lock_script.clone())
            .type_(Some(type_script.clone()).pack())
            .build(),
        encode_counter_state(5, 5),
    );

    let tx = TransactionBuilder::default()
        .input(CellInput::new_builder().previous_output(counter_input).build())
        .output(
            CellOutput::new_builder()
                .capacity(1000)
                .lock(lock_script)
                .type_(Some(type_script).pack())
                .build(),
        )
        .output_data(encode_counter_state(10, 10).pack())
        .build();
    let tx = context.complete_tx(tx);

    let err = context
        .verify_tx(&tx, MAX_CYCLES)
        .expect_err("changing step must be rejected");
    let msg = format!("{:?}", err);
    println!("test_immutable_step_changed error: {}", msg);
    assert!(msg.contains("error code 8"), "expected error code 8, got {}", msg);
}

#[test]
fn test_invalid_molecule_data() {
    let mut context = Context::default();
    let (lock_script, type_script) = setup_scripts(&mut context);

    let funding_input = context.create_cell(
        CellOutput::new_builder()
            .capacity(1000)
            .lock(lock_script.clone())
            .build(),
        Bytes::new(),
    );

    let tx = TransactionBuilder::default()
        .input(CellInput::new_builder().previous_output(funding_input).build())
        .output(
            CellOutput::new_builder()
                .capacity(1000)
                .lock(lock_script)
                .type_(Some(type_script).pack())
                .build(),
        )
        .output_data(Bytes::from_static(b"BAD-DATA").pack())
        .build();
    let tx = context.complete_tx(tx);

    let err = context
        .verify_tx(&tx, MAX_CYCLES)
        .expect_err("malformed molecule data must be rejected");
    let msg = format!("{:?}", err);
    println!("test_invalid_molecule_data error: {}", msg);
    assert!(msg.contains("error code 5"), "expected error code 5, got {}", msg);
}
