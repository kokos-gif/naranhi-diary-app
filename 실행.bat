@echo off
chcp 65001 >nul
cd /d "%~dp0"
start "" http://127.0.0.1:8430/
echo 게임 서버 실행 중 - 이 창을 닫으면 꺼집니다
node server.mjs
