# Starts Kirdar when you sign in to Windows. To undo: run this again with -Remove.
param([switch]$Remove)
$link = Join-Path ([Environment]::GetFolderPath('Startup')) 'Kirdar.lnk'
if ($Remove) {
  if (Test-Path $link) { Remove-Item $link }
  'Kirdar no longer starts by itself.'
  return
}
$root = Split-Path $PSScriptRoot
$s = (New-Object -ComObject WScript.Shell).CreateShortcut($link)
$s.TargetPath = Join-Path $root 'Start.bat'
$s.Arguments = '--no-open'
$s.WorkingDirectory = $root
$s.WindowStyle = 7
$s.Save()
"Kirdar starts when you sign in: $link"
