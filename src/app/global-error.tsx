'use client';

export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="hi-Latn">
      <body style={{ fontFamily: 'system-ui, sans-serif', padding: 24 }}>
        <h1>Kuch gadbad ho gayi</h1>
        <p>
          Please page reload karo. Agar payment kiya tha to woh safe hai — confirmation email/WhatsApp pe
          aayega.
        </p>
        <button
          type="button"
          onClick={reset}
          style={{
            padding: '12px 18px',
            borderRadius: 10,
            border: 0,
            background: '#fdb800',
            fontWeight: 700,
          }}
        >
          Dobara try karo
        </button>
      </body>
    </html>
  );
}
