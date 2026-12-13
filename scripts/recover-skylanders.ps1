param(
    [Parameter(Mandatory=$true)][string]$Target,
    [Parameter(Mandatory=$true)][string]$Source,
    [Parameter(Mandatory=$true)][string]$PreviousBackup
)
$ErrorActionPreference = 'Stop'
$Target = (Resolve-Path -LiteralPath $Target).Path
$Source = (Resolve-Path -LiteralPath $Source).Path
$PreviousBackup = (Resolve-Path -LiteralPath $PreviousBackup).Path
if ($Target -eq $Source -or $Target -eq $PreviousBackup) { throw 'Target, Source and PreviousBackup must be distinct.' }
$Data = Join-Path $Target 'data'
$Seed = Join-Path $Source 'data\seed.json'
foreach ($p in @((Join-Path $Target 'compose.yaml'),(Join-Path $Data 'collection.db'),(Join-Path $PreviousBackup 'data\collection.db'),$Seed)) { if (!(Test-Path -LiteralPath $p -PathType Leaf)) { throw "Missing required file: $p" } }
$Stage = Join-Path (Split-Path $Target -Parent) ('Skylanders-recovery-' + (Get-Date -Format 'yyyyMMdd-HHmmss-fff'))
New-Item -ItemType Directory -Path $Stage | Out-Null
$Py = @'
import json, sqlite3, pathlib
root = pathlib.Path('/recovery')
seed = json.loads((root/'seed.json').read_text(encoding='utf-8-sig'))
assert len(seed)==603 and len({i['id'] for i in seed})==603 and sum(i['quantity']>0 for i in seed)==43, 'Unexpected seed contents'
def inspect(label):
    p=root/label/'collection.db'
    c=sqlite3.connect(p)
    assert c.execute('pragma integrity_check').fetchall()==[('ok',)], f'{label}: integrity check failed'
    rows=c.execute('select id,payload from items order by id').fetchall()
    history=c.execute('select * from history order by id').fetchall()
    for ident,payload in rows:
        item=json.loads(payload)
        assert item['id']==ident and isinstance(item['quantity'],int)
    print(f'{label}: {len(rows)} items; {sum(json.loads(p)["quantity"]>0 for _,p in rows)} owned; {len(history)} history records',flush=True)
    return c,rows,history
current,rows,hist=inspect('current')
previous,old_rows,old_hist=inspect('previous')
if rows:
    print('Current inventory is populated; no replacement needed.',flush=True)
    (root/'result.txt').write_text('unchanged')
else:
    if hist and hist!=old_hist: raise RuntimeError('Current history differs from backup. Manual review required; nothing replaced.')
    if old_rows:
        selected=previous
        expected=len(old_rows)
        action='restored'
    else:
        if hist or old_hist: raise RuntimeError('Empty inventories with recorded changes: manual review required; nothing replaced.')
        selected=current
        expected=len(seed)
        action='seeded'
    out=sqlite3.connect(root/'recovered.db')
    selected.backup(out)
    out.execute('pragma journal_mode=DELETE')
    if action=='seeded':
        with out:
            out.executemany('insert into items(id,payload) values (?,?)',[(i['id'],json.dumps(i,ensure_ascii=False,separators=(',',':'))) for i in seed])
            out.execute("insert or replace into metadata(key,value) values('initialized','1')")
    assert out.execute('pragma integrity_check').fetchall()==[('ok',)]
    assert out.execute('select count(*) from items').fetchone()[0]==expected
    print(f'Recovery candidate: {expected} items ({action})',flush=True)
    out.close()
    (root/'result.txt').write_text(action)
current.close();previous.close()
'@
[IO.File]::WriteAllText((Join-Path $Stage 'recover.py'),$Py,(New-Object System.Text.UTF8Encoding($false)))
Copy-Item -LiteralPath $Seed -Destination (Join-Path $Stage 'seed.json')
docker pull python:3.12-alpine
if ($LASTEXITCODE -ne 0) { throw 'Could not obtain SQLite inspection helper. No changes to Skylanders.' }
Push-Location $Target
try {
    docker compose stop skylanders
    if ($LASTEXITCODE -ne 0) { throw 'Could not stop Skylanders.' }
    try {
        Copy-Item -LiteralPath $Data -Destination (Join-Path $Stage 'original-data') -Recurse
        foreach ($label in @('current','previous')) { New-Item -ItemType Directory -Path (Join-Path $Stage $label) | Out-Null }
        foreach ($pair in @(@{Dir=$Data;Label='current'},@{Dir=(Join-Path $PreviousBackup 'data');Label='previous'})) {
            Get-ChildItem -LiteralPath $pair.Dir -File -Filter 'collection.db*' -Force | Copy-Item -Destination (Join-Path $Stage $pair.Label) -Force
        }
        docker run --rm --network none --mount "type=bind,source=$Stage,target=/recovery" python:3.12-alpine python /recovery/recover.py
        if ($LASTEXITCODE -ne 0) { throw "Recovery checks failed. Original data not replaced. Backup: $Stage" }
        $Result = (Get-Content -LiteralPath (Join-Path $Stage 'result.txt') -Raw).Trim()
        if ($Result -in @('restored','seeded')) {
            $candidate = Join-Path $Stage 'recovered.db'
            $pending = Join-Path $Data 'collection.recovery.tmp'
            Copy-Item -LiteralPath $candidate -Destination $pending -Force
            if ((Get-FileHash $candidate).Hash -ne (Get-FileHash $pending).Hash) { throw 'Candidate copy failed verification.' }
            try {
                foreach ($suffix in @('-wal','-shm','-journal')) { $p=Join-Path $Data ('collection.db'+$suffix); if (Test-Path -LiteralPath $p) { Remove-Item -LiteralPath $p -Force } }
                [IO.File]::Replace($pending,(Join-Path $Data 'collection.db'),(Join-Path $Stage 'original-main.db'))
            } catch {
                Get-ChildItem -LiteralPath (Join-Path $Stage 'original-data') -File -Filter 'collection.db*' -Force | Copy-Item -Destination $Data -Force
                throw
            }
        } elseif ($Result -ne 'unchanged') { throw 'Unknown recovery result.' }
        if (!(Test-Path -LiteralPath (Join-Path $Data 'seed.json'))) { Copy-Item -LiteralPath $Seed -Destination $Data }
        Write-Host "Recovery result: $Result. Backup: $Stage"
    } finally {
        docker compose up -d --no-build skylanders
        if ($LASTEXITCODE -ne 0) { Write-Warning "Could not restart Skylanders. Backup: $Stage" }
    }
    $Items = $null
    for ($i=0; $i -lt 15; $i++) {
        try { $Items = @(Invoke-RestMethod -Uri 'http://127.0.0.1:8080/api/items' -TimeoutSec 5); if ($Items.Count -gt 0) { break } } catch {}
        Start-Sleep -Seconds 2
    }
    if (!$Items -or $Items.Count -eq 0) { throw "API did not return inventory. Backup: $Stage" }
    Write-Host "API: $($Items.Count) items; $(@($Items | Where-Object {$_.quantity -gt 0}).Count) owned."
    Write-Host 'Open http://127.0.0.1:8080 and press Ctrl+F5.'
} finally { Pop-Location }
