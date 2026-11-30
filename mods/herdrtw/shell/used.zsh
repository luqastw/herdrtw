if [[ -o interactive && -n $HC_TERMINAL_ID ]] && (( $+commands[hc] )); then
  zmodload zsh/datetime
  autoload -Uz add-zsh-hook
  _herdrtw_used() {
    local cmd=${1//[[:cntrl:]]/ }
    [[ -z $cmd || $cmd == (clear|exit|logout) ]] && return
    [[ ${cmd:l} == *(token|passw|secret|api_key|apikey|api-key|authorization|bearer|://*:*@)* ]] && cmd="${cmd%% *} …"
    hc label $HC_TERMINAL_ID "herdrtw.cmd=${cmd[1,120]}" "herdrtw.at=$EPOCHSECONDS" &>/dev/null &!
  }
  add-zsh-hook preexec _herdrtw_used
fi
