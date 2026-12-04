-- Collaboration interne : demandes soumises à approbation, messages entre
-- agents et notifications (demande à traiter, décision rendue, nouveau
-- message). Les notifications sont écrites par le serveur au moment de
-- l'événement : le navigateur ne fait que les lire.

create table approval_request (
  id            uuid primary key default gen_random_uuid(),
  title         varchar(160) not null,
  detail        text,
  created_by    uuid         not null references app_user (id),
  status        varchar(16)  not null default 'PENDING',
  decided_by    uuid         references app_user (id),
  decided_at    timestamptz,
  decision_note varchar(500),
  created_at    timestamptz  not null default now(),
  constraint approval_request_status check (status in ('PENDING', 'APPROVED', 'REJECTED'))
);

create index approval_request_status_idx on approval_request (status, created_at desc);
create index approval_request_author_idx on approval_request (created_by, created_at desc);

create table app_message (
  id           uuid primary key default gen_random_uuid(),
  sender_id    uuid        not null references app_user (id),
  recipient_id uuid        not null references app_user (id),
  body         text        not null,
  sent_at      timestamptz not null default now(),
  read_at      timestamptz,
  constraint app_message_not_self check (sender_id <> recipient_id)
);

create index app_message_thread_idx on app_message (sender_id, recipient_id, sent_at desc);
create index app_message_inbox_idx on app_message (recipient_id, read_at);

create table app_notification (
  id         bigserial primary key,
  user_id    uuid        not null references app_user (id) on delete cascade,
  kind       varchar(24) not null,
  ref_id     uuid,
  text       varchar(300) not null,
  created_at timestamptz not null default now(),
  read_at    timestamptz
);

create index app_notification_inbox_idx on app_notification (user_id, read_at, created_at desc);
