#![cfg_attr(not(any(feature = "library", test)), no_std)]
#![cfg_attr(not(test), no_main)]

#[cfg(any(feature = "library", test))]
extern crate alloc;

#[cfg(not(any(feature = "library", test)))]
ckb_std::entry!(program_entry);

#[cfg(not(any(feature = "library", test)))]
ckb_std::default_alloc!(16384, 1258306, 64);

use ckb_std::{
    ckb_constants::Source,
    high_level::{load_cell_data, load_cell_lock_hash, load_script, QueryIter},
};

const UDT_LEN: usize = 16;
const OWNER_HASH_LEN: usize = 32;
const FLAGS_LEN: usize = 4;
const BASE_ARGS_LEN: usize = OWNER_HASH_LEN + FLAGS_LEN;

const FLAG_PLAIN_XUDT: u32 = 0;
const FLAG_MAX_TRANSFER_CAP: u32 = 1;
const FLAG_PAUSED: u32 = 2;

#[repr(i8)]
enum Error {
    InvalidArgsLength = 5,
    InflationDetected = 6,
    InvalidUdtData = 7,
    UnsupportedFlags = 8,
    TransferCapExceeded = 9,
    TokenPaused = 10,
    SysError = 11,
}

fn check_owner_mode(owner_lock_hash: &[u8]) -> bool {
    QueryIter::new(load_cell_lock_hash, Source::Input)
        .any(|lock_hash| lock_hash.as_slice() == owner_lock_hash)
}

fn parse_u128_le(data: &[u8]) -> Result<u128, Error> {
    if data.len() < UDT_LEN {
        return Err(Error::InvalidUdtData);
    }
    let mut buf = [0u8; 16];
    buf.copy_from_slice(&data[0..16]);
    Ok(u128::from_le_bytes(buf))
}

fn sum_inputs() -> Result<u128, Error> {
    let mut total: u128 = 0;
    for data in QueryIter::new(load_cell_data, Source::GroupInput) {
        let amount = parse_u128_le(&data)?;
        total = total.checked_add(amount).ok_or(Error::InflationDetected)?;
    }
    Ok(total)
}

fn sum_outputs_with_cap(cap: Option<u128>) -> Result<u128, Error> {
    let mut total: u128 = 0;
    for data in QueryIter::new(load_cell_data, Source::GroupOutput) {
        let amount = parse_u128_le(&data)?;
        if let Some(limit) = cap {
            if amount > limit {
                ckb_std::debug!(
                    "[HoangAnh xUDT] Transfer cap exceeded: output={} > cap={}",
                    amount,
                    limit
                );
                return Err(Error::TransferCapExceeded);
            }
        }
        total = total.checked_add(amount).ok_or(Error::InflationDetected)?;
    }
    Ok(total)
}

fn verify_xudt() -> Result<(), Error> {
    let script = load_script().map_err(|_| Error::SysError)?;
    let args = script.args().raw_data();
    if args.len() < BASE_ARGS_LEN {
        ckb_std::debug!("[HoangAnh xUDT] Args too short: {}", args.len());
        return Err(Error::InvalidArgsLength);
    }

    let owner_lock_hash = &args[0..OWNER_HASH_LEN];
    let flags = u32::from_le_bytes([args[32], args[33], args[34], args[35]]);

    let cap = match flags {
        FLAG_PLAIN_XUDT => None,
        FLAG_MAX_TRANSFER_CAP => {
            if args.len() < BASE_ARGS_LEN + UDT_LEN {
                ckb_std::debug!("[HoangAnh xUDT] Missing 16-byte transfer cap in args");
                return Err(Error::InvalidArgsLength);
            }
            let mut cap_buf = [0u8; 16];
            cap_buf.copy_from_slice(&args[BASE_ARGS_LEN..BASE_ARGS_LEN + UDT_LEN]);
            Some(u128::from_le_bytes(cap_buf))
        }
        FLAG_PAUSED => None,
        _ => {
            ckb_std::debug!("[HoangAnh xUDT] Unsupported xUDT flags: {}", flags);
            return Err(Error::UnsupportedFlags);
        }
    };

    if check_owner_mode(owner_lock_hash) {
        ckb_std::debug!(
            "[HoangAnh xUDT] Owner mode authorized (flags={}).",
            flags
        );
        return Ok(());
    }

    if flags == FLAG_PAUSED {
        ckb_std::debug!("[HoangAnh xUDT] Token is PAUSED! Non-owner transfer rejected.");
        return Err(Error::TokenPaused);
    }

    let input_total = sum_inputs()?;
    let output_total = sum_outputs_with_cap(cap)?;
    if output_total > input_total {
        ckb_std::debug!(
            "[HoangAnh xUDT] Inflation rejected: input={} < output={}",
            input_total,
            output_total
        );
        return Err(Error::InflationDetected);
    }

    ckb_std::debug!(
        "[HoangAnh xUDT] Transfer verified: input={} >= output={} (flags={})",
        input_total,
        output_total,
        flags
    );
    Ok(())
}

pub fn program_entry() -> i8 {
    match verify_xudt() {
        Ok(()) => 0,
        Err(err) => err as i8,
    }
}
