package mx.adolfogu.skylanders;

import java.util.Arrays;

/** Decodificador puro del encabezado de identidad de un juguete Skylanders.
 * No contiene transporte NFC ni acceso al inventario. */
final class NfcIdentity {
    final int personaje,variante;
    private NfcIdentity(int p,int v){personaje=p;variante=v;}
    private static int u16(byte[] b,int offset){return (b[offset]&255)|((b[offset+1]&255)<<8);}
    static int crc(byte[] a,byte[] b){
        int c=0xffff;
        for(int i=0;i<30;i++){
            c^=((i<16?a[i]:b[i-16])&255)<<8;
            for(int bit=0;bit<8;bit++)c=((c&0x8000)!=0?(c<<1)^0x1021:c<<1)&0xffff;
        }
        return c;
    }
    static NfcIdentity leer(byte[] uid,byte[] a,byte[] b,byte[] a2,byte[] b2){
        if(uid==null||uid.length!=4||a==null||b==null||a.length!=16||b.length!=16||
           !Arrays.equals(a,a2)||!Arrays.equals(b,b2))return null;
        int bcc=0;for(int i=0;i<4;i++){if(uid[i]!=a[i])return null;bcc^=uid[i]&255;}
        if((a[4]&255)!=bcc||u16(b,14)!=crc(a,b))return null;
        boolean cero=true,ff=true;for(byte x:b){cero&=x==0;ff&=(x&255)==255;}
        if(cero||ff)return null;
        return new NfcIdentity(u16(b,0),u16(b,12));
    }
}
