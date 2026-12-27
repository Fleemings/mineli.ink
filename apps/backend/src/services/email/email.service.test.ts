import { setRuntimeEnv } from '../../config';
import { ResendEmailService } from './email.service';

describe('ResendEmailService', () => {
    const fetchMock = jest.fn();

    beforeEach(() => {
        fetchMock.mockReset();
        (global as any).fetch = fetchMock;
        setRuntimeEnv({ RESEND_API_KEY: '', RESEND_FROM_EMAIL: '' });
    });
    afterEach(() => setRuntimeEnv(null));

    it('throws when API key is missing', async () => {
        const service = new ResendEmailService(undefined, 'hello@dev.minelisilva.com');

        await expect(
            service.send({
                to: 'artist@example.com',
                subject: 'Test',
                html: '<p>Hello</p>',
            }),
        ).rejects.toThrow('Email provider is not configured.');
    });

    it('sends payload with attachments and reply-to when configured', async () => {
        fetchMock.mockResolvedValue({
            ok: true,
        });

        const service = new ResendEmailService('api-key', 'hello@dev.minelisilva.com');
        await service.send({
            to: 'artist@example.com',
            subject: 'Novo pedido',
            html: '<p>Body</p>',
            replyTo: 'client@example.com',
            attachments: [
                {
                    filename: 'ref.jpg',
                    content: 'YmFzZTY0',
                    contentType: 'image/jpeg',
                },
            ],
        });

        expect(fetchMock).toHaveBeenCalledTimes(1);
        const [url, options] = fetchMock.mock.calls[0];
        expect(url).toBe('https://api.resend.com/emails');
        expect(options.method).toBe('POST');
        expect(options.headers.Authorization).toBe('Bearer api-key');

        const parsed = JSON.parse(options.body);
        expect(parsed.from).toBe('hello@dev.minelisilva.com');
        expect(parsed.to).toBe('artist@example.com');
        expect(parsed.reply_to).toBe('client@example.com');
        expect(parsed.attachments).toEqual([
            {
                filename: 'ref.jpg',
                content: 'YmFzZTY0',
                content_type: 'image/jpeg',
            },
        ]);
    });

    it.each([undefined, '', '   '])(
        'refuses a missing sender: %s', async (sender) => {
            const service = new ResendEmailService('api-key', sender);
            await expect(service.send({ to: 'artist@example.com', subject: 'Test', html: 'Hello' }))
                .rejects.toMatchObject({ code: 'not_configured' });
            expect(fetchMock).not.toHaveBeenCalled();
        },
    );

    it('retains a safe provider code and status without echoing provider content', async () => {
        fetchMock.mockResolvedValue({
            ok: false,
            status: 401,
            json: async () => ({ name: 'invalid_api_key', message: 'secret from provider' }),
        });

        const service = new ResendEmailService('api-key', 'hello@dev.minelisilva.com');

        await expect(
            service.send({
                to: 'artist@example.com',
                subject: 'Test',
                html: '<p>Hello</p>',
            }),
        ).rejects.toMatchObject({ status: 401, code: 'invalid_api_key', message: expect.not.stringContaining('secret') });
    });

    it('reads runtime credentials at send time', async () => {
        const service = new ResendEmailService();
        setRuntimeEnv({ RESEND_API_KEY: 'runtime-key', RESEND_FROM_EMAIL: 'hello@minelisilva.com' });
        fetchMock.mockResolvedValue({ ok: true });
        await service.send({ to: 'artist@example.com', subject: 'Test', html: 'Hello' });
        expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe('Bearer runtime-key');
        expect(JSON.parse(fetchMock.mock.calls[0][1].body).from).toBe('hello@minelisilva.com');
    });

    it('retains the HTTP status when the provider error body cannot be read', async () => {
        fetchMock.mockResolvedValue({ ok: false, status: 503, json: async () => { throw new Error('unreadable'); } });
        const service = new ResendEmailService('api-key', 'hello@dev.minelisilva.com');
        await expect(service.send({ to: 'artist@example.com', subject: 'Test', html: 'Hello' }))
            .rejects.toMatchObject({ status: 503, code: 'provider_rejected' });
    });
});
