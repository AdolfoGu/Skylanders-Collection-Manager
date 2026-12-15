package mx.adolfogu.skylanders;

import java.util.HexFormat;

public final class NfcIdentityTest {
    private static byte[] hex(String s){return HexFormat.of().parseHex(s);}
    private static void check(boolean ok){if(!ok)throw new AssertionError("Identidad NFC");}
    public static void main(String[] args){
        byte[] uid=hex("01020304"),a=hex("010203040481010F0000000000000000");
        // CRC de fixtures calculado independientemente con binascii.crc_hqx.
        byte[] b=hex("04000000000000000000000000004c19");
        NfcIdentity i=NfcIdentity.leer(uid,a,b,a.clone(),b.clone());check(i!=null&&i.personaje==4&&i.variante==0);
        byte[] corrupt=b.clone();corrupt[12]^=1;
        check(NfcIdentity.leer(uid,a,b,a.clone(),corrupt)==null);
        check(NfcIdentity.leer(uid,a,corrupt,a.clone(),corrupt.clone())==null);
        check(NfcIdentity.leer(hex("02020304"),a,b,a.clone(),b.clone())==null);
        check(NfcIdentity.leer(uid,a,new byte[15],a.clone(),new byte[15])==null);
        byte[] bad=a.clone();bad[4]^=1;check(NfcIdentity.leer(uid,bad,b,bad.clone(),b.clone())==null);
        byte[] variant=hex("7000000000000000000000000612bb0c");
        i=NfcIdentity.leer(uid,a,variant,a.clone(),variant.clone());check(i!=null&&i.personaje==112&&i.variante==4614);
        byte[] zero=hex("0000000000000000000000000000e9e4");
        i=NfcIdentity.leer(uid,a,zero,a.clone(),zero.clone());check(i!=null&&i.personaje==0&&i.variante==0);
        check(NfcIdentity.leer(uid,a,new byte[16],a.clone(),new byte[16])==null);
        System.out.println("NFC Java: 9 comprobaciones correctas");
    }
}
