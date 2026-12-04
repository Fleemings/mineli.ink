import { ResendEmailService } from './email.service';

describe('ResendEmailService', () => {
    const fetchMock = jest.fn();

    beforeEach(() => {
        fetchMock.mockReset();
        (global as any).fetch = fetchMock;
    });

    it('throws when API key is missing', async () => {
        const service = new ResendEmailService(undefined, 'sender@example.com');

        await expect(
            service.send({
                to: 'artist@example.com',
                subject: 'Test',
                html: '<p>Hello</p>',
            }),
        ).rejects.toThrow('Resend is not configured. Set RESEND_API_KEY.');
    });

    it('sends payload with attachments and reply-to when configured', async () => {
        fetchMock.mockResolvedValue({
            ok: true,
        });

        const service = new ResendEmailService('api-key', 'sender@example.com');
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
        expect(parsed.from).toBe('sender@example.com');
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

    it('throws with provider details when the request fails', async () => {
        fetchMock.mockResolvedValue({
            ok: false,
            status: 401,
            text: async () => 'unauthorized',
        });

        const service = new ResendEmailService('api-key', 'sender@example.com');

        await expect(
            service.send({
                to: 'artist@example.com',
                subject: 'Test',
                html: '<p>Hello</p>',
            }),
        ).rejects.toThrow('Resend request failed (401): unauthorized');
    });
});
