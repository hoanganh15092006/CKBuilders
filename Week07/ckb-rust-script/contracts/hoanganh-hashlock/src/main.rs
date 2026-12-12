#![cfg_attr(not(any(feature = "library", test)), no_std)]
#![cfg_attr(not(test), no_main)]

#[cfg(any(feature = "library", test))]
extern crate alloc;

#[cfg(not(any(feature = "library", test)))]
ckb_std::entry!(program_entry);

#[cfg(not(any(feature = "library", test)))]
ckb_std::default_alloc!(16384, 1258306, 64);

use blake2b_ref::Blake2bBuilder;
use ckb_std::{
    ckb_constants::Source,
    high_level::{load_script, load_witness_args},
};

#[repr(i8)]
enum Error {
    InvalidArgsLength = 5,
    MissingWitness = 6,
    EmptyPreimage = 7,
    HashMismatch = 8,
    SysError = 9,
}

fn ckb_blake2b_256(data: &[u8]) -> [u8; 32] {
    let mut blake2b = Blake2bBuilder::new(32)
        .personal(b"ckb-default-hash")
        .build();
    blake2b.update(data);
    let mut out = [0u8; 32];
    blake2b.finalize(&mut out);
    out
}

fn verify_hashlock() -> Result<(), Error> {
    let script = load_script().map_err(|_| Error::SysError)?;
    let args = script.args().raw_data();
    if args.len() != 32 {
        ckb_std::debug!(
            "[HoangAnh HashLock] Invalid args length: expected 32, got {}",
            args.len()
        );
        return Err(Error::InvalidArgsLength);
    }

    let witness_args =
        load_witness_args(0, Source::GroupInput).map_err(|_| Error::MissingWitness)?;
    let preimage = witness_args
        .lock()
        .to_opt()
        .ok_or(Error::MissingWitness)?
        .raw_data();

    if preimage.is_empty() {
        ckb_std::debug!("[HoangAnh HashLock] Preimage in WitnessArgs.lock is empty");
        return Err(Error::EmptyPreimage);
    }

    let computed = ckb_blake2b_256(&preimage);
    if computed.as_slice() != args.as_ref() {
        ckb_std::debug!("[HoangAnh HashLock] Hash mismatch! Rejecting transaction.");
        return Err(Error::HashMismatch);
    }

    ckb_std::debug!("[HoangAnh HashLock] Preimage verified! Unlocking cell.");
    Ok(())
}

pub fn program_entry() -> i8 {
    match verify_hashlock() {
        Ok(()) => 0,
        Err(err) => err as i8,
    }
}
