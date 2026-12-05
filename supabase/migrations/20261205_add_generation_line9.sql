-- 新增线路9 tk1688（OpenAI 兼容 gpt-image-2.6），并保留线路8（novaeworld 第二个 Key）。
alter table public.generation_logs
  drop constraint if exists generation_logs_generation_line_check;

alter table public.generation_logs
  add constraint generation_logs_generation_line_check
  check (generation_line in ('line1', 'line2', 'line3', 'line4', 'line5', 'line6', 'line7', 'line8', 'line9'));
