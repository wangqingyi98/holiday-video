param([string]$TextFile, [string]$OutputFile)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Speech
$voice = New-Object System.Speech.Synthesis.SpeechSynthesizer
try {
    $english = $voice.GetInstalledVoices() | Where-Object { $_.Enabled -and $_.VoiceInfo.Culture.Name -like 'en-*' }
    $selected = $english | Sort-Object { $_.VoiceInfo.Gender -ne 'Male' } | Select-Object -First 1
    if (!$selected) { throw 'An English desktop speech voice is required.' }
    $voice.SelectVoice($selected.VoiceInfo.Name)
    $voice.Rate = -2
    $voice.SetOutputToWaveFile($OutputFile)
    $voice.Speak([IO.File]::ReadAllText($TextFile))
} finally { $voice.Dispose() }
