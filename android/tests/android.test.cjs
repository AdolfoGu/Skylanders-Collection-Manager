const assert=require('node:assert/strict'),fs=require('node:fs');
const cargo=fs.readFileSync('Cargo.toml','utf8'),app=fs.readFileSync('web/app.js','utf8');
assert.match(cargo,/crate-type = \["cdylib"\]/);
assert.ok(app.includes('window.SkylandersAndroid.guardar'));
const lib=fs.readFileSync('src/lib.rs','utf8'),native=fs.readFileSync('src/android.rs','utf8');
assert.match(lib,/include!\("main.rs"\)/);
assert.doesNotMatch(native,/TcpListener|axum::serve|auth::/);
for(const p of ['items','history','save','save/preview','save/restore'])assert.ok(native.includes('"/api/'+p+'"'));
assert.doesNotMatch(native,/\.route\("\/api\/drive\/(?:connect|sync|backup)/);
const manifest=fs.readFileSync('android/app/src/main/AndroidManifest.xml','utf8');
assert.doesNotMatch(manifest,/android.permission.INTERNET/);
assert.doesNotMatch(manifest,/READ_EXTERNAL_STORAGE|WRITE_EXTERNAL_STORAGE/);
assert.match(manifest,/android:allowBackup="false"/);
const java=fs.readFileSync('android/app/src/main/java/mx/adolfogu/skylanders/MainActivity.java','utf8');
for(const pattern of ['setAllowFileAccess(false)','setAllowContentAccess(false)','MIXED_CONTENT_NEVER_ALLOW','Intent.ACTION_OPEN_DOCUMENT','Intent.ACTION_CREATE_DOCUMENT','importacion.getAndSet(null)','cb.onReceiveValue(null)'])assert.ok(java.includes(pattern),pattern);
assert.doesNotMatch(java,/Map\.of\(/);
const bridge=fs.readFileSync('android/bridge.js','utf8');assert.ok(bridge.includes('url.origin!==location.origin'));assert.ok(bridge.includes('bridge.tomarPartida()'));
const gradle=fs.readFileSync('android/app/build.gradle','utf8');assert.match(gradle,/minSdk 26/);assert.match(gradle,/arm64-v8a/);
console.log('Android: estructura, rutas locales, sin permiso de red y selectores restringidos correctos');

const logo=fs.readFileSync('web/index.html','utf8').match(/<span class="logo">[\s\S]*?<path d="([^"]+)"/)[1];
const res='android/app/src/main/res/';
for(const f of ['drawable/ic_skylanders.xml','drawable/ic_skylanders_foreground.xml']){
 const v=fs.readFileSync(res+f,'utf8');
 assert.ok(v.includes('android:pathData="'+logo+'"'));
 assert.ok(v.includes('android:strokeColor="#C3ADFF"'));
}
assert.match(fs.readFileSync(res+'drawable-v26/ic_skylanders.xml','utf8'),/<adaptive-icon/);
assert.match(manifest,/android:icon="@drawable\/ic_skylanders"/);
console.log('Android: icono Atlas original y recurso adaptativo presentes');

const mobile=fs.readFileSync('android/bridge.js','utf8'),pack=fs.readFileSync('scripts/preparar_android.py','utf8'),validator=fs.readFileSync('android/toolchain/validar.sh','utf8');
assert.doesNotMatch(java,/GoogleDrive|googleEstado|googleAccion|googlePartida/);
assert.doesNotMatch(bridge,/googleEstado|googleAccion|auth\/logout/);
assert.doesNotMatch(native,/api\/drive|android-sync|verify-drive/);
assert.doesNotMatch(gradle,/play-services-auth/);
assert.ok(java.includes('web.loadUrl(ORIGIN+"/")'));
assert.ok(java.includes('asset="web/index.html"'));
assert.match(gradle,/versionCode 100001/);
assert.match(gradle,/versionName '1\.0\.0-rc\.1'/);
assert.ok(pack.includes('ROOT/"android/bridge.js",OUT/"web/android-bridge.js"'));
assert.ok(validator.includes('badging=$(aapt dump badging "$apk")'));
assert.ok(validator.includes('assets/web/save.js'));
assert.ok(java.includes('CodingErrorAction.REPORT')&&java.includes('skylanders-file-result'));
console.log('Android: inicio local, importación/exportación y ausencia de OAuth/Drive');

const reader=fs.readFileSync('android/app/src/main/java/mx/adolfogu/skylanders/NfcReader.java','utf8');
assert.match(manifest,/android.permission.NFC/);
assert.match(manifest,/android:name="android.hardware.nfc" android:required="false"/);
for(const s of ['enableReaderMode','disableReaderMode','tag.getId()','tag.getTechList()','ticket!=sesion','TIMEOUT=25000','NfcA.get(tag)','MifareClassic.get(tag)'])assert.ok(reader.includes(s),s);
assert.doesNotMatch(reader,/\.transceive\(|\.writeBlock\(|\.increment\(|\.decrement\(|\.transfer\(|NativeCore|https?:\/\//);
assert.deepEqual([...reader.matchAll(/\.readBlock\((\d+)\)/g)].map(m=>m[1]),['0','1','0','1']);
assert.deepEqual([...reader.matchAll(/\.authenticateSectorWithKeyA\((\d+),/g)].map(m=>m[1]),['0']);
assert.ok(reader.includes('NfcIdentity.leer(uid,a,b,a2,b2)'));
const nfc=fs.readFileSync('android/nfc.js','utf8');
assert.ok(nfc.includes('abrirCantidad(x,avisoSwap)')&&nfc.includes("$n('quantity-plus').click()"));
assert.doesNotMatch(nfc,/fetch\(|\.request\(|\/api\/items|cambiarCantidad\(/);
for(const s of ['nfc.pausar()','nfc.reanudar()','nfc.cerrar()','nfc.salir()','nfcEstado()','nfcAccion(String accion)'])assert.ok(java.includes(s),s);
assert.ok(pack.includes('ROOT/"android/nfc.js",OUT/"web/android-nfc.js"'));
console.log('Android NFC: hardware opcional, lectura única de metadatos y ciclo de vida');

assert.ok(app.includes("async function abrirCantidad(i,avisoNfc='')"));
assert.ok(app.includes('aviso.hidden=!avisoNfc;aviso.replaceChildren();'));
assert.ok(fs.readFileSync('web/index.html','utf8').includes('id="quantity-nfc-warning"'));

// El tema nativo no modifica dimensiones, navegación ni rutas de datos.
const barras=fs.readFileSync('android/app/src/main/java/mx/adolfogu/skylanders/SystemBarsTheme.java','utf8');
for(const s of ['0xff10111b','0xfff4f3fa','APPEARANCE_LIGHT_STATUS_BARS','APPEARANCE_LIGHT_NAVIGATION_BARS','SYSTEM_UI_FLAG_LIGHT_STATUS_BAR','SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR','setNavigationBarContrastEnforced(false)'])assert.ok(barras.includes(s),s);
assert.ok(java.includes('public void tema(String valor)'));
assert.ok(java.includes('getSharedPreferences("atlas_apariencia",MODE_PRIVATE)'));
assert.ok(java.includes('SystemBarsTheme.aplicar(getWindow(),root,temaOscuro)'));
assert.ok(pack.includes('ROOT/"android/theme.js"'));
assert.ok(validator.includes('native.tema(tema)'));
console.log('Android ATLAS: tema de barras nativas, tokens e integración correctos');

assert.ok(java.includes('clipboard.setPrimaryClip')&&java.includes('revision.matches("[a-f0-9]{64}")')&&bridge.includes('bridge.copiarRevision(revision)'));

assert.ok(java.includes('elegirFoto(int ticket)')&&java.includes('skylanders-profile-photo')&&java.includes('BitmapFactory.decodeByteArray')&&bridge.includes('bridge.elegirFoto(ticket)'));
