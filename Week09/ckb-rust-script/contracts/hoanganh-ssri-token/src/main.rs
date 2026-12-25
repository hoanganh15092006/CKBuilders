#![cfg_attr(not(any(feature = "library", test)), no_std)]
#![cfg_attr(not(test), no_main)]

#[cfg(any(feature = "library", test))]
extern crate alloc;

#[cfg(not(any(feature = "library", test)))]
ckb_std::entry!(program_entry);

#[cfg(not(any(feature = "library", test)))]
ckb_std::default_alloc!(16384, 1258306, 64);

mod ssri;

use ckb_std::{
    ckb_constants::Source,
    env::argv,
    high_level::{load_cell_data, load_cell_lock_hash, load_script, QueryIter},
};

const UDT_LEN: usize = 16;

#[repr(i8)]
enum Error {
    InvalidArgsLength = 5,
    InflationDetected = 6,
    InvalidUdtData = 7,
    SysError = 8,
}

fn check_owner_mode(owner_lock_hash: &[u8]) -> bool {
    QueryIter::new(load_cell_lock_hash, Source::Input)
        .any(|lock_hash| lock_hash.as_slice() == owner_lock_hash)
}

fn sum_udt_amounts(source: Source) -> Result<u128, Error> {
    let mut total: u128 = 0;
    for data in QueryIter::new(load_cell_data, source) {
        if data.len() < UDT_LEN {
            return Err(Error::InvalidUdtData);
        }
        let mut buf = [0u8; 16];
        buf.copy_from_slice(&data[0..16]);
        let amount = u128::from_le_bytes(buf);
        total = total.checked_add(amount).ok_or(Error::InflationDetected)?;
    }
    Ok(total)
}

fn verify_on_chain_udt() -> Result<(), Error> {
    let script = load_script().map_err(|_| Error::SysError)?;
    let args = script.args().raw_data();
    if args.len() != 32 {
        ckb_std::debug!(
            "[HoangAnh SSRI Token] Invalid owner_lock_hash args length: {}",
            args.len()
        );
        return Err(Error::InvalidArgsLength);
    }

    if check_owner_mode(args.as_ref()) {
        ckb_std::debug!("[HoangAnh SSRI Token] Owner mode authorized (mint/burn permitted).");
        return Ok(());
    }

    let input_total = sum_udt_amounts(Source::GroupInput)?;
    let output_total = sum_udt_amounts(Source::GroupOutput)?;
    if output_total > input_total {
        ckb_std::debug!(
            "[HoangAnh SSRI Token] Inflation rejected: input={} < output={}",
            input_total,
            output_total
        );
        return Err(Error::InflationDetected);
    }

    ckb_std::debug!(
        "[HoangAnh SSRI Token] Transfer verified: input={} >= output={}",
        input_total,
        output_total
    );
    Ok(())
}

#[cfg(all(target_arch = "riscv64", feature = "ssri-syscall"))]
const SYS_SET_CONTENT: u64 = 2103;

#[cfg(all(target_arch = "riscv64", feature = "ssri-syscall"))]
fn ssri_set_content(content: &[u8]) {
    let mut len = content.len() as u64;
    let len_ptr = &mut len as *mut u64 as u64;
    unsafe {
        core::arch::asm!(
            "ecall",
            inout("a0") content.as_ptr() as u64 => _,
            in("a1") len_ptr,
            in("a2") 0u64,
            in("a3") 0u64,
            in("a4") 0u64,
            in("a5") 0u64,
            in("a6") 0u64,
            in("a7") SYS_SET_CONTENT,
        );
    }
}

#[cfg(not(all(target_arch = "riscv64", feature = "ssri-syscall")))]
fn ssri_set_content(content: &[u8]) {
    ckb_std::debug!("[HoangAnh SSRI] Return Payload ({} bytes): {:02x?}", content.len(), content);
}

pub fn program_entry() -> i8 {
    let args = argv();
    if !args.is_empty() {
        return match ssri::dispatch(args) {
            Ok(content) => {
                ssri_set_content(&content);
                0
            }
            Err(err) => err as i8,
        };
    }

    match verify_on_chain_udt() {
        Ok(()) => 0,
        Err(err) => err as i8,
    }
}
