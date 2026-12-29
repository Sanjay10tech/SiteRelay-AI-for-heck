import { memo } from 'react'

// A construction yard drawn in layers. The trolley, cable and load move together.
const times = (n, fn) => Array.from({ length: n }, (_, i) => fn(i))
const ink = '#212325'

function Frame({ x, y, floors, w = 207, cols = 4 }) {
  return (
    <g transform={'translate(' + x + ' ' + y + ')'}>
      <path d={'M0 0H' + w + 'V' + floors * 38 + 'H0Z'} fill="#9b6125" opacity=".23" />
      {times(cols + 1, (i) => (
        <g key={i} transform={'translate(' + (i * (w - 10)) / cols + ' 0)'}>
          <path d={'M0 0v' + floors * 38 + 'h10V0Z'} fill="#27292a" />
          <path d={'M0 0v' + floors * 38 + 'h2V0Z'} fill="#a47132" />
          <path d="M1 2v-13m3 13v-17m4 17v-14" stroke={ink} strokeWidth="1.3" />
        </g>
      ))}
      {times(floors, (i) => (
        <g key={i} transform={'translate(0 ' + i * 38 + ')'}>
          <rect x="-4" width={w + 8} height="7" fill={ink} />
          <path d={'M-4 1h' + (w + 6)} stroke="#494031" strokeWidth="1.6" />
          <path
            d={'M-3 0v-10h' + (w + 6) + 'v10M-3 -5h' + (w + 6)}
            fill="none"
            stroke={ink}
            strokeWidth=".8"
          />
          {times(7, (k) => (
            <path key={k} d={'M' + (w * k) / 7 + ' 0v-10'} stroke={ink} strokeWidth="1.25" />
          ))}
          {i % 3 === 0 && (
            <path
              d={'M10 7l' + (w - 11) / cols + ' 31m0 -31L10 38'}
              stroke={ink}
              strokeWidth="1.8"
              fill="none"
            />
          )}
        </g>
      ))}
    </g>
  )
}
function Crane() {
  return (
    <g stroke={ink} fill={ink} strokeLinejoin="round">
      <path d="M482 86V456M503 86V456" strokeWidth="5" />
      {times(15, (i) => (
        <path
          key={i}
          d={'M482 ' + (94 + i * 25) + 'h21l-21 25h21l-21 -25'}
          strokeWidth="2.3"
          fill="none"
        />
      ))}
      <path d="M485 61L500 8 506 61Z" fill="none" strokeWidth="4" />
      <path
        d="M135 65L501 9 636 62M280 65L501 12 556 64M490 45L503 36 494 33 502 26"
        fill="none"
        strokeWidth="2"
      />
      <path d="M86 64H651V78H86ZM87 77V64" strokeWidth="3" fill="none" />
      {times(24, (i) => (
        <path key={i} d={'M' + (87 + i * 23.4) + ' 77l12 -13 11.4 13'} fill="none" strokeWidth="2.2" />
      ))}
      <path d="M466 78h55v13h-55zM599 79h47v34h-47zM521 55h42v23h-42zM568 68h29v10h-29z" />
      <g stroke="#e8aa31" strokeWidth="1">
        <path d="M610 83v26m12 -26v26m12 -26v26" />
      </g>
      <path d="M453 78h24v27h-31v-18z" />
      <path d="M455 82h8v13h-12v-6zM466 82h7v13h-7z" fill="#ffc333" />
      <path
        d="M509 54V45h141v17M511 49h138M519 46v14m24 -14v11m23 -11v17m22 -17v17m23 -17v17m24 -17v17"
        fill="none"
        strokeWidth="1.3"
      />
      <circle cx="500" cy="6" r="3.5" className="yard-beacon" fill="#fff6b2" />
      <g className="yard-trolley">
        <rect x="287" y="73" width="27" height="11" rx="2" />
        <path className="yard-line" d="M297 83v107m7 -107v107" strokeWidth="1.5" />
        <g className="yard-load">
          <path d="M293 188h15l-3 11h-9zm7 10v5q7 7 7 -1" fill={ink} strokeWidth="2" />
          <path d="M250 242l52 -37 48 37" fill="none" strokeWidth="1.7" />
          <path d="M228 241h146v4H228zm0 11h146v3H228zM232 245h138v7H232z" />
          <path d="M233 247h136" stroke="#b78133" />
        </g>
      </g>
    </g>
  )
}
function Truck() {
  return (
    <g className="yard-truck" stroke={ink} fill={ink}>
      <path d="M3 380h93v8H3zM76 352h21l13 16v16H76ZM4 376l-4 -28h70l-5 28Z" />
      <path d="M6 353l3 17h52l4 -17Zm77 4h12l8 11H83Z" fill="#e5a52b" />
      {times(5, (i) => (
        <path key={i} d={'M' + (13 + i * 11) + ' 354l2 15'} fill="none" strokeWidth="2" />
      ))}
      <path d="M2 348l21 -8 20 4 10 -3 16 7Z" />
      {[15, 36, 92].map((x) => (
        <g key={x}>
          <circle cx={x} cy="386" r="10" />
          <circle cx={x} cy="386" r="4" fill="#f7b534" />
        </g>
      ))}
      <path d="M105 376h6v4h-6Z" fill="white" />
    </g>
  )
}
export const Yard = memo(function Yard() {
  return (
    <svg
      className="yard-art"
      aria-hidden="true"
      viewBox="0 0 720 439"
      preserveAspectRatio="xMidYMax meet"
    >
      <defs>
        <linearGradient id="sunset" x2="0" y2="1">
          <stop stopColor="#ffc63d" stopOpacity="0" />
          <stop offset=".79" stopColor="#ffe392" />
          <stop offset="1" stopColor="#ebad37" />
        </linearGradient>
        <pattern id="yardWindows" width="12" height="15" patternUnits="userSpaceOnUse">
          <rect width="5" height="8" x="3" y="4" fill="#fcd675" opacity=".48" />
        </pattern>
      </defs>
      <rect width="720" height="439" fill="url(#sunset)" />
      <circle cx="161" cy="204" r="92" fill="#fff3bb" />
      <g fill="#fff1b6" className="yard-haze" opacity=".62">
        <path d="M26 163l41 -3 34 1 45 -7 29 3 39 -2 50 8zm358 -37 36 -3 24 -6 22 6 17 3zM-30 222l38 -3 40 -7 46 10z" />
      </g>
      <g className="yard-birds" stroke="#80572a" strokeWidth="1.8" fill="none">
        <path d="M44 100q9 -1 12 5 3 -5 12 -4m5 -14q5 0 9 4 3 -4 10 -4m-6 31q5 -1 7 3 4 -4 10 -4" />
      </g>
      {times(2, (j) => (
        <g key={j} opacity={j ? 0.54 : 0.32}>
          {times(24, (i) => {
            const x = i * 34 - 15,
              y = 190 + Math.cos(i * 27.7 + j * 11) * 52 + j * 56 + (i < 7 ? 62 : 0)
            return (
              <g key={i}>
                <path
                  d={'M' + x + ' 397V' + y + 'h6v-6h11v6h23V397Z'}
                  fill={j ? '#79522d' : '#ce8b25'}
                />
                <rect x={x} y={y + 2} width="28" height={398 - y} fill="url(#yardWindows)" />
              </g>
            )
          })}
        </g>
      ))}
      <g transform="translate(295 182) scale(-.46 .46)" opacity=".5">
        <Crane />
      </g>
      <Crane />
      <Frame x={-48} y={257} floors={5} w={252} cols={5} />
      <Frame x={522} y={165} floors={7} w={241} cols={5} />
      <Frame x={375} y={300} floors={4} w={150} cols={3} />
      <path d="M0 367h721v21H0z" fill="#66502e" />
      {times(74, (i) => (
        <path d={'M' + i * 10 + ' 368v18'} key={i} stroke="#322e26" strokeWidth="3" />
      ))}
      <path fill="#df9f30" d="M0 383h720v15H0z" />
      <Truck />
      <path fill={ink} d="M0 396h720v44H0z" />
      {times(21, (i) => (
        <rect key={i} x={i * 36} width="21" height="2" y="411" fill="#ffcf56" opacity=".45" />
      ))}
      <g fill={ink}>
        <path d="M0 393l33 -17 40 10 16 -6 60 17H0zm523 2 33 -10 19 -5 23 7 21 -9 17 -1 26 -16 60 13v30H510Z" />
      </g>
    </svg>
  )
})
