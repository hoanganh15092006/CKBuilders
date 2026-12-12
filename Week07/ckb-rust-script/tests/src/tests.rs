use blake2b_ref::Blake2bBuilder;
use ckb_testtool::ckb_types::{bytes::Bytes, core::TransactionBuilder, packed::*, prelude::*};
use ckb_testtool::context::Context;
use std::fs;
use std::path::PathBuf;

const MAX_CYCLES: u64 = 10_000_000;
const SECRET: &[u8] = b"HOANGANH-WEEK07-SECRET";

fn ckb_hash(data: &[u8]) -> [u8; 32] {
    let mut blake2b = Blake2bBuilder::new(32)
        .personal(b"ckb-default-hash")
        .build();
    blake2b.update(data);
    let mut out = [0u8; 32];
    blake2b.finalize(&mut out);
    out
}

fn dump_vector(context: &Context, tx: &ckb_testtool::ckb_types::core::TransactionView, filename: &str) {
    let mock_tx = context.dump_tx(tx).expect("dump tx info");
    let tx_json = serde_json::to_string_pretty(&mock_tx).expect("tx format json");
    let vector_dir = PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("test-vectors");
    fs::create_dir_all(&vector_dir).expect("create test-vectors dir");
    let vector_path = vector_dir.join(filename);
    fs::write(&vector_path, tx_json).expect("write test vector json");
    println!("Dumped tx JSON to: {}", vector_path.display());
}

fn build_tx(
    context: &mut Context,
    args: Bytes,
    witness_lock: Option<Bytes>,
) -> ckb_testtool::ckb_types::core::TransactionView {
    let out_point = context.deploy_cell_by_name("hoanganh-hashlock");
    let lock_script = context.build_script(&out_point, args).expect("script");

    let input_out_point = context.create_cell(
        CellOutput::new_builder()
            .capacity(1000)
            .lock(lock_script.clone())
            .build(),
        Bytes::new(),
    );
    let input = CellInput::new_builder()
        .previous_output(input_out_point)
        .build();
    let outputs = vec![CellOutput::new_builder()
        .capacity(1000)
        .lock(lock_script)
        .build()];
    let outputs_data = vec![Bytes::new()];

    let mut builder = TransactionBuilder::default()
        .input(input)
        .outputs(outputs)
        .outputs_data(outputs_data.pack());

    if let Some(preimage) = witness_lock {
        let witness_args = WitnessArgs::new_builder()
            .lock(Some(preimage).pack())
            .build();
        builder = builder.witness(witness_args.as_bytes().pack());
    }

    context.complete_tx(builder.build())
}

#[test]
fn test_unlock_success() {
    let mut context = Context::default();
    let expected_hash = ckb_hash(SECRET);
    let tx = build_tx(
        &mut context,
        Bytes::from(expected_hash.to_vec()),
        Some(Bytes::from_static(SECRET)),
    );
    dump_vector(&context, &tx, "unlock_success.json");

    let cycles = context
        .verify_tx(&tx, MAX_CYCLES)
        .expect("unlock with valid secret must pass");
    println!("test_unlock_success consume cycles: {}", cycles);
}

#[test]
fn test_unlock_wrong_preimage() {
    let mut context = Context::default();
    let expected_hash = ckb_hash(SECRET);
    let tx = build_tx(
        &mut context,
        Bytes::from(expected_hash.to_vec()),
        Some(Bytes::from_static(b"WRONG-SECRET")),
    );
    dump_vector(&context, &tx, "unlock_fail_mismatch.json");

    let err = context
        .verify_tx(&tx, MAX_CYCLES)
        .expect_err("wrong preimage must be rejected");
    let msg = format!("{:?}", err);
    println!("test_unlock_wrong_preimage error: {}", msg);
    assert!(msg.contains("error code 8"), "expected error code 8, got {}", msg);
}

#[test]
fn test_unlock_missing_witness() {
    let mut context = Context::default();
    let expected_hash = ckb_hash(SECRET);
    let tx = build_tx(&mut context, Bytes::from(expected_hash.to_vec()), None);

    let err = context
        .verify_tx(&tx, MAX_CYCLES)
        .expect_err("missing witness must be rejected");
    let msg = format!("{:?}", err);
    println!("test_unlock_missing_witness error: {}", msg);
    assert!(msg.contains("error code 6"), "expected error code 6, got {}", msg);
}

#[test]
fn test_unlock_invalid_args_len() {
    let mut context = Context::default();
    let tx = build_tx(
        &mut context,
        Bytes::from_static(b"SHORT"),
        Some(Bytes::from_static(SECRET)),
    );

    let err = context
        .verify_tx(&tx, MAX_CYCLES)
        .expect_err("invalid args length must be rejected");
    let msg = format!("{:?}", err);
    println!("test_unlock_invalid_args_len error: {}", msg);
    assert!(msg.contains("error code 5"), "expected error code 5, got {}", msg);
}
