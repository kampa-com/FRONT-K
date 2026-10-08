# Сборка фронта и заливка dist на сервер (только фронт, без git и Docker).
#
# Запуск из папки kampa-front:
#   .\deploy-front.ps1
# Пароль/ключ SSH спросит сам ssh.
param(
    [string]$Server = 'root@83.217.194.40',
    [string]$RemoteDir = '/opt/kampa/back-k/frontend'
)

$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot

Write-Host '==> Сборка' -ForegroundColor Cyan
npm run build
if ($LASTEXITCODE -ne 0) { throw 'npm run build завершился с ошибкой' }

Write-Host '==> Очистка frontend/ на сервере' -ForegroundColor Cyan
ssh $Server "mkdir -p $RemoteDir && rm -rf $RemoteDir/*"
if ($LASTEXITCODE -ne 0) { throw 'не удалось очистить каталог на сервере' }

Write-Host '==> Заливка dist' -ForegroundColor Cyan
scp -r dist/* "${Server}:${RemoteDir}/"
if ($LASTEXITCODE -ne 0) { throw 'scp завершился с ошибкой' }

# scp создаёт папку assets с правами 700: nginx (другой пользователь) не может в неё зайти
# и вместо JS-файла отдаёт index.html — на экране белая страница.
Write-Host '==> Права на файлы (чтобы nginx мог читать)' -ForegroundColor Cyan
ssh $Server "chmod -R a+rX $RemoteDir"
if ($LASTEXITCODE -ne 0) { throw 'не удалось выставить права' }

Write-Host '==> Проверка' -ForegroundColor Cyan
$html = (Invoke-WebRequest -Uri 'https://pos.bsc.kg/' -UseBasicParsing).Content
[regex]::Match($html, 'index-[A-Za-z0-9_-]+\.js').Value
Write-Host 'Готово. В браузере: Ctrl+Shift+R.' -ForegroundColor Green
