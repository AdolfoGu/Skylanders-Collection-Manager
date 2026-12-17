package mx.adolfogu.skylanders;
import android.net.Uri;
import org.json.*;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.function.BooleanSupplier;
/** Solo lectura: ninguna creación ni actualización de SAV. */
final class DriveSync {
 private static final String API="https://www.googleapis.com/drive/v3/files";
 private static final String Q="(name contains 'skylanders-v1-' or name contains 'skylanders-resolution-v1-' or name = 'Partida inicial.sav' or name = 'Partida actualizada.sav' or name = 'Partidas anteriores.sav')";
 static final class Conflicto extends IOException{}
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
    JSONObject n=new JSONObject(new String(r,StandardCharsets.UTF_8));if(n.optInt("status")!=200)throw new Conflicto();return new JSONObject(n.getString("body"));
   }
   if(!paginas.add(pagina))throw new IOException("Paginación");
  }
  throw new Conflicto();
 }
}
