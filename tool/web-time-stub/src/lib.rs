//! Minimal `web-time` replacement for the wasm solver build.
//!
//! `raphael-solver` only uses `web_time::Instant` for logging timers. The real
//! crate pulls in wasm-bindgen imports, which we do not want in the standalone
//! solver wasm. Timers are irrelevant to the solve result, so a zero-duration
//! stub is sufficient.

use std::time::Duration;

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, PartialOrd, Ord)]
pub struct Instant;

impl Instant {
    pub fn now() -> Self {
        Self
    }

    pub fn elapsed(&self) -> Duration {
        Duration::ZERO
    }
}
