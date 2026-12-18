#config for ../bin/xdg-open
BROWSER=@${BROWSER#@}
TERM_BLOCKING=1
try 'mpv --no-audio-display' +audio .m3u .m4a .mp3 .opus && exit
try '@mpv --no-terminal' +video .VOB
# try @geeqie .RAF
LC_COLLATE=C try @swayimg +image
try @engrampa .7z .bz2 .gz .rar .tar .tgz .xz .zip .zst
try @zathura .pdf
try @transmission-gtk magnet:
try @thunderbird mailto:
try @twitch youtube.com/watch youtu.be
try "$BROWSER" http: https:
try 'java -jar' .jar
try '' .AppImage # execute the file itself
try jupyter-notebook .ipynb
try firefox .html
FALLBACK=$EDITOR
