/**
 * Small, dependency-free helpers for composing the plain HTML notification emails
 * sent from the backend (booking requests, flash requests, etc). Centralised here so
 * every service builds emails with the same escaping/layout rules instead of each
 * re-implementing (and potentially mis-implementing) HTML escaping.
 */

export function escapeHtml(value: string): string {
    return value
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;')
        .replaceAll("'", '&#039;');
}

/** Renders a single `Label: value` line (used inside {@link buildEmailFieldGroup}). */
function buildEmailFieldLine(label: string, value: string): string {
    return `<strong>${escapeHtml(label)}:</strong> ${escapeHtml(value)}`;
}

/**
 * A tight cluster of short `Label: value` lines (e.g. name/email/placement/size/
 * availability) rendered as a single paragraph with line breaks between them —
 * mirrors how these fields read in a plain-text email.
 */
export function buildEmailFieldGroup(fields: ReadonlyArray<{ label: string; value: string }>): string {
    const lines = fields.map(({ label, value }) => buildEmailFieldLine(label, value));
    return `<p style="margin:0 0 20px;line-height:1.5">${lines.join('<br />')}</p>`;
}

/**
 * A labelled block whose value reads on its own line below the label — used for
 * longer free-text answers or file-attachment summaries (e.g. "Ideia / motivo:",
 * "Imagens de referência:").
 */
export function buildEmailSection(label: string, value: string): string {
    return `<p style="margin:0 0 20px;line-height:1.5"><strong>${escapeHtml(label)}:</strong><br />${escapeHtml(value)}</p>`;
}

/** A standalone closing remark, e.g. pointing out that files are attached to the email. */
export function buildEmailNote(value: string): string {
    return `<p style="margin:0;line-height:1.5">${escapeHtml(value)}</p>`;
}

/**
 * Introductory greeting + paragraph style email body (no table/heading), used when the
 * email should read as a direct notification — e.g. booking and flash requests.
 */
export function buildEmailBody(greeting: string, intro: string, blocks: string[]): string {
    return `
      <div style="font-family:Arial,sans-serif;color:#222;max-width:760px">
        <p style="margin:0 0 16px;line-height:1.5">${escapeHtml(greeting)}</p>
        <p style="margin:0 0 20px;line-height:1.5">${escapeHtml(intro)}</p>
        ${blocks.join('\n        ')}
      </div>
    `;
}
