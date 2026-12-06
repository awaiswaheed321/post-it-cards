import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { notifyNewNote, notifyNewComment } from '../lib/notify';

const fetchMock = vi.fn();

function sentBody(): Record<string, any> {
  return JSON.parse(fetchMock.mock.calls[0][1].body);
}

beforeEach(() => {
  fetchMock.mockReset().mockResolvedValue({ ok: true, status: 200, text: async () => 'OK' });
  vi.stubGlobal('fetch', fetchMock);
  vi.stubEnv('NEXT_PUBLIC_EMAILJS_SERVICE_ID', 'svc');
  vi.stubEnv('NEXT_PUBLIC_EMAILJS_TEMPLATE_ID', 'tpl_note');
  vi.stubEnv('NEXT_PUBLIC_EMAILJS_COMMENT_TEMPLATE_ID', 'tpl_comment');
  vi.stubEnv('NEXT_PUBLIC_EMAILJS_PUBLIC_KEY', 'pk');
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('notifyNewNote', () => {
  it('sends the note template with the same params as before', async () => {
    await notifyNewNote('t@x.com', 'Them', 'Me');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe('https://api.emailjs.com/api/v1.0/email/send');
    expect(sentBody()).toEqual({
      service_id: 'svc',
      template_id: 'tpl_note',
      user_id: 'pk',
      template_params: {
        to_email: 't@x.com',
        to_name: 'Them',
        from_name: 'Me',
        app_url: 'https://postcards.awaiswaheed.net',
      },
    });
  });

  it('does not depend on the comment template being configured', async () => {
    vi.stubEnv('NEXT_PUBLIC_EMAILJS_COMMENT_TEMPLATE_ID', '');
    await notifyNewNote('t@x.com', 'Them', 'Me');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('no-ops without config or recipient', async () => {
    await notifyNewNote('', 'Them', 'Me');
    vi.stubEnv('NEXT_PUBLIC_EMAILJS_TEMPLATE_ID', '');
    await notifyNewNote('t@x.com', 'Them', 'Me');
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('notifyNewComment', () => {
  it('sends the comment template, without any comment text', async () => {
    await notifyNewComment('t@x.com', 'Them', 'Me', true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(sentBody()).toEqual({
      service_id: 'svc',
      template_id: 'tpl_comment',
      user_id: 'pk',
      template_params: {
        to_email: 't@x.com',
        to_name: 'Them',
        from_name: 'Me',
        note_owner: 'your',
        app_url: 'https://postcards.awaiswaheed.net',
      },
    });
  });

  it('says "their" when the comment is on the commenter\'s own note', async () => {
    await notifyNewComment('t@x.com', 'Them', 'Me', false);
    expect(sentBody().template_params.note_owner).toBe('their');
  });

  it('no-ops (never falls back to the note template) when the comment template is unset', async () => {
    vi.stubEnv('NEXT_PUBLIC_EMAILJS_COMMENT_TEMPLATE_ID', '');
    await notifyNewComment('t@x.com', 'Them', 'Me', true);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('no-ops without a recipient', async () => {
    await notifyNewComment('', 'Them', 'Me', true);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('swallows network failures so posting a comment never breaks', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    fetchMock.mockRejectedValueOnce(new Error('offline'));
    await expect(notifyNewComment('t@x.com', 'Them', 'Me', true)).resolves.toBeUndefined();
    fetchMock.mockResolvedValueOnce({ ok: false, status: 400, text: async () => 'bad' });
    await expect(notifyNewComment('t@x.com', 'Them', 'Me', true)).resolves.toBeUndefined();
  });
});
