DO $$
BEGIN
    IF EXISTS (SELECT FROM pg_policies WHERE schemaname = 'public' AND tablename IN
        ('users', 'chat_messages', 'chat_sessions', 'subscription_payments', 'notifications', 'lecture_progress', 'lecture_notes', 'study_activity', 'study_plans', 'materials', 'video_lectures', 'notices')) THEN
        RAISE EXCEPTION 'Review existing policies before migration';
    END IF;
END $$;
-- statement
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
-- statement
ALTER TABLE public.users FORCE ROW LEVEL SECURITY;
-- statement
CREATE POLICY azs_select ON public.users FOR SELECT USING (current_setting('azs.scope', true) = 'admin' OR id = nullif(current_setting('azs.uid', true), '')::uuid OR (current_setting('azs.scope', true) IN ('identity','signup') AND lower(email) = current_setting('azs.email', true)));
-- statement
CREATE POLICY azs_insert ON public.users FOR INSERT WITH CHECK (current_setting('azs.scope', true) = 'signup' AND lower(email) = current_setting('azs.email', true) AND role = 'STUDENT' AND NOT is_admin AND NOT is_approved AND subscription_end_date IS NULL);
-- statement
CREATE POLICY azs_update ON public.users FOR UPDATE USING (current_setting('azs.scope', true) = 'admin' OR id = nullif(current_setting('azs.uid', true), '')::uuid) WITH CHECK (current_setting('azs.scope', true) = 'admin' OR id = nullif(current_setting('azs.uid', true), '')::uuid);
-- statement
CREATE POLICY azs_delete ON public.users FOR DELETE USING (current_setting('azs.scope', true) = 'admin');
-- statement
ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;
-- statement
ALTER TABLE public.chat_messages FORCE ROW LEVEL SECURITY;
-- statement
CREATE POLICY azs_all ON public.chat_messages FOR ALL USING (session_id IN (SELECT id FROM chat_sessions WHERE user_id = nullif(current_setting('azs.uid', true), '')::uuid)) WITH CHECK (session_id IN (SELECT id FROM chat_sessions WHERE user_id = nullif(current_setting('azs.uid', true), '')::uuid));
-- statement
CREATE POLICY azs_select ON public.chat_messages FOR SELECT USING (current_setting('azs.scope', true) = 'admin');
-- statement
ALTER TABLE public.chat_sessions ENABLE ROW LEVEL SECURITY;
-- statement
ALTER TABLE public.chat_sessions FORCE ROW LEVEL SECURITY;
-- statement
CREATE POLICY azs_all ON public.chat_sessions FOR ALL USING (user_id = nullif(current_setting('azs.uid', true), '')::uuid) WITH CHECK (user_id = nullif(current_setting('azs.uid', true), '')::uuid);
-- statement
CREATE POLICY azs_select ON public.chat_sessions FOR SELECT USING (current_setting('azs.scope', true) = 'admin');
-- statement
ALTER TABLE public.subscription_payments ENABLE ROW LEVEL SECURITY;
-- statement
ALTER TABLE public.subscription_payments FORCE ROW LEVEL SECURITY;
-- statement
CREATE POLICY azs_all ON public.subscription_payments FOR ALL USING (current_setting('azs.scope', true) = 'admin') WITH CHECK (current_setting('azs.scope', true) = 'admin');
-- statement
CREATE POLICY azs_select ON public.subscription_payments FOR SELECT USING (user_id = nullif(current_setting('azs.uid', true), '')::uuid);
-- statement
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
-- statement
ALTER TABLE public.notifications FORCE ROW LEVEL SECURITY;
-- statement
CREATE POLICY azs_all ON public.notifications FOR ALL USING (current_setting('azs.scope', true) = 'admin' OR user_id = nullif(current_setting('azs.uid', true), '')::uuid) WITH CHECK (current_setting('azs.scope', true) = 'admin' OR user_id = nullif(current_setting('azs.uid', true), '')::uuid);
-- statement
ALTER TABLE public.lecture_progress ENABLE ROW LEVEL SECURITY;
-- statement
ALTER TABLE public.lecture_progress FORCE ROW LEVEL SECURITY;
-- statement
CREATE POLICY azs_all ON public.lecture_progress FOR ALL USING (user_id = nullif(current_setting('azs.uid', true), '')::uuid) WITH CHECK (user_id = nullif(current_setting('azs.uid', true), '')::uuid);
-- statement
CREATE POLICY azs_select ON public.lecture_progress FOR SELECT USING (current_setting('azs.scope', true) = 'admin');
-- statement
ALTER TABLE public.lecture_notes ENABLE ROW LEVEL SECURITY;
-- statement
ALTER TABLE public.lecture_notes FORCE ROW LEVEL SECURITY;
-- statement
CREATE POLICY azs_all ON public.lecture_notes FOR ALL USING (user_id = nullif(current_setting('azs.uid', true), '')::uuid) WITH CHECK (user_id = nullif(current_setting('azs.uid', true), '')::uuid);
-- statement
CREATE POLICY azs_select ON public.lecture_notes FOR SELECT USING (current_setting('azs.scope', true) = 'admin');
-- statement
ALTER TABLE public.study_activity ENABLE ROW LEVEL SECURITY;
-- statement
ALTER TABLE public.study_activity FORCE ROW LEVEL SECURITY;
-- statement
CREATE POLICY azs_all ON public.study_activity FOR ALL USING (user_id = nullif(current_setting('azs.uid', true), '')::uuid) WITH CHECK (user_id = nullif(current_setting('azs.uid', true), '')::uuid);
-- statement
CREATE POLICY azs_select ON public.study_activity FOR SELECT USING (current_setting('azs.scope', true) = 'admin');
-- statement
ALTER TABLE public.study_plans ENABLE ROW LEVEL SECURITY;
-- statement
ALTER TABLE public.study_plans FORCE ROW LEVEL SECURITY;
-- statement
CREATE POLICY azs_all ON public.study_plans FOR ALL USING (user_id = nullif(current_setting('azs.uid', true), '')::uuid) WITH CHECK (user_id = nullif(current_setting('azs.uid', true), '')::uuid);
-- statement
CREATE POLICY azs_select ON public.study_plans FOR SELECT USING (current_setting('azs.scope', true) = 'admin');
-- statement
ALTER TABLE public.materials ENABLE ROW LEVEL SECURITY;
-- statement
ALTER TABLE public.materials FORCE ROW LEVEL SECURITY;
-- statement
CREATE POLICY azs_all ON public.materials FOR ALL USING (current_setting('azs.scope', true) = 'admin') WITH CHECK (current_setting('azs.scope', true) = 'admin');
-- statement
CREATE POLICY azs_select ON public.materials FOR SELECT USING (current_setting('azs.scope', true) = 'subscriber' AND is_published);
-- statement
ALTER TABLE public.video_lectures ENABLE ROW LEVEL SECURITY;
-- statement
ALTER TABLE public.video_lectures FORCE ROW LEVEL SECURITY;
-- statement
CREATE POLICY azs_all ON public.video_lectures FOR ALL USING (current_setting('azs.scope', true) = 'admin') WITH CHECK (current_setting('azs.scope', true) = 'admin');
-- statement
CREATE POLICY azs_select ON public.video_lectures FOR SELECT USING (current_setting('azs.scope', true) = 'subscriber' AND is_published);
-- statement
ALTER TABLE public.notices ENABLE ROW LEVEL SECURITY;
-- statement
ALTER TABLE public.notices FORCE ROW LEVEL SECURITY;
-- statement
CREATE POLICY azs_all ON public.notices FOR ALL USING (current_setting('azs.scope', true) = 'admin') WITH CHECK (current_setting('azs.scope', true) = 'admin');
-- statement
CREATE POLICY azs_select ON public.notices FOR SELECT USING (current_setting('azs.scope', true) = 'subscriber');
-- statement
CREATE FUNCTION public.azs_protect_user() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF current_setting('azs.scope', true) IS DISTINCT FROM 'admin' AND
       (to_jsonb(NEW) - ARRAY['password_hash','hashed_password','current_session_token'])
       IS DISTINCT FROM (to_jsonb(OLD) - ARRAY['password_hash','hashed_password','current_session_token']) THEN
        RAISE EXCEPTION 'Account fields are managed by administrators';
    END IF;
    RETURN NEW;
END $$;
-- statement
CREATE TRIGGER azs_protect_user BEFORE UPDATE ON public.users
FOR EACH ROW EXECUTE FUNCTION public.azs_protect_user();
