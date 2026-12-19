use molecule::error::{VerificationError, VerificationResult};

#[derive(Clone, Copy)]
pub struct CounterStateReader<'r>(&'r [u8]);

impl<'r> CounterStateReader<'r> {
    pub const TOTAL_SIZE: usize = 16;

    pub fn from_slice(slice: &'r [u8]) -> VerificationResult<Self> {
        Self::verify(slice, false)?;
        Ok(Self(slice))
    }

    pub fn count(&self) -> u64 {
        let mut buf = [0u8; 8];
        buf.copy_from_slice(&self.0[0..8]);
        u64::from_le_bytes(buf)
    }

    pub fn step(&self) -> u64 {
        let mut buf = [0u8; 8];
        buf.copy_from_slice(&self.0[8..16]);
        u64::from_le_bytes(buf)
    }

    pub fn verify(slice: &[u8], _compatible: bool) -> VerificationResult<()> {
        if slice.len() != Self::TOTAL_SIZE {
            return Err(VerificationError::TotalSizeNotMatch(
                "CounterState".into(),
                Self::TOTAL_SIZE,
                slice.len(),
            ));
        }
        Ok(())
    }
}
