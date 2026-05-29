$scriptPath = Split-Path -Parent $MyInvocation.MyCommand.Path
$batPath = Join-Path $scriptPath "启动系统.bat"
$desktopPath = [Environment]::GetFolderPath('Desktop')
$shortcutPath = Join-Path $desktopPath "副食店管理系统.lnk"

$wsh = New-Object -ComObject WScript.Shell
$shortcut = $wsh.CreateShortcut($shortcutPath)
$shortcut.TargetPath = $batPath
$shortcut.WorkingDirectory = $scriptPath
$shortcut.Description = "副食店比价与进货管理系统 - 双击启动"
$shortcut.WindowStyle = 7

try { $shortcut.IconLocation = "imageres.dll,179" } catch { try { $shortcut.IconLocation = "shell32.dll,44" } catch {} }
$shortcut.Save()

Write-Host ""
Write-Host "  桌面快捷方式已创建！" -ForegroundColor Green
Write-Host "  双击桌面 [副食店管理系统] 启动" -ForegroundColor Yellow
Write-Host ""

Read-Host "按回车键退出"
