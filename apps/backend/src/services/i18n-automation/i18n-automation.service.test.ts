const dispatchTokenMock = jest.fn();
const eventTypeMock = jest.fn();

jest.mock('../../config', () => ({
    config: {
        github: {
            get dispatchToken() {
                return dispatchTokenMock();
            },
            get repository() {
                return 'Fleemings/mineli.ink';
            },
            get dispatchEventType() {
                return eventTypeMock();
            },
        },
    },
}));

import { I18nAutomationService } from './i18n-automation.service';

describe('I18nAutomationService', () => {
    beforeEach(() => {
        dispatchTokenMock.mockReset();
        eventTypeMock.mockReset();
        eventTypeMock.mockReturnValue('i18n_term_created');
        jest.restoreAllMocks();
    });

    it('dispatches repository event successfully', async () => {
        dispatchTokenMock.mockReturnValue('token-1');
        const fetchMock = jest.spyOn(globalThis, 'fetch' as any).mockResolvedValue({
            status: 204,
        } as Response);

        await expect(new I18nAutomationService().triggerTermCreated({
            entityType: 'sub-category',
            value: 'Botanica',
            sourceLocale: 'pt-BR',
        })).resolves.toBeUndefined();

        expect(fetchMock).toHaveBeenCalledWith(
            'https://api.github.com/repos/Fleemings/mineli.ink/dispatches',
            expect.objectContaining({
                method: 'POST',
                headers: expect.objectContaining({
                    authorization: 'Bearer token-1',
                }),
            }),
        );
    });

    it('throws when dispatch integration is not configured', async () => {
        dispatchTokenMock.mockReturnValue(undefined);

        await expect(new I18nAutomationService().triggerTermCreated({
            entityType: 'category',
            value: 'Minimalista',
            sourceLocale: 'pt-BR',
        })).rejects.toMatchObject({
            statusCode: 503,
            message: 'Translation automation is unavailable.',
            code: 'I18N_AUTOMATION_NOT_CONFIGURED',
        });
    });

    it('throws when GitHub dispatch returns a non-204 status', async () => {
        dispatchTokenMock.mockReturnValue('token-1');
        jest.spyOn(globalThis, 'fetch' as any).mockResolvedValue({
            status: 422,
            text: async () => '{"message":"unprocessable"}',
        } as Response);

        await expect(new I18nAutomationService().triggerTermCreated({
            entityType: 'sub-category',
            value: 'Oceano',
            sourceLocale: 'pt-BR',
        })).rejects.toMatchObject({
            statusCode: 503,
            message: 'Failed to trigger i18n automation workflow.',
        });
    });
});
