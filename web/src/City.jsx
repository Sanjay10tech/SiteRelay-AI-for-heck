// Schematic only. Paths and buildings are fitted to the view, never GPS coordinates.
import { memo, useId } from 'react'

const seq = (n) => Array.from({ length: n }, (_, i) => i)
const p = (x, y, z = 0) => [x - y, (x + y) * 0.48 - z]
const coords = (corners) => corners.map((c) => p(...c).join(',')).join(' ')
const stone = ['#fffef4', '#d1cfc3', '#abaea8']
const milk = ['#fffefa', '#f1eee1', '#c9c9bc']
const glass = ['#98a5a1', '#738684', '#435c61']
const asphalt = ['#818684', '#767b79', '#4d5757']
const gold = ['#ffe176', '#f4b934', '#ca8318']
const clay = ['#db9560', '#c67c42', '#ab5d32']
const wood = ['#ceb393', '#ac8c68', '#7e654c']

function Box({ x = 0, y = 0, z = 0, w, d, h, paint = stone }) {
  const [lid, sun, shade] = paint
  const a = [x, y, z + h],
    b = [x + w, y, z + h],
    c = [x + w, y + d, z + h],
    e = [x, y + d, z + h]
  return (
    <g strokeWidth=".4" strokeLinejoin="round">
      <polygon points={coords([e, c, [x + w, y + d, z], [x, y + d, z]])} fill={sun} stroke={sun} />
      <polygon points={coords([b, c, [x + w, y + d, z], [x + w, y, z]])} fill={shade} stroke={shade} />
      <polygon points={coords([a, b, c, e])} fill={lid} stroke={lid} />
    </g>
  )
}

function Building({ x = 0, y = 0, w = 24, d = 19, floors = 5, style = 'office' }) {
  const bare = style === 'frame',
    home = style === 'home'
  const story = home ? 8 : 7.5
  return (
    <g transform={`translate(${x} ${y})`}>
      <path
        d={`M${-d} ${0.48 * d}l${w} ${w * 0.48}L${w + 18} ${0.48 * w - 5}l-19 -14z`}
        fill="#394638"
        opacity=".19"
      />
      {seq(floors).map((i) => (
        <g key={i}>
          <Box x={1} y={1} w={w - 2} d={d - 2} h={story} z={i * story} paint={bare ? asphalt : glass} />
          {seq(Math.floor(w / 5)).map((j) => (
            <Box
              key={j}
              x={j * 5}
              y={d - 1.3}
              z={i * story}
              h={story}
              w={home ? 2.4 : 1.05}
              d={1.1}
              paint={milk}
            />
          ))}
          {seq(Math.floor(d / 5)).map((j) => (
            <Box
              key={j}
              y={j * 5}
              x={w - 1.3}
              z={i * story}
              h={story}
              w={1.1}
              d={home ? 2.3 : 1.05}
              paint={stone}
            />
          ))}
          <Box
            x={-0.5}
            y={-0.5}
            w={w + 1}
            d={d + 1}
            z={(i + 1) * story - 1.65}
            h={1.65}
            paint={i === 1 && !bare ? gold : milk}
          />
          {home && <Box x={3} y={d} w={w / 2} d={2} h={1.4} z={i * story + 2.6} paint={stone} />}
        </g>
      ))}
      {bare ? (
        seq(4).map((i) =>
          seq(3).map((j) => (
            <Box
              key={i * 3 + j}
              x={1 + (i * (w - 3)) / 3}
              y={1 + (j * (d - 3)) / 2}
              w={1}
              d={1}
              h={5}
              z={floors * story}
              paint={wood}
            />
          )),
        )
      ) : (
        <>
          <Box x={2} y={2} z={floors * story} w={w - 4} d={d - 4} h={0.5} paint={stone} />
          <Box x={5} y={4} z={floors * story + 0.5} w={8} d={6} h={3} />
          <Box x={5} y={12} z={floors * story + 0.5} w={4} d={3} h={2} paint={asphalt} />
        </>
      )}
    </g>
  )
}
function Crane({ x, y }) {
  return (
    <g
      transform={`translate(${x} ${y})`}
      fill="none"
      stroke="#b7760a"
      strokeWidth="1.3"
      strokeLinejoin="round"
    >
      <path d="M-3 4V-68h6V4" fill="#efae20" />
      {seq(9).map((i) => (
        <path key={i} d={`M-3 ${3 - i * 8}l6-8h-6`} stroke="#ffdf74" strokeWidth="1.6" />
      ))}
      <path d="M-24 -58L0 -83L48 -76M-4 -66L0 -83L4 -68" stroke="#9c792b" strokeWidth="1" />
      <g transform="rotate(-10 0 -65)">
        <path d="M-29 -69H56L53 -64H-29Z" fill="#ffc330" />
        {seq(10).map((i) => (
          <path key={i} d={`M${-28 + i * 8} -64l4-5 4 5`} stroke="#ffe694" strokeWidth="1.2" />
        ))}
        <rect x="-29" y="-64" width="10" height="6" fill="#514f4b" stroke="none" />
      </g>
      <path d="M37 -70v26l2 2 2-3v-26M39-43v5" stroke="#675d46" strokeWidth=".9" />
      <rect x="36" y="-41" width="6" height="4" rx=".7" fill="#ffbf19" />
      <rect x="3" y="-65" width="8" height="8" fill="#ffbd20" />
      <path d="M5 -63h5v4H5z" fill="#374346" stroke="none" />
    </g>
  )
}

function Trees({ at, treeId }) {
  return at.map(([x, y, s], i) => (
    <use key={i} href={'#' + treeId} transform={`translate(${x} ${y}) scale(${s || 1})`} />
  ))
}

function Tree({ id }) {
  return (
    <g id={id}>
      <ellipse cx="4" cy="0" rx="7" ry="2.5" fill="#425541" opacity=".18" />
      <path d="M0 1v-8" stroke="#795837" strokeWidth="1.3" />
      <path d="M0-2Q-7-3-4-9Q-2-16 2-13Q7-9 5-5Q3-2 0-2" fill="#64835a" />
      <ellipse cx="-1" cy="-8.8" rx="3.6" ry="4.7" fill="#8da957" />
      <ellipse cx="-2" cy="-10.7" rx="2" ry="2.3" fill="#adbf6e" />
    </g>
  )
}
export const Landmark = memo(function Landmark({ index }) {
  const treeId = useId()
  return (
    <svg viewBox="-80 -108 160 146" className="landmark" aria-hidden="true">
      <defs>
        <Tree id={treeId} />
      </defs>
      <g transform="translate(0 -20)">
        <Box x={-34} y={-34} z={-4} w={68} d={68} h={4} paint={['#f9faf4', '#c3c3b7', '#a6a897']} />
        <Box
          x={-32}
          y={-32}
          w={64}
          d={64}
          h={0.4}
          paint={
            index === 0 || index === 3
              ? ['#decba9', '#c6b69d', '#b4b094']
              : ['#b8cf98', '#a8c598', '#959b7b']
          }
        />
        <Trees
          treeId={treeId}
          at={[
            [-44, -4, 1.1],
            [45, -3, 0.95],
            [-29, -12, 0.84],
            [34, -13, 1.1],
          ]}
        />
        {index === 0 && (
          <>
            <Crane x={12} y={-1} />
            <Building x={-15} y={-9} floors={7} style="frame" d={21} w={23} />
            <Building x={21} y={-5} floors={3} style="frame" w={19} d={15} />
            {seq(3).map((i) => (
              <Box key={i} x={10} y={12 + i * 4} w={11} d={3} h={4} paint={clay} />
            ))}
          </>
        )}
        {index === 1 && (
          <>
            <Building x={12} y={-14} w={19} d={20} floors={8} />
            <Building x={-14} y={-6} w={21} d={22} floors={6} />
            <Building x={10} y={6} floors={2} w={20} d={14} />
          </>
        )}
        {index === 2 && (
          <>
            <Building x={0} y={-21} style="home" w={21} d={20} floors={3} />
            <Building x={-26} y={-6} style="home" w={20} d={20} floors={3} />
            <Building x={24} y={-7} style="home" w={21} d={20} floors={3} />
            <Building x={0} y={3} style="home" w={20} d={16} floors={2} />
          </>
        )}
        {index === 3 && (
          <>
            <g transform="scale(-1 1)">
              <Crane x={16} y={3} />
            </g>
            <Building x={0} y={-13} w={32} d={28} floors={4} style="frame" />
            <Building x={-19} y={2} w={16} d={12} floors={2} />
            <Box x={17} y={3} w={11} d={7} h={5} paint={gold} />
          </>
        )}
        <Trees
          treeId={treeId}
          at={[
            [-43, 6, 1.1],
            [-31, 13, 0.85],
            [35, 8, 1.27],
            [27, 14, 1],
            [-16, 20, 1],
          ]}
        />
      </g>
    </svg>
  )
})

function seeded(seed) {
  let value = seed
  return () => {
    value = (value * 16807) % 2147483647
    return value / 2147483647
  }
}
export const City = memo(function City() {
  const prefix = useId(),
    treeId = prefix + '-tree'
  const rand = seeded(848)
  return (
    <svg viewBox="0 0 720 332" className="city-art" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <Tree id={treeId} />
        <pattern id={prefix + '-district'} width="180" height="92" patternUnits="userSpaceOnUse">
          <rect width="180" height="92" fill="#f7f7f0" />
          <path
            d="M12 46L90 6 168 46 90 86Z M101 0l79 40V0ZM180 52l-79 40h79ZM0 40L78 0H0ZM0 52l78 40H0Z"
            fill="#e7e8df"
            stroke="#dddfd5"
          />
          <path
            d="M-3 46L90 0l94 46-94 46Z"
            stroke="#dbded3"
            strokeWidth=".8"
            strokeDasharray="4 4"
            fill="none"
          />
        </pattern>
        <linearGradient id={prefix + '-wash'} x2=".1" y2="1">
          <stop stopColor="#fbfaf3" stopOpacity=".18" />
          <stop offset=".6" stopColor="#f5f3ea" stopOpacity=".06" />
          <stop offset="1" stopColor="#fbfaf5" stopOpacity=".33" />
        </linearGradient>
        <g id={prefix + '-district-homes'}>
          {seq(9).map((i) => (
            <Box
              key={i}
              x={-31 + (i % 3) * 21}
              y={-31 + Math.floor(i / 3) * 21}
              w={10 + rand() * 6}
              d={10 + rand() * 6}
              h={2 + rand() * 9}
              paint={['#f8f8f1', '#e2e3d9', '#c9cdc3']}
            />
          ))}
        </g>
        <g id={prefix + '-district-park'}>
          <path d="M-68 0l68-35 68 35-68 35z" fill="#cbdab9" />
          {seq(38).map((i) => {
            let x = rand() * 58 - 29,
              y = rand() * 58 - 29
            return (
              <use
                key={i}
                href={'#' + treeId}
                transform={`translate(${x - y},${(x + y) * 0.48}) scale(${0.4 + rand() * 0.44})`}
              />
            )
          })}
        </g>
      </defs>
      <rect width="720" height="332" fill={'url(#' + prefix + '-district)'} />
      <g opacity=".65">
        {seq(8).map((y) =>
          seq(5).map((x) => {
            const n = rand()
            return (
              <g key={x + 5 * y} transform={`translate(${x * 180 + (y % 2) * 90} ${y * 46})`}>
                {n < 0.3 ? (
                  <use href={'#' + prefix + '-district-park'} opacity=".77" />
                ) : n < 0.84 ? (
                  <use href={'#' + prefix + '-district-homes'} />
                ) : null}
                <Trees
                  treeId={treeId}
                  at={[
                    [-64, 0, 0.6],
                    [35, 16, 0.58],
                    [24, 21, 0.5],
                  ]}
                />
              </g>
            )
          }),
        )}
      </g>
      <path
        d="M297 -24C294 42 400 37 380 103S288 202 366 238S456 287 389 367"
        stroke="#d7e4c8"
        strokeWidth="51"
        fill="none"
      />
      <path
        d="M297 -24C294 42 400 37 380 103S288 202 366 238S456 287 389 367"
        stroke="#add9da"
        strokeWidth="36"
        fill="none"
      />
      <path
        d="M292 -24C289 42 395 37 375 103S283 202 361 238S451 287 384 367"
        stroke="#c4e4df"
        strokeWidth="1.7"
        fill="none"
      />
      {['M-12 184L360 0', 'M88 322L744 -12', 'M265 48L736 288', 'M187 188L529 360'].map((path) => (
        <g key={path} fill="none">
          <path d={path} stroke="#d6d8cd" strokeWidth="15" />
          <path d={path} stroke="#fffef7" strokeWidth="12" />
          <path d={path} stroke="#e0ddd0" strokeWidth="1" strokeDasharray="7 4" />
        </g>
      ))}
      <rect width="720" height="332" fill={'url(#' + prefix + '-wash)'} />
    </svg>
  )
})
