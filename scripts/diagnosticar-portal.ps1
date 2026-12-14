# Detecta portales sin modificar controladores ni dispositivos.
$ErrorActionPreference = 'Stop'
$portales = @(Get-PnpDevice -PresentOnly | Where-Object { $_.InstanceId -match 'VID_1430&PID_([0-9A-F]{4})' } | ForEach-Object {
    $codigo = [regex]::Match($_.InstanceId,'VID_1430&PID_([0-9A-F]{4})',[System.Text.RegularExpressions.RegexOptions]::IgnoreCase).Groups[1].Value.ToUpperInvariant()
    [PSCustomObject]@{ Nombre=$_.FriendlyName; Clase=$_.Class; Estado=$_.Status; USB="1430:$codigo"; Candidato=($codigo -eq '0150') }
})
if (!$portales.Count) { Write-Host 'No se detectaron dispositivos Activision 1430. Conecta el portal USB.'; exit 1 }
$portales | Format-Table -AutoSize
Write-Host 'Candidato = protocolo HID de RC1; no confirma lectura NFC. No se cambiaron controladores.'
