-- Better Auth tables for the dashboard's single owner account.
--
-- These are created and used by Better Auth from the Next.js server through a
-- direct Postgres connection (DATABASE_URL), not through the Data API. They
-- live in `public` like the rest of the schema, so RLS is enabled with no
-- policies and the anon/authenticated roles are revoked: the public
-- publishable key can neither read password hashes nor sessions, while the
-- `postgres` connection Better Auth uses (table owner) is unaffected.
--
-- The owner account itself is created once by `npm run auth:setup`
-- (scripts/setup-owner.mts); the app has sign-up disabled.

create table if not exists "user" (
  "id" text not null primary key,
  "name" text not null,
  "email" text not null unique,
  "emailVerified" boolean not null default false,
  "image" text,
  "createdAt" timestamptz not null default current_timestamp,
  "updatedAt" timestamptz not null default current_timestamp
);

create table if not exists "session" (
  "id" text not null primary key,
  "expiresAt" timestamptz not null,
  "token" text not null unique,
  "createdAt" timestamptz not null default current_timestamp,
  "updatedAt" timestamptz not null default current_timestamp,
  "ipAddress" text,
  "userAgent" text,
  "userId" text not null references "user" ("id") on delete cascade
);

create index if not exists "session_userId_idx" on "session" ("userId");

create table if not exists "account" (
  "id" text not null primary key,
  "accountId" text not null,
  "providerId" text not null,
  "userId" text not null references "user" ("id") on delete cascade,
  "accessToken" text,
  "refreshToken" text,
  "idToken" text,
  "accessTokenExpiresAt" timestamptz,
  "refreshTokenExpiresAt" timestamptz,
  "scope" text,
  "password" text,
  "createdAt" timestamptz not null default current_timestamp,
  "updatedAt" timestamptz not null default current_timestamp
);

create index if not exists "account_userId_idx" on "account" ("userId");

create table if not exists "verification" (
  "id" text not null primary key,
  "identifier" text not null,
  "value" text not null,
  "expiresAt" timestamptz not null,
  "createdAt" timestamptz not null default current_timestamp,
  "updatedAt" timestamptz not null default current_timestamp
);

create index if not exists "verification_identifier_idx" on "verification" ("identifier");

-- Never reachable with the public key: no policies, and no table grants either.
alter table "user" enable row level security;
alter table "session" enable row level security;
alter table "account" enable row level security;
alter table "verification" enable row level security;

revoke all on table "user", "session", "account", "verification" from anon, authenticated;
