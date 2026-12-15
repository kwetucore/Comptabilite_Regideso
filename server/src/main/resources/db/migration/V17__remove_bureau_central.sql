-- Suppression de l'agence "Bureau central" (BCE) : les clients spéciaux sont
-- gérés par l'agence "Clients spéciaux" (CSP). On réaffecte toutes les
-- données rattachées au BCE vers le CSP, puis on supprime le site BCE.

do $$
declare
  bce uuid;
  csp uuid;
begin
  select id into bce from service_site where code = 'BCE';
  select id into csp from service_site where code = 'CSP';

  if bce is null then
    return;
  end if;

  if csp is null then
    -- CSP absent : on le crée à la volée pour ne pas perdre les données.
    insert into service_site (code, name, address, phone)
    values ('CSP', 'Clients spéciaux', 'Bureau central, Goma', null)
    on conflict (code) do nothing;
    select id into csp from service_site where code = 'CSP';
  end if;

  update app_user            set site_id = csp where site_id = bce;
  update subscriber          set site_id = csp where site_id = bce;
  update invoice             set site_id = csp where site_id = bce;
  update payment             set site_id = csp where site_id = bce;
  update cash_session        set site_id = csp where site_id = bce;
  update document_sequence   set site_id = csp where site_id = bce;
  update accounting_deposit  set site_id = csp where site_id = bce;
  update accounting_asset    set site_id = csp where site_id = bce;
  update accounting_penalty  set site_id = csp where site_id = bce;

  delete from service_site where id = bce;
end $$;
