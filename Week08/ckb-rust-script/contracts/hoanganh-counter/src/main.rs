#![cfg_attr(not(any(feature = "library", test)), no_std)]
#![cfg_attr(not(test), no_main)]

#[cfg(any(feature = "library", test))]
extern crate alloc;

#[cfg(not(any(feature = "library", test)))]
ckb_std::entry!(program_entry);

#[cfg(not(any(feature = "library", test)))]
ckb_std::default_alloc!(16384, 1258306, 64);

mod counter_mol;

use ckb_std::{
    ckb_constants::Source,
    high_level::{load_cell_data, QueryIter},
};
use counter_mol::CounterStateReader;

#[repr(i8)]
enum Error {
    InvalidMoleculeData = 5,
    InvalidGenesisState = 6,
    InvalidCountTransition = 7,
    ImmutableStepChanged = 8,
    InvalidCellCount = 9,
}

fn parse_state(raw: &[u8]) -> Result<(u64, u64), Error> {
    let reader = CounterStateReader::from_slice(raw).map_err(|_| Error::InvalidMoleculeData)?;
    Ok((reader.count(), reader.step()))
}

fn verify_counter() -> Result<(), Error> {
    let inputs: alloc::vec::Vec<_> =
        QueryIter::new(load_cell_data, Source::GroupInput).collect();
    let outputs: alloc::vec::Vec<_> =
        QueryIter::new(load_cell_data, Source::GroupOutput).collect();

    match (inputs.len(), outputs.len()) {
        (0, 1) => {
            let (count, step) = parse_state(&outputs[0])?;
            if count != 0 || step == 0 {
                ckb_std::debug!(
                    "[HoangAnh Counter] Invalid genesis state: count={}, step={}",
                    count,
                    step
                );
                return Err(Error::InvalidGenesisState);
            }
            ckb_std::debug!(
                "[HoangAnh Counter] Genesis verified: count={}, step={}",
                count,
                step
            );
            Ok(())
        }
        (1, 1) => {
            let (in_count, in_step) = parse_state(&inputs[0])?;
            let (out_count, out_step) = parse_state(&outputs[0])?;
            if out_step != in_step {
                ckb_std::debug!(
                    "[HoangAnh Counter] Immutable step changed: {} -> {}",
                    in_step,
                    out_step
                );
                return Err(Error::ImmutableStepChanged);
            }
            let expected = in_count
                .checked_add(in_step)
                .ok_or(Error::InvalidCountTransition)?;
            if out_count != expected {
                ckb_std::debug!(
                    "[HoangAnh Counter] Invalid transition: expected {}, got {}",
                    expected,
                    out_count
                );
                return Err(Error::InvalidCountTransition);
            }
            ckb_std::debug!(
                "[HoangAnh Counter] State transition verified: {} -> {} (step={})",
                in_count,
                out_count,
                in_step
            );
            Ok(())
        }
        (1, 0) => {
            ckb_std::debug!("[HoangAnh Counter] Counter cell burned cleanly.");
            Ok(())
        }
        _ => {
            ckb_std::debug!(
                "[HoangAnh Counter] Invalid cell count: inputs={}, outputs={}",
                inputs.len(),
                outputs.len()
            );
            Err(Error::InvalidCellCount)
        }
    }
}

pub fn program_entry() -> i8 {
    match verify_counter() {
        Ok(()) => 0,
        Err(err) => err as i8,
    }
}
