/**
 * QA pass 3, T-5: removing someone from a chat also takes the chat's room out of their saved Socket.IO sessions,
 * so a connection that recovers within 2 minutes does not rejoin it or get its messages replayed.
 */
import { dropRoomFromSavedSessions, type SavedSession } from '../socket';

describe('dropRoomFromSavedSessions', () => {
  it('removes the room only from the removed user\'s saved sessions', () => {
    const sessions = new Map<string, SavedSession>([
      ['a', { rooms: ['user:bob', 'conv:1', 'conv:2'], data: { userId: 'bob' } }],
      ['b', { rooms: ['user:bob', 'conv:1'], data: { userId: 'bob' } }],
      ['c', { rooms: ['user:ann', 'conv:1'], data: { userId: 'ann' } }],
      ['d', { rooms: ['conv:1'] }],
    ]);
    expect(dropRoomFromSavedSessions(sessions, 'bob', 'conv:1')).toBe(2);
    expect(sessions.get('a')!.rooms).toEqual(['user:bob', 'conv:2']);
    expect(sessions.get('b')!.rooms).toEqual(['user:bob']);
    expect(sessions.get('c')!.rooms).toEqual(['user:ann', 'conv:1']);
    expect(sessions.get('d')!.rooms).toEqual(['conv:1']);
  });

  it('changes nothing when the user has no saved session with that room', () => {
    const sessions = new Map<string, SavedSession>([['a', { rooms: ['conv:2'], data: { userId: 'bob' } }]]);
    expect(dropRoomFromSavedSessions(sessions, 'bob', 'conv:1')).toBe(0);
  });
});
