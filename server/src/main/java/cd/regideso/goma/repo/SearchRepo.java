package cd.regideso.goma.repo;

import cd.regideso.goma.web.Dto.SearchHit;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

/**
 * Recherche globale : une requête par famille de fiches, chacune bornée pour
 * ne jamais ramener plus de résultats que l'aperçu n'en affiche.
 *
 * Le périmètre (site de l'agent) et les droits sont décidés par le service ;
 * ici on ne fait que filtrer sur le texte cherché.
 */
@Repository
public class SearchRepo {

    private static final RowMapper<SearchHit> MAPPER = (rs, i) -> new SearchHit(
            rs.getString("kind"),
            rs.getString("id"),
            rs.getString("title"),
            rs.getString("subtitle"),
            rs.getString("status"),
            rs.getBigDecimal("amount"),
            rs.getObject("biz_date", java.time.LocalDate.class),
            rs.getString("tab"));

    private final NamedParameterJdbcTemplate named;

    public SearchRepo(NamedParameterJdbcTemplate named) {
        this.named = named;
    }

    private List<SearchHit> run(String sql, MapSqlParameterSource params) {
        return named.query(sql, params, MAPPER);
    }

    private MapSqlParameterSource params(String pattern, int limit) {
        return new MapSqlParameterSource("q", pattern).addValue("limit", limit);
    }

    public List<SearchHit> subscribers(String pattern, UUID siteId, int limit) {
        MapSqlParameterSource params = params(pattern, limit).addValue("exact", pattern);
        String siteFilter = "";
        if (siteId != null) {
            siteFilter = " and s.site_id = :siteId ";
            params.addValue("siteId", siteId);
        }
        return run("""
                select 'subscriber' as kind, s.id::text as id,
                       s.full_name as title,
                       concat(s.reference, ' · ', st.name) as subtitle,
                       s.status as status,
                       coalesce(sum(case when i.status <> 'ANNULEE' then i.total - i.paid_amount else 0 end), 0) as amount,
                       null::date as biz_date,
                       'recovery' as tab
                from subscriber s
                join service_site st on st.id = s.site_id
                left join invoice i on i.subscriber_id = s.id
                where (s.reference ilike :q or s.full_name ilike :q or s.phone ilike :q
                       or s.meter_serial ilike :q or s.quartier ilike :q)
                """ + siteFilter + """
                group by s.id, st.name
                order by (s.reference ilike :exact or s.full_name ilike :exact) desc, s.reference
                limit :limit
                """, params);
    }

    public List<SearchHit> invoices(String pattern, UUID siteId, int limit) {
        MapSqlParameterSource params = params(pattern, limit).addValue("exact", pattern);
        String siteFilter = "";
        if (siteId != null) {
            siteFilter = " and i.site_id = :siteId ";
            params.addValue("siteId", siteId);
        }
        return run("""
                select 'invoice' as kind, i.id::text as id,
                       i.number as title,
                       concat_ws(' · ', s.full_name, s.reference, st.code) as subtitle,
                       i.status as status,
                       i.total as amount,
                       i.issued_on as biz_date,
                       null::varchar as tab
                from invoice i
                join subscriber s on s.id = i.subscriber_id
                join service_site st on st.id = i.site_id
                where (i.number ilike :q or s.full_name ilike :q or s.reference ilike :q
                       or s.phone ilike :q)
                """ + siteFilter + """
                order by (i.number ilike :exact) desc, i.issued_on desc, i.number desc
                limit :limit
                """, params);
    }

    public List<SearchHit> payments(String pattern, UUID siteId, int limit) {
        MapSqlParameterSource params = params(pattern, limit).addValue("exact", pattern);
        String siteFilter = "";
        if (siteId != null) {
            siteFilter = " and p.site_id = :siteId ";
            params.addValue("siteId", siteId);
        }
        return run("""
                select 'payment' as kind, p.id::text as id,
                       p.receipt_number as title,
                       concat_ws(' · ', s.full_name, i.number) as subtitle,
                       null::varchar as status,
                       p.amount as amount,
                       p.business_date as biz_date,
                       null::varchar as tab
                from payment p
                join invoice i on i.id = p.invoice_id
                join subscriber s on s.id = i.subscriber_id
                where p.cancelled_at is null
                  and (p.receipt_number ilike :q or i.number ilike :q or s.full_name ilike :q
                       or s.reference ilike :q or coalesce(p.payer_name, '') ilike :q)
                """ + siteFilter + """
                order by (p.receipt_number ilike :exact) desc, p.paid_at desc
                limit :limit
                """, params);
    }

    public List<SearchHit> suppliers(String pattern, int limit) {
        return run("""
                select 'supplier' as kind, s.id::text as id,
                       s.name as title,
                       concat(s.code, ' · ', s.category) as subtitle,
                       case when s.active then 'ACTIF' else 'INACTIF' end as status,
                       null::numeric as amount,
                       null::date as biz_date,
                       'suppliers' as tab
                from accounting_supplier s
                where (s.name ilike :q or s.code ilike :q or s.phone ilike :q or s.tax_id ilike :q)
                order by (s.code ilike :exact or s.name ilike :exact) desc, s.name
                limit :limit
                """, params(pattern, limit).addValue("exact", pattern));
    }

    public List<SearchHit> supplierInvoices(String pattern, int limit) {
        return run("""
                select 'supplierInvoice' as kind, i.id::text as id,
                       i.number as title,
                       concat(s.name, ' · ', i.label) as subtitle,
                       case
                         when i.paid_amount >= i.total then 'PAYEE'
                         when i.due_date < current_date then 'EN_RETARD'
                         else 'A_PAYER'
                       end as status,
                       i.total as amount,
                       i.due_date as biz_date,
                       'suppliers' as tab
                from accounting_supplier_invoice i
                join accounting_supplier s on s.id = i.supplier_id
                where (i.number ilike :q or i.label ilike :q or s.name ilike :q or i.reference ilike :q)
                order by (i.number ilike :exact) desc, i.invoice_date desc
                limit :limit
                """, params(pattern, limit).addValue("exact", pattern));
    }

    public List<SearchHit> expenses(String pattern, int limit) {
        return run("""
                select 'expense' as kind, e.id::text as id,
                       e.label as title,
                       concat_ws(' · ', nullif(e.supplier, ''), e.category, e.reference) as subtitle,
                       case when e.paid then 'PAYEE' else 'A_PAYER' end as status,
                       e.total as amount,
                       e.business_date as biz_date,
                       'expenses' as tab
                from accounting_expense e
                where (e.label ilike :q or coalesce(e.supplier, '') ilike :q
                       or coalesce(e.reference, '') ilike :q or e.category ilike :q)
                order by e.business_date desc
                limit :limit
                """, params(pattern, limit));
    }

    public List<SearchHit> entries(String pattern, int limit) {
        return run("""
                select 'entry' as kind, e.id::text as id,
                       e.document as title,
                       concat(e.journal, ' · ', e.label) as subtitle,
                       null::varchar as status,
                       (select coalesce(sum(l.debit), 0) from accounting_entry_line l
                        where l.entry_id = e.id) as amount,
                       e.business_date as biz_date,
                       'journal' as tab
                from accounting_entry e
                where e.label ilike :q or e.document ilike :q
                order by (e.document ilike :exact) desc, e.business_date desc
                limit :limit
                """, params(pattern, limit).addValue("exact", pattern));
    }

    public List<SearchHit> assets(String pattern, int limit) {
        return run("""
                select 'asset' as kind, a.id::text as id,
                       a.label as title,
                       concat(a.code, ' · ', a.category) as subtitle,
                       case when a.active then 'ACTIF' else 'INACTIF' end as status,
                       a.cost as amount,
                       a.acquired_on as biz_date,
                       'assets' as tab
                from accounting_asset a
                where a.label ilike :q or a.code ilike :q
                order by (a.code ilike :exact) desc, a.code
                limit :limit
                """, params(pattern, limit).addValue("exact", pattern));
    }

    public List<SearchHit> accounts(String pattern, int limit) {
        return run("""
                select 'account' as kind, a.code as id,
                       a.label as title,
                       concat(a.code, ' · ', a.nature) as subtitle,
                       case when a.active then 'ACTIF' else 'INACTIF' end as status,
                       null::numeric as amount,
                       null::date as biz_date,
                       'ledger' as tab
                from accounting_account a
                where a.code ilike :q or a.label ilike :q
                order by (a.code ilike :exact) desc, a.code
                limit :limit
                """, params(pattern, limit).addValue("exact", pattern));
    }

    public List<SearchHit> charges(String pattern, int limit) {
        return run("""
                select 'charge' as kind, c.id::text as id,
                       c.label as title,
                       concat(c.code, ' · ', c.kind) as subtitle,
                       case when c.active then 'ACTIF' else 'INACTIF' end as status,
                       c.default_amount as amount,
                       null::date as biz_date,
                       'charges' as tab
                from accounting_charge c
                where c.code ilike :q or c.label ilike :q
                order by (c.code ilike :exact) desc, c.code
                limit :limit
                """, params(pattern, limit).addValue("exact", pattern));
    }

    public List<SearchHit> deposits(String pattern, UUID siteId, int limit) {
        MapSqlParameterSource params = params(pattern, limit).addValue("exact", pattern);
        String siteFilter = "";
        if (siteId != null) {
            siteFilter = " and d.site_id = :siteId ";
            params.addValue("siteId", siteId);
        }
        return run("""
                select 'deposit' as kind, d.id::text as id,
                       coalesce(nullif(d.reference, ''), nullif(d.bank, ''), st.name) as title,
                       concat_ws(' · ', nullif(d.bank, ''), st.name) as subtitle,
                       null::varchar as status,
                       d.amount as amount,
                       d.business_date as biz_date,
                       'closing' as tab
                from accounting_deposit d
                join service_site st on st.id = d.site_id
                where (coalesce(d.bank, '') ilike :q or coalesce(d.reference, '') ilike :q
                       or st.name ilike :q or st.code ilike :q)
                """ + siteFilter + """
                order by (coalesce(d.reference, '') ilike :exact) desc, d.business_date desc
                limit :limit
                """, params);
    }

    public List<SearchHit> users(String pattern, int limit) {
        return run("""
                select 'user' as kind, u.id::text as id,
                       u.full_name as title,
                       concat_ws(' · ', u.username, nullif(u.email, ''), u.role) as subtitle,
                       case when u.active then 'ACTIF' else 'INACTIF' end as status,
                       null::numeric as amount,
                       null::date as biz_date,
                       'users' as tab
                from app_user u
                where u.full_name ilike :q or u.username ilike :q or coalesce(u.email, '') ilike :q
                order by (u.username ilike :exact) desc, u.full_name
                limit :limit
                """, params(pattern, limit).addValue("exact", pattern));
    }

    public List<SearchHit> approvals(String pattern, UUID actorId, boolean all, int limit) {
        return run("""
                select 'approval' as kind, a.id::text as id,
                       a.title as title,
                       concat_ws(' · ', nullif(a.detail, ''), u.full_name) as subtitle,
                       a.status as status,
                       null::numeric as amount,
                       a.created_at::date as biz_date,
                       'approvals' as tab
                from approval_request a
                join app_user u on u.id = a.created_by
                where (a.title ilike :q or coalesce(a.detail, '') ilike :q)
                  and (:all or a.created_by = :actorId)
                order by a.created_at desc
                limit :limit
                """, params(pattern, limit).addValue("all", all).addValue("actorId", actorId));
    }
}
