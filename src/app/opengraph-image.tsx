import { ImageResponse } from 'next/og'

export const alt = 'PostPilot: social content planning with client approvals'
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
          'radial-gradient(55% 60% at 85% 10%, rgba(49,86,245,0.55), transparent 70%), #0c0c0e',
        color: '#fafafa',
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
            borderRadius: 16,
            background: '#3156F5',
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'flex-end',
            padding: 8,
          }}
        >
          <div
            style={{
              width: 14,
              height: 14,
              borderRadius: 7,
              background: '#FFB020',
              display: 'flex',
            }}
          />
        </div>
        PostPilot
      </div>
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          fontSize: 80,
          fontWeight: 700,
          lineHeight: 1.02,
          letterSpacing: -2,
        }}
      >
        <div>Plan content with clients,</div>
        <div style={{ color: '#93b0ff' }}>not around them.</div>
      </div>
      <div style={{ fontSize: 28, color: '#a1a1aa' }}>
        Content calendar · realistic previews · no-login client approvals
      </div>
    </div>,
    size,
  )
}
