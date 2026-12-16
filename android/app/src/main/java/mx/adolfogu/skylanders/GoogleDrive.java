package mx.adolfogu.skylanders;

import android.accounts.Account;
import android.app.Activity;
import android.app.PendingIntent;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import com.google.android.gms.auth.api.identity.AuthorizationRequest;
import com.google.android.gms.auth.api.identity.AuthorizationResult;
import com.google.android.gms.auth.api.identity.Identity;
import com.google.android.gms.auth.api.identity.ClearTokenRequest;
import com.google.android.gms.common.api.Scope;
import org.json.*;
import java.io.*;
import java.net.URL;
import javax.net.ssl.HttpsURLConnection;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.concurrent.atomic.AtomicReference;

/** Acceso nativo a partidas privadas. No guarda tokens ni los expone a WebView.
 * Las escrituras crean SAV inmutables; las restauraciones pasan por Rust. */
final class GoogleDrive {
    private static final int AUTORIZAR=812, MAX=16*1024*1024;
    private static final String DRIVE="https://www.googleapis.com/auth/drive.appdata";
    private static final String EMAIL="https://www.googleapis.com/auth/userinfo.email";
    private static final String PROFILE="https://www.googleapis.com/auth/userinfo.profile";
    private static final String API="https://www.googleapis.com/drive/v3/files";
    private final Activity activity;
    private final SharedPreferences prefs;
    private static final class Verificada { final String id,texto; Verificada(String id,String texto){this.id=id;this.texto=texto;} }
    private final AtomicReference<Verificada> partida=new AtomicReference<>();
    private volatile String estado="{}";
    private volatile boolean cerrado;
    // Estos campos se modifican solamente en el hilo de interfaz.
    private boolean ocupado;
    private boolean auto;
    private long syncSerial;
    private long syncIntento;
    private String syncPeticion="",syncResultado="";
    private boolean syncAceptada;
    private String syncAccion="",ultimaSync="";
    private String email,sub,nombre,candidatoNombre="",candidatoEmail="",candidatoSub="",operacion="",elegida="";
    private JSONArray archivos=new JSONArray();
    private String tono="info",mensaje="Google Drive no conectado",detalle="Vincula la misma cuenta que utilizas en Windows.";

    GoogleDrive(Activity a){
        activity=a;prefs=a.getSharedPreferences("skylanders-google-v1",Activity.MODE_PRIVATE);
        email=prefs.getString("email","");sub=prefs.getString("sub","");nombre=prefs.getString("nombre",email);
        auto=prefs.getBoolean("sync_auto_v1",false);ultimaSync=prefs.getString("sync_last_v1","");
        if(!sub.isEmpty()){mensaje="Cuenta vinculada";detalle="Consulta tus partidas para comprobar el acceso a Drive.";}
        publicar();
    }
    String estado(){return estado;}
    boolean vinculado(){return !sub.isEmpty();}
    String tomarPartida(String id){
        Verificada v=partida.get();
        if(v==null||!v.id.equals(id)||!partida.compareAndSet(v,null))return null;
        activity.runOnUiThread(()->{if(vivo())publicar();});
        return v.texto;
    }
    void cerrar(){cerrado=true;partida.set(null);}
    private void publicar(){
        try{
            Verificada v=partida.get();
            estado=new JSONObject().put("ocupado",ocupado).put("email",email)
                .put("vinculado",!sub.isEmpty()).put("nombre",nombre).put("candidato",candidatoEmail)
                .put("auto",auto).put("syncSerial",syncSerial).put("syncAccion",syncAccion).put("ultimaSync",ultimaSync)
                .put("syncIntento",syncIntento).put("syncResultado",syncResultado)
                .put("syncPeticion",syncPeticion).put("syncAceptada",syncAceptada)
                .put("tono",tono).put("mensaje",mensaje).put("detalle",detalle)
                .put("archivos",archivos).put("partida",v!=null).put("partidaId",v==null?"":v.id).toString();
        }catch(JSONException ignored){}
    }
    private void aviso(String t,String m,String d){tono=t;mensaje=m;detalle=d;publicar();}
    private void terminar(String t,String m,String d){
        if("sync".equals(operacion)||"sync-auto".equals(operacion)){
            if("en-curso".equals(syncResultado))syncResultado="success".equals(t)?"ok":"error";
        }
        ocupado=false;operacion="";elegida="";aviso(t,m,d);
    }
    private boolean vivo(){return !cerrado&&!activity.isFinishing()&&!activity.isDestroyed();}
    private JSONObject archivo(String id){
        for(int i=0;i<archivos.length();i++){JSONObject f=archivos.optJSONObject(i);if(f!=null&&id.equals(f.optString("id")))return f;}
        return null;
    }
    void accion(String a,String id){
        if(!vivo()||a==null)return;
        boolean esSync="sync".equals(a)||"sync-auto".equals(a);
        if(esSync){
            if(id==null||!id.matches("[0-9]{1,16}-[0-9]{1,9}"))return;
            syncPeticion=id;
            syncAceptada=!ocupado&&!sub.isEmpty()&&(!"sync-auto".equals(a)||auto);
            if(!syncAceptada){publicar();return;}
        }
        if(ocupado)return;
        switch(a){
            case "auto-on": case "auto-off":
                if(sub.isEmpty())return;
                boolean nuevo="auto-on".equals(a);
                if(!prefs.edit().putBoolean("sync_auto_v1",nuevo).commit()){aviso("error","No se guardó la preferencia","Inténtalo nuevamente.");return;}
                auto=nuevo;aviso("info",auto?"Sincronización automática activada":"Sincronización automática desactivada","Las partidas y la colección se conservan.");return;
            case "sync-auto": case "sync":
                if(sub.isEmpty()||("sync-auto".equals(a)&&!auto))return;
                syncIntento++;syncResultado="en-curso";
                break;
            case "confirmar":
                if(candidatoSub.isEmpty()||candidatoEmail.isEmpty()||!sub.isEmpty())return;
                if(!prefs.edit().putString("sub",candidatoSub).putString("email",candidatoEmail).putString("nombre",candidatoNombre).commit()){
                    aviso("error","No se guardó la vinculación","Inténtalo nuevamente.");return;
                }
                sub=candidatoSub;email=candidatoEmail;nombre=candidatoNombre;candidatoSub="";candidatoEmail="";candidatoNombre="";
                aviso("success","Cuenta vinculada","Consulta las partidas privadas de esta cuenta.");return;
            case "cancelar":
                candidatoSub="";candidatoEmail="";candidatoNombre="";aviso("info","Vinculación cancelada","No se modificó tu colección.");return;
            case "desconectar":
                if(!prefs.edit().clear().commit()){aviso("error","No se pudo desvincular","Inténtalo nuevamente.");return;}
                email="";sub="";nombre="";auto=false;ultimaSync="";syncAccion="";syncResultado="";candidatoSub="";candidatoEmail="";candidatoNombre="";archivos=new JSONArray();partida.set(null);
                aviso("info","Google Drive desvinculado","Se retiró la vinculación local; tus partidas permanecen en Drive.");return;
            case "conectar":
                if(!sub.isEmpty())return;
                break;
            case "listar":
                if(sub.isEmpty())return;
                archivos=new JSONArray();break;
            case "descargar":
                if(sub.isEmpty()||id==null||archivo(id)==null)return;
                break;
            default:return;
        }
        candidatoSub="";candidatoEmail="";candidatoNombre="";partida.set(null);
        ocupado=true;operacion=a;elegida=id==null?"":id;
        aviso("info","Comprobando autorización","Google puede solicitar consentimiento.");
        try{
            AuthorizationRequest.Builder builder=AuthorizationRequest.builder().setRequestedScopes(
                Arrays.asList(new Scope(DRIVE),new Scope("openid"),new Scope(EMAIL),new Scope(PROFILE)));
            if(!email.isEmpty())builder.setAccount(new Account(email,"com.google"));
            Identity.getAuthorizationClient(activity).authorize(builder.build())
                .addOnSuccessListener(activity,r->{
                    if(!vivo()||!ocupado)return;
                    try{
                        if(r.hasResolution()){
                            if("sync-auto".equals(operacion)){syncResultado="autorizacion";terminar("warning","Google requiere autorización","Abre Mi perfil y pulsa Sincronizar ahora.");return;}
                            PendingIntent pi=r.getPendingIntent();
                            if(pi==null)throw new IOException();
                            activity.startIntentSenderForResult(pi.getIntentSender(),AUTORIZAR,null,0,0,0);
                        }else recibir(r);
                    }catch(Exception e){terminar("error","No se pudo abrir Google","Comprueba los Servicios de Google Play.");}
                })
                .addOnFailureListener(activity,e->{if(vivo())terminar("error","No se pudo autorizar Google","Revisa internet, Servicios de Google Play y el cliente OAuth Android.");});
        }catch(Exception e){terminar("error","Google no disponible","Puedes continuar con tu colección local.");}
    }
    boolean resultado(int req,int res,Intent data){
        if(req!=AUTORIZAR)return false;
        if(!vivo()||!ocupado)return true;
        if(res!=Activity.RESULT_OK||data==null){
            if("sync".equals(operacion)||"sync-auto".equals(operacion))syncResultado="autorizacion";
            terminar("info","Autorización cancelada","No se modificó tu colección.");return true;
        }
        try{recibir(Identity.getAuthorizationClient(activity).getAuthorizationResultFromIntent(data));}
        catch(Exception e){terminar("error","No se autorizó Google","Revisa la cuenta y el cliente OAuth Android.");}
        return true;
    }
    private void recibir(AuthorizationResult r){
        String token=r.getAccessToken();
        List<String> scopes=r.getGrantedScopes();
        if(token==null||token.isEmpty()||scopes==null||!(scopes.contains(DRIVE)||scopes.contains("https://www.googleapis.com/auth/drive.appfolder"))){
            if("sync".equals(operacion)||"sync-auto".equals(operacion))syncResultado="autorizacion";
            terminar("warning","Permiso incompleto","Autoriza únicamente el almacenamiento privado de Skylanders.");return;
        }
        for(String scope:scopes){
            if(scope.startsWith("https://www.googleapis.com/auth/drive")&&!scope.equals(DRIVE)&&!scope.equals("https://www.googleapis.com/auth/drive.appfolder")){
                if("sync".equals(operacion)||"sync-auto".equals(operacion))syncResultado="autorizacion";
                terminar("error","Permisos de Drive no esperados","No se utilizará esta autorización.");return;
            }
        }
        final String accion=operacion,esperado=sub;
        final JSONObject seleccionado=archivo(elegida);
        aviso("info","Comprobando cuenta","Verificando identidad y acceso privado.");
        new Thread(()->{
            try{
                JSONObject usuario=new JSONObject(leer("https://www.googleapis.com/oauth2/v3/userinfo",token,65536));
                String uid=usuario.optString("sub"),correo=usuario.optString("email");
                String nombreRecibido=usuario.optString("name","").trim();
                final String nombreSeguro=nombreRecibido.isEmpty()||nombreRecibido.length()>250?correo:nombreRecibido;
                if(uid.isEmpty()||uid.length()>250||correo.isEmpty()||correo.length()>320||!usuario.optBoolean("email_verified"))
                    throw new IOException("Identidad");
                if(!esperado.isEmpty()&&!esperado.equals(uid))throw new CuentaDistinta();
                if("conectar".equals(accion)){
                    finalizar(()->{candidatoSub=uid;candidatoEmail=correo;candidatoNombre=nombreSeguro;terminar("info","Confirma tu cuenta","Debe ser la misma que utilizas en Windows.");});
                }else if("sync".equals(accion)||"sync-auto".equals(accion)){
                    JSONObject resultado=DriveSync.ejecutar(token,uid,()->!cerrado);
                    finalizar(()->{
                        syncAccion=resultado.optString("accion");ultimaSync=resultado.optString("fecha");syncSerial++;
                        prefs.edit().putString("sync_last_v1",ultimaSync).apply();
                        terminar("success","descarga".equals(syncAccion)?"Colección actualizada":"subida".equals(syncAccion)?"Cambios guardados en Drive":"Colección al día",
                            "descarga".equals(syncAccion)?"Se conservó una copia local anterior.":"La partida local y la nube se han comprobado.");
                    });
                }else if("listar".equals(accion)){
                    JSONArray lista=listar(token);
                    finalizar(()->{archivos=lista;terminar("success","Drive conectado",lista.length()==0?"No se encontraron partidas privadas. Comprueba el proyecto y la cuenta.":lista.length()+" partidas históricas disponibles. Elige una para revisar.");});
                }else if("descargar".equals(accion)&&seleccionado!=null){
                    String nombre=seleccionado.getString("name"),id=seleccionado.getString("id");
                    String sav=leer(API+"/"+id+"?alt=media",token,MAX-1024);
                    byte[] solicitud=new JSONObject().put("nombre",nombre).put("guardado",new JSONObject(sav)).toString().getBytes(StandardCharsets.UTF_8);
                    byte[] respuesta=NativeCore.solicitar("POST","/api/save/verify-drive",solicitud);
                    if(respuesta==null||new JSONObject(new String(respuesta,StandardCharsets.UTF_8)).optInt("status")!=204)
                        throw new PartidaInvalida();
                    finalizar(()->{partida.set(new Verificada(id,sav));terminar("success","Partida verificada","Abre la revisión local para comparar y confirmar la recuperación.");});
                }else throw new IOException("Operación");
            }catch(DriveSync.Conflicto e){finalizar(()->{syncResultado="conflicto";terminar("warning","Sincronización en pausa","Hay partidas distintas o sin origen verificable. Exporta tu partida local (.sav) y revisa las copias desde Windows. Después pulsa Sincronizar ahora.");});}
            catch(CuentaDistinta e){finalizar(()->{if("sync".equals(operacion)||"sync-auto".equals(operacion))syncResultado="autorizacion";terminar("error","Cuenta diferente","No se abrió Drive. Selecciona la cuenta vinculada.");});}
            catch(PartidaInvalida e){finalizar(()->{if("sync".equals(operacion)||"sync-auto".equals(operacion))syncResultado="revision";terminar("error","Partida no compatible","La revisión no coincide o el archivo no es válido. No se cambió la colección.");});}
            catch(AutorizacionCaducada e){finalizar(()->{
                Identity.getAuthorizationClient(activity).clearToken(ClearTokenRequest.builder().setToken(token).build());
                if("sync".equals(operacion)||"sync-auto".equals(operacion))syncResultado="autorizacion";
                terminar("warning","Autorización vencida","Vuelve a solicitar la consulta. Tus datos locales siguen disponibles.");
            });}
            catch(Exception e){finalizar(()->terminar("error","No se pudo consultar Drive","Comprueba internet, la cuenta y el acceso. No se cambió la colección."));}
        },"skylanders-google").start();
    }
    private void finalizar(Runnable r){activity.runOnUiThread(()->{if(vivo())r.run();});}
    private static final class CuentaDistinta extends IOException{}
    private static final class PartidaInvalida extends IOException{}
    static final class AutorizacionCaducada extends IOException{}
    static String leer(String url,String token,int max)throws IOException{
        HttpsURLConnection c=(HttpsURLConnection)new URL(url).openConnection();
        try{
            c.setInstanceFollowRedirects(false);c.setConnectTimeout(20000);c.setReadTimeout(30000);
            c.setRequestMethod("GET");c.setRequestProperty("Authorization","Bearer "+token);
            int status=c.getResponseCode();
            if(status==401)throw new AutorizacionCaducada();
            if(status!=200)throw new IOException("HTTP");
            if(c.getContentLengthLong()>max)throw new IOException("Tamaño");
            try(InputStream in=c.getInputStream();ByteArrayOutputStream out=new ByteArrayOutputStream()){
                byte[] b=new byte[8192];int n;
                while((n=in.read(b))!=-1){if(out.size()+n>max)throw new IOException("Tamaño");out.write(b,0,n);}
                return new String(out.toByteArray(),StandardCharsets.UTF_8);
            }
        }finally{c.disconnect();}
    }
    private static JSONArray listar(String token)throws Exception{
        JSONArray salida=new JSONArray();Set<String> ids=new HashSet<>();Set<String> paginas=new HashSet<>();
        String pagina="";
        for(int p=0;p<40;p++){
            Uri.Builder u=Uri.parse(API).buildUpon().appendQueryParameter("spaces","appDataFolder")
                .appendQueryParameter("q","name contains 'skylanders-v1-'")
                .appendQueryParameter("fields","nextPageToken,incompleteSearch,files(id,name,createdTime)")
                .appendQueryParameter("orderBy","createdTime desc,name desc").appendQueryParameter("pageSize","100");
            if(!pagina.isEmpty())u.appendQueryParameter("pageToken",pagina);
            JSONObject r=new JSONObject(leer(u.build().toString(),token,1024*1024));
            if(r.optBoolean("incompleteSearch"))throw new IOException("Lista incompleta");
            JSONArray fs=r.getJSONArray("files");
            for(int i=0;i<fs.length();i++){
                JSONObject f=fs.getJSONObject(i);String id=f.optString("id"),name=f.optString("name");
                if(!id.matches("[A-Za-z0-9_-]{1,200}")||!name.matches("skylanders-v1-[a-f0-9]{64}\\.sav")||!ids.add(id))continue;
                salida.put(new JSONObject().put("id",id).put("name",name).put("fecha",f.optString("createdTime")));
            }
            pagina=r.optString("nextPageToken","");
            if(pagina.isEmpty())return salida;
            if(!paginas.add(pagina))throw new IOException("Paginación");
        }
        throw new IOException("Lista demasiado extensa");
    }
}
