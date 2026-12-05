#![cfg_attr(not(any(feature = "library", test)), no_std)]
#![cfg_attr(not(test), no_main)]

#[cfg(any(feature = "library", test))]
extern crate alloc;

#[cfg(not(any(feature = "library", test)))]
ckb_std::entry!(program_entry);

#[cfg(not(any(feature = "library", test)))]
ckb_std::default_alloc!(16384, 1258306, 64);

pub fn program_entry() -> i8 {
    match ckb_std::high_level::load_script() {
        Ok(script) => {
            let args = script.args().raw_data().to_vec();
            ckb_std::debug!("[HoangAnh inspect-args] Args Len: {}", args.len());
            ckb_std::debug!("[HoangAnh inspect-args] Args Hex: {:02x?}", args);
            if !args.is_empty() {
                if let Ok(text) = core::str::from_utf8(&args) {
                    ckb_std::debug!("[HoangAnh inspect-args] Args UTF-8: {}", text);
                }
            }
            0
        }
        Err(err) => {
            ckb_std::debug!("[HoangAnh inspect-args] load_script failed: {:?}", err);
            -1
        }
    }
}
