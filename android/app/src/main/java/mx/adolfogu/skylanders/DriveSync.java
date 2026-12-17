package mx.adolfogu.skylanders;
import android.net.Uri;
import org.json.*;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.function.BooleanSupplier;
/** Auditoría nativa y delegación al núcleo Rust de sincronización por turnos. */
final class DriveSync {
 private static final String API="https://www.googleapis.com/drive/v3/files";
 private static final String Q="(name contains 'skylanders-v1-' or name contains 'skylanders-resolution-v1-' or name = 'Partida inicial.sav' or name = 'Partida actualizada.sav' or name = 'Partidas anteriores.sav')";
 static final class Conflicto extends IOException{}
 private static JSONArray listarMonitor(String token,BooleanSupplier vigente)throws Exception{
  JSONArray v=new JSONArray();Set<String> paginas=new HashSet<>();String pagina="";
  for(int i=0;i<40;i++){
   if(!vigente.getAsBoolean())throw new IOException("Cancelado");
   Uri.Builder u=Uri.parse(API).buildUpon().appendQueryParameter("spaces","appDataFolder").appendQueryParameter("q",Q).appendQueryParameter("fields","nextPageToken,incompleteSearch,files(id,name,appProperties,version,parents)").appendQueryParameter("pageSize","100");
   if(!pagina.isEmpty())u.appendQueryParameter("pageToken",pagina);
   JSONObject r=new JSONObject(GoogleDrive.leer(u.build().toString(),token,1024*1024));
   if(r.optBoolean("incompleteSearch"))throw new Conflicto();
   JSONArray fs=r.getJSONArray("files");for(int k=0;k<fs.length();k++)v.put(fs.getJSONObject(k));
   if(v.length()>3)throw new Conflicto();
   pagina=r.optString("nextPageToken","");if(pagina.isEmpty())return v;
   if(!paginas.add(pagina))throw new IOException("Paginación");
  }throw new IOException("Lista extensa");
 }
 private static JSONObject consultarNativo(String path,String json)throws Exception{
  byte[] req=json.getBytes(StandardCharsets.UTF_8);if(req.length>16*1024*1024)throw new Conflicto();
  byte[] r=NativeCore.solicitar("POST",path,req);if(r==null)throw new IOException("Núcleo");
  JSONObject n=new JSONObject(new String(r,StandardCharsets.UTF_8));if(n.optInt("status")!=200)throw new Conflicto();
  return new JSONObject(n.getString("body"));
 }
 // El token va exclusivamente al puente JNI privado; no se retorna a JavaScript.
 static JSONObject sincronizar(String token)throws Exception{
  byte[] req=new JSONObject().put("token",token).toString().getBytes(StandardCharsets.UTF_8);
  byte[] raw=NativeCore.solicitar("POST","/api/android-sync/turn-sync",req);
  if(raw==null)throw new IOException("Núcleo");
  JSONObject respuesta=new JSONObject(new String(raw,StandardCharsets.UTF_8));int status=respuesta.optInt("status");
  if(status==401||status==403)throw new GoogleDrive.AutorizacionCaducada();
  if(status==412||status==400||status==409)throw new Conflicto();
  if(status!=200)throw new IOException("Consulta Drive");
  return new JSONObject(respuesta.getString("body"));
 }
 static JSONObject monitor(String token,BooleanSupplier vigente)throws Exception{
  JSONArray v=listarMonitor(token,vigente);
  JSONObject p=consultarNativo("/api/android-sync/monitor-plan",v.toString());
  if(!"verificar".equals(p.optString("estado")))return p;
  String id=p.getString("id");if(!id.matches("[A-Za-z0-9_-]{1,200}"))throw new Conflicto();
  String raw=GoogleDrive.leer(API+"/"+id+"?alt=media",token,16*1024*1024-1024);
  JSONArray actual=listarMonitor(token,vigente);
  JSONObject nuevo=consultarNativo("/api/android-sync/monitor-plan",actual.toString());
  for(String k:Arrays.asList("id","version","revision_oficial"))if(!p.getString(k).equals(nuevo.getString(k)))throw new Conflicto();
  return consultarNativo("/api/android-sync/monitor-verify",new JSONObject().put("archivos",actual).put("guardado",new JSONObject(raw)).toString());
 }
 static JSONObject auditar(String token,BooleanSupplier vigente)throws Exception{
  JSONArray archivos=new JSONArray();Set<String> ids=new HashSet<>(),paginas=new HashSet<>();String pagina="";
  for(int i=0;i<40;i++){
   if(!vigente.getAsBoolean())throw new IOException("Cancelado");
   Uri.Builder u=Uri.parse(API).buildUpon().appendQueryParameter("spaces","appDataFolder").appendQueryParameter("q",Q).appendQueryParameter("fields","nextPageToken,incompleteSearch,files(id,name,appProperties)").appendQueryParameter("pageSize","100");
   if(!pagina.isEmpty())u.appendQueryParameter("pageToken",pagina);
   JSONObject respuesta=new JSONObject(GoogleDrive.leer(u.build().toString(),token,1024*1024));
   if(respuesta.optBoolean("incompleteSearch"))throw new Conflicto();
   JSONArray fs=respuesta.getJSONArray("files");
   for(int k=0;k<fs.length();k++){JSONObject f=fs.getJSONObject(k);String id=f.optString("id");if(!id.matches("[A-Za-z0-9_-]{1,200}")||!ids.add(id))throw new Conflicto();archivos.put(f);}
   pagina=respuesta.optString("nextPageToken","");
   if(pagina.isEmpty()){
    if(!vigente.getAsBoolean())throw new IOException("Cancelado");
    byte[] b=archivos.toString().getBytes(StandardCharsets.UTF_8);if(b.length>16*1024*1024)throw new IOException("Tamaño");
    byte[] r=NativeCore.solicitar("POST","/api/android-sync/audit",b);if(r==null)throw new IOException("Núcleo");
    JSONObject n=new JSONObject(new String(r,StandardCharsets.UTF_8));if(n.optInt("status")!=200)throw new Conflicto();
    JSONObject auditoria=new JSONObject(n.getString("body"));int verificados=0;
    if("tres_detectadas".equals(auditoria.optString("estado"))){
     for(int z=0;z<archivos.length();z++){
      JSONObject f=archivos.getJSONObject(z);String nombre=f.optString("name");
      if(!Arrays.asList("Partida inicial.sav","Partida actualizada.sav","Partidas anteriores.sav").contains(nombre))continue;
      if(!vigente.getAsBoolean())throw new IOException("Cancelado");
      String rev=f.getJSONObject("appProperties").getString("skyRevision");if(!rev.matches("[a-f0-9]{64}"))throw new Conflicto();
      String raw=GoogleDrive.leer(API+"/"+f.getString("id")+"?alt=media",token,16*1024*1024-1024);
      byte[] req=new JSONObject().put("nombre","skylanders-v1-"+rev+".sav").put("guardado",new JSONObject(raw)).toString().getBytes(StandardCharsets.UTF_8);
      byte[] rr=NativeCore.solicitar("POST","/api/save/verify-drive",req);
      if(rr==null||new JSONObject(new String(rr,StandardCharsets.UTF_8)).optInt("status")!=204)throw new Conflicto();
      verificados++;
     }
    }
    return auditoria.put("roles_verificados",verificados);
   }
   if(!paginas.add(pagina))throw new IOException("Paginación");
  }
  throw new Conflicto();
 }
}
