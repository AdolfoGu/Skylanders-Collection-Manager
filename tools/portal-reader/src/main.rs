// Protocolo limitado a activación, estado y consulta del bloque de identidad.
fn reporte(comando: Comando) -> [u8;33] {
    let mut r=[0;33];
    match comando {
        Comando::Preparar=>r[1]=b'R',
        Comando::Activar=>{r[1]=b'A';r[2]=1;},
        Comando::Consultar(slot)=>{r[1]=b'Q';r[2]=0x10|slot;r[3]=1;}
    }
    r
}
enum Comando {Preparar,Activar,Consultar(u8)}
fn paquete(b:&[u8])->Option<&[u8]> {
    match b.len(){32=>Some(b),33 if b[0]==0=>Some(&b[1..]),_=>None}
}
fn presentes(b:&[u8])->Option<Vec<u8>>{
    let p=paquete(b)?;
    if p[0]!=b'S'||p[6]!=1{return None;}
    let bits=u32::from_le_bytes(p[1..5].try_into().ok()?);
    Some((0u8..16).filter(|s|bits&(1u32<<(2*(*s as u32)))!=0).collect())
}
fn identidad(b:&[u8],slot:u8)->Option<(u16,u16)>{
    let p=paquete(b)?;
    if p[0]!=b'Q'||!matches!(p[1]&0xf0,0x10|0x20)||p[1]&0xf!=slot||p[2]!=1{return None;}
    let bloque=&p[3..19];
    if bloque.iter().all(|x|*x==0)||bloque.iter().all(|x|*x==255){return None;}
    Some((u16::from_le_bytes([bloque[0],bloque[1]]),u16::from_le_bytes([bloque[12],bloque[13]])))
}
#[cfg(windows)]
fn leer()->Result<(u16,u16),String>{
    use hidapi::{HidApi,HidDevice};
    use std::time::{Duration,Instant};
    let api=HidApi::new().map_err(|e|e.to_string())?;
    let dispositivos:Vec<_>=api.device_list().filter(|d|d.vendor_id()==0x1430&&d.product_id()==0x0150).collect();
    if dispositivos.len()!=1{return Err(format!("Se requiere un solo portal HID 1430:0150. Detectados: {}. No cambies controladores.",dispositivos.len()));}
    let d=dispositivos[0].open_device(&api).map_err(|e|e.to_string())?;
    fn esperar<T>(d:&HidDevice,ms:u64,mut f:impl FnMut(&[u8])->Option<T>)->Result<T,String>{
        let inicio=Instant::now();
        let mut b=[0;64];
        while inicio.elapsed()<Duration::from_millis(ms){
            let n=d.read_timeout(&mut b,200).map_err(|e|e.to_string())?;
            if let Some(v)=f(&b[..n]){return Ok(v);}
        }
        Err("Tiempo agotado esperando respuesta del portal.".into())
    }
    fn enviar(d:&HidDevice,c:Comando)->Result<(),String>{d.send_output_report(&reporte(c)).map_err(|e|e.to_string())}
    enviar(&d,Comando::Preparar)?;
    esperar(&d,3000,|b|paquete(b).filter(|p|p[0]==b'R').map(|_|()))?;
    enviar(&d,Comando::Activar)?;
    esperar(&d,3000,|b|paquete(b).filter(|p|p[0]==b'A'&&p[1]==1).map(|_|()))?;
    eprintln!("Coloca una figura de una sola pieza sobre el portal.");
    let slots=esperar(&d,15000,|b|presentes(b).filter(|s|!s.is_empty()))?;
    if slots.len()!=1{return Err("Hay varias etiquetas. Retira las demás figuras; SWAP Force de dos mitades queda pendiente.".into());}
    let slot=slots[0];
    enviar(&d,Comando::Consultar(slot))?;
    let a=esperar(&d,3000,|b|identidad(b,slot))?;
    let s=esperar(&d,3000,presentes)?;
    if s!=vec![slot]{return Err("La figura cambió durante la lectura.".into());}
    enviar(&d,Comando::Consultar(slot))?;
    let b=esperar(&d,3000,|b|identidad(b,slot))?;
    if a!=b{return Err("Las dos lecturas no coinciden.".into());}
    let s=esperar(&d,3000,presentes)?;
    if s!=vec![slot]{return Err("La figura cambió durante la lectura.".into());}
    Ok(a)
}
#[cfg(windows)]
fn main(){
    match leer(){
        Ok((p,v))=>println!("{{\"personaje\":{p},\"variante\":{v}}}"),
        Err(e)=>{eprintln!("No se obtuvo identidad: {e}");std::process::exit(1);}
    }
}
#[cfg(not(windows))]
fn main(){eprintln!("El lector físico de esta versión requiere Windows.");std::process::exit(1);}
#[cfg(test)]
mod pruebas{
    use super::*;
    #[test]fn comandos_solo_lectura(){
        assert_eq!(&reporte(Comando::Preparar)[..4],&[0,b'R',0,0]);
        assert_eq!(&reporte(Comando::Activar)[..4],&[0,b'A',1,0]);
        assert_eq!(&reporte(Comando::Consultar(15))[..4],&[0,b'Q',0x1f,1]);
    }
    #[test]fn detecta_etiquetas(){
        let mut b=[0;32];b[0]=b'S';b[1]=0b10001101;b[6]=1;
        assert_eq!(presentes(&b),Some(vec![0,1]));
        b[6]=0;assert_eq!(presentes(&b),None);
    }
    #[test]fn extrae_identidad_y_rechaza_errores(){
        let mut b=[0;32];b[0]=b'Q';b[1]=0x12;b[2]=1;b[3]=4;b[15]=1;b[16]=24;
        assert_eq!(identidad(&b,2),Some((4,6145)));
        let mut prefijo=[0;33];prefijo[1..].copy_from_slice(&b);
        assert_eq!(identidad(&prefijo,2),Some((4,6145)));
        assert_eq!(identidad(&b,3),None);
        b[1]=1;assert_eq!(identidad(&b,2),None);
        b[1]=0x12;b[2]=0;assert_eq!(identidad(&b,2),None);
        assert_eq!(identidad(&b[..19],2),None);
    }
}
