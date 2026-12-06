import {
    buildEmailBody,
    buildEmailFieldGroup,
    buildEmailNote,
    buildEmailSection,
    escapeHtml,
} from './email-template.util';

describe('email-template util', () => {
    it('escapes special HTML characters', () => {
        expect(escapeHtml(`<tag> "quote" 'apostrophe' &`)).toBe(
            '&lt;tag&gt; &quot;quote&quot; &#039;apostrophe&#039; &amp;',
        );
    });

    it('builds escaped field groups and sections', () => {
        const group = buildEmailFieldGroup([
            { label: 'Nome', value: '<Jane>' },
            { label: 'Email', value: 'jane&john@example.com' },
        ]);
        const section = buildEmailSection('Motivo', `I <3 "tattoo"`);
        const note = buildEmailNote(`Use & review`);

        expect(group).toContain('<strong>Nome:</strong> &lt;Jane&gt;');
        expect(group).toContain('jane&amp;john@example.com');
        expect(group).toContain('<br />');
        expect(section).toContain('<strong>Motivo:</strong><br />I &lt;3 &quot;tattoo&quot;');
        expect(note).toContain('Use &amp; review');
    });

    it('builds a complete body with escaped intro content', () => {
        const body = buildEmailBody('Olá <Artist>', 'Novo pedido & prioridade', [
            '<p>Block A</p>',
            '<p>Block B</p>',
        ]);

        expect(body).toContain('Olá &lt;Artist&gt;');
        expect(body).toContain('Novo pedido &amp; prioridade');
        expect(body).toContain('<p>Block A</p>');
        expect(body).toContain('<p>Block B</p>');
    });
});
