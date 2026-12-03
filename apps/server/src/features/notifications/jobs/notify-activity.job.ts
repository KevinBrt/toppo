import { type NotifiedChange, recipientsOf } from '@toppo-tracker/core';
import { schema } from '@toppo-tracker/db';
import { ISSUE_ACTIVITY_PAYLOADS } from '@toppo-tracker/shared';
import { and, eq, lte } from 'drizzle-orm';
import { ACTIVITY_RECORDED } from '../../../platform/activities/record-activity.ts';
import { whoSeesIssue } from '../../../platform/auth/project-access.ts';
import type { Transaction } from '../../../platform/cqrs/cqrs.ts';
import { defineJob } from '../../../platform/jobs/jobs.ts';
import { newIssueSubscribers } from '../utils/notification-rows.util.ts';
import { emailNotifications } from './email-notification.job.ts';

const { activities, comments, issueFollowers, issues, notifications, statuses } = schema;

/** The changes told to those who follow an issue. */
const FOLLOWED: readonly NotifiedChange['type'][] = [
  'issue.commented',
  'issue.statusChanged',
  'issue.assigneeChanged',
  'issue.duplicateChanged',
];

/**
 * Tells the people concerned about a change to an issue (`recipientsOf`): those whose account is
 * active and who still see the issue get a notification, once, emailed later when email is set
 * up. Queued with each activity (`recordActivity`); an activity gone with its issue tells nobody.
 */
export const notifyActivityJob = defineJob({
  type: ACTIVITY_RECORDED.type,
  payload: ACTIVITY_RECORDED.payload,
  async handler({ tx, services }, { activityId }) {
    const [activity] = await tx
      .select({
        type: activities.type,
        payload: activities.payload,
        actorId: activities.actorId,
        createdAt: activities.createdAt,
        issueId: issues.id,
        projectId: issues.projectId,
        reporterId: issues.reporterId,
        assigneeId: issues.assigneeId,
      })
      .from(activities)
      .innerJoin(issues, eq(issues.id, activities.issueId))
      .where(eq(activities.id, activityId));
    if (!activity) {
      return;
    }
    const change: NotifiedChange =
      activity.type === 'issue.created'
        ? {
            type: 'issue.created',
            actorId: activity.actorId,
            assigneeId: ISSUE_ACTIVITY_PAYLOADS['issue.created'].parse(activity.payload).assigneeId,
            subscriberIds: await newIssueSubscribers(tx, activity.projectId),
          }
        : await changeOf(tx, activity.type, activity.actorId, activity.payload);
    // Those who follow it are told of comments, status changes, assignments and duplicate
    // marks; those who
    // commented later, by the time this runs, were not there yet.
    const followed = FOLLOWED.includes(change.type);
    const commenters = followed
      ? await tx
          .selectDistinct({ authorId: comments.authorId })
          .from(comments)
          .where(
            and(
              eq(comments.issueId, activity.issueId),
              lte(comments.createdAt, activity.createdAt),
            ),
          )
      : [];
    const choices = followed
      ? await tx
          .select({ userId: issueFollowers.userId, following: issueFollowers.following })
          .from(issueFollowers)
          .where(eq(issueFollowers.issueId, activity.issueId))
      : [];
    const recipients = recipientsOf(change, {
      reporterId: activity.reporterId,
      assigneeId: activity.assigneeId,
      commenterIds: commenters.map(({ authorId }) => authorId),
      followerIds: choices.filter(({ following }) => following).map(({ userId }) => userId),
      unfollowerIds: choices.filter(({ following }) => !following).map(({ userId }) => userId),
    });
    const told = await whoSeesIssue(tx, activity.issueId, [...recipients.keys()]);
    if (told.length === 0) {
      return;
    }
    const made = await tx
      .insert(notifications)
      .values(
        told.map((userId) => ({
          userId,
          activityId,
          reason: recipients.get(userId) ?? 'participating',
        })),
      )
      .onConflictDoNothing()
      .returning({ id: notifications.id });
    await emailNotifications(tx, services, made);
  },
});

/**
 * A stored activity as `recipientsOf` reads it: a status change with whether the status it moved
 * to notifies, as it is set now (one taken out since tells nobody).
 */
async function changeOf(
  tx: Transaction,
  type: string,
  actorId: string,
  payload: unknown,
): Promise<NotifiedChange> {
  switch (type) {
    case 'issue.assigneeChanged': {
      const { from, to } = ISSUE_ACTIVITY_PAYLOADS['issue.assigneeChanged'].parse(payload);
      return { type, actorId, assigneeId: to, previousAssigneeId: from };
    }
    case 'issue.commented':
    case 'issue.commentEdited':
      return {
        type,
        actorId,
        mentioned: ISSUE_ACTIVITY_PAYLOADS[type].parse(payload).mentioned,
      };
    case 'issue.statusChanged': {
      const { to } = ISSUE_ACTIVITY_PAYLOADS[type].parse(payload);
      const [status] = await tx
        .select({ notifies: statuses.notifies })
        .from(statuses)
        .where(eq(statuses.id, to.id));
      return { type, actorId, notifies: status?.notifies ?? false };
    }
    case 'issue.duplicateChanged':
      return { type, actorId };
    default:
      return { type: 'other', actorId };
  }
}
