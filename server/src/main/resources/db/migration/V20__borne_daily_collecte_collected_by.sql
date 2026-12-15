ALTER TABLE borne_daily_collecte
    ADD COLUMN collected_by UUID REFERENCES app_user(id);