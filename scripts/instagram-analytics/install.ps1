# Install or update the Thoughts Whatever Instagram collector on Oracle.
# Run ONLY after the owner approves. Never touches Kahini's folders, services, or timers.
param([switch]$Enable)
$ErrorActionPreference = 'Stop'
$opts = @('-i', 'D:/oci_hunter/oci_instance_key.pem', '-o', 'BatchMode=yes', '-o', 'StrictHostKeyChecking=yes', '-o', 'ConnectTimeout=10')
$serverMatch = [regex]::Match((Get-Content -Raw 'D:/Claude/Kahini/scripts/youtube-analytics/install.ps1'), "ubuntu@[0-9.]+")
if (!$serverMatch.Success) { throw 'The Oracle address was not found.' }
$server = $serverMatch.Value

$files = @(
    'collect.py', 'history.py', 'measure.py', 'hub.py', 'live.py', 'sign.py',
    'test_collector.py', 'test_live.py',
    'tw-instagram-hub.service', 'tw-instagram-hub.timer',
    'tw-instagram-pulse.service', 'tw-instagram-pulse.timer',
    'tw-instagram-live.service'
) | ForEach-Object { Join-Path $PSScriptRoot $_ }

$inbox = (& ssh @opts $server 'mktemp -d /tmp/tw-ig.XXXXXXXX').Trim()
if ($LASTEXITCODE -or $inbox -cnotmatch '^/tmp/tw-ig\.[A-Za-z0-9]+$') { throw 'Oracle is unavailable.' }
& scp @opts -q $files "${server}:$inbox/"
if ($LASTEXITCODE) { throw 'File transfer to Oracle failed.' }

$target = '/opt/thoughts-whatever/instagram-analytics'
$steps = @(
    "python3 -B -m unittest discover -s . -p 'test_*.py'",
    "sudo install -d -m 755 $target",
    "sudo install -m 644 collect.py history.py measure.py hub.py live.py sign.py $target/",
    "sudo install -m 644 tw-instagram-*.service tw-instagram-*.timer /etc/systemd/system/",
    "sudo systemd-analyze verify /etc/systemd/system/tw-instagram-hub.service /etc/systemd/system/tw-instagram-hub.timer /etc/systemd/system/tw-instagram-pulse.service /etc/systemd/system/tw-instagram-pulse.timer /etc/systemd/system/tw-instagram-live.service",
    "sudo systemctl daemon-reload"
) -join ' && '

if ($Enable) {
    $steps += ' && sudo systemctl enable --now tw-instagram-hub.timer tw-instagram-pulse.timer tw-instagram-live.service'
}

& ssh @opts $server "cd $inbox && $steps; code=`$?; rm -rf -- $inbox; exit `$code"
if ($LASTEXITCODE) { throw 'Oracle did not accept the update.' }
Write-Host 'Thoughts Whatever Instagram collector installed on Oracle.'
