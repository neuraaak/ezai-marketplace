@echo off
setlocal enabledelayedexpansion

REM Fallback Windows sans Node : reproduit `ezai install`.
REM  install.bat  -> installe tous les plugins
REM  install.bat <plugin>  -> installe un seul plugin
REM  install.bat <plugin> <dest>
REM  install.bat "" <dest>  -> tous les plugins, destination personnalisee
REM
REM Decouverte par walk de plugins\experts\* et plugins\personas\* (le nom du
REM dossier = nom du plugin). Le skill vit dans <plugin>\skills\<nom>\ (disposition
REM agentskills.io) ; seuls SKILL.md, references\ et scripts\ en sont copies.
REM Par defaut, ~\.agents\skills\<nom> est lu par Codex, Gemini CLI, Copilot CLI,
REM Vibe et Kimi Code ; seul Claude Code a besoin d'une junction, toujours creee
REM dans %USERPROFILE%\.claude\skills, meme avec un DEST personnalise (comme la CLI).
REM
REM Comme `--dest` dans la CLI, DEST doit exister et se trouver sous
REM %USERPROFILE%, sous le dossier courant ou sous EZAI_ALLOWED_DEST_ROOT :
REM il sert de racine a des rmdir /s.

set "PLUGIN_NAME=%~1"
set "DEST=%~2"
if "%DEST%"=="" (
  set "DEST=%USERPROFILE%"
) else (
  call :check_dest || exit /b 1
)

set "SCRIPT_DIR=%~dp0"
for %%I in ("%SCRIPT_DIR%..") do set "REPO_ROOT=%%~fI"
set "AGENTS_DIR=%DEST%\.agents\skills"
set "FOUND=0"
set "FAILED=0"

echo Installation depuis %REPO_ROOT%\plugins vers %AGENTS_DIR%
echo.

for /d %%P in ("%REPO_ROOT%\plugins\experts\*") do call :install_one "%%~nxP" "%%~fP" || set "FAILED=1"
for /d %%P in ("%REPO_ROOT%\plugins\personas\*") do call :install_one "%%~nxP" "%%~fP" || set "FAILED=1"

if "%FAILED%"=="1" (
  echo.
  echo Erreur : installation incomplete, voir les messages ci-dessus.
  exit /b 1
)

if "%FOUND%"=="0" (
  if not "%PLUGIN_NAME%"=="" (
    echo Erreur : plugin "%PLUGIN_NAME%" introuvable dans plugins\experts ou plugins\personas
    ) else (
    echo Erreur : aucun plugin trouve dans plugins\experts ou plugins\personas
  )
  exit /b 1
)

echo.
echo %FOUND% plugin(s) installe(s) dans %AGENTS_DIR%
exit /b 0

REM ---------------------------------------------------------------------------
REM :check_dest : resout DEST en absolu et applique la regle de `--dest`.
:check_dest
for %%I in ("%DEST%") do set "DEST=%%~fI"
if "%DEST:~-1%"=="\" set "DEST=%DEST:~0,-1%"
if not exist "%DEST%\" (
  echo Erreur : DEST introuvable : %DEST%
  exit /b 1
)
set "INSIDE=0"
call :is_within "%USERPROFILE%"
call :is_within "%CD%"
if defined EZAI_ALLOWED_DEST_ROOT call :is_within "%EZAI_ALLOWED_DEST_ROOT%"
if "%INSIDE%"=="0" (
  echo Erreur : DEST hors des emplacements autorises : %DEST%
  echo Placez-le sous %USERPROFILE% ou nommez sa racine dans EZAI_ALLOWED_DEST_ROOT.
  exit /b 1
)
exit /b 0

REM ---------------------------------------------------------------------------
REM :is_within <racine> : INSIDE=1 si DEST est la racine ou se trouve dessous.
REM Le prefixe "#" ancre la comparaison en debut de chemin (insensible a la casse).
:is_within
set "ROOT=%~f1"
if "%ROOT:~-1%"=="\" set "ROOT=%ROOT:~0,-1%"
if /i "%DEST%"=="%ROOT%" (
  set "INSIDE=1"
  exit /b 0
)
set "PROBE=#%DEST%"
set "REST=!PROBE:#%ROOT%\=!"
if not "!REST!"=="!PROBE!" set "INSIDE=1"
exit /b 0

REM ---------------------------------------------------------------------------
REM :install_one <nom> <chemin-plugin>
:install_one
set "NAME=%~1"
set "PLUGIN_DIR=%~2\skills\%~1"

REM Arret au premier echec, comme la CLI.
if "%FAILED%"=="1" exit /b 0

REM Filtre si un nom precis a ete demande.
if not "%PLUGIN_NAME%"=="" if /i not "%NAME%"=="%PLUGIN_NAME%" exit /b 0

set "DEST_DIR=%AGENTS_DIR%\%NAME%"

REM Verifie avant toute suppression : l'install existante doit survivre.
if not exist "%PLUGIN_DIR%\SKILL.md" (
  echo  Erreur : %NAME% n'a pas de SKILL.md.
  exit /b 1
)

echo Installation de %NAME%...

REM Purge prealable : une nouvelle version ne doit pas heriter d'anciens fichiers.
if exist "%DEST_DIR%" rmdir /s /q "%DEST_DIR%"
mkdir "%DEST_DIR%" || (
  echo  Erreur : impossible de creer %DEST_DIR%.
  exit /b 1
)

copy /y "%PLUGIN_DIR%\SKILL.md" "%DEST_DIR%\" >nul || (
  echo  Erreur lors de la copie de %NAME%\SKILL.md.
  exit /b 1
)
if exist "%PLUGIN_DIR%\references" (
  xcopy /s /e /y /q "%PLUGIN_DIR%\references" "%DEST_DIR%\references\" >nul || (
    echo  Erreur lors de la copie de %NAME%\references.
    exit /b 1
  )
)
if exist "%PLUGIN_DIR%\scripts" (
  xcopy /s /e /y /q "%PLUGIN_DIR%\scripts" "%DEST_DIR%\scripts\" >nul || (
    echo  Erreur lors de la copie de %NAME%\scripts.
    exit /b 1
  )
)

set /a FOUND+=1

call :link_one ".claude" "%NAME%" "%DEST_DIR%"
exit /b 0

REM ---------------------------------------------------------------------------
REM :link_one <dossier-plateforme> <nom> <source-junction>
REM Les liens vont toujours sous %USERPROFILE%, quel que soit DEST (comme la CLI).
:link_one
set "PLAT=%USERPROFILE%\%~1"
if not exist "%PLAT%" exit /b 0

set "SKILLS=%PLAT%\skills"
if not exist "%SKILLS%" mkdir "%SKILLS%"
set "LINK=%SKILLS%\%~2"

if exist "%LINK%" (
  fsutil reparsepoint query "%LINK%" >nul 2>&1
  if !errorlevel! EQU 0 (
    rmdir "%LINK%"
    ) else (
    echo  [warn] %LINK% est un dossier reel, non remplace
    exit /b 0
  )
)

mklink /J "%LINK%" "%~3" >nul
if !errorlevel! EQU 0 (
  echo  lien %~1 -^> %LINK%
  ) else (
  echo  [warn] echec du lien %~1 pour %~2
)
exit /b 0
