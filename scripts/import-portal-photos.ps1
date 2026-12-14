# Optional local personal-reference photos; never add them to Git or redistribute without permission.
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
    @{ Name='portal-trap-xone.jpg'; Url='https://sclcollectibles.com/cdn/shop/files/STT_b6fc6f98-7823-4bec-a298-4b0dd874fc58.jpg?v=1709789234&width=533' }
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
Write-Host "Portal photos available: $ok / 6. Source: SCL Collectibles. Original figures and database untouched."
if ($ok -ne 6) { Write-Warning 'Some references were unavailable. Use permitted personal JPEGs with the same filenames or the built-in illustrations.' }
