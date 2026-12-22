package mx.adolfogu.skylanders;

import android.app.Activity;
import android.content.Intent;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.SharedPreferences;
import android.content.res.Configuration;
import android.net.Uri;
import android.os.Bundle;
import android.os.Build;
import android.graphics.Insets;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.util.Base64;
import android.view.WindowInsets;
import android.view.View;
import android.webkit.*;
import android.widget.*;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.nio.ByteBuffer;
import java.nio.charset.CodingErrorAction;
import java.util.Map;
import java.util.HashMap;
import java.util.concurrent.atomic.AtomicReference;
import java.util.Locale;

public final class MainActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private static final String ORIGIN = "https://" + HOST;
    private static final int ABRIR=810, GUARDAR=811, FOTO=812, MAX=16*1024*1024;
    private static final String CSP="default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'; object-src 'none'; frame-src 'none'; base-uri 'none'; connect-src 'self'";
    private WebView web;
    private volatile byte[] pendiente;
    private volatile boolean exportando, importando;
    private volatile int ticketFoto;
    private final AtomicReference<String> importacion=new AtomicReference<>();
    private FrameLayout root;
    private NfcReader nfc;
    private SharedPreferences apariencia;
    private boolean temaOscuro;
    private TextView mensajeInicio;

    @Override public void onCreate(Bundle b) {
        super.onCreate(b);
        // Retirar identidad/preferencias OAuth locales; no tocar SQLite ni tema.
        getSharedPreferences("skylanders-google-v1",MODE_PRIVATE).edit().clear().apply();
        nfc=new NfcReader(this);
        apariencia=getSharedPreferences("atlas_apariencia",MODE_PRIVATE);
        boolean sistemaOscuro=(getResources().getConfiguration().uiMode&Configuration.UI_MODE_NIGHT_MASK)==Configuration.UI_MODE_NIGHT_YES;
        temaOscuro=apariencia.getBoolean("oscuro",sistemaOscuro);
        root=new FrameLayout(this);setContentView(root);
        if(Build.VERSION.SDK_INT>=30){
            getWindow().setDecorFitsSystemWindows(false);
            root.setOnApplyWindowInsetsListener((v,w)->{
                Insets i=w.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout()|WindowInsets.Type.ime());
                v.setPadding(i.left,i.top,i.right,i.bottom);return w;
            });
            root.requestApplyInsets();
        }
        aplicarTemaNativo();
        mensaje("Preparando colección…");
        new Thread(()->{
            boolean ok=false;
            try(InputStream in=getAssets().open("catalog/seed.json")){
                ok=NativeCore.iniciar(getFilesDir().getAbsolutePath(),leer(in,MAX));
            }catch(Exception|LinkageError ignored){}
            final boolean listo=ok;
            runOnUiThread(()->{if(isFinishing()||isDestroyed())return;if(listo)mostrar();else mensaje("No se pudo abrir la colección. Reinstala una compilación válida sin borrar los datos existentes.");});
        },"skylanders-inicio").start();
    }
    private void mensaje(String s){
        root.removeAllViews();TextView t=new TextView(this);mensajeInicio=t;t.setText(s);t.setTextColor(SystemBarsTheme.texto(temaOscuro));t.setTextSize(18);t.setGravity(android.view.Gravity.CENTER);t.setPadding(24,24,24,24);
        root.addView(t,new FrameLayout.LayoutParams(-1,-1));
    }
    private void aplicarTemaNativo(){
        if(root==null)return;
        SystemBarsTheme.aplicar(getWindow(),root,temaOscuro);
        if(web!=null)web.setBackgroundColor(SystemBarsTheme.fondo(temaOscuro));
        if(mensajeInicio!=null)mensajeInicio.setTextColor(SystemBarsTheme.texto(temaOscuro));
    }
    private void recibirTema(String tema){
        if(isFinishing()||isDestroyed()||(!"dark".equals(tema)&&!"light".equals(tema)))return;
        temaOscuro="dark".equals(tema);
        if(!apariencia.contains("oscuro")||apariencia.getBoolean("oscuro",false)!=temaOscuro)
            apariencia.edit().putBoolean("oscuro",temaOscuro).apply();
        aplicarTemaNativo();
    }
    @Override public void onWindowFocusChanged(boolean tieneFoco){
        super.onWindowFocusChanged(tieneFoco);
        if(tieneFoco&&!isDestroyed())aplicarTemaNativo();
    }
    private static byte[] leer(InputStream in,int max)throws IOException{
        ByteArrayOutputStream out=new ByteArrayOutputStream();byte[] b=new byte[8192];int n;
        while((n=in.read(b))!=-1){if(out.size()+n>max)throw new IOException("Archivo grande");out.write(b,0,n);}return out.toByteArray();
    }
    private static boolean local(Uri u){
        return "https".equals(u.getScheme())&&HOST.equals(u.getHost())&&u.getPort()==-1&&u.getUserInfo()==null;
    }
    private static boolean pagina(Uri u){String p=u.getPath();return local(u)&&("/".equals(p)||"/profile".equals(p)||"/index.html".equals(p));}
    private static WebResourceResponse bloqueado(){
        Map<String,String> headers=new HashMap<>();headers.put("Cache-Control","no-store");
        return new WebResourceResponse("text/plain","UTF-8",404,"Not Found",headers,new ByteArrayInputStream(new byte[0]));
    }
    private WebResourceResponse recurso(Uri u){
        if(!local(u))return bloqueado();
        String p=u.getPath(),asset,mime;
        if(p==null)return bloqueado();
        if(pagina(u)){asset="web/index.html";mime="text/html";}
        else if(p.matches("/[A-Za-z0-9_-]+\\.js")){asset="web"+p;mime="application/javascript";}
        else if(p.matches("/[A-Za-z0-9_-]+\\.css")){asset="web"+p;mime="text/css";}
        else if(p.matches("/assets/[A-Za-z0-9_-]+\\.svg")){asset="web"+p;mime="image/svg+xml";}
        else if(p.matches("/images/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,199}")){
            asset="catalog"+p;String ext=p.toLowerCase(Locale.ROOT);
            mime=ext.endsWith(".png")?"image/png":ext.endsWith(".webp")?"image/webp":ext.endsWith(".gif")?"image/gif":"image/jpeg";
        }else return bloqueado();
        try{
            Map<String,String> headers=new HashMap<>();headers.put("Content-Security-Policy",CSP);headers.put("X-Content-Type-Options","nosniff");headers.put("Cache-Control","no-store");
            return new WebResourceResponse(mime,mime.startsWith("image/")?null:"UTF-8",200,"OK",headers,getAssets().open(asset));
        }catch(IOException e){return bloqueado();}
    }
    private void mostrar(){
        web=new WebView(this);web.setBackgroundColor(SystemBarsTheme.fondo(temaOscuro));
        WebSettings s=web.getSettings();s.setJavaScriptEnabled(true);s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);s.setAllowContentAccess(false);s.setBlockNetworkLoads(true);
        s.setAllowFileAccessFromFileURLs(false);s.setAllowUniversalAccessFromFileURLs(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);s.setJavaScriptCanOpenWindowsAutomatically(false);s.setSupportMultipleWindows(false);
        WebView.setWebContentsDebuggingEnabled(false);
        web.addJavascriptInterface(new Puente(),"SkylandersNative");
        web.setWebViewClient(new WebViewClient(){
            @Override public void onPageStarted(WebView v,String url,android.graphics.Bitmap icon){nfc.salir();}
            @Override public WebResourceResponse shouldInterceptRequest(WebView v,WebResourceRequest r){return "GET".equals(r.getMethod())?recurso(r.getUrl()):bloqueado();}
            @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r){return !r.isForMainFrame()||!pagina(r.getUrl());}
        });
        // Ninguna URI del proveedor de documentos se entrega al contenido web.
        web.setWebChromeClient(new WebChromeClient(){
            @Override public boolean onShowFileChooser(WebView w,ValueCallback<Uri[]> cb,FileChooserParams p){
                cb.onReceiveValue(null);return true;
            }
        });
        root.removeAllViews();mensajeInicio=null;root.addView(web,new FrameLayout.LayoutParams(-1,-1));web.loadUrl(ORIGIN+"/");
    }
    private final class Puente {
        // Solo acepta los dos temas de Atlas; no expone colores arbitrarios ni datos.
        @JavascriptInterface public void tema(String valor){
            if(!"dark".equals(valor)&&!"light".equals(valor))return;
            runOnUiThread(()->recibirTema(valor));
        }
        // Solo copiar la revisión SHA-256 explícitamente solicitada; no leer portapapeles.
        @JavascriptInterface public boolean copiarRevision(String revision){
            if(revision==null||!revision.matches("[a-f0-9]{64}")||isDestroyed())return false;
            runOnUiThread(()->{
                if(isDestroyed()||web==null)return;
                boolean ok=false;
                try{
                    ClipboardManager clipboard=(ClipboardManager)getSystemService(CLIPBOARD_SERVICE);
                    if(clipboard!=null){clipboard.setPrimaryClip(ClipData.newPlainText("Revisión SHA-256",revision));ok=true;}
                }catch(RuntimeException ignored){}
                web.evaluateJavascript("window.dispatchEvent(new CustomEvent('skylanders-revision-copy',{detail:{revision:'"+revision+"',ok:"+ok+"}}))",null);
            });return true;
        }
        @JavascriptInterface public String nfcEstado(){return nfc.estado();}
        @JavascriptInterface public void nfcAccion(String accion){runOnUiThread(()->{if(!isFinishing()&&!isDestroyed())nfc.accion(accion);});}
        @JavascriptInterface public String request(String method,String path,String body){
            if(method==null||path==null||body==null||body.length()>MAX||path.startsWith("/api/android-sync/"))return "{\"status\":400,\"body\":\"Solicitud inválida.\"}";
            byte[] b=body.getBytes(StandardCharsets.UTF_8);if(b.length>MAX)return "{\"status\":400,\"body\":\"Archivo demasiado grande.\"}";
            try{byte[] r=NativeCore.solicitar(method,path,b);return r==null?"{\"status\":500,\"body\":\"Error interno.\"}":new String(r,StandardCharsets.UTF_8);}
            catch(RuntimeException|LinkageError e){return "{\"status\":500,\"body\":\"Error interno.\"}";}
        }
        @JavascriptInterface public synchronized boolean abrir(){
            if(importando||exportando)return false;importando=true;
            importacion.set(null);
            runOnUiThread(()->{
                try{Intent i=new Intent(Intent.ACTION_OPEN_DOCUMENT);i.addCategory(Intent.CATEGORY_OPENABLE);i.setType("*/*");i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);startActivityForResult(i,ABRIR);}
                catch(Exception e){importando=false;aviso("No se pudo abrir el selector.");}
            });return true;
        }
        // Selector nativo de fotos: no expone URI ni permisos al WebView.
        @JavascriptInterface public synchronized boolean elegirFoto(int ticket){
            if(ticket<=0||importando||exportando||isDestroyed())return false;
            importando=true;ticketFoto=ticket;
            runOnUiThread(()->{
                try{Intent i=new Intent(Intent.ACTION_OPEN_DOCUMENT);i.addCategory(Intent.CATEGORY_OPENABLE);i.setType("image/*");i.putExtra(Intent.EXTRA_MIME_TYPES,new String[]{"image/jpeg","image/png","image/webp"});i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);startActivityForResult(i,FOTO);}
                catch(Exception e){importando=false;resultadoFoto(ticket,"","No se pudo abrir el selector de fotos.");}
            });return true;
        }
        @JavascriptInterface public String tomarPartida(){return importacion.getAndSet(null);}
        @JavascriptInterface public synchronized boolean guardar(String nombre,String contenido,String tipo){
            if(nombre==null||contenido==null||tipo==null||!nombre.matches("skylanders[A-Za-z0-9_.-]{0,90}\\.(sav|json|csv)")||contenido.length()>MAX*2)return false;
            if(!tipo.equals("application/json")&&!tipo.equals("text/csv;charset=utf-8"))return false;
            if(exportando||importando)return false;
            byte[] bytes=contenido.getBytes(StandardCharsets.UTF_8);if(bytes.length>MAX*2)return false;
            exportando=true;pendiente=bytes;
            runOnUiThread(()->{
                try{Intent i=new Intent(Intent.ACTION_CREATE_DOCUMENT);i.addCategory(Intent.CATEGORY_OPENABLE);i.setType(tipo.startsWith("text/csv")?"text/csv":"application/json");i.putExtra(Intent.EXTRA_TITLE,nombre);startActivityForResult(i,GUARDAR);}
                catch(Exception e){pendiente=null;exportando=false;resultadoArchivo("error","No se pudo abrir el destino de guardado.");}
            });return true;
        }
    }
    @Override protected void onActivityResult(int req,int res,Intent data){
        super.onActivityResult(req,res,data);
        Uri uri=res==RESULT_OK&&data!=null?data.getData():null;
        if(uri!=null&&!"content".equals(uri.getScheme()))uri=null;
        if(req==FOTO){
            final int ticket=ticketFoto;
            if(uri==null){importando=false;resultadoFoto(ticket,"","");return;}
            final Uri origen=uri;
            new Thread(()->{
                String foto="";
                try(InputStream in=getContentResolver().openInputStream(origen)){
                    if(in!=null)foto=prepararFoto(leer(in,8*1024*1024));
                }catch(IOException|RuntimeException|OutOfMemoryError ignored){}
                final String listo=foto;
                runOnUiThread(()->{importando=false;resultadoFoto(ticket,listo,listo.isEmpty()?"No se pudo leer la foto. Usa JPG, PNG o WebP de hasta 8 MB.":"");});
            },"skylanders-foto").start();return;
        }
        if(req==ABRIR){
            if(uri==null){importando=false;return;}
            final Uri origen=uri;
            new Thread(()->{
                String texto=null;
                try(InputStream in=getContentResolver().openInputStream(origen)){
                    if(in!=null)texto=StandardCharsets.UTF_8.newDecoder().onMalformedInput(CodingErrorAction.REPORT).onUnmappableCharacter(CodingErrorAction.REPORT).decode(ByteBuffer.wrap(leer(in,MAX))).toString();
                }catch(IOException|SecurityException ignored){}
                final String listo=texto;
                runOnUiThread(()->{
                    importando=false;
                    if(isDestroyed()||web==null)return;
                    if(listo==null){aviso("No se pudo leer el archivo o excede 16 MB.");return;}
                    importacion.set(listo);
                    web.evaluateJavascript("window.SkylandersAndroid.recibir()",null);
                });
            },"skylanders-importar").start();return;
        }
        if(req!=GUARDAR)return;
        byte[] bytes=pendiente;pendiente=null;
        if(uri==null||bytes==null){exportando=false;resultadoArchivo(uri==null?"cancelado":"error",uri==null?"Guardado cancelado.":"No se pudo preparar el archivo.");return;}
        final Uri destino=uri;
        new Thread(()->{
            boolean ok=false;
            try(OutputStream out=getContentResolver().openOutputStream(destino,"wt")){
                if(out==null)throw new IOException("Destino no disponible");
                out.write(bytes);out.flush();
                ok=true;
            }catch(IOException|SecurityException ignored){ok=false;}
            final boolean listo=ok;
            runOnUiThread(()->{exportando=false;resultadoArchivo(listo?"guardado":"error",listo?"Archivo guardado.":"No se pudo guardar el archivo.");});
        },"skylanders-exportar").start();
    }
    private static String prepararFoto(byte[] bytes)throws IOException{
        BitmapFactory.Options info=new BitmapFactory.Options();info.inJustDecodeBounds=true;
        BitmapFactory.decodeByteArray(bytes,0,bytes.length,info);
        if(info.outWidth<=0||info.outHeight<=0||(long)info.outWidth*info.outHeight>40000000L||!("image/jpeg".equals(info.outMimeType)||"image/png".equals(info.outMimeType)||"image/webp".equals(info.outMimeType)))throw new IOException("Foto inválida");
        BitmapFactory.Options opt=new BitmapFactory.Options();opt.inSampleSize=1;
        while(Math.max(info.outWidth,info.outHeight)/opt.inSampleSize>1024)opt.inSampleSize*=2;
        Bitmap original=BitmapFactory.decodeByteArray(bytes,0,bytes.length,opt);
        if(original==null)throw new IOException("Foto ilegible");
        Bitmap cuadrada=null;
        try{
            int lado=Math.min(original.getWidth(),original.getHeight());
            cuadrada=Bitmap.createBitmap(256,256,Bitmap.Config.ARGB_8888);
            android.graphics.Canvas canvas=new android.graphics.Canvas(cuadrada);canvas.drawColor(android.graphics.Color.WHITE);
            android.graphics.Rect src=new android.graphics.Rect((original.getWidth()-lado)/2,(original.getHeight()-lado)/2,(original.getWidth()-lado)/2+lado,(original.getHeight()-lado)/2+lado);
            canvas.drawBitmap(original,src,new android.graphics.Rect(0,0,256,256),new android.graphics.Paint(android.graphics.Paint.FILTER_BITMAP_FLAG));
            ByteArrayOutputStream out=new ByteArrayOutputStream();
            if(!cuadrada.compress(Bitmap.CompressFormat.JPEG,85,out))throw new IOException("Foto no disponible");
            return "data:image/jpeg;base64,"+Base64.encodeToString(out.toByteArray(),Base64.NO_WRAP);
        }finally{if(cuadrada!=null)cuadrada.recycle();original.recycle();}
    }
    private void resultadoFoto(int ticket,String foto,String error){
        if(isDestroyed()||web==null)return;
        org.json.JSONObject detalle=new org.json.JSONObject();
        try{detalle.put("ticket",ticket);detalle.put("photo",foto);detalle.put("error",error);}
        catch(org.json.JSONException e){return;}
        web.evaluateJavascript("window.dispatchEvent(new CustomEvent('skylanders-profile-photo',{detail:"+detalle.toString()+"}))",null);
    }
    private void resultadoArchivo(String codigo,String mensaje){
        if(isDestroyed())return;
        aviso(mensaje);
        if(web!=null&&("guardado".equals(codigo)||"cancelado".equals(codigo)||"error".equals(codigo)))
            web.evaluateJavascript("window.dispatchEvent(new CustomEvent('skylanders-file-result',{detail:'"+codigo+"'}))",null);
    }
    private void aviso(String s){Toast.makeText(this,s,Toast.LENGTH_SHORT).show();}
    @Override public void onBackPressed(){
        if(web==null){super.onBackPressed();return;}
        web.evaluateJavascript("(function(){const d=document.querySelector('dialog[open]');if(d){if(d.dispatchEvent(new Event('cancel',{cancelable:true})))d.close();return true;}return false;})()",r->{if(!"true".equals(r)){if(web.canGoBack())web.goBack();else finish();}});
    }
    @Override protected void onResume(){super.onResume();aplicarTemaNativo();nfc.reanudar();if(web!=null)web.evaluateJavascript("window.dispatchEvent(new Event('skylanders-android-resume'))",null);}
    @Override protected void onPause(){nfc.pausar();if(web!=null)web.evaluateJavascript("window.dispatchEvent(new Event('skylanders-android-pause'))",null);super.onPause();}
    @Override protected void onDestroy(){nfc.cerrar();importacion.set(null);if(web!=null){web.removeJavascriptInterface("SkylandersNative");web.destroy();web=null;}super.onDestroy();}
}
