import { ImageResponse } from 'next/og'

export const alt = 'Reconly: invoice and bank reconciliation for bookkeepers'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

export default function OpenGraphImage() {
  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: 72,
        background:
          'radial-gradient(55% 60% at 85% 10%, rgba(24,152,122,0.45), transparent 70%), #0b1120',
        color: '#f8fafc',
        fontFamily: 'sans-serif',
      }}
    >
      <div
        style={{ display: 'flex', alignItems: 'center', gap: 16, fontSize: 34, fontWeight: 700 }}
      >
        <div
          style={{
            width: 56,
            height: 56,
            borderRadius: 14,
            background: '#0e7c66',
            display: 'flex',
          }}
        />
        Reconly
      </div>
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          fontSize: 78,
          fontWeight: 700,
          lineHeight: 1.04,
          letterSpacing: -2,
        }}
      >
        <div>Reconcile in minutes.</div>
        <div style={{ color: '#73d0b3' }}>Review only exceptions.</div>
      </div>
      <div style={{ fontSize: 28, color: '#94a3b8' }}>
        Invoice ↔ bank matching · duplicates · partial payments · every client
      </div>
    </div>,
    size,
  )
}
