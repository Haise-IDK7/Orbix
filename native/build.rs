// Reuse the project's own icon for both the GNU cross build and MSVC.
use std::{env, path::PathBuf, process::Command};
fn main() {
    println!("cargo:rerun-if-changed=../src-tauri/icons/icon.ico");
    println!("cargo:rerun-if-changed=native.rc");
    if env::var("CARGO_CFG_TARGET_OS").as_deref() != Ok("windows") {
        return;
    }
    let output = PathBuf::from(env::var_os("OUT_DIR").unwrap());
    let gnu = env::var("CARGO_CFG_TARGET_ENV").as_deref() == Ok("gnu");
    let path = output.join(if gnu { "icon.o" } else { "native.res" });
    let status = if gnu {
        let windres = env::var("WINDRES").unwrap_or_else(|_| {
            if cfg!(windows) {
                "windres".into()
            } else {
                "x86_64-w64-mingw32-windres".into()
            }
        });
        Command::new(windres)
            .args(["-i", "native.rc", "-O", "coff", "-o"])
            .arg(&path)
            .status()
    } else {
        Command::new("rc.exe")
            .args(["/nologo", "/fo"])
            .arg(&path)
            .arg("native.rc")
            .status()
    };
    if status.is_ok_and(|s| s.success()) {
        println!("cargo:rustc-link-arg-bin=orbix-native={}", path.display())
    } else {
        println!("cargo:warning=No Windows resource compiler found. Building with the system icon.")
    }
}
