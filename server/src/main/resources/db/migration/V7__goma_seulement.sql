-- Retour à l'agence de Goma.
--
-- La V6 avait ouvert sept entités provinciales (Beni, Butembo, Rutshuru,
-- Masisi, Walikale, Nyiragongo, Lubero). La comptabilité reste celle de
-- l'agence de Goma et de ses six sites historiques : GOM, AER, KES, KAT,
-- KAR, BCE. Les entités provinciales sont donc retirées, sauf si des données
-- y ont déjà été rattachées.

do $$
declare
  cible record;
  utilise boolean;
begin
  for cible in
    select id from service_site
    where code in ('BEN', 'BUT', 'RUT', 'MAS', 'WAL', 'NYI', 'LUB')
  loop
    select
      exists (select 1 from app_user            where site_id = cible.id)
      or exists (select 1 from subscriber        where site_id = cible.id)
      or exists (select 1 from invoice           where site_id = cible.id)
      or exists (select 1 from payment           where site_id = cible.id)
      or exists (select 1 from cash_session      where site_id = cible.id)
      or exists (select 1 from document_sequence where site_id = cible.id)
      or exists (select 1 from accounting_deposit where site_id = cible.id)
      or exists (select 1 from accounting_asset   where site_id = cible.id)
      or exists (select 1 from accounting_penalty where site_id = cible.id)
    into utilise;

    if not utilise then
      delete from service_site where id = cible.id;
    end if;
  end loop;
end $$;

-- Identité imprimée sur les états : celle de l'agence de Goma.
update accounting_setting set value = 'Régie de Distribution d''Eau — Goma'
where key = 'company.legal_name';
update accounting_setting set value = 'DGI/Goma'
where key = 'company.tax_center';

-- Téléphone et courriel de démonstration : effacés plutôt que publiés sur les
-- états tant que la direction n'a pas donné les coordonnées réelles.
delete from accounting_setting
where key in ('company.phone', 'company.email');
