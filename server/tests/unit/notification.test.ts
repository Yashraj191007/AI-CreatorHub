import { describe, it, expect } from 'vitest';
import {
  createNotificationItem,
  dedupeNotifications,
} from '../../../src/context/NotificationContext.js';
import { ErrorBoundary } from '../../../src/components/ErrorBoundary.js';

describe('Global Notification System & Error Boundary', () => {
  it('should create notifications with the correct type and sanitized message', () => {
    const success = createNotificationItem(
      { type: 'success', message: 'Your content was saved successfully.' },
      'n1'
    );
    expect(success).toEqual({
      id: 'n1',
      type: 'success',
      title: undefined,
      message: 'Your content was saved successfully.',
    });

    const sanitizedError = createNotificationItem(
      {
        type: 'error',
        title: 'MongoServerError',
        message: 'E11000 duplicate key error collection: test.users index: username_1',
      },
      'n2'
    );
    expect(sanitizedError.type).toBe('error');
    expect(sanitizedError.message).toBe('Something went wrong. Please try again.');
    expect(sanitizedError.message).not.toContain('E11000');
  });

  it('should deduplicate repeated active notifications with the same type and message', () => {
    const first = createNotificationItem(
      { type: 'warning', message: 'Please enter a post title or topic first.' },
      'n1'
    );
    const duplicate = createNotificationItem(
      { type: 'warning', message: 'Please enter a post title or topic first.' },
      'n2'
    );
    const info = createNotificationItem(
      { type: 'info', message: 'Your content is being generated.' },
      'n3'
    );

    const res1 = dedupeNotifications([], first);
    expect(res1.added).toBe(true);
    expect(res1.items).toHaveLength(1);

    const res2 = dedupeNotifications(res1.items, duplicate);
    expect(res2.added).toBe(false);
    expect(res2.items).toHaveLength(1);

    const res3 = dedupeNotifications(res2.items, info);
    expect(res3.added).toBe(true);
    expect(res3.items).toHaveLength(2);
  });

  it('should transition ErrorBoundary to fallback state on render error and render safe recovery UI', () => {
    expect(ErrorBoundary.getDerivedStateFromError()).toEqual({ hasError: true });

    const boundary = new ErrorBoundary({ children: null });
    boundary.state = { hasError: true };
    const tree = JSON.stringify(boundary.render());

    expect(tree).toContain('Something went wrong');
    expect(tree).toContain('Retry');
    expect(tree).toContain('Return to Dashboard');
    expect(tree).not.toContain('TypeError');
    expect(tree).not.toContain('stack');
  });
});
