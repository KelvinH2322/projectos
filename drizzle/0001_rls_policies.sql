-- ProjectOS v2 — Row-Level Security policies
-- Apply AFTER 0000_v2_initial_schema.sql
--
-- Enforcement via two helper patterns:
--   - dbForUser(userId) sets app.current_user_id (for humans via NextAuth)
--   - dbForAgent(participantId) sets app.current_participant_id (for MCP agents)
--
-- Without one of these set, RLS returns 0 rows for tenant tables.

-- ============================================================
-- Enable RLS on tenant tables
-- ============================================================

ALTER TABLE workspaces ENABLE ROW LEVEL SECURITY;
ALTER TABLE workspace_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE project_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE role_definitions ENABLE ROW LEVEL SECURITY;
ALTER TABLE project_phases ENABLE ROW LEVEL SECURITY;
ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE decisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE decision_approvals ENABLE ROW LEVEL SECURITY;
ALTER TABLE channels ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE mentions ENABLE ROW LEVEL SECURITY;
ALTER TABLE violations ENABLE ROW LEVEL SECURITY;
ALTER TABLE rule_acknowledgments ENABLE ROW LEVEL SECURITY;
ALTER TABLE events ENABLE ROW LEVEL SECURITY;
ALTER TABLE kpi_measurements ENABLE ROW LEVEL SECURITY;
ALTER TABLE file_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_log ENABLE ROW LEVEL SECURITY;

-- NextAuth tables: not directly RLS'd (auth flow uses service role)
-- users / accounts / sessions / verification_tokens

-- ============================================================
-- Helper functions: derive accessible workspace/project sets
-- ============================================================

CREATE OR REPLACE FUNCTION app_current_user_id() RETURNS uuid AS $$
BEGIN
  RETURN NULLIF(current_setting('app.current_user_id', TRUE), '')::uuid;
EXCEPTION WHEN OTHERS THEN
  RETURN NULL;
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

CREATE OR REPLACE FUNCTION app_current_participant_id() RETURNS uuid AS $$
BEGIN
  RETURN NULLIF(current_setting('app.current_participant_id', TRUE), '')::uuid;
EXCEPTION WHEN OTHERS THEN
  RETURN NULL;
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

-- Workspaces user can see: those they are member of
CREATE OR REPLACE FUNCTION app_user_workspaces() RETURNS SETOF uuid AS $$
  SELECT workspace_id FROM workspace_members
  WHERE user_id = app_current_user_id();
$$ LANGUAGE sql STABLE SECURITY DEFINER;

-- Projects user/agent can see
CREATE OR REPLACE FUNCTION app_accessible_projects() RETURNS SETOF uuid AS $$
  -- Via user membership
  SELECT id FROM projects WHERE workspace_id IN (SELECT app_user_workspaces())
  UNION
  -- Via agent participant membership
  SELECT pm.project_id FROM project_members pm
    JOIN participants p ON p.id = pm.participant_id
  WHERE p.id = app_current_participant_id()
    AND pm.removed_at IS NULL;
$$ LANGUAGE sql STABLE SECURITY DEFINER;

-- ============================================================
-- Workspaces
-- ============================================================

CREATE POLICY ws_select ON workspaces FOR SELECT
USING (id IN (SELECT app_user_workspaces()));

CREATE POLICY ws_all_for_owner ON workspaces FOR ALL
USING (owner_id = app_current_user_id());

-- ============================================================
-- workspace_members
-- ============================================================

CREATE POLICY wsm_select ON workspace_members FOR SELECT
USING (workspace_id IN (SELECT app_user_workspaces()));

CREATE POLICY wsm_admin ON workspace_members FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM workspace_members
    WHERE user_id = app_current_user_id()
      AND workspace_id = workspace_members.workspace_id
      AND role = 'admin'
  )
);

-- ============================================================
-- participants
-- ============================================================

CREATE POLICY participants_select ON participants FOR SELECT
USING (workspace_id IN (SELECT app_user_workspaces()));

CREATE POLICY participants_self ON participants FOR ALL
USING (
  (type = 'human' AND user_id = app_current_user_id())
  OR (type = 'agent' AND id = app_current_participant_id())
);

-- ============================================================
-- projects (via workspace or agent membership)
-- ============================================================

CREATE POLICY projects_select ON projects FOR SELECT
USING (id IN (SELECT app_accessible_projects()));

CREATE POLICY projects_admin ON projects FOR ALL
USING (
  workspace_id IN (
    SELECT workspace_id FROM workspace_members
    WHERE user_id = app_current_user_id() AND role = 'admin'
  )
);

-- ============================================================
-- All tenant tables: filter by accessible projects
-- ============================================================

-- project_members
CREATE POLICY pm_select ON project_members FOR SELECT
USING (project_id IN (SELECT app_accessible_projects()));

-- role_definitions
CREATE POLICY rd_select ON role_definitions FOR SELECT
USING (project_id IS NULL OR project_id IN (SELECT app_accessible_projects()));

-- project_phases
CREATE POLICY phases_select ON project_phases FOR SELECT
USING (project_id IN (SELECT app_accessible_projects()));

-- tasks
CREATE POLICY tasks_select ON tasks FOR SELECT
USING (project_id IN (SELECT app_accessible_projects()));

-- decisions
CREATE POLICY decisions_select ON decisions FOR SELECT
USING (project_id IN (SELECT app_accessible_projects()));

-- decision_approvals (via decision → project)
CREATE POLICY da_select ON decision_approvals FOR SELECT
USING (
  decision_id IN (
    SELECT id FROM decisions WHERE project_id IN (SELECT app_accessible_projects())
  )
);

-- channels
CREATE POLICY channels_select ON channels FOR SELECT
USING (project_id IN (SELECT app_accessible_projects()));

-- messages (via channel → project)
CREATE POLICY messages_select ON messages FOR SELECT
USING (
  channel_id IN (
    SELECT id FROM channels WHERE project_id IN (SELECT app_accessible_projects())
  )
);

-- mentions (via message → channel → project)
CREATE POLICY mentions_select ON mentions FOR SELECT
USING (
  message_id IN (
    SELECT id FROM messages
    WHERE channel_id IN (
      SELECT id FROM channels WHERE project_id IN (SELECT app_accessible_projects())
    )
  )
);

-- violations
CREATE POLICY violations_select ON violations FOR SELECT
USING (project_id IN (SELECT app_accessible_projects()));

-- rule_acknowledgments
CREATE POLICY ra_select ON rule_acknowledgments FOR SELECT
USING (
  violation_id IN (
    SELECT id FROM violations WHERE project_id IN (SELECT app_accessible_projects())
  )
);

-- events
CREATE POLICY events_select ON events FOR SELECT
USING (project_id IN (SELECT app_accessible_projects()));

-- kpi_measurements
CREATE POLICY kpi_select ON kpi_measurements FOR SELECT
USING (project_id IN (SELECT app_accessible_projects()));

-- file_versions
CREATE POLICY fv_select ON file_versions FOR SELECT
USING (project_id IN (SELECT app_accessible_projects()));

-- audit_log (admin only)
CREATE POLICY audit_select_admin ON audit_log FOR SELECT
USING (
  project_id IN (
    SELECT id FROM projects WHERE workspace_id IN (
      SELECT workspace_id FROM workspace_members
      WHERE user_id = app_current_user_id() AND role = 'admin'
    )
  )
);

-- ============================================================
-- INSERT/UPDATE/DELETE policies: explicit by use case in app code
-- For V1 we keep SELECT policies above + use the helpers when querying.
-- Server-side mutations bypass RLS via service-role connection (carefully).
-- ============================================================
