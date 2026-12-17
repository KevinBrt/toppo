-- Statistics count the issues one reads: every role that reads all the issues of its projects
-- may see them from now on, the Team role among them. Administrators hold every permission.
-- Any role can be given or refused the permission in the roles matrix.
-- Put where the catalog has it, before the permissions about comments, as a save of the matrix
-- orders a role's permissions.
-- Must match DEFAULT_ROLES in packages/core/src/permissions/default-roles.ts (checked by tests).

UPDATE "roles"
SET
  "permissions" = CASE
    WHEN array_position("permissions", 'comment.create') IS NULL
      THEN array_append("permissions", 'stats.read')
    ELSE "permissions"[1:array_position("permissions", 'comment.create') - 1]
      || 'stats.read'::text
      || "permissions"[array_position("permissions", 'comment.create'):]
  END,
  "updated_at" = now()
WHERE 'issue.read' = ANY("permissions") AND NOT ('stats.read' = ANY("permissions"));
