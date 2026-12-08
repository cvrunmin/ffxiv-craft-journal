//! Minimal wasm ABI for raphael-solver v0.29.3.
//!
//! The solver runs single-threaded in a Web Worker. `web-time` is patched to a
//! zero-duration stub so the wasm has no wasm-bindgen imports (no COOP/COEP).

use std::mem;
use std::slice;

use raphael_sim::{Action, ActionMask, Settings, SimulationState};
use raphael_solver::{AtomicFlag, MacroSolver, SolverSettings};
use serde::Deserialize;
use serde_json::{json, Value};
use strum::IntoEnumIterator;

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct SettingsInput {
    max_cp: u16,
    max_durability: u16,
    max_progress: u16,
    max_quality: u16,
    base_progress: u16,
    base_quality: u16,
    job_level: u8,
    specialist: bool,
    #[serde(default)]
    stellar_steady_hand_charges: u8,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct SolveInput {
    settings: SettingsInput,
    #[serde(default)]
    disabled_actions: Vec<u32>,
    #[serde(default)]
    allow_non_max_quality_solutions: bool,
}

fn to_settings(input: &SettingsInput, disabled_actions: &[u32]) -> Settings {
    let mut allowed = ActionMask::all();
    if !input.specialist {
        allowed = allowed
            .remove(Action::HeartAndSoul)
            .remove(Action::QuickInnovation);
    }
    for id in disabled_actions {
        if let Some(action) = Action::iter().find(|action| action.action_id() == *id) {
            allowed = allowed.remove(action);
        }
    }
    Settings {
        max_cp: input.max_cp,
        max_durability: input.max_durability,
        max_progress: input.max_progress,
        max_quality: input.max_quality,
        base_progress: input.base_progress,
        base_quality: input.base_quality,
        job_level: input.job_level,
        allowed_actions: allowed,
        adversarial: false,
        backload_progress: false,
        stellar_steady_hand_charges: input.stellar_steady_hand_charges,
    }
}

fn solve_inner(input: SolveInput) -> Value {
    let settings = to_settings(&input.settings, &input.disabled_actions);
    let solver_settings = SolverSettings {
        simulator_settings: settings,
        allow_non_max_quality_solutions: input.allow_non_max_quality_solutions,
    };

    let mut solver = MacroSolver::new(
        solver_settings,
        Box::new(|_| {}),
        Box::new(|_| {}),
        AtomicFlag::new(),
    );

    match solver.solve() {
        Ok(actions) => {
            let state = match SimulationState::from_macro(&settings, &actions) {
                Ok(state) => state,
                Err(error) => {
                    return json!({ "ok": false, "error": format!("invalid solution: {error:?}") });
                }
            };
            let ids: Vec<u32> = actions.iter().map(|action| action.action_id()).collect();
            json!({
                "ok": true,
                "actions": ids,
                "quality": state.quality,
                "progress": state.progress,
                "cp": state.cp,
                "durability": state.durability,
                "steps": actions.len(),
            })
        }
        Err(error) => json!({ "ok": false, "error": format!("{error:?}") }),
    }
}

/// Allocate `len` bytes for the JS side. The caller must eventually call `dealloc`.
#[no_mangle]
pub extern "C" fn alloc(len: usize) -> *mut u8 {
    let boxed = vec![0u8; len].into_boxed_slice();
    Box::into_raw(boxed) as *mut u8
}

/// Free a buffer previously returned by `alloc` or `solve`.
#[no_mangle]
pub unsafe extern "C" fn dealloc(ptr: *mut u8, len: usize) {
    if ptr.is_null() {
        return;
    }
    drop(Box::from_raw(std::ptr::slice_from_raw_parts_mut(ptr, len)));
}

/// Solve the current recipe. Returns `[u32 little-endian length][UTF-8 JSON]`.
#[no_mangle]
pub unsafe extern "C" fn solve(ptr: *const u8, len: usize) -> *mut u8 {
    let bytes = slice::from_raw_parts(ptr, len);
    let result = match serde_json::from_slice::<SolveInput>(bytes) {
        Ok(input) => solve_inner(input),
        Err(error) => json!({ "ok": false, "error": format!("bad input: {error}") }),
    };
    let text = serde_json::to_vec(&result)
        .unwrap_or_else(|_| b"{\"ok\":false,\"error\":\"serialize\"}".to_vec());

    let mut out = Vec::with_capacity(4 + text.len());
    out.extend_from_slice(&(text.len() as u32).to_le_bytes());
    out.extend_from_slice(&text);
    let boxed = out.into_boxed_slice();
    let out_ptr = boxed.as_ptr() as *mut u8;
    mem::forget(boxed);
    out_ptr
}
