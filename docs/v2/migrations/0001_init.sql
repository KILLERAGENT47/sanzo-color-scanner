-- One Drip v2 — Initial PostgreSQL + pgvector Schema Migration
-- Migration: 0001_init
-- Requires: PostgreSQL 16+, pgcrypto, vector (pgvector)
-- Rollback strategy: Drop tables in reverse dependency order inside a transaction
--                    on fresh environments; never run destructive drops on live data.

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS vector;

-- Keep updated_at consistent in one place (database trigger)
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- 1. Dataset versioning & scoring configuration
CREATE TABLE dataset_version (
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  dataset_key  text NOT NULL,
  version_tag  text NOT NULL,
  checksum     text NOT NULL,
  provenance   jsonb NOT NULL,
  published_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT dataset_version_key_tag_uq UNIQUE (dataset_key, version_tag)
);

CREATE TABLE recommendation_config (
  version    text PRIMARY KEY,
  weights    jsonb NOT NULL,
  thresholds jsonb NOT NULL,
  is_active  boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX recommendation_config_one_active_uq
  ON recommendation_config (is_active) WHERE is_active = true;

-- 2. Immutable colour & palette catalog (Wada, modern post-1934, lookbook, user)
CREATE TABLE color_catalog (
  id                   bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  external_key         text NOT NULL UNIQUE,
  source               text NOT NULL CHECK (source IN ('wada', 'modern', 'lookbook', 'user')),
  name                 text NOT NULL,
  hex                  text NOT NULL CHECK (hex ~ '^#[0-9a-f]{6}$'),
  rgb                  smallint[] NOT NULL CHECK (array_length(rgb, 1) = 3),
  lab_d50              real[] CHECK (lab_d50 IS NULL OR array_length(lab_d50, 1) = 3),
  lab_d65              real[] CHECK (lab_d65 IS NULL OR array_length(lab_d65, 1) = 3),
  oklch                real[] CHECK (oklch IS NULL OR array_length(oklch, 1) = 3),
  swatch_group         smallint,
  is_universal_neutral boolean NOT NULL DEFAULT false,
  aliases              text[] NOT NULL DEFAULT '{}',
  metadata             jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at           timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX color_catalog_source_hex_idx ON color_catalog (source, hex);
CREATE INDEX color_catalog_aliases_gin_idx ON color_catalog USING gin (aliases);

CREATE TABLE palette (
  id                bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  external_key      text NOT NULL UNIQUE,
  source            text NOT NULL CHECK (source IN ('wada', 'lookbook', 'generated', 'user')),
  source_palette_id integer UNIQUE,
  size              smallint NOT NULL CHECK (size BETWEEN 2 AND 5),
  provenance        jsonb NOT NULL,
  created_at        timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT palette_wada_id_chk CHECK (source <> 'wada' OR source_palette_id IS NOT NULL)
);
CREATE INDEX palette_source_size_idx ON palette (source, size);

CREATE TABLE palette_color (
  palette_id bigint NOT NULL REFERENCES palette(id) ON DELETE CASCADE,
  position   smallint NOT NULL CHECK (position >= 0),
  color_id   bigint NOT NULL REFERENCES color_catalog(id) ON DELETE RESTRICT,
  PRIMARY KEY (palette_id, position)
);
CREATE INDEX palette_color_color_id_idx ON palette_color (color_id, palette_id);

-- 3. Users, subscriptions & skin-tone profile (raw selfies are never stored by default)
CREATE TABLE app_user (
  id           uuid PRIMARY KEY,
  email        text NOT NULL,
  role         text NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'editor', 'admin')),
  auth_subject text NOT NULL UNIQUE,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX app_user_email_lower_uq ON app_user (lower(email));
CREATE TRIGGER app_user_updated_at BEFORE UPDATE ON app_user
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE subscription (
  user_id               uuid PRIMARY KEY REFERENCES app_user(id) ON DELETE CASCADE,
  tier                  text NOT NULL DEFAULT 'free' CHECK (tier IN ('free', 'pro')),
  provider              text CHECK (provider IN ('stripe', 'play_billing', 'app_store', 'revenuecat')),
  external_customer_id  text,
  status                text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'past_due', 'cancelled', 'trialing')),
  gpu_credits_remaining integer NOT NULL DEFAULT 20 CHECK (gpu_credits_remaining >= 0),
  current_period_end    timestamptz,
  updated_at            timestamptz NOT NULL DEFAULT now()
);
CREATE TRIGGER subscription_updated_at BEFORE UPDATE ON subscription
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE skin_tone_profile (
  user_id    uuid PRIMARY KEY REFERENCES app_user(id) ON DELETE CASCADE,
  mst        smallint NOT NULL CHECK (mst BETWEEN 1 AND 10),
  undertone  text NOT NULL CHECK (undertone IN ('warm', 'cool', 'neutral', 'olive')),
  source     text NOT NULL CHECK (source IN ('manual', 'photo')),
  ita        real,
  hue_angle  real,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TRIGGER skin_tone_profile_updated_at BEFORE UPDATE ON skin_tone_profile
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 4. Object-storage media metadata (blobs live in R2 / S3 / GCS)
CREATE TABLE media_asset (
  id            uuid PRIMARY KEY,
  user_id       uuid NOT NULL REFERENCES app_user(id) ON DELETE CASCADE,
  object_key    text NOT NULL UNIQUE,
  purpose       text NOT NULL CHECK (purpose IN ('garment_source', 'garment_crop', 'tryon_render', 'share_card')),
  mime_type     text NOT NULL CHECK (mime_type IN ('image/webp', 'image/jpeg', 'image/png')),
  byte_size     integer NOT NULL CHECK (byte_size > 0),
  width         integer CHECK (width > 0),
  height        integer CHECK (height > 0),
  exif_stripped boolean NOT NULL DEFAULT false,
  expires_at    timestamptz,
  created_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX media_asset_user_created_idx ON media_asset (user_id, created_at DESC);

-- 5. Cloud wardrobe & saved outfits
CREATE TABLE wardrobe_item (
  id               uuid PRIMARY KEY,
  user_id          uuid NOT NULL REFERENCES app_user(id) ON DELETE CASCADE,
  media_asset_id   uuid REFERENCES media_asset(id) ON DELETE SET NULL,
  primary_color_id bigint REFERENCES color_catalog(id) ON DELETE RESTRICT,
  actual_hex       text NOT NULL CHECK (actual_hex ~ '^#[0-9a-f]{6}$'),
  label            text NOT NULL CHECK (char_length(label) BETWEEN 1 AND 120),
  role             text NOT NULL CHECK (role IN ('top', 'trousers', 'outerwear', 'footwear', 'bag', 'accessory')),
  layer            smallint NOT NULL CHECK (layer BETWEEN 1 AND 4),
  fabric           text,
  pattern          text,
  embedding        vector(512),
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX wardrobe_item_user_created_idx ON wardrobe_item (user_id, created_at DESC, id DESC);
CREATE INDEX wardrobe_item_user_role_idx ON wardrobe_item (user_id, role);
CREATE INDEX wardrobe_item_media_idx ON wardrobe_item (media_asset_id);
CREATE INDEX wardrobe_item_color_idx ON wardrobe_item (primary_color_id);
CREATE INDEX wardrobe_item_embedding_hnsw_idx
  ON wardrobe_item USING hnsw (embedding vector_cosine_ops)
  WHERE embedding IS NOT NULL;
CREATE TRIGGER wardrobe_item_updated_at BEFORE UPDATE ON wardrobe_item
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE saved_outfit (
  id              uuid PRIMARY KEY,
  user_id         uuid NOT NULL REFERENCES app_user(id) ON DELETE CASCADE,
  palette_id      bigint REFERENCES palette(id) ON DELETE SET NULL,
  source          text NOT NULL CHECK (source IN ('wada', 'theory', 'lookbook', 'user')),
  name            text CHECK (name IS NULL OR char_length(name) <= 120),
  config_version  text NOT NULL REFERENCES recommendation_config(version) ON DELETE RESTRICT,
  score_breakdown jsonb NOT NULL DEFAULT '{}'::jsonb,
  render_asset_id uuid REFERENCES media_asset(id) ON DELETE SET NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX saved_outfit_user_created_idx ON saved_outfit (user_id, created_at DESC, id DESC);
CREATE INDEX saved_outfit_palette_idx ON saved_outfit (palette_id);
CREATE INDEX saved_outfit_render_idx ON saved_outfit (render_asset_id);
CREATE INDEX saved_outfit_config_idx ON saved_outfit (config_version);
CREATE TRIGGER saved_outfit_updated_at BEFORE UPDATE ON saved_outfit
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE outfit_slot (
  outfit_id          uuid NOT NULL REFERENCES saved_outfit(id) ON DELETE CASCADE,
  piece_id           text NOT NULL,
  wardrobe_item_id   uuid REFERENCES wardrobe_item(id) ON DELETE SET NULL,
  role               text NOT NULL CHECK (role IN ('top', 'trousers', 'outerwear', 'footwear', 'bag', 'accessory')),
  layer              smallint NOT NULL CHECK (layer BETWEEN 1 AND 4),
  label              text NOT NULL,
  actual_hex         text NOT NULL CHECK (actual_hex ~ '^#[0-9a-f]{6}$'),
  assigned_color_id  bigint REFERENCES color_catalog(id) ON DELETE RESTRICT,
  locked             boolean NOT NULL DEFAULT false,
  is_generated_color boolean NOT NULL DEFAULT false,
  PRIMARY KEY (outfit_id, piece_id)
);
CREATE INDEX outfit_slot_wardrobe_idx ON outfit_slot (wardrobe_item_id);
CREATE INDEX outfit_slot_color_idx ON outfit_slot (assigned_color_id);

-- 6. Async AI/vision jobs, preference feedback & request idempotency
CREATE TABLE ai_job (
  id              uuid PRIMARY KEY,
  user_id         uuid NOT NULL REFERENCES app_user(id) ON DELETE CASCADE,
  job_type        text NOT NULL CHECK (job_type IN ('segment_garment', 'extract_attributes', 'render_tryon', 'embed_item')),
  status          text NOT NULL CHECK (status IN ('queued', 'running', 'succeeded', 'failed', 'cancelled')),
  input_asset_id  uuid REFERENCES media_asset(id) ON DELETE SET NULL,
  output_asset_id uuid REFERENCES media_asset(id) ON DELETE SET NULL,
  result          jsonb,
  error_problem   jsonb,
  attempts        smallint NOT NULL DEFAULT 0,
  max_attempts    smallint NOT NULL DEFAULT 3,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ai_job_active_idx ON ai_job (status, created_at) WHERE status IN ('queued', 'running');
CREATE INDEX ai_job_user_created_idx ON ai_job (user_id, created_at DESC);
CREATE INDEX ai_job_input_asset_idx ON ai_job (input_asset_id);
CREATE INDEX ai_job_output_asset_idx ON ai_job (output_asset_id);
CREATE TRIGGER ai_job_updated_at BEFORE UPDATE ON ai_job
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE feedback_event (
  id             uuid PRIMARY KEY,
  user_id        uuid NOT NULL REFERENCES app_user(id) ON DELETE CASCADE,
  action         text NOT NULL CHECK (action IN ('like', 'dislike', 'save', 'select', 'reject_color', 'wear')),
  palette_id     bigint REFERENCES palette(id) ON DELETE SET NULL,
  outfit_id      uuid REFERENCES saved_outfit(id) ON DELETE SET NULL,
  color_hex      text CHECK (color_hex IS NULL OR color_hex ~ '^#[0-9a-f]{6}$'),
  piece_count    smallint CHECK (piece_count IS NULL OR piece_count IN (3, 4, 5)),
  config_version text NOT NULL REFERENCES recommendation_config(version) ON DELETE RESTRICT,
  created_at     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX feedback_event_user_created_idx ON feedback_event (user_id, created_at DESC);
CREATE INDEX feedback_event_palette_action_idx ON feedback_event (palette_id, action);
CREATE INDEX feedback_event_outfit_idx ON feedback_event (outfit_id);

CREATE TABLE idempotency_key (
  user_id       uuid NOT NULL REFERENCES app_user(id) ON DELETE CASCADE,
  key           text NOT NULL,
  request_hash  text NOT NULL,
  status_code   smallint NOT NULL,
  response_body jsonb NOT NULL,
  expires_at    timestamptz NOT NULL,
  PRIMARY KEY (user_id, key)
);
CREATE INDEX idempotency_key_expires_idx ON idempotency_key (expires_at);

-- 7. Row-level security policies (set app.current_user_id per transaction)
ALTER TABLE subscription      ENABLE ROW LEVEL SECURITY;
ALTER TABLE skin_tone_profile ENABLE ROW LEVEL SECURITY;
ALTER TABLE media_asset       ENABLE ROW LEVEL SECURITY;
ALTER TABLE wardrobe_item     ENABLE ROW LEVEL SECURITY;
ALTER TABLE saved_outfit      ENABLE ROW LEVEL SECURITY;
ALTER TABLE outfit_slot       ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_job            ENABLE ROW LEVEL SECURITY;
ALTER TABLE feedback_event    ENABLE ROW LEVEL SECURITY;
ALTER TABLE idempotency_key   ENABLE ROW LEVEL SECURITY;

CREATE POLICY subscription_owner ON subscription
  USING (user_id = nullif(current_setting('app.current_user_id', true), '')::uuid);
CREATE POLICY skin_tone_owner ON skin_tone_profile
  USING (user_id = nullif(current_setting('app.current_user_id', true), '')::uuid);
CREATE POLICY media_asset_owner ON media_asset
  USING (user_id = nullif(current_setting('app.current_user_id', true), '')::uuid);
CREATE POLICY wardrobe_item_owner ON wardrobe_item
  USING (user_id = nullif(current_setting('app.current_user_id', true), '')::uuid);
CREATE POLICY saved_outfit_owner ON saved_outfit
  USING (user_id = nullif(current_setting('app.current_user_id', true), '')::uuid);
CREATE POLICY outfit_slot_owner ON outfit_slot
  USING (EXISTS (
    SELECT 1 FROM saved_outfit o
    WHERE o.id = outfit_slot.outfit_id
      AND o.user_id = nullif(current_setting('app.current_user_id', true), '')::uuid
  ));
CREATE POLICY ai_job_owner ON ai_job
  USING (user_id = nullif(current_setting('app.current_user_id', true), '')::uuid);
CREATE POLICY feedback_event_owner ON feedback_event
  USING (user_id = nullif(current_setting('app.current_user_id', true), '')::uuid);
CREATE POLICY idempotency_key_owner ON idempotency_key
  USING (user_id = nullif(current_setting('app.current_user_id', true), '')::uuid);

COMMIT;
