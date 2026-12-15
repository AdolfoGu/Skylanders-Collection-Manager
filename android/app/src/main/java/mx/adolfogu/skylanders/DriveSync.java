package mx.adolfogu.skylanders;

import android.net.Uri;
import org.json.*;
import java.io.*;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.function.BooleanSupplier;
import javax.net.ssl.HttpsURLConnection;

/** Transporte privado. Rust decide el linaje y recupera de forma atómica.
 * Nunca se modifica ni elimina un archivo existente de Drive. */
final class DriveSync {
    private static final String API="https://www.googleapis.com/drive/v3/files";
    private static final String UPLOAD="https://www.googleapis.com/upload/drive/v3/files";
    private static final int MAX=16*1024*1024;
    static final class Conflicto extends IOException{}
    private static boolean id(String s){return s.matches("[A-Za-z0-9_-]{1,200}");}
    private static boolean sav(String s){return s.matches("skylanders-v1-[a-f0-9]{64}\\.sav");}
    private static boolean resolucion(String s){return s.matches("skylanders-resolution-v1-[a-f0-9]{64}\\.json");}
    private static void vivo(BooleanSupplier vigente)throws IOException{if(!vigente.getAsBoolean())throw new IOException("Cancelado");}
    private static JSONObject json(String s)throws JSONException{return new JSONObject(s);}
    private static JSONObject nativeCall(String method,String path,JSONObject payload)throws Exception{
        byte[] b=payload==null?new byte[0]:payload.toString().getBytes(StandardCharsets.UTF_8);
        if(b.length>MAX)throw new IOException("Tamaño");
        byte[] r=NativeCore.solicitar(method,path,b);
        if(r==null)throw new IOException("Núcleo");
        JSONObject respuesta=json(new String(r,StandardCharsets.UTF_8));
        int status=respuesta.optInt("status");
        if(status==409||status==412)throw new Conflicto();
        if(status!=200&&status!=204)throw new IOException("Núcleo");
        return respuesta;
    }
    private static JSONArray lista(String token,boolean carpetas)throws Exception{
        JSONArray archivos=new JSONArray();Set<String> ids=new HashSet<>(),paginas=new HashSet<>();String pagina="";
        for(int i=0;i<40;i++){
            Uri.Builder u=Uri.parse(API).buildUpon().appendQueryParameter("spaces","appDataFolder")
              .appendQueryParameter("q",carpetas?"name = 'Partidas' and mimeType = 'application/vnd.google-apps.folder' and 'appDataFolder' in parents":
                  "(name contains 'skylanders-v1-' or name contains 'skylanders-resolution-v1-')")
              .appendQueryParameter("fields","nextPageToken,incompleteSearch,files(id,name,createdTime,appProperties)")
              .appendQueryParameter("orderBy",carpetas?"createdTime asc":"createdTime desc,name desc").appendQueryParameter("pageSize","100");
            if(!pagina.isEmpty())u.appendQueryParameter("pageToken",pagina);
            JSONObject respuesta=json(GoogleDrive.leer(u.build().toString(),token,1024*1024));
            if(respuesta.optBoolean("incompleteSearch"))throw new Conflicto();
            JSONArray fs=respuesta.getJSONArray("files");
            for(int j=0;j<fs.length();j++){
                JSONObject f=fs.getJSONObject(j);String nombre=f.optString("name"),fid=f.optString("id");
                if(!(carpetas?"Partidas".equals(nombre):sav(nombre)||resolucion(nombre)))continue;
                if(!id(fid)||!ids.add(fid))throw new Conflicto();
                archivos.put(f);
            }
            pagina=respuesta.optString("nextPageToken","");
            if(pagina.isEmpty())return archivos;
            if(!paginas.add(pagina))throw new Conflicto();
        }
        throw new Conflicto();
    }
    private static String descargar(String token,JSONObject f,int limite)throws Exception{
        String fid=f.getString("id");if(!id(fid))throw new Conflicto();
        return GoogleDrive.leer(API+"/"+fid+"?alt=media",token,limite);
    }
    private static JSONObject plan(String token,String cuenta)throws Exception{
        JSONArray archivos=lista(token,false);Object res=JSONObject.NULL;
        for(int i=0;i<archivos.length();i++){
            JSONObject f=archivos.getJSONObject(i);
            if(resolucion(f.getString("name"))){res=descargar(token,f,1024*1024);break;}
        }
        JSONObject req=new JSONObject().put("cuenta",cuenta).put("archivos",archivos).put("resolucion",res);
        return json(nativeCall("POST","/api/android-sync/plan",req).getString("body"));
    }
    private static String punta(JSONObject p)throws JSONException{
        JSONObject f=p.optJSONObject("punta");return f==null?"root":f.getString("name");
    }
    private static boolean mismo(JSONObject a,JSONObject b)throws JSONException{
        return a.getString("accion").equals(b.getString("accion"))&&a.getString("local").equals(b.getString("local"))&&punta(a).equals(punta(b));
    }
    private static JSONObject post(String token,String endpoint,String tipo,byte[] cuerpo)throws Exception{
        if(!endpoint.equals(API+"?fields=id,name,createdTime")&&!endpoint.equals(UPLOAD+"?uploadType=multipart&fields=id,name,createdTime,appProperties"))throw new IOException("Destino");
        HttpsURLConnection c=(HttpsURLConnection)new URL(endpoint).openConnection();
        try{
            c.setInstanceFollowRedirects(false);c.setConnectTimeout(20000);c.setReadTimeout(30000);
            c.setRequestMethod("POST");c.setDoOutput(true);c.setFixedLengthStreamingMode(cuerpo.length);
            c.setRequestProperty("Authorization","Bearer "+token);c.setRequestProperty("Content-Type",tipo);
            try(OutputStream out=c.getOutputStream()){out.write(cuerpo);}
            int status=c.getResponseCode();
            if(status==401)throw new GoogleDrive.AutorizacionCaducada();
            if(status!=200&&status!=201)throw new IOException("Drive");
            try(InputStream in=c.getInputStream();ByteArrayOutputStream out=new ByteArrayOutputStream()){
                byte[] b=new byte[8192];int n;
                while((n=in.read(b))!=-1){if(out.size()+n>1024*1024)throw new IOException("Tamaño");out.write(b,0,n);}
                return json(new String(out.toByteArray(),StandardCharsets.UTF_8));
            }
        }finally{c.disconnect();}
    }
    private static String carpeta(String token,BooleanSupplier vigente)throws Exception{
        JSONArray carpetas=lista(token,true);
        if(carpetas.length()>0)return carpetas.getJSONObject(0).getString("id");
        vivo(vigente);
        JSONObject meta=new JSONObject().put("name","Partidas").put("mimeType","application/vnd.google-apps.folder").put("parents",new JSONArray().put("appDataFolder"));
        JSONObject f=post(token,API+"?fields=id,name,createdTime","application/json; charset=UTF-8",meta.toString().getBytes(StandardCharsets.UTF_8));
        if(!"Partidas".equals(f.optString("name"))||!id(f.optString("id")))throw new IOException("Carpeta");
        return f.getString("id");
    }
    private static void subir(String token,String nombre,String padre,String guardado,String folder,BooleanSupplier vigente)throws Exception{
        if(!sav(nombre)||!("root".equals(padre)||sav(padre))||!id(folder))throw new Conflicto();
        String boundary="skylanders-"+UUID.randomUUID();
        JSONObject meta=new JSONObject().put("name",nombre).put("parents",new JSONArray().put(folder)).put("mimeType","application/json")
            .put("appProperties",new JSONObject().put("skyParent",padre));
        String body="--"+boundary+"\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n"+meta
            +"\r\n--"+boundary+"\r\nContent-Type: application/json\r\n\r\n"+guardado+"\r\n--"+boundary+"--\r\n";
        vivo(vigente);
        JSONObject f=post(token,UPLOAD+"?uploadType=multipart&fields=id,name,createdTime,appProperties","multipart/related; boundary="+boundary,body.getBytes(StandardCharsets.UTF_8));
        JSONObject props=f.optJSONObject("appProperties");
        if(!nombre.equals(f.optString("name"))||!id(f.optString("id"))||props==null||!padre.equals(props.optString("skyParent")))throw new Conflicto();
    }
    static JSONObject ejecutar(String token,String cuenta,BooleanSupplier vigente)throws Exception{
        vivo(vigente);
        JSONObject p=plan(token,cuenta);String accion=p.getString("accion"),local=p.getString("local");
        if("subida".equals(accion)){
            String payload=nativeCall("GET","/api/save",null).getString("body");
            nativeCall("POST","/api/save/verify-drive",new JSONObject().put("nombre",local).put("guardado",json(payload)));
            String folder=carpeta(token,vigente);
            if(!mismo(p,plan(token,cuenta)))throw new Conflicto();
            subir(token,local,punta(p),payload,folder,vigente);
            p=plan(token,cuenta);
            if(!"igual".equals(p.getString("accion"))||!local.equals(punta(p))||!local.equals(p.getString("local")))throw new Conflicto();
        }else if(!"igual".equals(accion)&&!"descarga".equals(accion))throw new Conflicto();
        JSONObject f=p.getJSONObject("punta");String remoto=f.getString("name");
        String raw=descargar(token,f,MAX-1024);
        nativeCall("POST","/api/save/verify-drive",new JSONObject().put("nombre",remoto).put("guardado",json(raw)));
        if(!mismo(p,plan(token,cuenta)))throw new Conflicto();
        vivo(vigente);
        nativeCall("POST","/api/android-sync/apply",new JSONObject().put("cuenta",cuenta).put("local",local).put("remota",remoto).put("guardado",json(raw)));
        return new JSONObject().put("accion",accion).put("fecha",String.valueOf(System.currentTimeMillis()));
    }
}
