-- Ideias de brindes (sugestões, não dados de pessoas) e chaves de configuração vazias.
insert into public.gifts (title, description, emoji, is_mystery, sort) values
  ('Kit ressaca premium', 'Água de coco, isotônico, analgésico, óculos escuros e um bilhete motivacional para sobreviver ao dia 1º.', '🧃', false, 1),
  ('Taça personalizada', 'Taça de champanhe gravada com o nome da pessoa e "Imola Suprema 2027".', '🥂', false, 2),
  ('Mini kit de sobrevivência do Réveillon', 'Lenço umedecido, bala, carregador portátil, band-aid para o salto e chiclete.', '🎒', false, 3),
  ('Troféu Imola Suprema', 'Um troféu dourado, brega e glorioso, para exibir na estante o ano inteiro.', '🏆', false, 4),
  ('Kit de doces', 'Brigadeiros, bombons e jujubas para adoçar a virada.', '🍬', false, 5),
  ('Brinde misterioso da Depy', 'Ninguém sabe. Ninguém viu. Só a Depy sabe — e ela não vai contar.', '🎁', true, 6),
  ('Medalhas com categorias engraçadas', '"Mais atrasada", "Rainha da pista", "Fotógrafa oficial", "Sumiu à meia-noite" e outras.', '🥇', false, 7)
on conflict (title) do nothing;

insert into public.app_settings (key, value) values
  ('store1_name', ''), ('store1_url', ''),
  ('store2_name', ''), ('store2_url', ''),
  ('pix_key', ''), ('pix_holder', ''),
  ('split_people', '0'),
  ('musa_image_1', ''), ('musa_image_2', ''), ('musa_image_3', ''),
  ('musa_credit', '')
on conflict (key) do nothing;

insert into public.admin_settings (key, value) values ('notification_emails', ''), ('invite_code', '')
on conflict (key) do nothing;

-- Primeira votação (pode ser editada/removida pelo painel admin)
insert into public.polls (title, description)
select 'Imola do Ano', 'Quem foi a pessoa mais icônica do ano? Voto secreto, um por pessoa.'
where not exists (select 1 from public.polls where title = 'Imola do Ano');
