@echo off
title Garment ERP Simulator - Backend & Frontend Launcher
echo ======================================================
echo   GARMENT ERP SIMULATOR (XAMPP MySQL + Node.js)
echo ======================================================
echo.
echo [1/2] Khoi dong Backend API (cong 4000, ket noi XAMPP MySQL montsand_hrm)...
start "Garment ERP Backend" cmd /k "cd /d %~dp0backend && npm run start"

echo [2/2] Mo giao dien tren XAMPP Apache: http://localhost/montsand-hrm/
timeout /t 3 /nobreak >nul
start http://localhost/montsand-hrm/
echo.
echo Hoan tat! Ban cung co the truy cap phpMyAdmin tai http://localhost/phpmyadmin
pause
