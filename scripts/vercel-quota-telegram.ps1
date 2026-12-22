param([switch]$Setup, [switch]$FromClipboard, [switch]$MaskedInput, [string]$Message)
$ErrorActionPreference = 'Stop'
$configPath = Join-Path $env:LOCALAPPDATA 'ThoughtsWhatever/quota-telegram.json'

if ($PSVersionTable.PSVersion.Major -lt 6) {
    [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
}

function Invoke-Bot([string]$Method, [hashtable]$Data) {
    try {
        Invoke-RestMethod -Uri "https://api.telegram.org/bot$token/$Method" -Method Post `
            -ContentType 'application/json' -Body (ConvertTo-Json -InputObject $Data -Compress) -TimeoutSec 20
    } catch {
        $response = $_.Exception.Response
        if ($null -ne $response) {
            $status = [int]$response.StatusCode
            if ($Method -eq 'getMe' -and $status -in 401, 404) {
                throw "Telegram rejected the token (HTTP $status). Copy only the latest token from BotFather."
            }
            if ($Method -eq 'getUpdates' -and $status -eq 409) {
                throw 'Telegram reports a conflict. Stop any other bot poller or check for an existing webhook.'
            }
            throw "Telegram returned HTTP $status for $Method."
        }
        throw "Could not connect to Telegram for $Method. Check DNS, TLS, proxy, or firewall access to api.telegram.org."
    }
}

if ($Setup) {
    if (-not $MaskedInput) {
        Write-Host 'In BotFather, copy the latest token for @Thoughtswhateverbot.'
        Write-Host 'Return here and press Enter to read the clipboard, or paste at the masked prompt.'
        $secret = Read-Host 'Press Enter or paste the token here' -AsSecureString
        if ($secret.Length -eq 0) {
            $pasted = Get-Clipboard -Raw
        } else {
            $pasted = [System.Net.NetworkCredential]::new('', $secret).Password
        }
    } else {
        $secret = Read-Host 'Paste the replacement Telegram bot token' -AsSecureString
        $pasted = [System.Net.NetworkCredential]::new('', $secret).Password
    }
    $pasted = ([string]$pasted) -replace '\p{Cf}', ''
    $candidates = @([regex]::Matches($pasted, '(?<![A-Za-z0-9_:-])[0-9]+:[A-Za-z0-9_-]{20,}(?![A-Za-z0-9_:-])') |
        ForEach-Object { $_.Value } | Select-Object -Unique)
    if ($candidates.Count -ne 1) {
        throw 'Expected one Telegram bot token. Copy the token directly from the latest BotFather message.'
    }
    $token = $candidates[0]
    Remove-Variable pasted, candidates
    $secret = ConvertTo-SecureString -String $token -AsPlainText -Force
    $bot = Invoke-Bot getMe @{}
    if ($bot.result.username -ine 'Thoughtswhateverbot') { throw 'This token belongs to a different bot.' }
    $pairingCode = 'pair-' + [guid]::NewGuid().ToString('N').Substring(0, 8)
    Write-Host "Token accepted. Send $pairingCode to @Thoughtswhateverbot in Telegram."
    [void](Read-Host 'Press Enter after sending the code')
    $updates = Invoke-Bot getUpdates @{}
    $chats = @($updates.result | ForEach-Object { $_.message } |
        Where-Object { $_.chat.type -eq 'private' -and $_.text -ceq $pairingCode } |
        ForEach-Object { $_.chat.id } | Select-Object -Unique)
    if ($chats.Count -ne 1) {
        throw 'The pairing code was not found in a private chat. Run setup again and send the new code to @Thoughtswhateverbot.'
    }
    $sent = Invoke-Bot sendMessage @{ chat_id = $chats[0]; text = 'Thoughts Whatever: Telegram test received.' }
    if (!$sent.ok) { throw 'Telegram did not confirm delivery.' }
    New-Item -ItemType Directory -Force -Path (Split-Path $configPath) | Out-Null
    @{ token = ($secret | ConvertFrom-SecureString); chatId = $chats[0] } |
        ConvertTo-Json | Set-Content -LiteralPath $configPath
    Write-Output 'Test delivered. Local Telegram configuration saved.'
} else {
    if ([string]::IsNullOrWhiteSpace($Message)) { throw 'Specify -Setup or -Message.' }
    if (!(Test-Path -LiteralPath $configPath)) { throw 'Telegram setup has not been completed.' }
    $config = Get-Content -LiteralPath $configPath -Raw | ConvertFrom-Json
    $secret = ConvertTo-SecureString $config.token
    $token = [System.Net.NetworkCredential]::new('', $secret).Password
    $sent = Invoke-Bot sendMessage @{ chat_id = $config.chatId; text = $Message }
    if (!$sent.ok) { throw 'Telegram did not confirm delivery.' }
    Write-Output 'Telegram message delivered.'
}
