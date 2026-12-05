use ckb_testtool::ckb_types::{bytes::Bytes, core::TransactionBuilder, packed::*, prelude::*};
use ckb_testtool::context::Context;
use std::fs;
use std::path::PathBuf;

#[test]
fn test_hello_hoanganh() {
    let mut context = Context::default();
    let out_point = context.deploy_cell_by_name("hello-hoanganh");

    let lock_script = context
        .build_script(&out_point, Bytes::from_static(b"HOANGANH"))
        .expect("script");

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
    let outputs = vec![
        CellOutput::new_builder()
            .capacity(500)
            .lock(lock_script.clone())
            .build(),
        CellOutput::new_builder()
            .capacity(500)
            .lock(lock_script)
            .build(),
    ];
    let outputs_data = vec![Bytes::new(); 2];

    let tx = TransactionBuilder::default()
        .input(input)
        .outputs(outputs)
        .outputs_data(outputs_data.pack())
        .build();
    let tx = context.complete_tx(tx);

    let cycles = context
        .verify_tx(&tx, 10_000_000)
        .expect("pass verification");
    println!("hello-hoanganh consume cycles: {}", cycles);
}

#[test]
fn test_inspect_args() {
    let mut context = Context::default();
    let out_point = context.deploy_cell_by_name("inspect-args");

    let lock_script = context
        .build_script(&out_point, Bytes::from_static(b"HOANGANH-W06"))
        .expect("script");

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
    let outputs = vec![
        CellOutput::new_builder()
            .capacity(500)
            .lock(lock_script.clone())
            .build(),
        CellOutput::new_builder()
            .capacity(500)
            .lock(lock_script)
            .build(),
    ];
    let outputs_data = vec![Bytes::new(); 2];

    let tx = TransactionBuilder::default()
        .input(input)
        .outputs(outputs)
        .outputs_data(outputs_data.pack())
        .build();
    let tx = context.complete_tx(tx);

    let mock_tx = context.dump_tx(&tx).expect("dump tx info");
    let tx_json = serde_json::to_string_pretty(&mock_tx).expect("tx format json");

    let vector_dir = PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("test-vectors");
    fs::create_dir_all(&vector_dir).expect("create test-vectors dir");
    let vector_path = vector_dir.join("test_inspect_args.json");
    fs::write(&vector_path, &tx_json).expect("write test vector json");
    println!("Dumped tx JSON to: {}", vector_path.display());

    let cycles = context
        .verify_tx(&tx, 10_000_000)
        .expect("pass verification");
    println!("inspect-args consume cycles: {}", cycles);
}

#[test]
fn test_inspect_args_empty() {
    let mut context = Context::default();
    let out_point = context.deploy_cell_by_name("inspect-args");

    let lock_script = context
        .build_script(&out_point, Bytes::new())
        .expect("script");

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

    let tx = TransactionBuilder::default()
        .input(input)
        .outputs(outputs)
        .outputs_data(outputs_data.pack())
        .build();
    let tx = context.complete_tx(tx);

    let cycles = context
        .verify_tx(&tx, 10_000_000)
        .expect("pass verification");
    println!("inspect-args (empty) consume cycles: {}", cycles);
}
