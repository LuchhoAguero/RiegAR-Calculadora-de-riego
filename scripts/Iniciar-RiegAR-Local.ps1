param(
    [switch]$Correo,
    [switch]$PruebaCorreo,
    [switch]$ActualizarClave,
    [switch]$Reiniciar,
    [switch]$Pwa
)

$ErrorActionPreference = 'Stop'
$node = (Get-Command node.exe -ErrorAction Stop).Source
$launcher = Join-Path $PSScriptRoot 'iniciar-desarrollo-local.mjs'
$credentialDirectory = Join-Path ([Environment]::GetFolderPath('LocalApplicationData')) 'RiegAR'
$credentialPath = Join-Path $credentialDirectory 'brevo-local.dpapi'
$originalKey = [Environment]::GetEnvironmentVariable('BREVO_API_KEY', 'Process')
$originalSender = [Environment]::GetEnvironmentVariable('BREVO_SENDER_EMAIL', 'Process')
$key = $null

try {
    $useEmail = $Correo -or $PruebaCorreo -or $ActualizarClave
    if ($useEmail -and ($ActualizarClave -or [string]::IsNullOrWhiteSpace($originalKey))) {
        $needsKey = $ActualizarClave -or -not (Test-Path -LiteralPath $credentialPath -PathType Leaf)
        if ($needsKey) {
            $key = Read-Host -Prompt 'Pega la clave API de Brevo. Se guardara cifrada para tu usuario de Windows' -AsSecureString
        } else {
            $key = ConvertTo-SecureString -String (Get-Content -LiteralPath $credentialPath -Raw).Trim()
        }

        $buffer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($key)
        try {
            $env:BREVO_API_KEY = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($buffer).Trim()
        } finally {
            [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($buffer)
        }
        if ([string]::IsNullOrWhiteSpace($env:BREVO_API_KEY) -or $env:BREVO_API_KEY -match '\s') {
            throw 'La clave API de Brevo esta vacia o tiene espacios en el medio.'
        }

        if ($needsKey) {
            [void][IO.Directory]::CreateDirectory($credentialDirectory)
            ConvertFrom-SecureString -SecureString $key | Set-Content -LiteralPath $credentialPath -Encoding ASCII
        }
    }

    if ([string]::IsNullOrWhiteSpace($originalSender)) {
        $env:BREVO_SENDER_EMAIL = 'riegar1970@gmail.com'
    }
    $launcherArgs = @()
    if ($PruebaCorreo) { $launcherArgs += '--prueba-correo' }
    elseif ($useEmail) { $launcherArgs += '--correo' }
    if ($Reiniciar) { $launcherArgs += '--reiniciar' }
    if ($Pwa) { $launcherArgs += '--pwa' }
    & $node $launcher @launcherArgs
    if ($LASTEXITCODE -ne 0) {
        throw "El arranque local se detuvo (codigo $LASTEXITCODE)."
    }
} finally {
    if ($null -ne $key) { $key.Dispose() }
    [Environment]::SetEnvironmentVariable('BREVO_API_KEY', $originalKey, 'Process')
    [Environment]::SetEnvironmentVariable('BREVO_SENDER_EMAIL', $originalSender, 'Process')
}
