# Fotos de referencia locales. No redistribuir sin permiso.
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$Data = Join-Path (Split-Path $PSScriptRoot -Parent) 'data\images'
New-Item -ItemType Directory -Path $Data -Force | Out-Null
$Entries = @(
    @{ Name='portal-swap-usb.jpg'; Url='https://sclcollectibles.com/cdn/shop/files/SSF_30eb6e2a-2b34-4483-a606-889e3550dc3c.jpg?v=1709789201&width=533' },
    @{ Name='portal-swap-x360.jpg'; Url='https://sclcollectibles.com/cdn/shop/files/SSF_7024a532-ff09-4aee-8b43-39dbde0e6f7d.jpg?v=1709789206&width=533' },
    @{ Name='portal-swap-xone.jpg'; Url='https://sclcollectibles.com/cdn/shop/files/SSF_18f226d3-43cb-4eae-924b-b51fec6a0b90.jpg?v=1709789293&width=1946' },
    @{ Name='portal-trap-usb.jpg'; Url='https://sclcollectibles.com/cdn/shop/files/STT.jpg?v=1709789211&width=533' },
    @{ Name='portal-trap-x360.jpg'; Url='https://sclcollectibles.com/cdn/shop/files/STT_77fedfd0-989f-48df-9d87-69f00c7115f1.jpg?v=1709789228&width=533' },
    @{ Name='portal-trap-xone.jpg'; Url='https://sclcollectibles.com/cdn/shop/files/STT_b6fc6f98-7823-4bec-a298-4b0dd874fc58.jpg?v=1709789234&width=533' },
    @{ Name='portal-spyro-x360.jpg'; Url='https://sclcollectibles.com/cdn/shop/files/SSA.jpg?v=1709789206&width=533' },
    @{ Name='portal-spyro-3ds.jpg'; Url='https://sclcollectibles.com/cdn/shop/files/sky_portal_3ds_1.jpg?v=1709789268&width=1946' },
    @{ Name='portal-spyro-wireless.jpg'; Url='https://sclcollectibles.com/cdn/shop/files/Portal_9e2c8ed6-a5a7-4d83-ae0c-c7a6cf87cd82.jpg?v=1709789280&width=1946' },
    @{ Name='portal-giants-x360.jpg'; Url='https://sclcollectibles.com/cdn/shop/files/SG.jpg?v=1709789195&width=533' },
    @{ Name='portal-giants-usb.jpg'; Url='https://sclcollectibles.com/cdn/shop/files/SG_eef18d9d-5e0a-4aea-b5c5-0507947fd420.jpg?v=1709789208&width=533' },
    @{ Name='portal-giants-3ds.jpg'; Url='https://sclcollectibles.com/cdn/shop/files/SG_3DS.jpg?v=1709789211&width=533' },
    @{ Name='portal-giants-glow.jpg'; Url='https://sclcollectibles.com/cdn/shop/files/IMG_4433-scaled_17b9485b-0aac-46cd-a152-bab98332a2dd.jpg?v=1709789419&width=1946' },
    @{ Name='portal-swap-3ds.jpg'; Url='https://sclcollectibles.com/cdn/shop/files/SSF_3DS.jpg?v=1709789243&width=533' },
    @{ Name='portal-super-usb.jpg'; Url='https://sclcollectibles.com/cdn/shop/files/SSC.jpg?v=1709789198&width=533' },
    @{ Name='portal-super-x360.jpg'; Url='https://sclcollectibles.com/cdn/shop/files/SSC_48d3fac3-bbfe-4350-81a0-a4f4d8a581f8.jpg?v=1709789257&width=533' },
    @{ Name='portal-super-xone.jpg'; Url='https://sclcollectibles.com/cdn/shop/files/SSC_f809347d-84fa-4106-8572-d92c75a5823f.jpg?v=1709789254&width=533' },
    @{ Name='portal-imag-usb.jpg'; Url='https://sclcollectibles.com/cdn/shop/files/SSF.jpg?v=1709789199&width=533' },
    @{ Name='portal-imag-x360.jpg'; Url='https://sclcollectibles.com/cdn/shop/files/SSF_184040e3-5cf4-452e-8166-e7b92297a9c9.jpg?v=1709789212&width=533' },
    @{ Name='portal-imag-xone.jpg'; Url='https://sclcollectibles.com/cdn/shop/files/SSF_655a7c25-597c-4777-a9ae-7d25aa2859c5.jpg?v=1709789250&width=533' }
)
$ok=0
foreach ($entry in $Entries) {
    $dest=Join-Path $Data $entry.Name
    if (Test-Path -LiteralPath $dest) {
        try { $existing=[Drawing.Image]::FromFile($dest); try { if ($existing.RawFormat.Guid -ne [Drawing.Imaging.ImageFormat]::Jpeg.Guid) { throw 'Not JPEG' } } finally { $existing.Dispose() }; $ok++; Write-Host "EXISTS $($entry.Name)" } catch { Write-Warning "Existing file not a valid JPEG; preserved: $dest" }
        continue
    }
    $tmp=Join-Path $Data ([Guid]::NewGuid().ToString()+'.tmp')
    try {
        Invoke-WebRequest -Uri $entry.Url -UseBasicParsing -TimeoutSec 30 -MaximumRedirection 0 -OutFile $tmp
        $size=(Get-Item -LiteralPath $tmp).Length
        if ($size -lt 100 -or $size -gt 10000000) { throw 'Unexpected image size' }
        $image=[Drawing.Image]::FromFile($tmp)
        try { if ($image.RawFormat.Guid -ne [Drawing.Imaging.ImageFormat]::Jpeg.Guid -or $image.Width -lt 100 -or $image.Height -lt 100) { throw 'Unexpected image format' } } finally { $image.Dispose() }
        [IO.File]::Move($tmp,$dest)
        $ok++; Write-Host "OK $($entry.Name)"
    } catch { Write-Warning "$($entry.Name): $($_.Exception.Message). Local illustration remains available." }
    finally { if (Test-Path -LiteralPath $tmp) { Remove-Item -LiteralPath $tmp -Force } }
}
Write-Host "Portal photos available: $ok / $($Entries.Count). Source: SCL Collectibles. Original figures and database untouched."
if ($ok -ne $Entries.Count) { Write-Warning 'Some references were unavailable. Use permitted personal JPEGs with the same filenames or the built-in illustrations.' }
