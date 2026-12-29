export function MaterialIcon({ kind }) {
  const bars = kind === 'steel' || kind === 'pipe'
  const bricks = kind === 'brick'
  return (
    <span className={'material-icon ' + kind} aria-hidden="true">
      <svg
        viewBox="0 0 44 44"
        width="38"
        height="38"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {bars ? (
          [
            [13, 33],
            [21, 36],
            [29, 32],
            [17, 26],
            [25, 28],
            [22, 20],
          ].map(([x, y], i) => (
            <g transform={`translate(${x - 4} ${y - 2})`} key={i}>
              <path
                d="M-3-3L12-13C16-16 21-10 17-7L3 3Z"
                stroke="#475861"
                strokeWidth=".6"
                fill={kind === 'pipe' ? '#c2cfd4' : '#83929c'}
              />
              <path d="M0-3L14-12" stroke="#dbe2e5" strokeWidth="1.3" />
              <circle
                r="3.8"
                fill={kind === 'pipe' ? '#647984' : '#495962'}
                stroke="#cbd6db"
                strokeWidth="1.1"
              />
              {kind === 'steel' && (
                <path d="M13-4l-3-5m-1 7L6-7M6 0L3-5" stroke="#505d61" strokeWidth=".6" />
              )}
            </g>
          ))
        ) : kind === 'cement' ? (
          [0, 1, 2].map((i) => (
            <g key={i} transform={`translate(${i % 2 ? 1 : -1},${-i * 8})`}>
              <path d="M6 28L29 24L39 28L38 34L15 39L6 35Z" fill="#c3a276" stroke="#90724e" />
              <path d="M6 28L29 23L39 28L15 33Z" fill="#e5cd9a" stroke="#927855" />
              <path d="M16 26l10 5v5l-4 1v-5l-10-5Z" fill="#b85d39" />
            </g>
          ))
        ) : kind === 'sand' ? (
          <path d="M3 32q6-4 9-11l8-9q3-4 8 5l13 14q-19 8-38 1Z" fill="#c6a76d" stroke="#a38b58" />
        ) : (
          [0, 1, 2].map((i) => (
            <g
              key={i}
              transform={`translate(0 ${-i * 6})`}
              stroke={bricks ? '#924329' : '#88755c'}
              strokeWidth=".8"
            >
              <path d="M4 26L22 18L40 26V32L22 40L4 32Z" fill={bricks ? '#be6342' : '#b6a082'} />
              <path d="M4 26L22 18L40 26L22 34Z" fill={bricks ? '#eb9673' : '#e9d7bb'} />
              <path d="M22 34v6" />
              {bricks && <path d="M13 36v-6l18-8M31 36v-6l-18-8" />}
            </g>
          ))
        )}
      </svg>
    </span>
  )
}
