$ErrorActionPreference = "Stop"
$dir = Join-Path $env:LOCALAPPDATA 'WinterHack\DynamoDBLocal'
if (!(Test-Path "$dir\DynamoDBLocal.jar")) { throw "Install DynamoDB Local as described in docs/SETUP_GUIDE.md" }
Push-Location $dir
try {
    java "-Djava.library.path=./DynamoDBLocal_lib" -cp "DynamoDBLocal.jar;DynamoDBLocal_lib/*" "$PSScriptRoot\Loopback.java"
} finally {
    Pop-Location
}
