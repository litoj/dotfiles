-- Evaluated by luaeval, so the file must stay a single function expression.
(function(pid)
  local terminals = {}
  for _, buf in ipairs(vim.api.nvim_list_bufs()) do
    local job = vim.b[buf].terminal_job_pid
    if job then terminals[job] = buf end
  end

  -- The terminal job is the shell or OpenCode itself, so walk up from the client.
  while pid and pid > 1 do
    local buf = terminals[pid]
    if buf then
      local win = vim.fn.win_findbuf(buf)[1]
      if win then
        vim.api.nvim_set_current_win(win)
      else
        vim.api.nvim_set_current_buf(buf)
      end
      vim.cmd.startinsert()
      return true
    end
    local proc = vim.api.nvim_get_proc(pid)
    pid = proc and proc.ppid
  end
  return false
end)(_A)
