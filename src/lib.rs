#![cfg(target_os = "android")]
// El núcleo Android reutiliza las mismas operaciones y validaciones del servidor web.
include!("main.rs");
mod android;
