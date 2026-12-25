use alloc::vec::Vec;
use blake2b_ref::Blake2bBuilder;
use ckb_std::env::Arg;

pub const TOKEN_NAME: &str = "HoangAnh SSRI Token";
pub const TOKEN_SYMBOL: &str = "HAT";
pub const TOKEN_DECIMALS: u8 = 8;
pub const TOKEN_ICON: &str = "https://github.com/hoanganh15092006/CKBuilders";

#[repr(i8)]
pub enum SsriError {
    InvalidHex = 10,
    InvalidMethodPath = 11,
    InvalidArgs = 12,
    MethodNotFound = 13,
}

pub fn method_path(name: &str) -> u64 {
    let mut blake2b = Blake2bBuilder::new(32)
        .personal(b"ckb-default-hash")
        .build();
    blake2b.update(name.as_bytes());
    let mut hash = [0u8; 32];
    blake2b.finalize(&mut hash);
    u64::from_le_bytes([
        hash[0], hash[1], hash[2], hash[3], hash[4], hash[5], hash[6], hash[7],
    ])
}

fn hex_nibble(b: u8) -> Result<u8, SsriError> {
    match b {
        b'0'..=b'9' => Ok(b - b'0'),
        b'a'..=b'f' => Ok(b - b'a' + 10),
        b'A'..=b'F' => Ok(b - b'A' + 10),
        _ => Err(SsriError::InvalidHex),
    }
}

pub fn decode_hex_arg(arg: &Arg) -> Result<Vec<u8>, SsriError> {
    let raw = arg.to_bytes();
    let hex = if raw.len() >= 2 && raw[0] == b'0' && (raw[1] == b'x' || raw[1] == b'X') {
        &raw[2..]
    } else {
        raw
    };
    if hex.len() % 2 != 0 {
        return Err(SsriError::InvalidHex);
    }
    let mut out = Vec::with_capacity(hex.len() / 2);
    for pair in hex.chunks_exact(2) {
        let hi = hex_nibble(pair[0])?;
        let lo = hex_nibble(pair[1])?;
        out.push((hi << 4) | lo);
    }
    Ok(out)
}

fn parse_u64_arg(arg: &Arg) -> Result<u64, SsriError> {
    let bytes = decode_hex_arg(arg)?;
    let arr: [u8; 8] = bytes.try_into().map_err(|_| SsriError::InvalidArgs)?;
    Ok(u64::from_le_bytes(arr))
}

fn encode_u64_vec(items: &[u64]) -> Vec<u8> {
    let mut out = Vec::with_capacity(4 + items.len() * 8);
    out.extend_from_slice(&(items.len() as u32).to_le_bytes());
    for item in items {
        out.extend_from_slice(&item.to_le_bytes());
    }
    out
}

pub fn dispatch(argv: &[Arg]) -> Result<Vec<u8>, SsriError> {
    let p_version = method_path("SSRI.version");
    let p_get_methods = method_path("SSRI.get_methods");
    let p_has_methods = method_path("SSRI.has_methods");
    let p_name = method_path("UDT.name");
    let p_symbol = method_path("UDT.symbol");
    let p_decimals = method_path("UDT.decimals");
    let p_icon = method_path("UDT.icon");

    let all_methods = [
        p_version,
        p_get_methods,
        p_has_methods,
        p_name,
        p_symbol,
        p_decimals,
        p_icon,
    ];

    let path_bytes = decode_hex_arg(&argv[0])?;
    let path_arr: [u8; 8] = path_bytes
        .try_into()
        .map_err(|_| SsriError::InvalidMethodPath)?;
    let requested = u64::from_le_bytes(path_arr);

    if requested == p_version {
        ckb_std::debug!("[HoangAnh SSRI] SSRI.version -> 0");
        return Ok(alloc::vec![0u8]);
    }

    if requested == p_get_methods {
        let offset = if argv.len() >= 2 {
            parse_u64_arg(&argv[1])? as usize
        } else {
            0
        };
        let limit = if argv.len() >= 3 {
            parse_u64_arg(&argv[2])? as usize
        } else {
            0
        };
        let start = core::cmp::min(offset, all_methods.len());
        let end = if limit == 0 {
            all_methods.len()
        } else {
            core::cmp::min(start.saturating_add(limit), all_methods.len())
        };
        let slice = &all_methods[start..end];
        ckb_std::debug!(
            "[HoangAnh SSRI] SSRI.get_methods(offset={}, limit={}) -> {} methods",
            offset,
            limit,
            slice.len()
        );
        return Ok(encode_u64_vec(slice));
    }

    if requested == p_has_methods {
        if argv.len() < 2 {
            return Err(SsriError::InvalidArgs);
        }
        let raw = decode_hex_arg(&argv[1])?;
        if raw.len() < 4 || (raw.len() - 4) % 8 != 0 {
            return Err(SsriError::InvalidArgs);
        }
        let mut flags = Vec::new();
        for chunk in raw[4..].chunks_exact(8) {
            let candidate = u64::from_le_bytes([
                chunk[0], chunk[1], chunk[2], chunk[3], chunk[4], chunk[5], chunk[6], chunk[7],
            ]);
            flags.push(if all_methods.contains(&candidate) { 1u8 } else { 0u8 });
        }
        let mut out = Vec::with_capacity(4 + flags.len());
        out.extend_from_slice(&(flags.len() as u32).to_le_bytes());
        out.extend_from_slice(&flags);
        ckb_std::debug!("[HoangAnh SSRI] SSRI.has_methods -> {:?}", flags);
        return Ok(out);
    }

    if requested == p_name {
        ckb_std::debug!("[HoangAnh SSRI] UDT.name -> {}", TOKEN_NAME);
        return Ok(TOKEN_NAME.as_bytes().to_vec());
    }

    if requested == p_symbol {
        ckb_std::debug!("[HoangAnh SSRI] UDT.symbol -> {}", TOKEN_SYMBOL);
        return Ok(TOKEN_SYMBOL.as_bytes().to_vec());
    }

    if requested == p_decimals {
        ckb_std::debug!("[HoangAnh SSRI] UDT.decimals -> {}", TOKEN_DECIMALS);
        return Ok(alloc::vec![TOKEN_DECIMALS]);
    }

    if requested == p_icon {
        ckb_std::debug!("[HoangAnh SSRI] UDT.icon -> {}", TOKEN_ICON);
        return Ok(TOKEN_ICON.as_bytes().to_vec());
    }

    ckb_std::debug!(
        "[HoangAnh SSRI] Unknown method path: 0x{:016x}",
        requested
    );
    Err(SsriError::MethodNotFound)
}
