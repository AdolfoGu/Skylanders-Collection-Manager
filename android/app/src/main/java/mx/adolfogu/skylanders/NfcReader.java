package mx.adolfogu.skylanders;

import android.app.Activity;
import android.content.Intent;
import android.nfc.NfcAdapter;
import android.nfc.Tag;
import android.nfc.tech.NfcA;
import android.nfc.tech.MifareClassic;
import android.nfc.tech.MifareUltralight;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import org.json.JSONArray;
import org.json.JSONObject;
import org.json.JSONException;
import java.util.Locale;
import java.io.IOException;
import android.nfc.TagLostException;

/** Una lectura por acción explícita; metadatos y encabezado de identidad.
 * Solo consulta los bloques 0 y 1 del sector 0. No escribe ni lee progreso. */
final class NfcReader {
    private static final long TIMEOUT=25000;
    private final Activity activity;
    private final NfcAdapter adapter;
    private final Handler main=new Handler(Looper.getMainLooper());
    private volatile String estado="{}";
    // Campos de sesión exclusivos del hilo principal.
    private boolean visible,activo,cerrado;
    private volatile long sesion;
    private boolean consultando,ioPendiente;
    private Runnable vencimiento;
    private JSONObject resultado;
    private String estadoActual="";

    NfcReader(Activity a){
        activity=a;
        NfcAdapter n=null;
        try{n=NfcAdapter.getDefaultAdapter(a);}catch(RuntimeException ignored){}
        adapter=n;
        refrescar();
    }
    String estado(){return estado;}
    private boolean habilitado(){
        try{return adapter!=null&&adapter.isEnabled();}catch(RuntimeException e){return false;}
    }
    private void publicar(String estadoActual,String titulo,String detalle){
        this.estadoActual=estadoActual;
        try{
            estado=new JSONObject().put("estado",estadoActual).put("titulo",titulo).put("detalle",detalle)
                .put("disponible",adapter!=null).put("habilitado",habilitado())
                .put("resultado",resultado==null?JSONObject.NULL:resultado).toString();
        }catch(JSONException ignored){}
    }
    private void detener(){
        sesion++;
        if(vencimiento!=null){main.removeCallbacks(vencimiento);vencimiento=null;}
        boolean antes=activo;activo=false;consultando=false;
        if(antes&&adapter!=null){try{adapter.disableReaderMode(activity);}catch(RuntimeException ignored){}}
    }
    private void refrescar(){
        if(cerrado)return;
        if(adapter==null){detener();resultado=null;publicar("sin-nfc","NFC no disponible","Este teléfono no dispone de un lector NFC compatible.");return;}
        if(!habilitado()){detener();resultado=null;publicar("desactivado","NFC desactivado","Activa NFC en los ajustes del teléfono para escanear.");return;}
        if(activo||resultado!=null||"tiempo".equals(estadoActual)||"error".equals(estadoActual)||"pausado".equals(estadoActual))return;
        publicar("listo","Listo para escanear","Acerca una figura a la parte trasera del teléfono después de iniciar.");
    }
    void reanudar(){if(!cerrado){visible=true;refrescar();}}
    void pausar(){visible=false;if(activo){detener();resultado=null;publicar("pausado","Lectura detenida","Vuelve a iniciar cuando regreses a Escanear.");}}
    void salir(){detener();resultado=null;estadoActual="";refrescar();}
    void cerrar(){cerrado=true;visible=false;detener();resultado=null;main.removeCallbacksAndMessages(null);}
    void accion(String a){
        if(cerrado||a==null)return;
        switch(a){
            case "estado":refrescar();break;
            case "salir":salir();break;
            case "cancelar":salir();break;
            case "ajustes":
                if(visible&&adapter!=null&&!habilitado()){
                    try{activity.startActivity(new Intent(Settings.ACTION_NFC_SETTINGS));}
                    catch(RuntimeException e){publicar("error","No se abrieron los ajustes","Activa NFC desde los ajustes del sistema.");}
                }
                break;
            case "iniciar":iniciar();break;
            default:break;
        }
    }
    private void iniciar(){
        if(!visible||activo||cerrado)return;
        if(ioPendiente){publicar("error","Finalizando lectura anterior","Retira la figura y vuelve a intentar en unos segundos.");return;}
        resultado=null;estadoActual="";refrescar();
        if(adapter==null||!habilitado())return;
        final long ticket=++sesion;
        activo=true;
        publicar("leyendo","Buscando etiqueta NFC","Acerca una sola figura y mantenla quieta. La lectura se detiene al detectarla o tras 25 segundos.");
        vencimiento=()->{
            if(!activo||ticket!=sesion)return;
            detener();publicar("tiempo","No se detectó una etiqueta","Cambia ligeramente la posición de la figura e inténtalo otra vez.");
        };
        try{
            int flags=NfcAdapter.FLAG_READER_NFC_A|NfcAdapter.FLAG_READER_NFC_B|
                NfcAdapter.FLAG_READER_NFC_F|NfcAdapter.FLAG_READER_NFC_V|NfcAdapter.FLAG_READER_SKIP_NDEF_CHECK;
            Bundle opciones=new Bundle();
            opciones.putInt(NfcAdapter.EXTRA_READER_PRESENCE_CHECK_DELAY,250);
            adapter.enableReaderMode(activity,tag->main.post(()->recibir(ticket,tag)),flags,opciones);
            main.postDelayed(vencimiento,TIMEOUT);
        }catch(RuntimeException e){detener();publicar("error","No se pudo iniciar NFC","Comprueba los ajustes y vuelve a intentarlo.");}
    }
    private void recibir(long ticket,Tag tag){
        if(cerrado||!visible||!activo||consultando||ticket!=sesion)return;
        // Solo el primer callback de la sesión puede iniciar una lectura.
        consultando=true;
        try{
            JSONObject r=new JSONObject();
            byte[] uid=tag.getId();
            r.put("uid",hex(uid)).put("longitudUid",uid==null?0:uid.length);
            JSONArray tecnologias=new JSONArray();
            for(String t:tag.getTechList()){int i=t.lastIndexOf('.');tecnologias.put(t.substring(i+1));}
            r.put("tecnologias",tecnologias);
            NfcA nfcA=NfcA.get(tag);
            if(nfcA!=null){r.put("atqa",hex(nfcA.getAtqa()));r.put("sak",String.format(Locale.ROOT,"%02X",nfcA.getSak()&0xff));}
            MifareClassic mc=MifareClassic.get(tag);
            if(mc!=null){r.put("capacidad",mc.getSize());r.put("sectores",mc.getSectorCount());r.put("bloques",mc.getBlockCount());}
            MifareUltralight mu=MifareUltralight.get(tag);
            if(mu!=null)r.put("ultralight",mu.getType());
            if(mc==null||mc.getSize()!=1024||uid==null||uid.length!=4){
                finalizarIdentidad(ticket,r,"no-compatible",null);return;
            }
            publicar("leyendo","Leyendo identidad","Mantén la figura quieta mientras se verifica su identidad.");
            ioPendiente=true;
            new Thread(()->{
                NfcIdentity identidad=null;String motivo="sin-acceso";
                try{
                    if(ticket!=sesion)return;
                    mc.connect();mc.setTimeout(1200);
                    // Constante de interoperabilidad del sector de identidad de Skylanders.
                    byte[] clave={0x4b,0x0b,0x20,0x10,0x7c,(byte)0xcb};
                    if(ticket==sesion&&mc.authenticateSectorWithKeyA(0,clave)){
                        if(ticket!=sesion)return;
                        byte[] a=mc.readBlock(0);if(ticket!=sesion)return;
                        byte[] b=mc.readBlock(1);if(ticket!=sesion)return;
                        byte[] a2=mc.readBlock(0);if(ticket!=sesion)return;
                        byte[] b2=mc.readBlock(1);
                        identidad=NfcIdentity.leer(uid,a,b,a2,b2);
                        motivo=identidad==null?"invalida":"leida";
                    }
                }catch(TagLostException e){motivo="retirada";}
                catch(IOException|RuntimeException e){motivo="sin-acceso";}
                finally{
                    try{mc.close();}catch(IOException|RuntimeException ignored){}
                    final NfcIdentity i=identidad;final String m=motivo;
                    main.post(()->{ioPendiente=false;finalizarIdentidad(ticket,r,m,i);});
                }
            },"skylanders-nfc-identidad").start();
        }catch(RuntimeException|JSONException e){detener();resultado=null;publicar("error","No se pudo leer la etiqueta","Retira la figura y vuelve a escanear.");}
    }
    private void finalizarIdentidad(long ticket,JSONObject r,String motivo,NfcIdentity i){
        if(cerrado||!visible||!activo||ticket!=sesion)return;
        detener();
        try{
            r.put("identidadEstado",motivo);
            if(i!=null)r.put("identidad",new JSONObject().put("personaje",i.personaje).put("variante",i.variante));
            resultado=r;
            publicar("detectado","Etiqueta detectada",i!=null?"Identidad digital comprobada. Verifica la edición física antes de registrar una pieza.":"No se pudo comprobar la identidad; se conservan los metadatos disponibles.");
        }catch(JSONException e){resultado=null;publicar("error","No se pudo leer la identidad","Vuelve a escanear.");}
    }
    private static String hex(byte[] datos){
        if(datos==null)return "";
        StringBuilder b=new StringBuilder();
        for(byte v:datos)b.append(String.format(Locale.ROOT,"%02X",v&0xff));
        return b.toString();
    }
}
