//! brain-view's layout passes in WebAssembly (Nat 2026-12-07: "wasm of brain"). The JavaScript in brain-layout.mjs
//! places every file in its project and concept cluster; these two passes are the hot loops it hands over:
//!
//! - `relax`: each link pulled a little toward a rest length, `iters` times (what draws the filaments).
//! - `robust`: centre on the middle of the 2%..98% box, then scale so 98% of the points sit inside radius 100.
//!
//! Bit for bit the same as the JavaScript passes (Nat: "make it exactly the same as the past"). JavaScript keeps the
//! positions in a Float32Array but does every sum in f64, rounding to f32 only when it stores; so do these. Lengths
//! use `hypot3`, the algorithm V8 and JavaScriptCore both run for Math.hypot. Sorting uses `total_cmp`, which orders
//! -0 before +0 as a typed-array sort does. tests/equiv.test.mjs checks the bytes against the JavaScript.
//!
//! No dependencies and no wasm-bindgen: JS allocates in this module's memory with `alloc_f32` / `alloc_u32`, copies
//! positions (x, y, z per file) and link pairs in, calls the pass, and reads the positions back.

use std::alloc::{alloc, dealloc, Layout};

#[no_mangle]
pub extern "C" fn alloc_f32(n: usize) -> *mut f32 {
    unsafe { alloc(Layout::array::<f32>(n.max(1)).unwrap()) as *mut f32 }
}

#[no_mangle]
pub extern "C" fn alloc_u32(n: usize) -> *mut u32 {
    unsafe { alloc(Layout::array::<u32>(n.max(1)).unwrap()) as *mut u32 }
}

#[no_mangle]
pub extern "C" fn alloc_f64(n: usize) -> *mut f64 {
    unsafe { alloc(Layout::array::<f64>(n.max(1)).unwrap()) as *mut f64 }
}

#[no_mangle]
pub extern "C" fn free_f64(p: *mut f64, n: usize) {
    unsafe { dealloc(p as *mut u8, Layout::array::<f64>(n.max(1)).unwrap()) }
}

#[no_mangle]
pub extern "C" fn free_f32(p: *mut f32, n: usize) {
    unsafe { dealloc(p as *mut u8, Layout::array::<f32>(n.max(1)).unwrap()) }
}

#[no_mangle]
pub extern "C" fn free_u32(p: *mut u32, n: usize) {
    unsafe { dealloc(p as *mut u8, Layout::array::<u32>(n.max(1)).unwrap()) }
}

/// Math.hypot(a, b, c) as V8 (builtins/math.tq) and JavaScriptCore (MathObject.cpp) compute it: scale by the largest
/// magnitude, Kahan-sum the squares, sqrt, scale back. A plain sqrt(a*a + b*b + c*c) differs in the last bit.
fn hypot3(a: f64, b: f64, c: f64) -> f64 {
    let v = [a.abs(), b.abs(), c.abs()];
    if v.iter().any(|x| x.is_infinite()) {
        return f64::INFINITY;
    }
    if v.iter().any(|x| x.is_nan()) {
        return f64::NAN;
    }
    let max = v[0].max(v[1]).max(v[2]);
    if max == 0.0 {
        return 0.0;
    }
    let (mut sum, mut comp) = (0.0f64, 0.0f64);
    for x in v {
        let n = x / max;
        let summand = n * n - comp;
        let next = sum + summand;
        comp = (next - sum) - summand;
        sum = next;
    }
    sum.sqrt() * max
}

/// Pull every link toward `rest` by `k` of the excess, `iters` times. `pairs` holds `m` links as index pairs.
#[no_mangle]
pub extern "C" fn relax(pos: *mut f32, n: usize, pairs: *const u32, m: usize, iters: u32, rest: f64, k: f64) {
    let p = unsafe { std::slice::from_raw_parts_mut(pos, n * 3) };
    let l = unsafe { std::slice::from_raw_parts(pairs, m * 2) };
    for _ in 0..iters {
        for e in l.chunks_exact(2) {
            let (a, b) = (e[0] as usize * 3, e[1] as usize * 3);
            if a >= p.len() || b >= p.len() {
                continue;
            }
            let dx = p[b] as f64 - p[a] as f64;
            let dy = p[b + 1] as f64 - p[a + 1] as f64;
            let dz = p[b + 2] as f64 - p[a + 2] as f64;
            let len = hypot3(dx, dy, dz);
            if len < rest {
                continue;
            }
            let s = (k * (len - rest)) / len;
            p[a] = (p[a] as f64 + dx * s) as f32;
            p[a + 1] = (p[a + 1] as f64 + dy * s) as f32;
            p[a + 2] = (p[a + 2] as f64 + dz * s) as f32;
            p[b] = (p[b] as f64 - dx * s) as f32;
            p[b + 1] = (p[b + 1] as f64 - dy * s) as f32;
            p[b + 2] = (p[b + 2] as f64 - dz * s) as f32;
        }
    }
}

/// The value at Math.floor(len * q) of the sorted values, as `Float32Array.from(v).sort()[...]`.
fn pct(v: &mut [f32], q: f64) -> f64 {
    v.sort_unstable_by(|a, b| a.total_cmp(b));
    v[((v.len() as f64 * q).floor() as usize).min(v.len() - 1)] as f64
}

/// Centre on the middle of the 2%..98% box, scale so 98% of the points are inside radius 100. Returns the scale.
/// `centre` (3 f64) receives the box middle, which brain-layout.mjs keeps as `all.centre`.
#[no_mangle]
pub extern "C" fn robust(pos: *mut f32, n: usize, centre: *mut f64) -> f64 {
    if n == 0 {
        return 1.0;
    }
    let p = unsafe { std::slice::from_raw_parts_mut(pos, n * 3) };
    let c = unsafe { std::slice::from_raw_parts_mut(centre, 3) };
    let mut axis = vec![0f32; n];
    for x in 0..3 {
        for i in 0..n {
            axis[i] = p[i * 3 + x];
        }
        c[x] = (pct(&mut axis, 0.02) + pct(&mut axis, 0.98)) / 2.0;
    }
    for i in 0..n {
        for x in 0..3 {
            p[i * 3 + x] = (p[i * 3 + x] as f64 - c[x]) as f32;
        }
    }
    for i in 0..n {
        axis[i] = hypot3(p[i * 3] as f64, p[i * 3 + 1] as f64, p[i * 3 + 2] as f64) as f32;
    }
    let p98 = pct(&mut axis, 0.98);
    // JS: `sorted[...] || 100`: zero (either sign) and NaN fall back to 100
    let f = 100.0 / if p98 == 0.0 || p98.is_nan() { 100.0 } else { p98 };
    for v in p.iter_mut() {
        *v = (*v as f64 * f) as f32;
    }
    f
}
