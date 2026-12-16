# PowerShell 7, Windows. Run from the repository root. Do not output key material.
param([Parameter(Mandatory)][string[]]$Labels)
$ErrorActionPreference = 'Stop'
foreach ($label in $Labels) {
  if ($label -cnotmatch '^[a-z0-9][a-z0-9-]{1,31}$') { throw 'Invalid trial label' }
}
$cli = '.wonderpost/waffo-tools/node_modules/@waffo/pancake-cli/dist/index.js'
$config = Get-Content .wonderpost/waffo-test.json -Raw | ConvertFrom-Json
$pin = Get-Content .wonderpost/waffo/test-pin.json -Raw | ConvertFrom-Json
$who = (node $cli whoami --json --no-interactive | ConvertFrom-Json).data
if (!$who.environmentVerified -or $who.actualEnvironment -cne 'test' -or $who.merchantId -cne $pin.merchant) {
  throw 'Verified matching test account required'
}
$product = (node $cli products get $config.product --type onetime --store-id $config.store --json --no-interactive | ConvertFrom-Json).data
if ($product.storeId -cne $config.store -or $product.status -cne 'active' -or $product.name -cne $config.title -or
    !($product.prices | Where-Object { $_.currency -ceq 'USD' -and $_.priceInfo.amount -eq '4.99' })) {
  throw 'Test product mismatch'
}
$bytes = [Security.Cryptography.ProtectedData]::Unprotect(
  [IO.File]::ReadAllBytes('.wonderpost/waffo/test-key.dpapi'), $null,
  [Security.Cryptography.DataProtectionScope]::CurrentUser)
try {
  [Text.Encoding]::UTF8.GetString($bytes) | node sandbox-worker/local-sign.mjs @Labels
  if ($LASTEXITCODE -ne 0) { throw 'Signing failed. Check test order status before retrying.' }
} finally {
  [Array]::Clear($bytes,0,$bytes.Length)
}
