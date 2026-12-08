//! Minimal wasm ABI for raphael-sim v0.29.3.
//!
//! No wasm-bindgen: the JS side allocates a JSON buffer, calls `simulate`, and
//! reads a length-prefixed JSON result. This keeps the bundle single-threaded
//! and avoids COOP/COEP (GitHub Pages cannot set those headers).

use std::mem;
use std::slice;

use raphael_sim::{Action, ActionMask, Condition, Settings, SimulationState};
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
struct SimInput {
    settings: SettingsInput,
    #[serde(default)]
    actions: Vec<u32>,
    #[serde(default)]
    candidates: Vec<u32>,
}

fn action_from_id(id: u32) -> Option<Action> {
    Action::iter().find(|action| action.action_id() == id)
}

fn to_settings(input: &SettingsInput) -> Settings {
    let mut allowed = ActionMask::all();
    if !input.specialist {
        allowed = allowed
            .remove(Action::HeartAndSoul)
            .remove(Action::QuickInnovation);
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

fn state_json(state: &SimulationState, settings: &Settings) -> Value {
    let effects = state.effects;
    json!({
        "cp": state.cp,
        "durability": state.durability,
        "progress": state.progress,
        "quality": state.quality,
        "isFinal": state.is_final(settings),
        "effects": {
            "innerQuiet": effects.inner_quiet(),
            "wasteNot": effects.waste_not(),
            "innovation": effects.innovation(),
            "veneration": effects.veneration(),
            "greatStrides": effects.great_strides(),
            "muscleMemory": effects.muscle_memory(),
            "manipulation": effects.manipulation(),
            "trainedPerfectionAvailable": effects.trained_perfection_available(),
            "trainedPerfectionActive": effects.trained_perfection_active(),
            "heartAndSoulAvailable": effects.heart_and_soul_available(),
            "heartAndSoulActive": effects.heart_and_soul_active(),
            "quickInnovationAvailable": effects.quick_innovation_available(),
            "combo": format!("{:?}", effects.combo()),
            "expedience": effects.expedience(),
            "stellarSteadyHand": effects.stellar_steady_hand(),
            "stellarSteadyHandCharges": effects.stellar_steady_hand_charges(),
        }
    })
}

fn simulate_inner(input: SimInput) -> Value {
    let settings = to_settings(&input.settings);
    let mut state = SimulationState::new(&settings);

    for (step, id) in input.actions.iter().enumerate() {
        let Some(action) = action_from_id(*id) else {
            return json!({
                "ok": false,
                "step": step,
                "error": format!("unknown action id {id}"),
                "state": state_json(&state, &settings),
            });
        };
        match state.use_action(action, Condition::Normal, &settings) {
            Ok(next) => state = next,
            Err(error) => {
                return json!({
                    "ok": false,
                    "step": step,
                    "error": format!("{error:?}"),
                    "state": state_json(&state, &settings),
                });
            }
        }
    }

    let previews: Vec<Value> = input
        .candidates
        .iter()
        .map(|id| {
            let Some(action) = action_from_id(*id) else {
                return json!({
                    "actionId": id,
                    "ok": false,
                    "error": format!("unknown action id {id}"),
                });
            };
            match state.use_action(action, Condition::Normal, &settings) {
                Ok(next) => json!({
                    "actionId": id,
                    "ok": true,
                    "state": state_json(&next, &settings),
                }),
                Err(error) => json!({
                    "actionId": id,
                    "ok": false,
                    "error": format!("{error:?}"),
                    "state": state_json(&state, &settings),
                }),
            }
        })
        .collect();

    json!({
        "ok": true,
        "state": state_json(&state, &settings),
        "previews": previews,
    })
}

/// Allocate `len` bytes for the JS side. The caller must eventually call `dealloc`.
#[no_mangle]
pub extern "C" fn alloc(len: usize) -> *mut u8 {
    let boxed = vec![0u8; len].into_boxed_slice();
    Box::into_raw(boxed) as *mut u8
}

/// Free a buffer previously returned by `alloc` or `simulate`.
#[no_mangle]
pub unsafe extern "C" fn dealloc(ptr: *mut u8, len: usize) {
    if ptr.is_null() {
        return;
    }
    drop(Box::from_raw(std::ptr::slice_from_raw_parts_mut(ptr, len)));
}

/// Simulate `actions` and optionally preview each action in `candidates`.
/// Returns a pointer to `[u32 little-endian length][UTF-8 JSON]`.
#[no_mangle]
pub unsafe extern "C" fn simulate(ptr: *const u8, len: usize) -> *mut u8 {
    let bytes = slice::from_raw_parts(ptr, len);
    let result = match serde_json::from_slice::<SimInput>(bytes) {
        Ok(input) => simulate_inner(input),
        Err(error) => json!({ "ok": false, "error": format!("bad input: {error}") }),
    };
    let text = serde_json::to_vec(&result).unwrap_or_else(|_| b"{\"ok\":false,\"error\":\"serialize\"}".to_vec());

    let mut out = Vec::with_capacity(4 + text.len());
    out.extend_from_slice(&(text.len() as u32).to_le_bytes());
    out.extend_from_slice(&text);
    let boxed = out.into_boxed_slice();
    let out_ptr = boxed.as_ptr() as *mut u8;
    mem::forget(boxed);
    out_ptr
}
