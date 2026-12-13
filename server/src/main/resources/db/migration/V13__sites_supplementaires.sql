-- Agences supplémentaires : Ndosho et Clients spéciaux.
insert into service_site (code, name, address, phone) values
  ('NDO', 'Ndosho',          'Quartier Ndosho, Goma',        null),
  ('CSP', 'Clients spéciaux','Bureau central, Goma',         null)
  on conflict (code) do nothing;
