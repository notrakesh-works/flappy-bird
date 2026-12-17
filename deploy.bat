
@echo off
setlocal

title Flappy Bird - Build and Deploy

echo.
echo ==========================================
echo       FLAPPY BIRD - DEPLOYMENT
echo ==========================================
echo.

REM Step 1: Clean previous build
echo [1/5] Cleaning previous dist build...
call npm run clean

if errorlevel 1 goto error

echo.
echo [SUCCESS] Previous build cleaned.
echo.

REM Step 2: Build project
echo [2/5] Building production files...
call npm run build

if errorlevel 1 goto error

echo.
echo [SUCCESS] Production build completed.
echo.

REM Step 3: Stage Git changes
echo [3/5] Adding files to Git...
git add .

if errorlevel 1 goto error

echo.
echo [SUCCESS] Files staged.
echo.

REM Step 4: Commit changes
echo [4/5] Creating Git commit...
git commit -m "pushing to deployment"

if errorlevel 1 goto error

echo.
echo [SUCCESS] Commit created.
echo.

REM Step 5: Push to GitHub
echo [5/5] Pushing changes to GitHub...
git push

if errorlevel 1 goto error

echo.
echo ==========================================
echo       DEPLOYMENT COMPLETED!
echo ==========================================
echo.
echo Your changes have been pushed to GitHub.
echo Vercel can now deploy your latest build.
echo.

goto end

:error
echo.
echo ==========================================
echo       DEPLOYMENT FAILED!
echo ==========================================
echo.
echo Check the error above before retrying.
echo.

:end
pause
endlocal
