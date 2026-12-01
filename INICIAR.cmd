@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Instala Node.js desde https://nodejs.org/ y vuelve a abrir este archivo.
  pause
  exit /b 1
)
echo Calendario institucional ISUR - aplicacion local Prueba funcional v1.3
echo Administracion: http://127.0.0.1:5173/administracion.html
echo Vista publica: http://127.0.0.1:5173/publico.html
echo Manten esta ventana abierta mientras uses la aplicacion.
echo Para detenerla, pulsa Ctrl+C.
node scripts\serve.js
pause
