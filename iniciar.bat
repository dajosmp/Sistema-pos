@echo off
title POS Restaurante
cd /d "%~dp0"

if not exist node_modules (
    echo Instalando dependencias por primera vez, esto puede tardar unos minutos...
    call npm install
)

echo Iniciando el servidor...
start "" http://localhost:3000
call npm run dev
pause
