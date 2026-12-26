#!/usr/bin/fish

set -x READER nvim
set -x EDITOR nvim
set -x BROWSER firefox
set -x FZF_DEFAULT_COMMAND 'rg --hidden -l ""'
set -x MANPAGER "sh -c 'col -bx | bat -l man -p'"

function fish_greeting
end

function fish_title
	printf "Fish - "(basename $PWD)
end

function fish_prompt
	set -l last_status $status
	set_color -b black
	[ $last_status = 0 ] && set_color brgreen -o || set_color brred -o
		printf "$last_status "
	set_color normal
	set_color -b black
	set_color blue
		printf '@'
	set_color brblue
		printf $hostname
	set_color bryellow -o
		printf ':'
	set_color normal
	set_color -b black
	set_color magenta
		printf (basename $PWD)' '
	if [ "$USER" = 'root' ]
		set_color red -o
			printf '#'
	else
		set_color green -o
		printf '$'
	end
	set_color normal
	set_color black
		printf ' '
	set_color normal

	# del key does not work properly by itself
	printf '\033[?1h\033=' >/dev/tty
end

# kept out of history:
# - `mom -d` by prefix, `ls`/`git pull|push|status` as command words
# - any command line that exactly equals an abbreviation expansion
# - any command run without arguments
# repeated command lines need no handling - fish keeps one entry and refreshes its timestamp
set --global history_ignore '^(mom -d.*|ls|git (pull|push|status))( |$)'
function __history_ignore --on-event fish_preexec
	# built once per session; a `--function` abbr has no fixed expansion text to match
	if not set -q history_abbr_expansions
		set --global history_abbr_expansions
		function __history_abbr_add
			if contains -- -f $argv
				or contains -- --function $argv
				return
			end
			set --global history_abbr_expansions $history_abbr_expansions $argv[-1]
		end
		# routed through the helper so the fish parser unquotes the `abbr --show` lines
		abbr --show | string replace -r -- '^abbr ' '__history_abbr_add ' | source
		functions --erase __history_abbr_add
	end
	if string match -qr -- $history_ignore $argv
		or contains -- $argv $history_abbr_expansions
		or string match -qr -- '^\h*[[:alnum:]_./:+-]+\h*$' $argv
		history delete --exact --case-sensitive -- $argv
	end
end

# https://fishshell.com/docs/3.1/cmds/bind.html
# fish_key_reader
bind \cq exit
bind \e\[1\;5C clear # nvim leonerd vtty encoding
bind \b backward-kill-word
bind \e\[3\;5~ kill-word

set --global fish_color_normal normal
set --global fish_color_command blue
set --global fish_color_param brcyan
set --global fish_color_cwd_root 
set --global fish_color_operator red
set --global fish_color_redirection red
set --global fish_color_end red
set --global fish_color_quote yellow
set --global fish_color_escape cc6415
set --global fish_color_comment grey
set --global fish_color_autosuggestion grey
set --global fish_pager_color_description magenta
set --global fish_pager_color_prefix brcyan --bold
set --global fish_pager_color_completion grey
set --global fish_pager_color_progress green --bold
set --global fish_color_search_match --bold --background=222222
set --global fish_color_redirection brmagenta
set --global fish_color_error brred

function opencode
	~/.local/share/opencode/system-palette/opencode $argv
end

alias wget='wget --hsts-file=$XDG_CACHE_HOME/wget-hsts'
alias ls='eza --icons auto'
alias lt='eza --icons auto -T -L'
alias ll='eza --icons auto -l'
alias la='eza --icons auto -l -a'

abbr oc     'omo -c'
abbr man    batman
abbr se     'sudoedit'
abbr sr     'sudo ranger'
abbr s      'sensors'
abbr cp     'cp -i'
abbr mv     'mv -i'
abbr gparted 'xhost +SI:localuser:root && sudo gparted; xhost -SI:localuser:root'

# get error messages from journalctl
abbr jctl   'journalctl -p 3 -b'

# pacman
set --global pm paru
set pp "fzf -m --preview-window=wrap --preview '\$pm --color=always -Sii {1}'" # package preview
abbr psi    "\$pm -S (\$pm -Slq | $pp)" # search install
abbr pif    "\$pm -Ql (\$pm -Qq | $pp)" # list installed files
abbr pir    "\$pm -Rscn (\$pm -Qq | $pp)" # installed remove - only dependencies
abbr piu    "\$pm -Rscn (\$pm -Qttq | $pp)" # installed uninstall - only dependents-less / roots
abbr pou    "\$pm -Rscn (\$pm -Qtqd)" # orphans remove
abbr pis    "\$pm -S (\$pm -Qq | $pp)" # installed search and sync

# navigation
abbr ...    'cd ../..'
abbr cdd    'cd ~/dotfiles'
alias cdr='ranger --choosedir=/tmp/cwd && cd (cat /tmp/cwd) && rm /tmp/cwd'
abbr dup    'cd ~/dotfiles; git pull'
# git
abbr gp     'git pull'
abbr gap    'git add -p -v (git lf | fzf -m | sed "s/..//")'
abbr gA     'git add -A && git commit'
abbr ga     'git add -v (git lf | fzf -m | sed "s/..//")'
abbr gC     'git commit'
abbr gr     'git rebase'
abbr grc    'git rebase --continue'
abbr grf    'git checkout main^ --' # restore file
abbr gff    'git log --all -1 --' # go find file
abbr gP     'git push'
abbr gPf    'git push -f'
abbr gPb    'git push origin HEAD:'
abbr gPd    'git push -d origin'
abbr gPt    'git push origin --tags'
abbr gs     'git switch (git branch | fzf | sed "s/.* //")'
abbr gbd    'git branch -d (git branch | fzf | sed "s/.* //")'
abbr gbD    'git branch -D (git branch | fzf | sed "s/.* //")'
abbr gb     'git checkout -b'

# internet related shortcuts
abbr scan   "nmap -T4 -p22 (ip a | sed -nE 's,.*inet (1([^2][^.]|2[^7])\.[0-9]+\.[0-9]+\.)[0-9]+/([0-9]+).*,\10/\3,p')"
abbr ipa    "ip a | sed -n 's/.* \([.0-9]\+\/[0-9]\+\).*/\1/p' | tail -n 1"
abbr npa    "netstat -tn"
abbr npo    "netstat -lutnp &| tail -n +4"
abbr nip    "netstat -utnp &| tail -n +4 | sed 's/ \+/ /g' | cut -d' ' -f1,5,6,7 | sort -k4n -k2n | column -t -R 2"
abbr iwre   'rfkill block wlan && rfkill unblock wlan && sudo ip link set wlo1 up && sudo systemctl restart NetworkManager'
# shows connected devices
abbr con    'arp -a'
abbr sync   'rsync -rltvuP --exclude="Music/Father/" --exclude="Pictures/Darktable/" --delete ~/Pictures ~/Music /run/media/$USER/Elements/zaloha/linux/'
abbr sand   'adb push --sync ~/Pictures/sdcard/Pictures /sdcard/ && adb push --sync ~/Music/Songs /sdcard/Music/'
abbr ap     'adb push --sync'
abbr revsync   'rsync -rltvuP /run/media/$USER/Elements/zaloha/linux/Pictures ~'
abbr sydoc   'rsync -rltvuPC --exclude="__*" --exclude=bin --exclude=node_modules --exclude=work ~/Documents /run/media/$USER/Elements/zaloha/linux/'
abbr async  'adbsync push ~/Music/Songs/ /sdcard/Music/Songs'

abbr fit    'ssh -oHostKeyAlgorithms=ssh-rsa litosjos@fray1.fit.cvut.cz'
abbr getcert 'gnutls-cli --save-cert=myvpn.pem --insecure'

# system checks
abbr efil   'for var in (efivar -l); efivar -p -n $var | grep "Name" -A7; end | bat -l yaml'
abbr efig   'efivar -p -n (efivar -l | grep "")'
abbr gefi   'cd /sys/firmware/efi/efivars/'
abbr mefi   'chattr -i'
abbr od     'od -xc --endian big -N 100'

if status is-login && test -z "$DISPLAY" -a "$XDG_VTNR" -eq 1
	killall -15 ssh-agent &>/dev/null
	export (ssh-agent | sed -n 's/^\([^ ]*\);.*/\1/p')
	export FZF_DEFAULT_OPTS="--bind='alt-h:backward-char,alt-j:down,alt-k:up,alt-l:forward-char'"
	export JAVA_HOME=/usr/lib/jvm/default-runtime/ _JAVA_AWT_WM_NONREPARENTING=1 JAVA_TOOL_OPTIONS=-Dsun.java2d.uiScale=2
	export WINDEDEBUG=-all

	# ── XDG base dirs ──
	# cache = rebuildable, config = settings, data = state worth keeping
	export XDG_CONFIG_HOME=$HOME/.config
	export XDG_CACHE_HOME=$HOME/.cache
	export XDG_DATA_HOME=$HOME/.local/share
	export XDG_STATE_HOME=$HOME/.local/state

	# ── AI tools ──
	export CLAUDE_CONFIG_DIR=$XDG_CONFIG_HOME/claude
	# Its memory prompt tells every agent to write under the config dir
	export CLAUDE_CODE_DISABLE_AUTO_MEMORY=1
	# No session transcripts or prompt history under projects/
	export CLAUDE_CODE_SKIP_PROMPT_HISTORY=1
	# OpenCode would otherwise load ~/.claude CLAUDE.md and skills into its prompt
	export OPENCODE_DISABLE_CLAUDE_CODE=1
	export OPENCODE_DISABLE_CLAUDE_CODE_PROMPT=1
	export OPENCODE_DISABLE_CLAUDE_CODE_SKILLS=1

	# ── Package caches ──
	export npm_config_cache=$XDG_CACHE_HOME/npm
	export YARN_CACHE_FOLDER=$XDG_CACHE_HOME/yarn
	export NUGET_PACKAGES=$XDG_CACHE_HOME/nuget
	export GRADLE_USER_HOME=$XDG_CACHE_HOME/gradle
	export CARGO_HOME=$XDG_CACHE_HOME/cargo
	export GOPATH=$XDG_CACHE_HOME/go
	export MAVEN_OPTS=-Dmaven.repo.local=$XDG_CACHE_HOME/maven/repository

	# ── Toolchains and prefixes (data) ──
	export BUN_INSTALL=$XDG_DATA_HOME/bun
	export PYENV_ROOT=$XDG_DATA_HOME/pyenv
	export WINEPREFIX=$XDG_DATA_HOME/wine
	export DOTNET_CLI_HOME=$XDG_DATA_HOME/dotnet
	export ANDROID_USER_HOME=$XDG_DATA_HOME/android
	export ANDROID_SDK_HOME=$XDG_CACHE_HOME/Google/android
	export ANDROID_HOME=$XDG_CACHE_HOME/Google/android
	export ANDROID_AVD_HOME=$XDG_CACHE_HOME/Google/android/avd
	export TEXMFHOME=$XDG_CACHE_HOME/texlive2020
	export TEXMFVAR=$XDG_CACHE_HOME/texlive/texmf-var
	export TEXMFCONFIG=$XDG_CONFIG_HOME/texlive

	# ── App config ──
	export DOCKER_CONFIG=$XDG_CONFIG_HOME/docker
	export JUPYTER_CONFIG_DIR=$XDG_CONFIG_HOME/jupyter
	export IPYTHONDIR=$XDG_CONFIG_HOME/ipython
	export _JAVA_OPTIONS=-Djava.util.prefs.userRoot=$XDG_CONFIG_HOME/java

	# ── Shell histories ──
	export PSQL_HISTORY=$XDG_STATE_HOME/psql_history
	export SQLITE_HISTORY=$XDG_STATE_HOME/sqlite_history
	export MYSQL_HISTFILE=$XDG_STATE_HOME/mysql_history

	export QT_QPA_PLATFORMTHEME=qt5ct QT_QPA_PLATFORM=wayland RADV_EXPERIMENTAL=video_decode
	export XDG_CURRENT_DESKTOP=sway MOZ_ENABLE_WAYLAND=1 GDK_BACKEND=wayland
	export XMODIFIERS=@im=fcitx QT_IM_MODULE=fcitx GTK_IM_MODULE=fcitx
	export PATH="$PYENV_ROOT/shims:$PATH"
	WLR_RENDERER=vulkan sway &>/dev/null < /dev/null # to disable stdin and not cause term apps to open in tty
else if status --is-interactive && test -f .python-version -o -f ../.python-version
	pyenv init - | source
	# pyenv activate (cat .python-version ../.python-version 2>/dev/null)
end
# vim: ft=bash
