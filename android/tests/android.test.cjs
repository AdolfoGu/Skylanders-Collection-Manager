const assert=require('node:assert/strict'),fs=require('node:fs');
const cargo=fs.readFileSync('Cargo.toml','utf8'),app=fs.readFileSync('web/app.js','utf8');
assert.match(cargo,/crate-type = \["cdylib"\]/);
assert.ok(app.includes('window.SkylandersAndroid.guardar'));
const lib=fs.readFileSync('src/lib.rs','utf8'),native=fs.readFileSync('src/android.rs','utf8');
assert.match(lib,/include!\("main.rs"\)/);
assert.doesNotMatch(native,/TcpListener|axum::serve|auth::/);
for(const p of ['items','history','save','save/preview','save/restore','profile','drive/status'])assert.ok(native.includes('"/api/'+p+'"'));
assert.doesNotMatch(native,/\.route\("\/api\/drive\/(?:connect|sync|backup)/);
const manifest=fs.readFileSync('android/app/src/main/AndroidManifest.xml','utf8');
assert.match(manifest,/android.permission.INTERNET/);
assert.doesNotMatch(manifest,/READ_EXTERNAL_STORAGE|WRITE_EXTERNAL_STORAGE/);
assert.match(manifest,/android:allowBackup="false"/);
const java=fs.readFileSync('android/app/src/main/java/mx/adolfogu/skylanders/MainActivity.java','utf8');
for(const pattern of ['setAllowFileAccess(false)','setAllowContentAccess(false)','MIXED_CONTENT_NEVER_ALLOW','Intent.ACTION_OPEN_DOCUMENT','Intent.ACTION_CREATE_DOCUMENT','importacion.getAndSet(null)','cb.onReceiveValue(null)'])assert.ok(java.includes(pattern),pattern);
assert.doesNotMatch(java,/Map\.of\(/);
const bridge=fs.readFileSync('android/bridge.js','utf8');assert.ok(bridge.includes('url.origin!==location.origin'));assert.ok(bridge.includes('bridge.tomarPartida()'));
const gradle=fs.readFileSync('android/app/build.gradle','utf8');assert.match(gradle,/minSdk 26/);assert.match(gradle,/arm64-v8a/);
console.log('Android: estructura, rutas locales, permiso de red limitado a cliente nativo y selectores restringidos correctos');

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

const google=fs.readFileSync('android/app/src/main/java/mx/adolfogu/skylanders/GoogleDrive.java','utf8');
for(const s of ['AuthorizationRequest.builder()','setRequestedScopes','setAccount(new Account','email_verified','esperado.equals(uid)','appDataFolder','/api/save/verify-drive','setInstanceFollowRedirects(false)','setRequestMethod("GET")'])assert.ok(google.includes(s),s);
assert.doesNotMatch(google,/requestOfflineAccess|client_secret|refresh_token|setRequestMethod\("(POST|PUT|DELETE|PATCH)"\)/);
assert.ok(native.includes('save::validar(&p.guardado)')&&native.includes('save::revision(&p.guardado)'));
const mobile=fs.readFileSync('android/drive.js','utf8');
// RC1.4: el protocolo anterior está deshabilitado.
assert.ok(mobile.includes('Sincronización automática (5 s)'));
assert.ok(mobile.includes("const prefTurno='skylanders-turn-sync-v1'"));
assert.ok(mobile.includes('autoLabel.hidden=true')&&mobile.includes('auto.disabled=true'));
assert.ok(mobile.includes("n.googleAccion('turn-sync',ticket)"));
assert.ok(native.includes('"/api/android-sync/turn-sync"'));
assert.ok(mobile.includes("$d('save-open').click()"));
assert.doesNotMatch(mobile,/drive\/sync|drive\/backup|save\/restore/);
assert.ok(fs.readFileSync('scripts/preparar_android.py','utf8').includes('ROOT/"android/drive.js",OUT/"web/drive.js"'));
console.log('Android Google: identidad, lectura privada, verificación SAV y recuperación explícita');

assert.ok(mobile.includes('s.partidaId!==select.value'));
assert.ok(mobile.includes('n.googlePartida(select.value)'));
assert.ok(google.includes('!v.id.equals(id)||!partida.compareAndSet(v,null)'));
console.log('Android: recuperación limitada a la partida verificada');

const login=fs.readFileSync('android/login.js','utf8'),pack=fs.readFileSync('scripts/preparar_android.py','utf8');
assert.ok(java.includes('google.vinculado()?"/":"/login"'));
assert.ok(java.includes('"/login".equals(p)?"web/login.html":"web/index.html"'));
assert.ok(google.includes('putString("nombre",candidatoNombre)'));
assert.ok(google.includes('boolean vinculado()'));
assert.ok(bridge.includes("url.pathname==='/api/profile'"));
assert.ok(bridge.includes("url.pathname==='/auth/logout'"));
assert.ok(bridge.includes("bridge.googleAccion('desconectar','')"));
assert.ok(login.includes("location.replace('/')"));
assert.ok(login.includes("local.onclick"));
assert.ok(login.includes("enviar('confirmar')"));
assert.ok(pack.includes('ROOT/"android/login.js",OUT/"web/android-login.js"'));
assert.ok(pack.includes('id="android-account-connect"'));
assert.ok(mobile.includes("conectar.onclick=()=>location.assign('/login')"));
assert.match(gradle,/versionCode 90005/);
assert.match(gradle,/versionName '0\.9\.0-rc\.1\.4'/);
console.log('Android: login Atlas inicial, acceso local explícito, perfil nativo y cierre de sesión');

assert.ok(mobile.includes('conectar.hidden=vinc;conectar.disabled=ocupado;')); // Puede volver al login si quedó una cuenta pendiente.

const validator=fs.readFileSync('android/toolchain/validar.sh','utf8');
assert.ok(validator.includes('badging=$(aapt dump badging "$apk")'));
assert.doesNotMatch(validator,/aapt dump badging[^\n]*\|\s*grep/);

const transporte=fs.readFileSync('android/app/src/main/java/mx/adolfogu/skylanders/DriveSync.java','utf8');
const protocolo=fs.readFileSync('src/drive_sync.rs','utf8');
for(const s of ['/api/android-sync/audit','Partida inicial.sav','Partida actualizada.sav','Partidas anteriores.sav','GoogleDrive.leer'])assert.ok(transporte.includes(s),s);
assert.doesNotMatch(transporte,/https:\/\/www.googleapis.com\/upload|setRequestMethod\(|\/api\/android-sync\/apply/);
assert.ok(java.includes('path.startsWith("/api/android-sync/")'));
assert.ok(native.includes('/api/android-sync/audit')&&!native.includes('/api/android-sync/apply')&&!native.includes('/api/android-sync/plan'));
assert.ok(protocolo.includes('crate::three_saves::auditar'));
assert.ok(google.includes('DriveSync.auditar'));
assert.ok(mobile.includes('skylanders-collection-changed')&&!mobile.includes('sync-auto'));
assert.ok(transporte.includes('/api/android-sync/monitor-plan')&&transporte.includes('/api/android-sync/monitor-verify')&&transporte.includes('/api/android-sync/turn-sync'));
assert.ok(mobile.includes('auto.disabled=true'));
const turnos=fs.readFileSync('src/turn_sync.rs','utf8');
assert.ok(google.includes('DriveSync.sincronizar(token)'));
assert.ok(transporte.includes('NativeCore.solicitar("POST","/api/android-sync/turn-sync",req)'));
assert.ok(turnos.includes('reqwest::retry::never()')&&turnos.includes('StatusCode::PRECONDITION_FAILED'));
assert.ok(turnos.includes('skylanders-turn-v1-')&&turnos.includes('save::recibir_drive'));
console.log('Android: auditoría, turno exclusivo por JNI y protocolo legado deshabilitado');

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
