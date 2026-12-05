-- ============================================================
-- EXAM v2 Standalone — Schema, Relations, Indexes, RPCs & RLS
-- Database: Supabase Postgres (idempotent)
-- Media: Cloudflare R2 (path relatif kisi/... & nilai/...)
-- ============================================================

-- ---------- 1. TABEL UTAMA EXAM ----------
CREATE TABLE IF NOT EXISTS public.exam_classes (
    id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    slug            TEXT NOT NULL UNIQUE,
    name            TEXT NOT NULL,
    is_active       BOOLEAN DEFAULT true,
    display_order   INTEGER DEFAULT 0,
    legacy_class_id BIGINT REFERENCES public.classes(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS public.exam_config (
    class_id    BIGINT PRIMARY KEY REFERENCES public.exam_classes(id) ON DELETE CASCADE,
    exam_days   JSONB DEFAULT '["Senin", "Selasa", "Rabu", "Kamis", "Jumat"]'::jsonb,
    note        TEXT DEFAULT ''
);

CREATE TABLE IF NOT EXISTS public.exam_schedules (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    class_id    BIGINT NOT NULL REFERENCES public.exam_classes(id) ON DELETE CASCADE,
    day_name    TEXT NOT NULL,
    items       JSONB DEFAULT '[]'::jsonb,
    UNIQUE (class_id, day_name)
);

CREATE TABLE IF NOT EXISTS public.exam_kisi (
    id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    class_id        BIGINT NOT NULL REFERENCES public.exam_classes(id) ON DELETE CASCADE,
    day_name        TEXT,
    subject         TEXT NOT NULL,
    content         TEXT DEFAULT '',
    display_order   INTEGER DEFAULT 0,
    is_active       BOOLEAN NOT NULL DEFAULT true,
    created_at      TIMESTAMPTZ DEFAULT NOW(),
    updated_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.exam_media (
    id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    kisi_id         BIGINT NOT NULL REFERENCES public.exam_kisi(id) ON DELETE CASCADE,
    path            TEXT NOT NULL,
    label           TEXT DEFAULT '',
    kind            TEXT DEFAULT 'auto',
    display_order   INTEGER DEFAULT 0,
    is_active       BOOLEAN NOT NULL DEFAULT true,
    created_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.exam_subjects (
    slug    TEXT PRIMARY KEY,
    name    TEXT NOT NULL,
    icon    TEXT DEFAULT 'fa-book'
);

CREATE TABLE IF NOT EXISTS public.exam_questions (
    id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    subject         TEXT NOT NULL,
    class_id        BIGINT REFERENCES public.exam_classes(id) ON DELETE CASCADE,
    question        TEXT NOT NULL,
    options         JSONB DEFAULT '[]'::jsonb,
    answer          INTEGER DEFAULT 0,
    explanation     TEXT DEFAULT '',
    display_order   INTEGER DEFAULT 0,
    is_active       BOOLEAN DEFAULT true,
    created_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.exam_teachers (
    class_id    BIGINT NOT NULL REFERENCES public.exam_classes(id) ON DELETE CASCADE,
    slug        TEXT NOT NULL,
    name        TEXT NOT NULL,
    teacher     TEXT DEFAULT '',
    PRIMARY KEY (class_id, slug)
);

CREATE TABLE IF NOT EXISTS public.exam_settings (
    key     TEXT PRIMARY KEY,
    value   TEXT DEFAULT ''
);

-- ---------- 2. TELEMETRI & KLAIM ----------
CREATE TABLE IF NOT EXISTS public.exam_presence (
    device_key      TEXT PRIMARY KEY,
    name            TEXT DEFAULT 'someone',
    class_slug      TEXT DEFAULT '',
    page            TEXT DEFAULT '',
    quiz_subject    TEXT DEFAULT '',
    quiz_idx        INTEGER DEFAULT 0,
    quiz_total      INTEGER DEFAULT 0,
    last_score      INTEGER,
    last_seen       TIMESTAMPTZ DEFAULT NOW(),
    created_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.exam_events (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    device_key  TEXT DEFAULT '',
    name        TEXT DEFAULT 'someone',
    class_slug  TEXT DEFAULT '',
    kind        TEXT NOT NULL,
    detail      TEXT DEFAULT '',
    created_at  TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.exam_scores (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    device_key  TEXT DEFAULT '',
    name        TEXT DEFAULT 'someone',
    class_slug  TEXT DEFAULT '',
    subject     TEXT NOT NULL,
    score       INTEGER DEFAULT 0,
    benar       INTEGER DEFAULT 0,
    total       INTEGER DEFAULT 0,
    created_at  TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.exam_quiz_progress (
    device_key  TEXT NOT NULL,
    subject     TEXT NOT NULL,
    name        TEXT NOT NULL DEFAULT 'someone',
    class_slug  TEXT NOT NULL DEFAULT '',
    quiz_idx    INTEGER NOT NULL DEFAULT 0,
    quiz_total  INTEGER NOT NULL DEFAULT 0,
    score       INTEGER,
    benar       INTEGER,
    best_score  INTEGER,
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at  TIMESTAMPTZ DEFAULT NOW(),
    PRIMARY KEY (device_key, subject)
);

CREATE TABLE IF NOT EXISTS public.exam_guests (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name        TEXT DEFAULT 'someone',
    class_id    BIGINT REFERENCES public.exam_classes(id) ON DELETE SET NULL,
    created_at  TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.exam_claims (
    user_id     TEXT PRIMARY KEY,
    class_id    TEXT NOT NULL DEFAULT '',
    claimed_at  TIMESTAMPTZ DEFAULT NOW()
);

-- ---------- 3. INDEKS FOREIGN KEY & QUERY PANAS ----------
CREATE INDEX IF NOT EXISTS exam_classes_legacy_class_id_idx ON public.exam_classes (legacy_class_id);
CREATE INDEX IF NOT EXISTS exam_kisi_class_id_idx ON public.exam_kisi (class_id, display_order, id);
CREATE INDEX IF NOT EXISTS exam_media_kisi_id_idx ON public.exam_media (kisi_id, display_order, id);
CREATE INDEX IF NOT EXISTS exam_questions_class_idx ON public.exam_questions (class_id);
CREATE INDEX IF NOT EXISTS exam_questions_subject_idx ON public.exam_questions (subject);
CREATE INDEX IF NOT EXISTS exam_guests_class_id_idx ON public.exam_guests (class_id);
CREATE INDEX IF NOT EXISTS exam_presence_last_seen_idx ON public.exam_presence (last_seen DESC);
CREATE INDEX IF NOT EXISTS exam_events_created_idx ON public.exam_events (created_at DESC);

-- ---------- 4. SCHEMA PRIVATE ADMIN SESSION & RATE LIMIT ----------
-- Tidak terekspos ke Data API PostgREST; dipakai oleh RPC:
-- - public.exam_login_super_admin(p_user_id, p_password)
-- - public.exam_admin_auth(p_action, p_pin, p_token, p_new_pin)
-- - public.exam_admin_mutate(p_token, p_op, p_payload)
-- - public.exam_class_bundle(p_class)
-- - public.exam_directory(p_exam_class_id)
-- - public.exam_get_my_scores(...) (khusus nilai pribadi; terkunci hingga status='done' di exam_nilai_requests, tanpa rank & tanpa data kelas)
-- - public.exam_admin_list_score_students(p_admin_token, p_class_id) (khusus Super Admin)
-- - public.exam_request_nilai(...) / exam_check_nilai_request(...) / exam_admin_nilai_requests(...) (tabel public.exam_nilai_requests)
-- (Implementasi dasar sudah terpasang melalui migrasi exam_v2_relations_rls_and_rpcs, exam_personal_scores_only, exam_nilai_requests_optin & exam_nilai_approval_gate)

-- ---------- 5. PROTEKSI PASSWORD AKUN SUPER ADMIN & AKSES OTOMATIS STUDIO ADMIN ----------
CREATE OR REPLACE FUNCTION public.exam_directory(p_exam_class_id bigint)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_legacy_id bigint;
BEGIN
    SELECT ec.legacy_class_id INTO v_legacy_id
    FROM public.exam_classes ec
    WHERE ec.id = p_exam_class_id AND ec.is_active = true;

    IF v_legacy_id IS NULL THEN
        RETURN jsonb_build_object('has_directory', false, 'accounts', '[]'::jsonb);
    END IF;

    RETURN jsonb_build_object(
        'has_directory', true,
        'legacy_class_id', v_legacy_id,
        'accounts', COALESCE((
            SELECT jsonb_agg(
                jsonb_build_object(
                    'id', u.id::text,
                    'nickname', COALESCE(NULLIF(trim(u.nickname), ''), u.full_name),
                    'full_name', u.full_name,
                    'role', COALESCE(u.role, 'student'),
                    'requires_password', (COALESCE(u.role, '') = 'super_admin')
                )
                ORDER BY lower(COALESCE(NULLIF(trim(u.nickname), ''), u.full_name))
            )
            FROM public.users u
            WHERE u.class_id = v_legacy_id
              AND COALESCE(u.is_excluded, false) = false
              AND COALESCE(u.role, 'student') NOT IN ('bot', 'teacher')
              AND COALESCE(u.nickname, '') NOT LIKE '.%'
        ), '[]'::jsonb)
    );
END;
$$;

REVOKE ALL ON FUNCTION public.exam_directory(bigint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.exam_directory(bigint) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.exam_login_super_admin(
    p_user_id text,
    p_password text
)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_fails integer;
    v_uid bigint;
    v_stored text;
    v_fallback_pin text;
    v_pw text := trim(COALESCE(p_password, ''));
    v_ok boolean := false;
    v_raw_token text;
    v_hash text;
    v_exp timestamptz;
BEGIN
    DELETE FROM private_exam.pin_attempts WHERE attempted_at < now() - interval '15 minutes';
    DELETE FROM private_exam.admin_sessions WHERE expires_at <= now();

    SELECT count(*)::int INTO v_fails
    FROM private_exam.pin_attempts
    WHERE attempted_at > now() - interval '10 minutes';

    IF v_fails >= 10 THEN
        RETURN jsonb_build_object('ok', false, 'error', 'Terlalu banyak percobaan gagal. Coba lagi 10 menit lagi.');
    END IF;

    IF v_pw = '' OR COALESCE(trim(p_user_id), '') !~ '^[0-9]+$' THEN
        RETURN jsonb_build_object('ok', false, 'error', 'Password wajib diisi.');
    END IF;

    v_uid := trim(p_user_id)::bigint;

    SELECT trim(COALESCE(u.password, ''))
    INTO v_stored
    FROM public.users u
    WHERE u.id = v_uid AND u.role = 'super_admin';

    IF NOT FOUND THEN
        RETURN jsonb_build_object('ok', false, 'error', 'Akun ini bukan Super Admin.');
    END IF;

    IF v_stored <> '' THEN
        IF v_stored LIKE '$2%' THEN
            v_ok := (v_stored = extensions.crypt(v_pw, v_stored));
        ELSIF v_stored ~ '^[0-9a-fA-F]{64}$' THEN
            v_ok := (lower(v_stored) = encode(extensions.digest(v_pw, 'sha256'), 'hex') OR v_pw = v_stored);
        ELSIF v_stored ~ '^[0-9a-fA-F]{32}$' THEN
            v_ok := (lower(v_stored) = md5(v_pw) OR v_pw = v_stored);
        ELSE
            v_ok := (v_pw = v_stored);
        END IF;
    ELSE
        SELECT es.value INTO v_fallback_pin
        FROM public.exam_settings es
        WHERE es.key = 'admin_pin';
        v_ok := (v_fallback_pin IS NOT NULL AND v_pw = v_fallback_pin);
    END IF;

    IF NOT v_ok THEN
        INSERT INTO private_exam.pin_attempts DEFAULT VALUES;
        RETURN jsonb_build_object('ok', false, 'error', 'Password akun tidak sesuai.');
    END IF;

    v_raw_token := encode(extensions.gen_random_bytes(32), 'hex');
    v_hash := encode(extensions.digest(v_raw_token, 'sha256'), 'hex');
    v_exp := now() + interval '365 days';

    INSERT INTO private_exam.admin_sessions (token_hash, expires_at)
    VALUES (v_hash, v_exp);

    RETURN jsonb_build_object(
        'ok', true,
        'token', v_raw_token,
        'expires_at', v_exp,
        'role', 'super_admin'
    );
END;
$$;

REVOKE ALL ON FUNCTION public.exam_login_super_admin(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.exam_login_super_admin(text, text) TO anon, authenticated;
